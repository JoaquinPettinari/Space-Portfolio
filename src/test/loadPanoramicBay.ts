import { readFileSync } from 'node:fs'
import { Texture } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { PANORAMIC_BAY_ASSET } from '../game/world/passageLayout'

/** Keep the exported meshes and materials. Browser tests cover image decoding. */
export async function loadPanoramicBay() {
  const bytes = readFileSync(
    new URL('../../public' + PANORAMIC_BAY_ASSET, import.meta.url),
  )
  const loader = new GLTFLoader().register(() => ({
    name: 'PassageGeometryValidation',
    loadTexture: () => Promise.resolve(new Texture()),
  }))
  const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, '')
  scene.updateMatrixWorld(true)
  return scene
}
