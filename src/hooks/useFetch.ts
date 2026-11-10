import { useCallback, useEffect, useState } from 'react'

export interface UseFetchResult<T> {
  data: T | null
  loading: boolean
  error: Error | string | null
  retry: () => void
  setData: React.Dispatch<React.SetStateAction<T | null>>
}

/**
 * Custom hook thực hiện fetch dữ liệu bất đồng bộ với đầy đủ trạng thái:
 * loading, error, data và hàm retry để người dùng thử lại khi lỗi.
 */
export function useFetch<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = []
): UseFetchResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<Error | string | null>(null)

  const execute = useCallback(() => {
    let active = true
    setLoading(true)
    setError(null)

    fetcher()
      .then((result) => {
        if (active) {
          setData(result)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : String(err))
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const cleanup = execute()
    return cleanup
  }, [execute])

  return { data, loading, error, retry: execute, setData }
}
