import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import {
  CanvasTexture,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Plane,
  Ray,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { RELAY_CHANNELS, relayOnline, type RelayChannel } from '../relay'
import { useInteriorFixture } from './useInteriorFixture'
import { useReducedMotionRef } from '../useReducedMotionRef'
import {
  createRelayCableGeometry,
  matchesRelaySocket,
  RELAY_DRAG_Z,
  relayCableAnchor,
  relayPlugPosition,
  updateRelayCable,
  writeRelaySeatPosition,
  writeRelayDragPosition,
} from './relayCableGeometry'

const colors = { power: '#e5ad39', signal: '#24cfdf', sync: '#46d38b' }
type CaptureTarget = {
  setPointerCapture(id: number): void
  releasePointerCapture(id: number): void
}

function canCapture(target: unknown): target is CaptureTarget {
  return (
    typeof target === 'object' &&
    target !== null &&
    'setPointerCapture' in target &&
    typeof target.setPointerCapture === 'function' &&
    'releasePointerCapture' in target &&
    typeof target.releasePointerCapture === 'function'
  )
}

function PatchLead({
  channel,
  connected,
  active,
  available,
  nodes,
  onConnect,
}: {
  channel: RelayChannel
  connected: boolean
  active: boolean
  available: boolean
  nodes: Object3D[]
  onConnect: (channel: RelayChannel) => void
}) {
  const hit = useRef<Mesh>(null)
  const indicator = useRef<MeshBasicMaterial>(null)
  const socketHalo = useRef<Mesh>(null)
  const plugHalo = useRef<Mesh>(null)
  const plugIndicator = useRef<MeshBasicMaterial>(null)
  const reducedMotion = useReducedMotionRef()
  const interaction = useRef<{
    drag: { pointer: number; capture: CaptureTarget } | null
    pulse: number
    seating: number | null
    awaitingConnection: boolean
    hovered: boolean
    rejected: number
  }>({
    drag: null,
    pulse: 0,
    seating: null,
    awaitingConnection: false,
    hovered: false,
    rejected: 0,
  })
  const motion = useMemo(() => {
    const socket = relayPlugPosition(channel)
    const parked = relayPlugPosition(channel, true)
    const anchor = relayCableAnchor(channel)
    const geometry = createRelayCableGeometry()
    const position = parked.clone()
    updateRelayCable(geometry, anchor, position)
    return {
      socket,
      parked,
      anchor,
      geometry,
      position,
      target: parked.clone(),
      point: new Vector3(),
      gripOffset: new Vector3(),
      seatStart: new Vector3(),
      localRay: new Ray(),
      inverseWorld: new Matrix4(),
      plane: new Plane(new Vector3(0, 0, 1), -RELAY_DRAG_Z),
    }
  }, [channel])
  const cancel = useCallback(() => {
    const drag = interaction.current.drag
    interaction.current.drag = null
    interaction.current.seating = null
    interaction.current.awaitingConnection = false
    interaction.current.hovered = false
    interaction.current.rejected = 0
    if (drag) {
      try {
        drag.capture.releasePointerCapture(drag.pointer)
      } catch {
        /* Capture may already have been lost. */
      }
    }
    motion.target.copy(connected ? motion.socket : motion.parked)
  }, [connected, motion])
  useLayoutEffect(() => {
    motion.target.copy(connected ? motion.socket : motion.parked)
    if (connected) {
      interaction.current.pulse = 0.6
      interaction.current.seating = null
      interaction.current.awaitingConnection = false
    }
  }, [connected, motion])
  useEffect(() => {
    // A previous connection effect's capture cleanup may have restored its old
    // parked target; reapply the current protocol state after that cleanup.
    motion.target.copy(connected ? motion.socket : motion.parked)
    const onVisibility = () => {
      if (document.hidden) cancel()
    }
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancel()
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [active, available, connected, motion, cancel])
  useEffect(() => () => motion.geometry.dispose(), [motion])
  useFrame((_, delta) => {
    if (interaction.current.seating !== null && active && available) {
      interaction.current.seating += delta
      const seated = writeRelaySeatPosition(
        motion.position,
        motion.seatStart,
        motion.socket,
        interaction.current.seating,
        reducedMotion.current,
      )
      motion.target.copy(motion.position)
      updateRelayCable(motion.geometry, motion.anchor, motion.position)
      if (seated) {
        interaction.current.seating = null
        interaction.current.awaitingConnection = true
        onConnect(channel)
      }
    } else if (motion.position.distanceToSquared(motion.target) > 0.00000001) {
      motion.position.lerp(
        motion.target,
        reducedMotion.current
          ? 1
          : 1 - Math.exp(-delta * (interaction.current.drag ? 45 : 20)),
      )
      updateRelayCable(motion.geometry, motion.anchor, motion.position)
    }
    for (const node of nodes)
      node.position.subVectors(motion.position, motion.socket)
    hit.current?.position.copy(motion.position)
    interaction.current.pulse = Math.max(0, interaction.current.pulse - delta)
    const nearSocket =
      !!interaction.current.drag &&
      matchesRelaySocket(motion.target, motion.socket)
    const aligning = nearSocket || interaction.current.seating !== null
    const guiding = interaction.current.drag !== null
    const feedbackBlend = reducedMotion.current ? 1 : 1 - Math.exp(-delta * 18)
    if (socketHalo.current) {
      const currentScale = socketHalo.current.scale.x
      socketHalo.current.scale.setScalar(
        currentScale +
          ((aligning ? 1.18 : guiding ? 1.08 : 1) - currentScale) *
            feedbackBlend,
      )
    }
    interaction.current.rejected = Math.max(
      0,
      interaction.current.rejected - delta,
    )
    if (plugHalo.current) {
      plugHalo.current.position.copy(motion.position)
      plugHalo.current.position.z -= 0.043
      plugHalo.current.visible = active && available && !connected
    }
    if (plugIndicator.current) {
      const rejected = interaction.current.rejected > 0
      const highlighted =
        interaction.current.hovered || interaction.current.drag !== null
      plugIndicator.current.color.set(rejected ? '#ff786b' : '#c2fff0')
      const opacity = rejected ? 0.95 : highlighted ? 0.75 : 0
      plugIndicator.current.opacity +=
        (opacity - plugIndicator.current.opacity) * feedbackBlend
    }
    if (indicator.current) {
      indicator.current.color.set(
        connected ? '#67ffc1' : aligning ? '#c2fff0' : colors[channel],
      )
      const opacity = connected
        ? 0.8 + (reducedMotion.current ? 0 : interaction.current.pulse * 0.3)
        : aligning
          ? 0.9
          : guiding
            ? 0.65
            : 0.3
      indicator.current.opacity +=
        (opacity - indicator.current.opacity) * feedbackBlend
    }
  })
  const intersectPanel = (event: ThreeEvent<PointerEvent>) => {
    const panel = hit.current?.parent
    if (!panel) return false
    panel.updateWorldMatrix(true, false)
    motion.inverseWorld.copy(panel.matrixWorld).invert()
    motion.localRay.copy(event.ray).applyMatrix4(motion.inverseWorld)
    return motion.localRay.intersectPlane(motion.plane, motion.point) !== null
  }
  const move = (event: ThreeEvent<PointerEvent>) => {
    if (interaction.current.drag?.pointer !== event.pointerId) return
    event.stopPropagation()
    if (intersectPanel(event)) {
      writeRelayDragPosition(
        motion.target,
        motion.point,
        motion.gripOffset,
        motion.anchor,
      )
    }
  }
  return (
    <>
      <mesh geometry={motion.geometry} frustumCulled={false}>
        <meshStandardMaterial
          color={colors[channel]}
          roughness={0.62}
          metalness={0.15}
        />
      </mesh>
      <mesh
        ref={socketHalo}
        position={[motion.socket.x, motion.socket.y, RELAY_DRAG_Z - 0.042]}
      >
        <ringGeometry args={[0.022, 0.027, 24]} />
        <meshBasicMaterial
          ref={indicator}
          color={colors[channel]}
          transparent
          opacity={0.3}
          toneMapped={false}
          depthWrite={false}
          side={2}
        />
      </mesh>
      {active && available && !connected && (
        <mesh
          ref={hit}
          position={motion.position}
          onPointerOver={() => {
            interaction.current.hovered = true
          }}
          onPointerOut={() => {
            interaction.current.hovered = false
          }}
          onPointerDown={(event) => {
            if (
              event.button !== 0 ||
              interaction.current.drag ||
              interaction.current.seating !== null ||
              interaction.current.awaitingConnection
            )
              return
            event.stopPropagation()
            const capture = event.target
            if (!canCapture(capture) || !intersectPanel(event)) return
            motion.gripOffset.subVectors(motion.position, motion.point)
            capture.setPointerCapture(event.pointerId)
            interaction.current.drag = { pointer: event.pointerId, capture }
            interaction.current.rejected = 0
            motion.target.copy(motion.position)
            motion.target.setZ(RELAY_DRAG_Z - 0.025)
          }}
          onPointerMove={move}
          onPointerUp={(event) => {
            if (interaction.current.drag?.pointer !== event.pointerId) return
            move(event)
            const matches = matchesRelaySocket(motion.target, motion.socket)
            cancel()
            if (matches) {
              motion.seatStart.copy(motion.position)
              interaction.current.seating = 0
            } else {
              interaction.current.rejected = 0.5
            }
          }}
          onPointerCancel={cancel}
          onLostPointerCapture={() => {
            if (interaction.current.drag) cancel()
          }}
        >
          <boxGeometry args={[0.085, 0.075, 0.12]} />
          <meshBasicMaterial
            transparent
            opacity={0}
            depthWrite={false}
            colorWrite={false}
          />
        </mesh>
      )}
      <mesh ref={plugHalo} visible={false} raycast={() => null}>
        <ringGeometry args={[0.029, 0.033, 24]} />
        <meshBasicMaterial
          ref={plugIndicator}
          transparent
          opacity={0}
          toneMapped={false}
          depthWrite={false}
          side={2}
        />
      </mesh>
    </>
  )
}

function RelayStatus({ connected }: { connected: readonly RelayChannel[] }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 128
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = '#061218'
      context.fillRect(0, 0, 1024, 128)
      context.font = 'bold 38px sans-serif'
      context.fillStyle = relayOnline(connected) ? '#6ceab2' : '#f48577'
      context.fillText(
        `${relayOnline(connected) ? 'ONLINE' : 'OFFLINE'}   ·   ${connected.length} / 3 CONNECTED`,
        28,
        49,
      )
      context.fillStyle = '#294148'
      context.fillRect(28, 65, 968, 1)
      context.font = 'bold 24px sans-serif'
      RELAY_CHANNELS.forEach((channel, index) => {
        const x = 28 + index * 328
        const complete = connected.includes(channel)
        context.strokeStyle = complete ? '#6ceab2' : colors[channel]
        context.lineWidth = 3
        context.strokeRect(x, 83, 22, 22)
        if (complete) {
          context.beginPath()
          context.moveTo(x + 4, 94)
          context.lineTo(x + 9, 100)
          context.lineTo(x + 18, 87)
          context.stroke()
        }
        context.fillStyle = complete ? '#6ceab2' : '#a6bfc7'
        context.fillText(channel.toUpperCase(), x + 34, 103)
      })
    }
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
  }, [connected])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[-2.65, 1.175, 2.025]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[1.06, 0.13]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

