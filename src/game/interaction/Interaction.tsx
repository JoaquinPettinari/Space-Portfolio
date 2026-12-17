import { isRadioAction, type RadioAction } from '../radioControls'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useLayoutEffect,
  type RefObject,
} from 'react'
import type { TouchInput } from '../player/touchInput'
import { useFrame, useThree } from '@react-three/fiber'
import { Raycaster, Vector2, type Intersection } from 'three'
import {
  INTERACTION_DISTANCE,
  interactionMode,
  isStationTarget,
  type StationMode,
  type StationTarget,
} from './station'

export function Interaction({
  touchInput,
  active,
  relayEnabled,
  mode,
  onTarget,
  onMode,
  onDossier,
  onLighting,
  onCoffee,
  onBulkhead,
  onDocking,
  onRadio,
}: {
  touchInput?: RefObject<TouchInput>
  active: boolean
  relayEnabled: boolean
  mode: StationMode
  onTarget: (target: StationTarget) => void
  onMode: (mode: StationMode) => void
  onDossier: () => void
  onLighting?: () => void
  onCoffee: () => void
  onRadio: (action: RadioAction) => void
  onDocking?: () => void
  onBulkhead: () => void
}) {
  const { camera, scene } = useThree()
  const target = useRef<StationTarget>(null)
  const ray = useRef(new Raycaster())
  const center = useRef(new Vector2())
  const intersections = useRef<Intersection[]>([])

  useFrame(() => {
    let next: StationTarget = null
    if (active && mode === 'walking') {
      ray.current.far = INTERACTION_DISTANCE
      camera.updateMatrixWorld()
      ray.current.setFromCamera(center.current, camera)
      // The nearest surface wins, so furniture blocks interaction through it.
      intersections.current.length = 0
      ray.current.intersectObjects(scene.children, true, intersections.current)
      const hit = intersections.current[0]
      let object = hit?.object
      while (object && !object.userData.interaction && object.parent)
        object = object.parent
      const kind: unknown = object?.userData.interaction
      if (
        hit &&
        hit.distance <= INTERACTION_DISTANCE &&
        isStationTarget(kind) &&
        (kind !== 'relay' || relayEnabled)
      ) {
        next = kind
      }
    }
    if (next !== target.current) {
      target.current = next
      onTarget(next)
    }
  })

  function interact() {
    const hit = target.current
    // Availability can change between a raycast and the next tap or key press.
    if (
      !active ||
      mode !== 'walking' ||
      !hit ||
      (hit === 'relay' && !relayEnabled)
    )
      return false
    if (isRadioAction(hit)) onRadio(hit)
    else if (hit === 'docking') onDocking?.()
    else if (hit === 'bulkhead') onBulkhead()
    else if (hit === 'coffee') onCoffee()
    else if (hit === 'lighting') onLighting?.()
    else if (hit === 'dossier') onDossier()
    else {
      const next = interactionMode(mode, hit)
      if (next === mode) return false
      onMode(next)
    }
    return true
  }
  useLayoutEffect(() => {
    const input = touchInput?.current
    if (!input) return
    input.bindInteraction(interact)
    return () => {
      input.bindInteraction(null)
    }
  })
  const key = useEffectEvent((event: KeyboardEvent) => {
    if (event.code === 'KeyE' && !event.repeat && interact())
      event.preventDefault()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => key(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
  return null
}
