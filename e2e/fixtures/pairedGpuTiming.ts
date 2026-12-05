import type { Camera, Scene, WebGLRenderer } from 'three'

type TimerExtension = {
  TIME_ELAPSED_EXT: number
  GPU_DISJOINT_EXT: number
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Paired GPU elapsed times, not presentation FPS. The caller owns a fixed
 * scene/camera and must suspend any other rendering while this runs. */
export async function measurePairedGpu(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  setCandidate: (enabled: boolean) => void,
) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const extension = gl.getExtension(
    'EXT_disjoint_timer_query_webgl2',
  ) as TimerExtension | null
  if (!extension) throw new Error('GPU elapsed-time queries are unavailable')
  const deadline = performance.now() + 120_000
  const queries = new Set<WebGLQuery>()
  let activeQuery = false
  const samples: { pair: number; enabled: boolean; ms: number }[] = []

  const check = () => {
    if (performance.now() >= deadline)
      throw new Error('Paired GPU timing exceeded its 120 second budget')
    if (gl.isContextLost())
      throw new Error('WebGL context lost during GPU timing')
    if (gl.getParameter(extension.GPU_DISJOINT_EXT))
      throw new Error('Disjoint GPU clock: discard this paired measurement')
  }
  const nextFrame = (until = deadline) =>
    new Promise<void>((resolve, reject) => {
      const remaining = Math.min(until, deadline) - performance.now()
      if (remaining <= 0) {
        reject(new Error('GPU timing wait exceeded its deadline'))
        return
      }
      // rAF can stop when a tab becomes hidden. A wall-clock timer still releases
      // this fixture rather than leaving a pending query indefinitely.
      const frame = requestAnimationFrame(() => {
        clearTimeout(timer)
        resolve()
      })
      const timer = setTimeout(() => {
        cancelAnimationFrame(frame)
        reject(new Error('GPU timing wait exceeded its deadline'))
      }, remaining)
    })

  try {
    check()
    for (let pair = 0; pair < 12; pair++) {
      const order = pair % 2 === 0 ? [false, true] : [true, false]
      for (const enabled of order) {
        check()
        setCandidate(enabled)
        for (let warmup = 0; warmup < 3; warmup++) {
          await nextFrame()
          check()
          renderer.render(scene, camera)
        }
        const query = gl.createQuery()
        if (!query) throw new Error('Unable to allocate GPU timer query')
        queries.add(query)
        check()
        if (gl.getQuery(extension.TIME_ELAPSED_EXT, gl.CURRENT_QUERY))
          throw new Error('Another GPU elapsed-time query is already active')
        gl.beginQuery(extension.TIME_ELAPSED_EXT, query)
        activeQuery = true
        try {
          renderer.render(scene, camera)
        } finally {
          gl.endQuery(extension.TIME_ELAPSED_EXT)
          activeQuery = false
        }
        const queryDeadline = performance.now() + 5000
        while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
          await nextFrame(queryDeadline)
          check()
          if (performance.now() >= queryDeadline)
            throw new Error('GPU query did not finish within five seconds')
        }
        check()
        const ms = Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6
        if (!Number.isFinite(ms) || ms < 0)
          throw new Error('Invalid GPU elapsed-time result')
        samples.push({ pair, enabled, ms })
        gl.deleteQuery(query)
        queries.delete(query)
      }
    }
    return {
      samples,
      baselineMedianMs: median(
        samples.filter((sample) => !sample.enabled).map((sample) => sample.ms),
      ),
      candidateMedianMs: median(
        samples.filter((sample) => sample.enabled).map((sample) => sample.ms),
      ),
    }
  } finally {
    if (activeQuery && !gl.isContextLost())
      gl.endQuery(extension.TIME_ELAPSED_EXT)
    queries.forEach((query) => gl.deleteQuery(query))
    // Always return the caller to its baseline, including failed measurements.
    setCandidate(false)
  }
}
