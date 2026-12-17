import { useEffect, useRef } from 'react'

const BAR = 3
const GAP = 3
const BAR_MS = 55

/** The scrolling waveform the app shows today while it records. */
export function Waveform({ level }: { level: () => number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const draw = canvas.getContext('2d')!
    const bars: number[] = []
    let peak = 0
    let lastBar = performance.now()
    let frame = 0

    const render = (now: number) => {
      const { clientWidth: width, clientHeight: height } = canvas
      const scale = devicePixelRatio
      if (canvas.width !== Math.round(width * scale)) {
        canvas.width = Math.round(width * scale)
        canvas.height = Math.round(height * scale)
      }
      peak = Math.max(peak, level())
      if (now - lastBar >= BAR_MS) {
        bars.push(peak)
        if (bars.length > width / (BAR + GAP) + 2) bars.shift()
        peak = 0
        lastBar = now
      }
      const slide = Math.min(1, (now - lastBar) / BAR_MS) * (BAR + GAP)

      draw.setTransform(scale, 0, 0, scale, 0, 0)
      draw.clearRect(0, 0, width, height)
      draw.fillStyle = getComputedStyle(canvas).color
      for (let x = width - slide, i = bars.length - 1; x > -BAR; i--) {
        const size = Math.max(BAR, (bars[i] ?? 0) ** 1.4 * height)
        draw.globalAlpha = i < 0 ? 0.25 : 1
        draw.beginPath()
        draw.roundRect(x, (height - size) / 2, BAR, size, BAR / 2)
        draw.fill()
        x -= BAR + GAP
      }
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [level])

  return <canvas ref={canvasRef} className="waveform" aria-hidden />
}
