import { useState } from 'react'
import { useElementSize } from '../../hooks/useElementSize'
import { formatGold } from '../../utils/formatters'

const HEIGHT = 80

interface Props {
  /** `[minute][playerIndex]` net worth, from `netWorthColumns`. */
  columns: number[][]
  /** One colour per player index, the hero's map colour. */
  colors: string[]
  /** One label per player index (hero name). */
  labels: string[]
  /** The top of the y-scale, shared by both teams so their heights compare. */
  max: number
  /** OpenDota second the slider is at. */
  currentSec: number
  onSeekMinute: (minute: number) => void
}

/** Net worth per minute, one column per minute stacked by hero (first player at the bottom). */
export function NetWorthChart({ columns, colors, labels, max, currentSec, onSeekMinute }: Props) {
  const [ref, { width }] = useElementSize()
  const [hover, setHover] = useState<number | null>(null)
  const n = columns.length
  const colW = n > 0 ? width / n : 0
  const gap = colW >= 4 ? 1 : 0
  const y = (v: number) => (max > 0 ? (v / max) * HEIGHT : 0)
  // The OpenDota second can be a few seconds below 0 (a negative parser offset): clamp into the chart.
  const nowMinute = Math.min(n - 1, Math.max(0, Math.floor(currentSec / 60)))
  const lineX = Math.min(width, Math.max(0, (currentSec / 60) * colW + colW / 2))

  const indexAt = (clientX: number, el: Element) => {
    const x = clientX - el.getBoundingClientRect().left
    return Math.min(n - 1, Math.max(0, Math.floor(x / colW)))
  }

  const hovered = hover !== null ? columns[hover] : null
  const total = (col: number[]) => col.reduce((s, v) => s + v, 0)

  return (
    <div className="px-1">
      <div ref={ref} className="relative" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            className="block cursor-pointer"
            role="img"
            aria-label={`Net worth per minute, ${formatGold(total(columns[nowMinute]))} at minute ${nowMinute}`}
            onMouseMove={(e) => setHover(indexAt(e.clientX, e.currentTarget))}
            onMouseLeave={() => setHover(null)}
            onClick={(e) => onSeekMinute(indexAt(e.clientX, e.currentTarget))}
          >
            <line x1={0} x2={width} y1={HEIGHT - 0.5} y2={HEIGHT - 0.5} stroke="#374151" />
            {columns.map((col, m) => {
              let base = HEIGHT
              return (
                <g key={m} opacity={m > nowMinute ? 0.3 : 1}>
                  {col.map((v, i) => {
                    const h = y(v)
                    base -= h
                    if (h <= 0) return null
                    return (
                      <rect
                        key={i}
                        x={m * colW}
                        y={base}
                        width={Math.max(0.5, colW - gap)}
                        height={h > 2 ? h - 1 : h}
                        fill={colors[i]}
                      />
                    )
                  })}
                </g>
              )
            })}
            <line x1={lineX} x2={lineX} y1={0} y2={HEIGHT} stroke="white" strokeWidth={1.5} pointerEvents="none" />
            {hover !== null && (
              <rect
                x={hover * colW}
                y={0}
                width={colW}
                height={HEIGHT}
                fill="white"
                opacity={0.08}
                pointerEvents="none"
              />
            )}
          </svg>
        )}
        <span className="absolute top-0 left-1 text-[10px] font-mono text-gray-500 pointer-events-none">
          {formatGold(max)}
        </span>
        {hovered && hover !== null && (
          <div
            className="absolute z-10 top-full mt-1 bg-gray-900 border border-gray-700 rounded px-2 py-1 text-[11px] font-mono whitespace-nowrap pointer-events-none shadow-lg"
            style={hover * colW < width / 2 ? { left: 0 } : { right: 0 }}
          >
            <div className="text-gray-400 mb-0.5">{hover}'</div>
            {[...hovered.keys()].reverse().map((i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-sm" style={{ background: colors[i] }} />
                <span className="text-gray-300 flex-1">{labels[i]}</span>
                <span className="text-amber-200">{formatGold(hovered[i])}</span>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-gray-700 mt-0.5 pt-0.5">
              <span className="text-gray-400">Total</span>
              <span className="text-white">{formatGold(total(hovered))}</span>
            </div>
          </div>
        )}
      </div>
      <div className="flex justify-between text-[10px] font-mono text-gray-600 mt-0.5">
        <span>0'</span>
        <span>{n - 1}'</span>
      </div>
    </div>
  )
}
