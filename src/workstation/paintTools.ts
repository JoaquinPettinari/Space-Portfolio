export const paperWidth = 576
export const paperHeight = 312
export type Point = { x: number; y: number }
export type StrokeTool =
  'Pencil' | 'Brush' | 'Eraser' | 'Line' | 'Rectangle' | 'Ellipse'

export function paperPoint(
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  clientX: number,
  clientY: number,
): Point {
  return {
    x: Math.max(
      0,
      Math.min(
        paperWidth - 1,
        Math.floor(((clientX - bounds.left) * paperWidth) / bounds.width),
      ),
    ),
    y: Math.max(
      0,
      Math.min(
        paperHeight - 1,
        Math.floor(((clientY - bounds.top) * paperHeight) / bounds.height),
      ),
    ),
  }
}

// Mark pixels as they enter the queue. Each pixel is enqueued at most once.
export function floodFill(
  image: Pick<ImageData, 'width' | 'data'>,
  point: Point,
  color: string,
) {
  const { width, data } = image
  const pixels = new Uint32Array(data.buffer, data.byteOffset, data.length / 4)
  const first = point.y * width + point.x
  const target = pixels[first]
  const rgb = parseInt(color.slice(1), 16)
  const replacement = new Uint32Array(
    new Uint8Array([rgb >> 16, rgb >> 8, rgb, 255]).buffer,
  )[0]
  if (target === replacement) return false
  const queue = new Uint32Array(pixels.length)
  let count = 0
  function visit(i: number) {
    if (pixels[i] !== target) return
    pixels[i] = replacement
    queue[count++] = i
  }
  visit(first)
  for (let cursor = 0; cursor < count; cursor++) {
    const i = queue[cursor]
    if (i % width > 0) visit(i - 1)
    if (i % width < width - 1) visit(i + 1)
    if (i >= width) visit(i - width)
    if (i + width < pixels.length) visit(i + width)
  }
  return true
}

export function paintStroke(
  ctx: CanvasRenderingContext2D,
  tool: StrokeTool,
  from: Point,
  to: Point,
  color: string,
  weight: number,
  solid: boolean,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const size =
    tool === 'Eraser' ? weight * 3 : tool === 'Brush' ? weight * 2 : weight
  const align = size % 2 === 1 ? 0.5 : 0
  const x = from.x + align,
    y = from.y + align
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineWidth = size
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (tool === 'Rectangle') ctx.rect(x, y, dx, dy)
  else if (tool === 'Ellipse')
    ctx.ellipse(
      x + dx / 2,
      y + dy / 2,
      Math.abs(dx / 2),
      Math.abs(dy / 2),
      0,
      0,
      2 * Math.PI,
    )
  else if (dx === 0 && dy === 0) {
    ctx.arc(x, y, size / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  } else {
    ctx.moveTo(x, y)
    ctx.lineTo(x + dx, y + dy)
  }
  if (solid && (tool === 'Rectangle' || tool === 'Ellipse')) ctx.fill()
  ctx.stroke()
}
