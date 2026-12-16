import {
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type BufferGeometry,
  type Object3D,
  type Texture,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Merge compatible static bay surfaces, preserving every triangle and material. */
export function batchPanoramicPassage(
  source: Object3D,
  centers: readonly number[],
) {
  source.updateMatrixWorld(true)
  const root = new Group()
  root.name = 'panoramic-bay-batches'
  const materials = new Map<Material, Material>()
  const groups = new Map<Material, Map<string, BufferGeometry[]>>()
  const geometries: BufferGeometry[] = []
  let deck: MeshStandardMaterial | undefined
  for (const z of centers)
    source.traverse((object) => {
      if (!(object instanceof Mesh) || Array.isArray(object.material)) return
      let material: Material = object.material
      if (
        material instanceof MeshStandardMaterial &&
        material.name === 'Passage / Satin deck'
      ) {
        if (!deck) {
          deck = material.clone()
          deck.envMapIntensity = 0.55
        }
        material = deck
      } else if (material.name === 'Black glazing gaskets') {
        // The unlit backing is visible only between bars and in narrow seals.
        let liner = materials.get(material)
        if (!liner) {
          liner = new MeshBasicMaterial({
            name: material.name,
            color: '#10171c',
          })
          materials.set(material, liner)
        }
        material = liner
      } else if (material.transparent) {
        let local = materials.get(material)
        if (!local) {
          // The baked RGBA varies along the seals, keeping the view clear at eye level.
          local = new MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: material.opacity,
            side: material.side,
            toneMapped: false,
          })
          local.name = material.name
          local.depthWrite = false
          local.forceSinglePass = true
          materials.set(material, local)
        }
        material = local
      }
      const geometry = object.geometry.clone()
      geometry.applyMatrix4(
        new Matrix4().makeTranslation(0, 0, z).multiply(object.matrixWorld),
      )
      let byAttributes = groups.get(material)
      if (!byAttributes) {
        byAttributes = new Map()
        groups.set(material, byAttributes)
      }
      const signature = `${Boolean(geometry.index)}:${Object.keys(geometry.attributes).sort().join(',')}`
      const parts = byAttributes.get(signature) ?? []
      parts.push(geometry)
      byAttributes.set(signature, parts)
    })
  for (const [material, sets] of groups)
    for (const parts of sets.values()) {
      const geometry = mergeGeometries(parts)
      parts.forEach((part) => part.dispose())
      if (!geometry) throw new Error('Incompatible panoramic bay attributes')
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
      geometries.push(geometry)
      const mesh = new Mesh(geometry, material)
      mesh.name = 'panoramic-' + material.name
      // Write the plate depth before shading the recessed liner and hull.
      if (material === deck) mesh.renderOrder = -9
      else if (material.name === 'Black glazing gaskets') mesh.renderOrder = -8
      root.add(mesh)
    }
  return {
    root,
    setReflection(texture: Texture | null) {
      if (!deck || deck.envMap === texture) return
      deck.envMap = texture
      deck.needsUpdate = true
    },
    dispose: () => {
      deck?.dispose()
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
    },
  }
}
