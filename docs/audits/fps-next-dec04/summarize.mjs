import { readFileSync, writeFileSync } from 'node:fs'

const read = (file) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}
const frames = ['baseline/fps-before.json', 'expanded/fps-after.json'].map(
  (file) => ({
    file,
    views: read(file).views.map((view) => {
      const trials = view.trials.map((trial) => trial.medianMs)
      const ms = median(trials)
      return { name: view.name, trials, medianMs: ms, fps: 1000 / ms }
    }),
  }),
)
const profile = read('profile/before.json').views.map((view) => {
  const groups = new Map()
  const samples = view.gpu.samples
  for (const sample of samples) {
    const key = sample.name + '/' + sample.material
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(sample.ms)
  }
  return {
    view: view.name,
    draws: [...groups]
      .map(([key, times]) => ({
        key,
        samples: times.length,
        meanMs: times.reduce((a, b) => a + b, 0) / times.length,
      }))
      .sort((a, b) => b.meanMs - a.meanMs)
      .slice(0, 15),
  }
})
const result = { frames, profile }
writeFileSync(
  new URL('summary.json', import.meta.url),
  JSON.stringify(result, null, 2),
)
console.log(JSON.stringify(result, null, 2))
