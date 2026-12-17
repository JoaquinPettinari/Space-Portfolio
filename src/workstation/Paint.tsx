import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowLeftRight,
  Brush,
  Circle,
  Eraser,
  File,
  FolderOpen,
  Download,
  PaintBucket,
  Pencil,
  Pipette,
  RectangleHorizontal,
  Redo2,
  Save,
  Slash,
  Undo2,
} from 'lucide-react'
import {
  floodFill,
  paintStroke,
  paperWidth,
  paperHeight,
  paperPoint,
  type Point,
  type StrokeTool,
} from './paintTools'
import { readHistory, writeHistory, appendFrame } from './paintHistory'
import { usePcDisk, usePcState } from './usePcState'
import './Paint.css'

const tools = [
  ['Pencil', Pencil, '#ffcb38'],
  ['Brush', Brush, '#a65b25'],
  ['Eraser', Eraser, '#ffabc0'],
  ['Fill', PaintBucket, '#49a9ff'],
  ['Pick color', Pipette, '#9adeef'],
  ['Line', Slash, 'none'],
  ['Rectangle', RectangleHorizontal, 'none'],
  ['Ellipse', Circle, 'none'],
] as const
type Tool = (typeof tools)[number][0]
const colors = [
  '#000000',
  '#808080',
  '#800000',
  '#808000',
  '#008000',
  '#008080',
  '#000080',
  '#800080',
  '#807641',
  '#004040',
  '#0080ff',
  '#004080',
  '#4000ff',
  '#804000',
  '#ffffff',
  '#c0c0c0',
  '#ff0000',
  '#ffff00',
  '#00ff00',
  '#00ffff',
  '#0000ff',
  '#ff00ff',
  '#ffff80',
  '#00ff80',
  '#80ffff',
  '#8080ff',
  '#ff80c0',
  '#ff8040',
]
type Stroke = {
  id: number
  tool: StrokeTool
  from: Point
  before: ImageData
  color: string
}
const snapshot = (ctx: CanvasRenderingContext2D) =>
  ctx.getImageData(0, 0, paperWidth, paperHeight)
function clearPaper(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, paperWidth, paperHeight)
}

type Drawing = { id: string; name: string; pixels: ImageData }
type SaveDrawing = (name: string, pixels: ImageData) => Promise<string>
type PaintProps = {
  openDrawing?: Drawing
  onSaveDrawing?: SaveDrawing
  onOpenDocuments?: () => void
}
const isTool = (value: unknown): value is Tool =>
  tools.some(([name]) => name === value)
const isWeight = (value: unknown): value is number =>
  typeof value === 'number' && [1, 3, 5, 8].includes(value)
const isColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

