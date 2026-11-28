import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { refundPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { ThreeweeqRepository } from "../../../../lib/threeweeq/repository"
import {
  normalizePaymentWebhook,
  type NormalizedPaymentWebhook,
} from "../../../../lib/payments/normalize"
import {
  verifyStripeSignature,
  verifyTapSignature,
} from "../../../../lib/payments/signatures"
import { resolveOrderId, retrieveOrder } from "../../../../lib/threeweeq/orders"
import {
  findOrderByCart,
  getCartPaymentCollection,
  isSessionAuthorized,
  pickPaymentSession,
} from "../../../../lib/threeweeq/checkout"
import { authorizeCartPaymentWorkflow } from "../../../../workflows/authorize-cart-payment"
import sendOrderConfirmationWorkflow from "../../../../workflows/send-order-confirmation"

function resolveProvider(req: MedusaRequest, body: Record<string, unknown>) {
  const queryProvider =
    typeof req.query.provider === "string" ? req.query.provider : undefined
  const headerProvider = req.headers["x-payment-provider"]
  const bodyProvider = body.provider
  const value = queryProvider ?? headerProvider ?? bodyProvider

  if (value) {
    return String(value).toLowerCase()
  }

  if (body.type && body.data) {
    return "stripe"
  }

  if (body.status) {
    return "tap"
  }

  return ""
}

function readBody(req: MedusaRequest) {
  const raw =
    (req as any).rawBody ??
    (Buffer.isBuffer(req.body) ? req.body : undefined)

  if (Buffer.isBuffer(raw)) {
    const rawBody = raw.toString("utf8")
    return {
      rawBody,
      body: JSON.parse(rawBody) as Record<string, unknown>,
    }
  }

  if (typeof raw === "string") {
    return {
      rawBody: raw,
      body: JSON.parse(raw) as Record<string, unknown>,
    }
  }

  if (typeof req.body === "string") {
    return {
      rawBody: req.body,
      body: JSON.parse(req.body) as Record<string, unknown>,
    }
  }

  const body = (req.body ?? {}) as Record<string, unknown>
  return {
    rawBody: JSON.stringify(body),
    body,
  }
}

async function resolveSession(
  container: MedusaRequest["scope"],
  event: NormalizedPaymentWebhook
) {
  if (event.sessionId) {
    return { id: event.sessionId } as const
  }

  if (!event.cartId) {
    return null
  }

  const collection = await getCartPaymentCollection(container, event.cartId)

  return pickPaymentSession(collection, {
    providerId:
      event.provider === "stripe" ? "pp_stripe_stripe" : undefined,
  })
}

async function authorizeSession(
  container: MedusaRequest["scope"],
  event: NormalizedPaymentWebhook
) {
  const session = await resolveSession(container, event)

  if (!session?.id) {
    return
  }

  if (event.cartId) {
    const collection = await getCartPaymentCollection(container, event.cartId)
    const current = pickPaymentSession(collection, { sessionId: session.id })

    if (current && isSessionAuthorized(current)) {
      return
    }
  }

  try {
    await authorizeCartPaymentWorkflow(container).run({
      input: { id: session.id },
    })
  } catch (error) {
    if (!event.cartId) {
      throw error
    }

    const collection = await getCartPaymentCollection(container, event.cartId)
    const current = pickPaymentSession(collection, { sessionId: session.id })

    if (!current || !isSessionAuthorized(current)) {
      throw error
    }
  }
}

/**
 * Reconcile a refund that happened outside Medusa.
 *
 * The provider refuses to refund twice — it compares the PaymentIntent's
 * `amount_refunded` — so recording the refund here updates the order without
 * moving money again. When the refund was issued from Medusa the recorded total
 * already matches, and nothing is written.
 */
async function reconcileRefund(
  container: MedusaRequest["scope"],
  event: NormalizedPaymentWebhook
) {
  const logger = container.resolve<any>(ContainerRegistrationKeys.LOGGER)
  const paymentIntentId = event.paymentIntentId

  if (!paymentIntentId) {
    logger.warn("payments: charge.refunded without a payment_intent; skipped")
    return
  }

  const repository = new ThreeweeqRepository(container)
  const payment = await repository.findPaymentByPaymentIntent(paymentIntentId)

  if (!payment?.id) {
    logger.warn(
      `payments: refund for ${paymentIntentId} has no Medusa payment; nothing to reconcile`
    )
    return
  }

  /* `amount_refunded` is cumulative, so comparing it with what Medusa already
     recorded keeps partial refunds correct and makes a repeated event a no-op. */
  const target = Number(event.refundedTotal ?? event.amount ?? 0)
  if (!Number.isFinite(target) || target <= 0) {
    return
  }

  const paymentModule = container.resolve<any>(Modules.PAYMENT)
  const refunds = await paymentModule.listRefunds({ payment_id: payment.id })
  const recorded = (refunds ?? []).reduce(
    (sum: number, refund: any) =>
      sum + Number(refund?.amount?.numeric ?? refund?.amount ?? 0),
    0
  )

  const missing = target - recorded

  if (missing <= 0.01) {
    logger.info(
      `payments: refund for ${paymentIntentId} already recorded in Medusa; nothing to do`
    )
    return
  }

  await refundPaymentWorkflow(container).run({
    input: {
      payment_id: payment.id,
      amount: missing,
      note: `stripe refund ${event.refundId ?? paymentIntentId}`,
      idempotency_key: `stripe-refund:${event.refundId ?? paymentIntentId}`,
    },
  })

  logger.info(
    `payments: refund reconciled for order payment ${payment.id} (${missing})`
  )

  const orderId = await resolveOrderId(container, { paymentId: payment.id })
  if (!orderId) {
    logger.warn(
      `payments: refund recorded for ${payment.id} but no order is linked to it`
    )
    return
  }

  const order = await retrieveOrder(container, orderId)
  const notifyTo = String(process.env.ORDER_NOTIFICATION_EMAIL ?? "").trim()
  const orderLocale =
    (order?.metadata as Record<string, unknown> | null)?.locale === "en"
      ? "en"
      : "ar"
  const base = {
    order_id: orderId,
    display_id: order?.display_id ?? null,
    amount: missing,
    currency_code: order?.currency_code ?? event.currency ?? "aed",
    refund_id: event.refundId ?? null,
    created_at: new Date().toISOString(),
  }

  if (order?.email) {
    await repository.enqueueOutbox({
      aggregateType: "order",
      aggregateId: orderId,
      eventType: "order.refunded",
      payload: { ...base, email: order.email, locale: orderLocale },
    })
  }

  if (notifyTo) {
    await repository.enqueueOutbox({
      aggregateType: "order",
      aggregateId: orderId,
      eventType: "order.refunded_admin",
      payload: { ...base, email: notifyTo },
    })
  }
}

async function handlePaymentEvent(
  container: MedusaRequest["scope"],
  event: NormalizedPaymentWebhook
) {
  if (event.action === "refunded") {
    await reconcileRefund(container, event)
    return
  }

  if (event.action === "authorized") {
    await authorizeSession(container, event)
    return
  }

  if (event.action !== "captured") {
    return
  }

  let orderId = await resolveOrderId(container, {
    orderId: event.orderId,
    paymentId: event.paymentId,
  })

  if (!orderId && event.cartId) {
    const order = await findOrderByCart(container, event.cartId)
    orderId = order?.id ? String(order.id) : null
  }

  if (!orderId && event.orderId) {
    orderId = String(event.orderId)
  }

  if (orderId) {
    await sendOrderConfirmationWorkflow(container).run({
      input: { order_id: orderId },
    })
  }
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  let parsed: { rawBody: string; body: Record<string, unknown> }

  try {
    parsed = readBody(req)
  } catch {
    res.status(400).json({
      code: "invalid_json",
      message: "Webhook body must be valid JSON",
    })
    return
  }

  const { rawBody, body } = parsed
  const provider = resolveProvider(req, body)

  if (provider !== "tap" && provider !== "stripe") {
    res.status(400).json({
      code: "unsupported_provider",
      message: "A supported payment provider is required",
    })
    return
  }

  const headers = req.headers as Record<string, unknown>
  const verified =
    provider === "stripe"
      ? verifyStripeSignature(
          rawBody,
          headers,
          process.env.STRIPE_WEBHOOK_SECRET
        )
      : verifyTapSignature(
          rawBody,
          headers,
          process.env.TAP_WEBHOOK_SECRET,
          body
        )

  if (!verified) {
    /* Stripe's documentation uses 400 for a failed signature; any non-2xx is
       retried, but 400 is the conventional answer and keeps the endpoint
       distinguishable from a Medusa authentication failure. */
    res.status(400).json({
      code: "invalid_signature",
      message: "Webhook signature verification failed",
    })
    return
  }

  const normalized = normalizePaymentWebhook(provider, body)
  if (!normalized) {
    res.status(400).json({
      code: "invalid_payload",
      message: "Webhook payload could not be normalized",
    })
    return
  }

  const repository = new ThreeweeqRepository(req.scope)
  const record = await repository.recordWebhookEvent({
    provider,
    externalId: normalized.externalId,
    eventType: normalized.eventType,
    payload: body,
    headers,
  })

  if (record.duplicate) {
    /* A failed attempt must be retryable: Stripe re-delivers the same event,
       and answering "duplicate" without re-running would lose the payment
       forever. Cap the retries so a permanently broken event cannot loop. */
    const previous = record.event as
      | { id?: string; status?: string; attempts?: number }
      | undefined

    /* Another delivery is still being processed. Answering 200 here would
       tell Stripe the event was handled even if the first request then
       crashes; a non-2xx makes Stripe retry, and the retry will see
       `processed` or `failed` and act accordingly. */
    if (previous?.status === "processing" || previous?.status === "received") {
      res.status(409).json({ received: false, retry: true })
      return
    }

    const canRetry =
      previous?.id &&
      previous.status === "failed" &&
      Number(previous.attempts ?? 0) < 5

    if (!canRetry) {
      res.status(200).json({ received: true, duplicate: true })
      return
    }
  }

  const eventId = record.event.id as string

  try {
    await repository.markWebhookProcessing(eventId)
    await handlePaymentEvent(req.scope, normalized)
    await repository.markWebhookProcessed(eventId)

    res.status(200).json({ received: true })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Webhook processing failed"
    await repository.markWebhookFailed(eventId, message)

    const logger = req.scope.resolve<any>(ContainerRegistrationKeys.LOGGER)
    logger.error(
      `Payment webhook ${provider}/${normalized.eventType} failed: ${message}`
    )

    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, message)
  }
}
