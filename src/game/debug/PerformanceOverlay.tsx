import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import './PerformanceOverlay.css'

/** Mounted only by development diagnostics. No extra render loop or GPU queries. */
export function PerformanceOverlay() {
  const gl = useThree((state) => state.gl)
  const samples = useRef({ frames: 0, seconds: 0, lastAt: 0 })
  useFrame((_, delta) => {
    const sample = samples.current
    sample.lastAt = performance.now()
    // Discard the first frame after a pause/background tab, not ordinary slow frames.
    if (delta > 1 || document.hidden) {
      sample.frames = 0
      sample.seconds = 0
      return
    }
    sample.frames++
    sample.seconds += delta
  })
  useEffect(() => {
    const output = document.createElement('output')
    output.className = 'performance-overlay'
    output.setAttribute('aria-label', 'Render performance')
    output.setAttribute('aria-live', 'off')
    output.title =
      'Promedio de cuadros renderizados. Triángulos enviados, incluyendo pasadas adicionales; no geometría única. El tiempo de cuadro no es tiempo exclusivo de GPU.'
    output.textContent = 'Midiendo renderizado…'
    document.body.append(output)
    const number = new Intl.NumberFormat('es-AR')
    const timer = window.setInterval(() => {
      const sample = samples.current
      const idle = document.hidden || performance.now() - sample.lastAt > 1000
      if (idle) output.textContent = 'Render en reposo'
      else if (sample.frames > 0 && sample.seconds > 0) {
        const ms = (sample.seconds * 1000) / sample.frames
        output.textContent = `${(1000 / ms).toFixed(0)} FPS · ${ms.toFixed(1)} ms\n${number.format(gl.info.render.triangles)} tri · ${number.format(gl.info.render.calls)} draws`
      }
      sample.frames = 0
      sample.seconds = 0
    }, 500)
    return () => {
      clearInterval(timer)
      output.remove()
    }
  }, [gl])
  return null
}