/** Native Blender housing and plugs remain the interactive objects in inspection. */
export function RelayStation({
  connected,
  active,
  available,
  onConnect,
}: {
  connected: readonly RelayChannel[]
  active: boolean
  available: boolean
  onConnect: (channel: RelayChannel) => void
}) {
  const { model } = useInteriorFixture('/models/cruz-del-sur-relay-panel.glb')
  const plugs = useMemo(() => {
    const result: Record<RelayChannel, Object3D[]> = {
      power: [],
      signal: [],
      sync: [],
    }
    model.root.traverse((node) => {
      const channel: unknown = node.userData.relay_channel
      if (channel === 'power' || channel === 'signal' || channel === 'sync')
        result[channel].push(node)
    })
    return result
  }, [model])
  return (
    <group name="communications-relay" userData={{ interaction: 'relay' }}>
      <primitive object={model.root} dispose={null} />
      {RELAY_CHANNELS.map((channel) => (
        <PatchLead
          key={channel}
          channel={channel}
          nodes={plugs[channel]}
          connected={connected.includes(channel)}
          active={active}
          available={available}
          onConnect={onConnect}
        />
      ))}
      <RelayStatus connected={connected} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          position={[-2.65, 1.47, 2.24]}
          args={[0.715, 1.47, 0.08]}
        />
      </RigidBody>
    </group>
  )
}
