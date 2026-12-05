import type { WebGLRenderer } from 'three'

type TimerExtension = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
export type GpuSample = {
  at: number
  name: string
  material: string
  ms: number
  /** Conservative query: false proves the draw produced no depth-passing samples. */
  visibleSamples?: boolean
}

/** Development-only passive timing. Never waits for the GPU or changes the scene. */
export function observeGpu(renderer: WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const extension = gl.getExtension(
    'EXT_disjoint_timer_query_webgl2',
  ) as TimerExtension | null
  const samples: GpuSample[] = []
  const pending: {
    query: WebGLQuery
    visibility: WebGLQuery | null
    at: number
    name: string
    material: string
  }[] = []
  const render = renderer.render
  const draw = renderer.renderBufferDirect
  let frame = 0
  let drawTiming = false
  let discarded = 0
  function poll() {
    const disjoint = gl.getParameter(extension!.GPU_DISJOINT_EXT) as boolean
    for (let i = pending.length - 1; i >= 0; i--) {
      const item = pending[i]
      if (
        !disjoint &&
        (!gl.getQueryParameter(item.query, gl.QUERY_RESULT_AVAILABLE) ||
          (item.visibility &&
            !gl.getQueryParameter(item.visibility, gl.QUERY_RESULT_AVAILABLE)))
      )
        continue
      if (disjoint) discarded++
      else
        samples.push({
          at: item.at,
          name: item.name,
          material: item.material,
          ms: Number(gl.getQueryParameter(item.query, gl.QUERY_RESULT)) / 1e6,
          visibleSamples: item.visibility
            ? Boolean(gl.getQueryParameter(item.visibility, gl.QUERY_RESULT))
            : undefined,
        })
      gl.deleteQuery(item.query)
      if (item.visibility) gl.deleteQuery(item.visibility)
      pending.splice(i, 1)
    }
    // Keep a complete audit window even at ~400 draws/frame. The old 4k ring
    // evicted frame timings before three measurement trials could finish.
    if (samples.length > 16000) samples.splice(0, samples.length - 16000)
  }
  function timed(name: string, material: string, action: () => void) {
    const query = pending.length < 512 ? gl.createQuery() : null
    if (!query) {
      action()
      return
    }
    gl.beginQuery(extension!.TIME_ELAPSED_EXT, query)
    const visibility = name === 'FRAME' ? null : gl.createQuery()
    if (visibility)
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, visibility)
    try {
      action()
    } finally {
      gl.endQuery(extension!.TIME_ELAPSED_EXT)
      if (visibility) gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
      pending.push({ query, visibility, at: performance.now(), name, material })
    }
  }
  if (extension) {
    renderer.render = function (scene, camera) {
      poll()
      frame++
      drawTiming = frame % 20 === 0
      try {
        if (frame % 20 === 10)
          timed('FRAME', '', () => render.call(this, scene, camera))
        else render.call(this, scene, camera)
      } finally {
        drawTiming = false
      }
    }
    renderer.renderBufferDirect = function (...args) {
      if (!drawTiming) return draw.apply(this, args)
      const object = args[4]
      const name = [
        object.parent?.parent?.name,
        object.parent?.name,
        object.name,
      ]
        .filter(Boolean)
        .join('/')
      timed(name || object.type, args[3].name || args[3].type, () =>
        draw.apply(this, args),
      )
    }
  }
  return {
    snapshot: () => ({
      supported: !!extension,
      discarded,
      samples: samples.map((sample) => ({ ...sample })),
    }),
    dispose: () => {
      if (extension) {
        renderer.render = render
        renderer.renderBufferDirect = draw
      }
      pending.forEach(({ query, visibility }) => {
        gl.deleteQuery(query)
        if (visibility) gl.deleteQuery(visibility)
      })
      pending.length = 0
    },
  }
}
