import { StudioApiError } from "./lib/errors"

async function readErrorMessage(response: Response, fallback: string) {
  const body = await response.json().catch(() => null)
  const message =
    body && typeof body === "object" && typeof body.message === "string"
      ? body.message
      : null
  return message || fallback
}

export async function studioFetch<T = any>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers)
  if (options?.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(path, {
      credentials: "include",
      ...options,
      headers,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new TypeError("Failed to fetch")
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Request failed (${response.status})`
    )
    throw new StudioApiError(message, response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

/**
 * Multipart upload to Medusa's file module. Never set Content-Type by hand —
 * the browser has to add the multipart boundary.
 */
export async function studioUpload<T = any>(
  path: string,
  formData: FormData
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method: "POST",
      credentials: "include",
      body: formData,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new TypeError("Failed to fetch")
  }

  if (!response.ok) {
    const message = await readErrorMessage(
      response,
      `Upload failed (${response.status})`
    )
    throw new StudioApiError(message, response.status)
  }

  return response.json() as Promise<T>
}

/** Make a Media-backend URL absolute so the storefront can load it. */
export function absoluteMediaUrl(url: string) {
  if (/^https?:\/\//i.test(url)) {
    return url
  }

  if (typeof window === "undefined") {
    return url
  }

  return new URL(url, window.location.origin).toString()
}

