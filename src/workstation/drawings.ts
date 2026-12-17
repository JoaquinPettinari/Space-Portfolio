import { useState } from 'react'
import { paperWidth, paperHeight } from './paintTools'
import { isText, usePcDisk, usePcState } from './usePcState'

export type Picture = { name: string; png: string; saved: number }
const filePrefix = 'file.'
function isPicture(value: unknown): value is Picture {
  return (
    !!value &&
    typeof value === 'object' &&
    'name' in value &&
    isText(value.name) &&
    'saved' in value &&
    typeof value.saved === 'number' &&
    Number.isFinite(value.saved) &&
    'png' in value &&
    isText(value.png) &&
    /^data:image\/png;base64,[\w+/]+=*$/.test(value.png)
  )
}
export function pictureName(input: string, pictures: Picture[]) {
  const stem = input
    .trim()
    .replace(/\.png$/i, '')
    .trim()
  if (!stem || /^[.]+$/.test(stem) || /[<>:"/\\|?*]/.test(stem))
    throw new Error('Choose a file name without < > : " / \\ | ? *.')
  if (stem.length > 100) throw new Error('Use up to 100 characters.')
  const used = new Set(pictures.map((file) => file.name.toLowerCase()))
  let name = stem + '.png'
  for (let n = 2; used.has(name.toLowerCase()); n++)
    name = stem + ' (' + n + ').png'
  return name
}
function paper() {
  const canvas = document.createElement('canvas')
  canvas.width = paperWidth
  canvas.height = paperHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Paint is unavailable.')
  return ctx
}
export async function readPicture(file: Picture) {
  const image = new Image()
  image.src = file.png
  await image.decode()
  if (image.naturalWidth !== paperWidth || image.naturalHeight !== paperHeight)
    throw new Error('Unexpected picture size.')
  const ctx = paper()
  ctx.drawImage(image, 0, 0)
  return {
    id: file.name,
    name: file.name,
    pixels: ctx.getImageData(0, 0, paperWidth, paperHeight),
  }
}
export function useDrawings() {
  const disk = usePcDisk()
  const [files, setFiles] = useState(() =>
    (disk?.list(filePrefix) ?? [])
      .filter(isPicture)
      .sort((a, b) => b.saved - a.saved),
  )
  const [selection, select] = usePcState('desktop.selection', '', isText)
  const [background, setBackground] = usePcState(
    'desktop.wallpaper',
    '',
    isText,
  )
  const wallpaper = files.find((file) => file.name === background)
  const current = files.find((file) => file.name === selection) ?? files[0]
  async function save(input: string, pixels: ImageData) {
    const name = pictureName(input, files)
    const ctx = paper()
    ctx.putImageData(pixels, 0, 0)
    const png = ctx.canvas.toDataURL('image/png')
    if (!png.startsWith('data:image/png;base64,'))
      throw new Error('Could not encode this drawing.')
    const file = { name, png, saved: Date.now() }
    await disk?.saveFile(filePrefix + name, file)
    setFiles((prev) => [file, ...prev])
    select(name)
    return name
  }
  function remove(file: Picture) {
    disk?.remove(filePrefix + file.name)
    setFiles((prev) => prev.filter((p) => p !== file))
    if (wallpaper === file) setBackground('')
    select('')
  }
  return { files, save, current, select, wallpaper, setBackground, remove }
}
