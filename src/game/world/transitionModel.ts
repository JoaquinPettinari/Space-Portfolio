import { isWarmPractical, warmPractical } from './warmPracticals'
import {
  FrontSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Material,
  type Object3D,
  type Texture,
} from 'three'

export const TRANSITION_ASSET =
  '/models/cruz-del-sur-transition-relay-ready.glb'

/** Reuse the shelf textures for the soft light reflected by the displays. */
function finishShelves(material: MeshStandardMaterial) {
  const name = material.name
  if (name.includes('Personal_photograph') && material.map) {
    material.emissiveMap = material.map
    material.emissive.set('#755d48')
    material.roughness = 0.56
  } else if (
    (name.includes('Botanical_leaf') || name.includes('GALLEY_POLISH_Leaf_')) &&
    material.map
  ) {
    material.emissiveMap = material.map
    material.emissive.set('#77914b')
    material.roughness = 0.63
  } else if (
    name.includes('Medal_satin_brass') ||
    name.endsWith('Anodized_warm_edge')
  ) {
    material.emissive.set('#49280f')
    material.roughness = 0.36
  } else if (name.includes('Curated_') && material.map) {
    material.emissiveMap = material.map
    material.emissive.set('#796048')
  } else if (name.endsWith('Pale_brushed_composite')) {
    // Match the bevels to the satin graphite countertop insert.
    material.color.set('#68717a')
    material.roughness = 0.38
    material.metalness = 0.42
  } else if (name.endsWith('Powder_coated_pot')) {
    material.color.set('#635a4d')
    material.roughness = 0.48
    material.metalness = 0.45
  } else if (name.endsWith('GALLEY_DETAIL_Satin_stainless_steel')) {
    material.emissive.set('#272827')
    material.roughness = 0.32
  } else if (
    name.endsWith('Warm_amber_diffuser') ||
    name.endsWith('GALLEY_Honey_diffuser')
  ) {
    material.emissive.set('#ffad62')
    material.emissiveIntensity = 2.4
  } else if (name.endsWith('Shelf_opal_diffuser_casing')) {
    material.emissive.set('#ffa25c')
    material.emissiveIntensity = 1.5
  }
}

/** Own material instances, but retain the GLTF cache's geometry, images and UVs. */
export function prepareTransitionModel(source: Object3D) {
  const root = source.clone(true)
  const baked = new Map<MeshStandardMaterial, MeshBasicMaterial>()
  const materials = new Map<Material, MeshStandardMaterial>()
  const emission = new Map<MeshStandardMaterial, number>()
  const prepare = (sourceMaterial: Material) => {
    if (!(sourceMaterial instanceof MeshStandardMaterial)) return sourceMaterial
    let material = materials.get(sourceMaterial)
    if (!material) {
      material = new MeshStandardMaterial().copy(sourceMaterial)
      if (isWarmPractical(material)) warmPractical(material)
      if (material.name.startsWith('TRANSITION_PBR_')) finishShelves(material)
      // Older ceiling exports lack the baked light shared by the new ribs.
      if (
        !material.emissiveMap &&
        material.name.startsWith('CEILING_RUNTIME ')
      ) {
        if (material.name.endsWith('Brushed edge alloy')) {
          material.emissive.set('#3b3027')
          material.roughness = 0.42
        } else if (material.name.endsWith('Satin charcoal titanium')) {
          material.emissive.set('#1b2027')
          material.roughness = 0.48
        } else if (material.name.endsWith('Warm grey recessed alloy')) {
          material.emissive.set('#292420')
        }
      }
      if (!material.transparent && material.name.includes('_TRANSITION_'))
        material.side = FrontSide
      material.envMapIntensity = 0.45
      if (material.transparent) material.depthWrite = false
      materials.set(sourceMaterial, material)
      emission.set(material, material.emissiveIntensity)
    }
    return material
  }
  root.traverse((node) => {
    if (node instanceof Mesh) {
      // Draw baked surfaces after depth proxies. Trim retains live reflections.
      if (
        node.material instanceof MeshStandardMaterial &&
        (node.material.name === 'Deck / Brushed blue steel' ||
          node.material.name === 'Furniture / Baked graphite' ||
          node.material.name === 'Bridge / Instrument lighting' ||
          node.material.name.startsWith('CEILING_RUNTIME BAKED / ')) &&
        node.material.emissiveMap
      ) {
        let finish = baked.get(node.material)
        if (!finish) {
          finish = new MeshBasicMaterial({
            name: node.material.name,
            map: node.material.emissiveMap,
          })
          baked.set(node.material, finish)
        }
        if (
          finish.name === 'Furniture / Baked graphite' ||
          finish.name === 'Bridge / Instrument lighting'
        )
          node.raycast = () => {}
        node.material = finish
        node.renderOrder = -9
        return
      }
      node.material = Array.isArray(node.material)
        ? node.material.map(prepare)
        : prepare(node.material)
    }
  })
  return {
    root,
    setReflection(texture: Texture | null) {
      materials.forEach((material) => {
        material.envMap = texture
        material.needsUpdate = true
      })
    },
    setPower(power: number) {
      baked.forEach((material, source) =>
        material.color.setScalar(source.emissiveIntensity * power),
      )
      emission.forEach((intensity, material) => {
        material.emissiveIntensity = intensity * power
        material.envMapIntensity = 0.45 * power
      })
    },
    dispose() {
      baked.forEach((material) => material.dispose())
      materials.forEach((material) => material.dispose())
    },
  }
}
