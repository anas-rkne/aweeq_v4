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


export const studioStyles = {
  input: {
    width: "100%",
    padding: "8px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: 14,
    boxSizing: "border-box" as const,
    background: "#ffffff",
    color: "#111827",
  },
  textarea: {
    width: "100%",
    padding: "8px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: 14,
    minHeight: 88,
    boxSizing: "border-box" as const,
    background: "#ffffff",
    color: "#111827",
    fontFamily: "inherit",
  },
  label: {
    display: "block",
    fontSize: 12,
    color: "#4b5563",
    marginBottom: 4,
  },
  card: {
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    background: "#ffffff",
  },
  button: {
    padding: "8px 14px",
    borderRadius: 6,
    border: "1px solid #1c64f2",
    background: "#1c64f2",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
  },
  buttonGray: {
    padding: "8px 14px",
    borderRadius: 6,
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#111827",
    cursor: "pointer",
    fontSize: 14,
  },
  buttonGreen: {
    padding: "8px 14px",
    borderRadius: 6,
    border: "1px solid #059669",
    background: "#059669",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
  },
  error: {
    border: "1px solid #fca5a5",
    background: "#fef2f2",
    color: "#9b1c1c",
    padding: "10px 12px",
    borderRadius: 6,
    marginBottom: 12,
    fontSize: 14,
  },
  success: {
    border: "1px solid #6ee7b7",
    background: "#ecfdf5",
    color: "#065f46",
    padding: "10px 12px",
    borderRadius: 6,
    marginBottom: 12,
    fontSize: 14,
  },
}
