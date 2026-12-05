/** Retire only old port jamb solids inside the relay's replacement wall. */
import { writeFileSync } from 'node:fs'
import { prepareStaticAsset } from './prepare-transition-runtime.ts'

const clearance = {
  min: [-3.4, -0.1, 1.7] as const,
  max: [-2.9, 3.4, 2.2] as const,
}
const report = await prepareStaticAsset(
  'cruz-del-sur-clean-bridge-transition-ready',
  'cruz-del-sur-clean-bridge-relay-ready',
  [clearance],
  (mesh) => mesh.name.startsWith('REFINED_bridge_static_'),
  true,
)
writeFileSync(
  new URL(
    '../../docs/assets/relay-panel/bridge-clearance.json',
    import.meta.url,
  ),
  JSON.stringify({ clearance, wholeComponentsOnly: true, ...report }, null, 2) +
    '\n',
)
console.log(report)
