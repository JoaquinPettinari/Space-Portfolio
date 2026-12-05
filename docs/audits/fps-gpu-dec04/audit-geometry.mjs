import fs from 'node:fs'
const buffer = fs.readFileSync('public/models/cabin-master-static.glb')
const jsonLength = buffer.readUInt32LE(12)
const json = JSON.parse(buffer.subarray(20,20+jsonLength).toString())
const binary = buffer.subarray(28+jsonLength)
const components = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
const sizes = {5121:1,5123:2,5125:4,5126:4}
function accessor(index) {
  const a=json.accessors[index], view=json.bufferViews[a.bufferView]
  const size=components[a.type]*sizes[a.componentType]
  return {a, size, stride:view.byteStride??size, offset:(view.byteOffset??0)+(a.byteOffset??0)}
}
const results=[]
for (const node of json.nodes) {
  if (!node.name?.startsWith('CABIN_MASTER_cabin_') || node.mesh===undefined) continue
  for (const p of json.meshes[node.mesh].primitives) {
    const attrs=Object.values(p.attributes).map(accessor), count=attrs[0].a.count
    const unique=new Map(), remap=new Uint32Array(count)
    for(let i=0;i<count;i++) {
      const key=attrs.map(a=>binary.subarray(a.offset+i*a.stride,a.offset+i*a.stride+a.size).toString('hex')).join('/')
      if(!unique.has(key)) unique.set(key,unique.size)
      remap[i]=unique.get(key)
    }
    const ix=accessor(p.indices), triangles=new Set()
    let duplicates=0
    const read=i=>ix.size===2?binary.readUInt16LE(ix.offset+i*ix.stride):binary.readUInt32LE(ix.offset+i*ix.stride)
    for(let i=0;i<ix.a.count;i+=3) {
      let a=remap[read(i)],b=remap[read(i+1)],c=remap[read(i+2)]
      const key=a<=b&&a<=c?`${a}/${b}/${c}`:b<=c?`${b}/${c}/${a}`:`${c}/${a}/${b}`
      if(triangles.has(key))duplicates++
      triangles.add(key)
    }
    results.push({name:node.name,vertices:count,unique:unique.size,triangles:ix.a.count/3,duplicates})
  }
}
fs.writeFileSync('docs/audits/fps-gpu-dec04/geometry.json',JSON.stringify(results,null,2))
console.log(results.sort((a,b)=>b.duplicates-a.duplicates).slice(0,12))
