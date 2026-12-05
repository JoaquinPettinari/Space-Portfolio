import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { playScanner } from './scannerAudio'

/** A quiet engine and ventilation bed, synthesized without downloaded audio. */
function createAmbience() {
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0.12
  master.connect(context.destination)

  const engine = context.createOscillator()
  const engineGain = context.createGain()
  engine.frequency.value = 55
  engineGain.gain.value = 0.18
  engine.connect(engineGain).connect(master)

  const air = context.createBufferSource()
  const buffer = context.createBuffer(
    1,
    context.sampleRate * 4,
    context.sampleRate,
  )
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.random() * 2 - 1
  }
  air.buffer = buffer
  air.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 280
  filter.Q.value = 0.3
  air.connect(filter).connect(master)
  engine.start()
  air.start()

  return context
}

export function AmbientAudio({
  initialEnabled = true,
  hidden = false,
  suspended = false,
  scanSignal = 0,
  scanning = false,
  coffeeSignal = 0,
  onEnabledChange,
}: {
  initialEnabled?: boolean
  hidden?: boolean
  suspended?: boolean
  scanSignal?: number
  scanning?: boolean
  coffeeSignal?: number
  onEnabledChange?: (enabled: boolean) => void
}) {
  const contextRef = useRef<AudioContext | null>(null)
  const heardCoffee = useRef(0)
  const enabledRef = useRef(initialEnabled)
  const mountedRef = useRef(false)
  const [enabled, setEnabled] = useState(initialEnabled)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const supported = typeof AudioContext !== 'undefined'

  const syncAudio = useEffectEvent(() => {
    const context = contextRef.current
    if (!context || context.state === 'closed') return
    const action =
      suspended || document.hidden || !enabledRef.current
        ? context.suspend()
        : context.resume()
    void action.catch(() => {
      if (!mountedRef.current) return
      enabledRef.current = false
      setEnabled(false)
      onEnabledChange?.(false)
      setError('Audio paused. Try turning sound on again.')
    })
  })
  const unlockAudio = useEffectEvent(() => {
    if (!supported || !enabledRef.current || suspended || document.hidden)
      return
    try {
      if (contextRef.current?.state === 'running') return
      contextRef.current ??= createAmbience()
      syncAudio()
    } catch {
      setError('Audio is unavailable. You can keep exploring without sound.')
    }
  })
  useEffect(() => {
    mountedRef.current = true
    const onGesture = () => unlockAudio()
    document.addEventListener('pointerdown', onGesture)
    document.addEventListener('keydown', onGesture)
    const onVisibility = () => syncAudio()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      mountedRef.current = false
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('pointerdown', onGesture)
      document.removeEventListener('keydown', onGesture)
      const context = contextRef.current
      contextRef.current = null
      if (context && context.state !== 'closed')
        void context.close().catch(() => {})
    }
  }, [])
  useEffect(() => {
    syncAudio()
  }, [suspended])
  useEffect(() => {
    const context = contextRef.current
    if (
      !scanSignal ||
      !scanning ||
      !enabled ||
      suspended ||
      document.hidden ||
      !context ||
      context.state !== 'running'
    )
      return
    return playScanner(context)
  }, [scanSignal, scanning, enabled, suspended])

  useEffect(() => {
    if (heardCoffee.current === coffeeSignal) return
    heardCoffee.current = coffeeSignal
    const context = contextRef.current
    if (
      !coffeeSignal ||
      !enabled ||
      suspended ||
      document.hidden ||
      !context ||
      context.state !== 'running'
    )
      return
    return playScanner(context)
  }, [coffeeSignal, enabled, suspended])

  const toggle = async () => {
    setPending(true)
    setError('')
    const next = !enabledRef.current
    try {
      // AudioContext creation and resume stay inside a real user gesture.
      const context = contextRef.current ?? createAmbience()
      contextRef.current = context
      enabledRef.current = next
      if (next && !document.hidden && !suspended) await context.resume()
      else await context.suspend()
      if (mountedRef.current) {
        setEnabled(next)
        onEnabledChange?.(next)
      }
    } catch {
      enabledRef.current = false
      if (mountedRef.current) {
        setEnabled(false)
        onEnabledChange?.(false)
        setError('Audio is unavailable. You can keep exploring without sound.')
      }
    } finally {
      if (mountedRef.current) setPending(false)
    }
  }

  return (
    <div className="ambient-audio" hidden={hidden}>
      <button
        type="button"
        aria-label="Ambient sound"
        role="switch"
        aria-checked={enabled}
        disabled={!supported || pending}
        onClick={() => void toggle()}
      >
        <span>Sound</span>
        <span className="setting-switch-state" aria-hidden="true">
          <span>{enabled ? 'On' : 'Off'}</span>
          <span className="setting-switch-track">
            <span />
          </span>
        </span>
      </button>
      <p role="status">
        {supported ? error : 'Audio is unavailable in this browser.'}
      </p>
    </div>
  )
}
