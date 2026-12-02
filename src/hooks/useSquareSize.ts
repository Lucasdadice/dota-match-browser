import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Measures a container and returns the side of the largest square that fits in it.
 * Attach the returned ref to an element whose width and height come from the layout.
 */
export function useSquareSize(): [(el: HTMLDivElement | null) => void, number] {
  const [size, setSize] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)

  const ref = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize(Math.max(0, Math.floor(Math.min(width, height))))
    })
    ro.observe(el)
    observer.current = ro
  }, [])

  useEffect(() => () => observer.current?.disconnect(), [])

  return [ref, size]
}
