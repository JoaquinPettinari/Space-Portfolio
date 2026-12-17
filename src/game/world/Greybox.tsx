import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { SpaceExterior } from './SpaceExterior'
import { RefinedInteriorDetails } from './RefinedInteriorDetails'
import { TacticalSurface } from './TacticalSurface'
import { PlayerShipHull } from './PlayerShipHull'
import { BRIDGE_OFFSET_Z, TRANSITION_CENTER } from './bridgePlacement'
import { ShipHull } from './ShipHull'
import { BridgeFloor } from './BridgeFloor'
import { CabinLighting } from './CabinLighting'
import { Galley } from './Galley'
import { PortDisplay } from './PortDisplay'
import { RelayStation } from './RelayStation'
import { RelayMount } from './RelayMount'
import type { RelayChannel } from '../relay'
import { EntryAirlock } from './EntryAirlock'
import { ArrivalSurfaceEnvironment } from './ArrivalSurfaceEnvironment'
import { PanoramicPassage } from './PanoramicPassage'
import { TransitionShelves } from './TransitionShelves'
import { TABLE_POSITION } from '../interaction/station'
import { Bulkhead } from './SlidingBulkhead'
import type { BulkheadPhase } from './bulkhead'

type PanelProps = {
  position: [number, number, number]
  size: [number, number, number]
  color?: string
  light?: boolean
}

function Panel({
  position,
  size,
  color = '#182d42',
  light = false,
}: PanelProps) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        metalness={light ? 0 : 0.55}
        roughness={0.48}
        emissive={light ? color : '#000000'}
        emissiveIntensity={light ? 1.6 : 0}
      />
    </mesh>
  )
}

function CentralTable() {
  return (
    <group name="tactical-table" userData={{ interaction: 'tactical' }}>
      <RigidBody
        type="fixed"
        colliders={false}
        position={[...TABLE_POSITION]}
        friction={0}
      >
        <CuboidCollider args={[1.05, 0.52, 1.35]} position={[0, 0.52, 0]} />
        {/* Base and open bezel are Blender meshes; keep the live display here. */}
        <Panel
          position={[0, 1.045, 0]}
          size={[1.8, 0.015, 2.4]}
          color="#102638"
        />
        <Panel
          position={[0, 1.055, 0]}
          size={[1.35, 0.012, 1.8]}
          color="#12465c"
        />
        {[-0.88, 0.88].map((x) => (
          <Panel
            key={x}
            position={[x, 1.055, 0]}
            size={[0.025, 0.018, 2.35]}
            color="#54cce7"
            light
          />
        ))}
        <TacticalSurface />
      </RigidBody>
    </group>
  )
}

export function Greybox({
  bridgeVisible,
  relayConnected,
  relayActive,
  relayAvailable,
  onRelayConnect,
  emergency = true,
  prepareInterior = true,
  exteriorPaused,
  bulkheadPhase,
  onBulkheadPhaseChange,
}: {
  bridgeVisible: boolean
  relayConnected: readonly RelayChannel[]
  relayActive: boolean
  relayAvailable: boolean
  onRelayConnect: (channel: RelayChannel) => void
  emergency?: boolean
  prepareInterior?: boolean
  exteriorPaused: boolean
  bulkheadPhase: BulkheadPhase
  onBulkheadPhaseChange: (phase: BulkheadPhase) => void
}) {
  return (
    <ArrivalSurfaceEnvironment emergency={emergency} active={prepareInterior}>
      <group>
        <SpaceExterior paused={exteriorPaused} />
        <PlayerShipHull />
        <Galley />
        <PortDisplay />
        <group visible={bridgeVisible}>
          <RefinedInteriorDetails />
          <CentralTable />
          <PanoramicPassage />
          <RelayMount>
            <RelayStation
              connected={relayConnected}
              active={relayActive}
              available={relayAvailable}
              onConnect={onRelayConnect}
            />
          </RelayMount>
        </group>
        <group position={[0, 0, BRIDGE_OFFSET_Z]}>
          <CabinLighting emergency={emergency} />
        </group>
        {/* Colisiones sencillas e independientes del vidrio y sus marcos. */}
        <RigidBody
          type="fixed"
          colliders={false}
          friction={0}
          position={[0, 0, BRIDGE_OFFSET_Z]}
        >
          <group visible={bridgeVisible}>
            <BridgeFloor />
            <ShipHull />
          </group>
          {[-3.07, 3.07].map((x) => (
            <CuboidCollider
              key={x}
              args={[1.73, 1.65, 0.15]}
              position={[x, 1.65, 5.1]}
            />
          ))}
          <CuboidCollider args={[1.34, 0.39, 0.15]} position={[0, 2.91, 5.1]} />
        </RigidBody>
        <EntryAirlock emergency={emergency} phase={bulkheadPhase} />
        <TransitionShelves visible={bridgeVisible} />
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            position={[0, -0.1, TRANSITION_CENTER - 0.075]}
            args={[1.5, 0.1, 1.575]}
          />
        </RigidBody>
        <Bulkhead
          phase={bulkheadPhase}
          powered={!emergency}
          onPhaseChange={onBulkheadPhaseChange}
        />
      </group>
    </ArrivalSurfaceEnvironment>
  )
}