function SaveDialog({
  name,
  save,
  close,
}: {
  name: string
  save: (name: string) => Promise<void>
  close: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  useLayoutEffect(() => {
    input.current?.select()
  }, [])
  return (
    <div className="xp-save-layer">
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Save As"
        className="xp-save"
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Escape') {
            e.preventDefault()
            if (!pending) close()
          }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')
            e.preventDefault()
          if (e.key === 'Tab') {
            const controls = e.currentTarget.querySelectorAll<HTMLElement>(
              'input,button:enabled',
            )
            const first = controls[0],
              last = controls[controls.length - 1]
            if (e.shiftKey && e.target === first) {
              e.preventDefault()
              last.focus()
            } else if (!e.shiftKey && e.target === last) {
              e.preventDefault()
              first.focus()
            }
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault()
          if (pending || !input.current) return
          setPending(true)
          setError('')
          try {
            await save(input.current.value)
          } catch (reason) {
            setPending(false)
            setError(
              reason instanceof Error
                ? reason.message
                : 'Could not save this drawing.',
            )
            input.current?.focus()
          }
        }}
      >
        <strong>Save As</strong>
        <div>
          <FolderOpen size={24} fill="#ffdc6d" color="#976119" />
          My Documents
        </div>
        <label>
          File name
          <input
            ref={input}
            readOnly={pending}
            autoComplete="off"
            defaultValue={name.replace(/\.png$/i, '')}
            required
          />
        </label>
        {error && <span role="alert">{error}</span>}
        <div>
          <button type="submit" disabled={pending}>
            {pending ? 'Saving…' : 'Save'}
          </button>
          <button type="button" disabled={pending} onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
export function Paint({
  openDrawing,
  onSaveDrawing,
  onOpenDocuments,
}: PaintProps = {}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const stroke = useRef<Stroke | null>(null)
  const coordinates = useRef<HTMLSpanElement>(null)
  const disk = usePcDisk()
  const [history, setHistory] = useState(() => readHistory(disk))
  const written = useRef(history)
  const displayed = useRef<ImageData | null | undefined>(undefined)
  const [opened, setOpened] = useState<Drawing>()
  const [saving, setSaving] = useState(false)
  const [tool, setTool] = usePcState<Tool>('paint.tool', 'Pencil', isTool)
  const [weight, setWeight] = usePcState<number>('paint.weight', 3, isWeight)
  const [solid, setSolid] = usePcState<boolean>(
    'paint.solid',
    false,
    (v): v is boolean => typeof v === 'boolean',
  )
  const [primary, setPrimary] = usePcState<string>(
    'paint.foreground',
    '#000000',
    isColor,
  )
  const [secondary, setSecondary] = usePcState<string>(
    'paint.background',
    '#ffffff',
    isColor,
  )
  const current = history.frames[history.cursor]
  if (openDrawing && opened !== openDrawing) {
    setOpened(openDrawing)
    setSaving(false)
    setHistory(appendFrame(history, openDrawing.pixels, openDrawing.name))
  }
  useLayoutEffect(() => {
    writeHistory(disk, written.current, history)
    written.current = history
  }, [history, disk])
  useLayoutEffect(() => {
    // Activity reconnects effects. Restore only when the visible frame changes.
    const ctx = canvas.current?.getContext('2d', {
      alpha: false,
      willReadFrequently: true,
    })
    if (!ctx) return
    if (ctx !== ctxRef.current || displayed.current !== current.pixels) {
      ctxRef.current = ctx
      if (current.pixels) ctx.putImageData(current.pixels, 0, 0)
      else clearPaper(ctx)
      displayed.current = current.pixels
    }
    return () => {
      if (stroke.current) ctx.putImageData(stroke.current.before, 0, 0)
      stroke.current = null
    }
  }, [current.pixels])
  function remember(pixels: ImageData) {
    displayed.current = pixels
    setHistory(appendFrame(history, pixels))
  }
  function travel(redo: boolean) {
    const cursor = history.cursor + (redo ? 1 : -1)
    if (stroke.current || !history.frames[cursor]) return
    setHistory({ ...history, cursor })
    canvas.current?.focus({ preventScroll: true })
  }
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (!saving && restoreFocus.current) {
      restoreFocus.current = false
      canvas.current?.focus({ preventScroll: true })
    }
  }, [saving])
  function closeSave() {
    restoreFocus.current = true
    setSaving(false)
  }
  async function save(name: string) {
    const ctx = ctxRef.current
    if (!ctx || !onSaveDrawing) throw new Error('Paint is unavailable.')
    const saved = await onSaveDrawing(name, current.pixels ?? snapshot(ctx))
    setHistory((prev) => {
      if (prev.frames[prev.cursor] !== current) return prev
      const frames = [...prev.frames]
      frames[prev.cursor] = { ...current, name: saved }
      return { ...prev, frames }
    })
    closeSave()
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    return paperPoint(
      e.currentTarget.getBoundingClientRect(),
      e.clientX,
      e.clientY,
    )
  }
  function begin(e: PointerEvent<HTMLCanvasElement>) {
    const ctx = ctxRef.current
    if (!ctx || stroke.current || (e.button !== 0 && e.button !== 2)) return
    e.currentTarget.focus({ preventScroll: true })
    const from = point(e)
    const color = e.button === 2 ? secondary : primary
    if (tool === 'Pick color') {
      const [r, g, b] = ctx.getImageData(from.x, from.y, 1, 1).data
      const hex =
        '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')
      if (e.button === 2) setSecondary(hex)
      else setPrimary(hex)
      setTool('Pencil')
      return
    }
    if (tool === 'Fill') {
      const image = snapshot(ctx)
      if (floodFill(image, from, color)) {
        ctx.putImageData(image, 0, 0)
        remember(image)
      }
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = {
      id: e.pointerId,
      tool,
      from,
      before: current.pixels ?? snapshot(ctx),
      color: tool === 'Eraser' ? secondary : color,
    }
    draw(e)
  }
  function draw(e: PointerEvent<HTMLCanvasElement>) {
    const to = point(e)
    if (coordinates.current)
      coordinates.current.textContent = to.x + ', ' + to.y
    const action = stroke.current,
      ctx = ctxRef.current
    if (!ctx || !action || e.pointerId !== action.id) return
    const preview =
      action.tool === 'Line' ||
      action.tool === 'Rectangle' ||
      action.tool === 'Ellipse'
    if (preview) ctx.putImageData(action.before, 0, 0)
    paintStroke(ctx, action.tool, action.from, to, action.color, weight, solid)
    if (!preview) action.from = to
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const action = stroke.current
    if (!action || action.id !== e.pointerId) return
    if (e.type === 'pointerup') {
      draw(e)
      if (ctxRef.current) remember(snapshot(ctxRef.current))
    } else ctxRef.current?.putImageData(action.before, 0, 0)
    stroke.current = null
  }
  function download() {
    const link = document.createElement('a')
    if (!canvas.current) return
    link.href = canvas.current.toDataURL('image/png')
    link.download = 'cruz-del-sur-paint.png'
    link.click()
  }
  return (
    <div
      className="xp-paint"
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!e.ctrlKey && !e.metaKey) return
        const key = e.key.toLowerCase()
        if (!['z', 'y', 's'].includes(key)) return
        e.preventDefault()
        if (key === 's') {
          if (onSaveDrawing) setSaving(true)
          else download()
        } else travel(key === 'y' || e.shiftKey)
      }}
    >
      <div className="xp-paint-actions" inert={saving}>
        <button
          type="button"
          title="Clear canvas"
          onClick={() => {
            const ctx = ctxRef.current
            if (!ctx || stroke.current) return
            clearPaper(ctx)
            remember(snapshot(ctx))
          }}
        >
          <File size={17} fill="white" color="#45617f" />
          Clear
        </button>
        {onOpenDocuments && (
          <button
            type="button"
            title="Open My Documents"
            onClick={onOpenDocuments}
          >
            <FolderOpen size={17} fill="#ffdc6d" color="#976119" />
            Open
          </button>
        )}
        {onSaveDrawing && (
          <button
            type="button"
            title="Save to My Documents (Ctrl+S)"
            onClick={() => setSaving(true)}
          >
            <Save size={17} fill="#b1cbff" color="#143d84" />
            Save
          </button>
        )}
        <button type="button" title="Download PNG" onClick={download}>
          <Download size={17} color="#143d84" />
          Save PNG
        </button>
        <button
          type="button"
          title="Undo (Ctrl+Z)"
          disabled={history.cursor === 0}
          onClick={() => travel(false)}
        >
          <Undo2 size={18} color="#0755b5" />
          Undo
        </button>
        <button
          type="button"
          title="Redo (Ctrl+Y)"
          disabled={history.cursor === history.frames.length - 1}
          onClick={() => travel(true)}
        >
          <Redo2 size={18} color="#0755b5" />
          Redo
        </button>
        <span title={current.name}>{current.name}</span>
      </div>
      {saving && (
        <SaveDialog name={current.name} save={save} close={closeSave} />
      )}
      <div className="xp-paint-tools" inert={saving}>
        <div role="group" aria-label="Drawing tools">
          {tools.map(([name, Icon, fill]) => (
            <button
              type="button"
              key={name}
              aria-label={name}
              title={name}
              aria-pressed={tool === name}
              onClick={() => setTool(name)}
            >
              <Icon size={21} fill={fill} strokeWidth={1.8} />
            </button>
          ))}
        </div>
        <div role="group" aria-label="Stroke width" className="xp-paint-width">
          {[1, 3, 5, 8].map((n) => (
            <button
              type="button"
              key={n}
              title={n + ' px'}
              aria-label={n + ' px'}
              aria-pressed={weight === n}
              onClick={() => setWeight(n)}
            >
              <span style={{ height: n }} />
            </button>
          ))}
        </div>
        {(tool === 'Rectangle' || tool === 'Ellipse') && (
          <label>
            <input
              type="checkbox"
              checked={solid}
              onChange={(e) => setSolid(e.target.checked)}
            />
            Solid
          </label>
        )}
      </div>
      <div className="xp-paint-stage" inert={saving}>
        <canvas
          ref={canvas}
          width={paperWidth}
          height={paperHeight}
          tabIndex={0}
          aria-label="Drawing canvas"
          onPointerDown={begin}
          onPointerMove={draw}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        />
      </div>
      <div className="xp-paint-colors" inert={saving}>
        <button
          type="button"
          className="xp-paint-swap"
          title="Swap colors"
          aria-label="Swap colors"
          onClick={() => {
            setPrimary(secondary)
            setSecondary(primary)
          }}
        >
          <span style={{ backgroundColor: secondary }} />
          <span style={{ backgroundColor: primary }} />
          <ArrowLeftRight size={14} />
        </button>
        <div className="xp-paint-swatches" role="group" aria-label="Colors">
          {colors.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={'Color ' + hex}
              aria-pressed={primary === hex}
              title={hex}
              style={{ backgroundColor: hex }}
              onClick={() => setPrimary(hex)}
              onContextMenu={() => setSecondary(hex)}
            />
          ))}
        </div>
        <span>
          Left · foreground
          <br />
          Right · background
        </span>
      </div>
      <div className="xp-paint-status">
        <span>{tool}</span>
        <span ref={coordinates}>0, 0</span>
        <span>
          {paperWidth} × {paperHeight} px
        </span>
      </div>
    </div>
  )
}
