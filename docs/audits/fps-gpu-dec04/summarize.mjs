import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('.', import.meta.url))
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}
const runs = [
  ['control', 'baseline/fps-before'],
  ['packed', 'packed/fps-after'],
  ['control', 'control-repeat/fps-before'],
  ['packed', 'packed-repeat/fps-after'],
].filter(([, path]) => existsSync(directory + path + '.json'))
const result = runs.map(([variant, path]) => {
  const data = JSON.parse(readFileSync(directory + path + '.json', 'utf8'))
  return {
    variant,
    path,
    views: data.views.map((view) => {
      const trials = view.trials.map((trial) => trial.medianMs)
      const ms = median(trials)
      return { name: view.name, trials, medianMs: ms, fps: 1000 / ms }
    }),
    errors: data.errors,
  }
})
writeFileSync(
  directory + 'summary.json',
  JSON.stringify(result, null, 2) + '\n',
)
console.log(JSON.stringify(result, null, 2))
