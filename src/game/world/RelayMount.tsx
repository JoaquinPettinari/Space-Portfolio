import type { ReactNode } from 'react'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { StaticPanels } from './StaticPanels'
import { RELAY_MOUNT_OFFSET_Z, RELAY_MOUNT_RETURNS } from './relayMountLayout'

/** Built-in service cabinet: forward face, closed side returns and solid backing. */
export function RelayMount({ children }: { children: ReactNode }) {
  return (
    <group name="relay-flush-service-cabinet">
      <group position={[0, 0, RELAY_MOUNT_OFFSET_Z]}>{children}</group>
      <StaticPanels panels={RELAY_MOUNT_RETURNS} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          position={[-2.65, 1.675, 1.91]}
          args={[0.8, 1.675, 0.375]}
        />
      </RigidBody>
    </group>
  )
}
