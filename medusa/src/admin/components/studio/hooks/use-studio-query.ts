import { useCallback, useEffect, useRef, useState } from "react"
import { isAbortError } from "../lib/errors"

export type StudioQueryResult<T> = {
  data: T | null
  error: unknown
  /** True only while there is no data yet and a request is in flight. */
  isLoading: boolean
  /** True during any request, including background reloads. */
  isFetching: boolean
  reload: () => Promise<void>
}

type QueryState<T> = {
  data: T | null
  error: unknown
  isLoading: boolean
  isFetching: boolean
}

export type StudioQueryOptions = {
  enabled?: boolean
  /** Keep showing the previous data while a new key is being fetched. */
  keepPreviousData?: boolean
}

/**
 * Small data-fetching hook for the Studio. It aborts stale requests, ignores
 * out-of-order responses and keeps previous data visible on reloads.
 */
export function useStudioQuery<T>(
  key: readonly unknown[],
  fetcher: (signal: AbortSignal) => Promise<T>,
  options?: StudioQueryOptions
): StudioQueryResult<T> {
  const enabled = options?.enabled ?? true
  const keepPreviousData = options?.keepPreviousData ?? false
  const serializedKey = JSON.stringify(key)

  const [state, setState] = useState<QueryState<T>>({
    data: null,
    error: null,
    isLoading: enabled,
    isFetching: enabled,
  })

  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const requestIdRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const activeKeyRef = useRef<string | null>(null)
  const keepPreviousRef = useRef(keepPreviousData)
  keepPreviousRef.current = keepPreviousData

  const execute = useCallback(
    async (mode: "initial" | "key-change" | "reload") => {
      const requestId = ++requestIdRef.current
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setState((previous) => {
        const reset = mode !== "reload" && !keepPreviousRef.current
        const nextData = reset ? null : previous.data
        return {
          data: nextData,
          error: null,
          isLoading: nextData === null,
          isFetching: true,
        }
      })

      try {
        const data = await fetcherRef.current(controller.signal)
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return
        }
        setState({
          data,
          error: null,
          isLoading: false,
          isFetching: false,
        })
      } catch (error) {
        if (
          controller.signal.aborted ||
          requestId !== requestIdRef.current ||
          isAbortError(error)
        ) {
          return
        }
        setState((previous) => ({
          ...previous,
          error,
          isLoading: false,
          isFetching: false,
        }))
      }
    },
    []
  )

  useEffect(() => {
    if (!enabled) {
      requestIdRef.current++
      abortRef.current?.abort()
      activeKeyRef.current = null
      setState((previous) => ({
        ...previous,
        isLoading: false,
        isFetching: false,
      }))
      return
    }

    const mode = activeKeyRef.current === serializedKey ? "reload" : "key-change"
    activeKeyRef.current = serializedKey
    void execute(mode)

    return () => {
      abortRef.current?.abort()
    }
  }, [serializedKey, enabled, execute])

  const reload = useCallback(async () => {
    if (!enabled) return
    await execute("reload")
  }, [enabled, execute])

  return {
    data: state.data,
    error: state.error,
    isLoading: state.isLoading,
    isFetching: state.isFetching,
    reload,
  }
}
