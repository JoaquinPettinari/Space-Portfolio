import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import { ArrowUp, Hand } from 'lucide-react'
import type { StationControls } from '../useStationControls'

export function TouchControls({
  controls,
  hint,
}: {
  controls: StationControls
  hint: string
}) {
  if (
    !controls.touch ||
    !controls.playing ||
    controls.mode !== 'walking' ||
    controls.transitioning ||
    controls.tabletRaised
  )
    return null
  return <TouchPad input={controls.touchInput} hint={hint} />
}

function TouchPad({
  input,
  hint,
}: {
  input: StationControls['touchInput']
  hint: string
}) {
  const stick = useRef<{
    id: number
    x: number
    y: number
    radius: number
  } | null>(null)
  const look = useRef<{ id: number; x: number; y: number } | null>(null)
  const knob = useRef<HTMLSpanElement>(null)
  function resetStick() {
    stick.current = null
    input.current.setStick(0, 0)
    if (knob.current) knob.current.style.transform = 'translate(-50%,-50%)'
  }
  useLayoutEffect(() => {
    const state = input.current
    const reset = () => {
      stick.current = null
      if (knob.current) knob.current.style.transform = 'translate(-50%,-50%)'
      look.current = null
      state.clear()
    }
    window.addEventListener('blur', reset)
    window.addEventListener('resize', reset)
    return () => {
      window.removeEventListener('blur', reset)
      window.removeEventListener('resize', reset)
      state.clear()
    }
  }, [input])
  function steer(e: PointerEvent<HTMLDivElement>) {
    const s = stick.current
    if (!s || e.pointerId !== s.id) return
    const x = e.clientX - s.x,
      y = e.clientY - s.y
    input.current.setStick(x / s.radius, y / s.radius)
    const scale = Math.min(1, s.radius / Math.hypot(x, y))
    if (knob.current)
      knob.current.style.transform =
        'translate(calc(-50% + ' +
        x * scale +
        'px), calc(-50% + ' +
        y * scale +
        'px))'
  }
  function releaseStick(e: PointerEvent) {
    if (e.pointerId === stick.current?.id) resetStick()
  }
  function releaseLook(e: PointerEvent) {
    if (e.pointerId === look.current?.id) look.current = null
  }
  function jump() {
    input.current.requestJump()
  }
  function interact() {
    input.current.interact()
  }
  return (
    <div className="touch-controls">
      <div
        className="touch-look"
        role="group"
        aria-label="Look around"
        onPointerDown={(e) => {
          if (look.current || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          look.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        }}
        onPointerMove={(e) => {
          const point = look.current
          if (!point || point.id !== e.pointerId) return
          input.current.look(e.clientX - point.x, e.clientY - point.y)
          point.x = e.clientX
          point.y = e.clientY
        }}
        onPointerUp={releaseLook}
        onPointerCancel={releaseLook}
        onLostPointerCapture={releaseLook}
      />
      <div
        className="touch-stick"
        role="group"
        aria-label="Move"
        onPointerDown={(e) => {
          if (stick.current || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const box = e.currentTarget.getBoundingClientRect()
          stick.current = {
            id: e.pointerId,
            x: box.left + box.width / 2,
            y: box.top + box.height / 2,
            radius: Math.max(
              1,
              (box.width - (knob.current?.offsetWidth ?? 0)) / 2,
            ),
          }
          steer(e)
        }}
        onPointerMove={steer}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
        onLostPointerCapture={releaseStick}
      >
        <span className="touch-stick-ring" aria-hidden="true" />
        <span
          className="touch-stick-knob"
          ref={knob}
          style={{ transform: 'translate(-50%,-50%)' }}
        />
      </div>
      <button
        className="touch-jump"
        aria-label="Jump"
        onPointerDown={(e) => {
          if (e.button === 0) jump()
        }}
        onClick={(e) => {
          if (e.detail === 0) jump()
        }}
      >
        <ArrowUp aria-hidden="true" />
      </button>
      {hint.startsWith('E ') ? (
        <button
          className="touch-interact"
          onPointerDown={(e) => {
            if (e.button === 0) interact()
          }}
          onClick={(e) => {
            if (e.detail === 0) interact()
          }}
        >
          <Hand aria-hidden="true" />
          <span>{hint.slice(2)}</span>
        </button>
      ) : (
        hint && (
          <div role="status" className="touch-interact">
            {hint}
          </div>
        )
      )}
    </div>
  )
}
