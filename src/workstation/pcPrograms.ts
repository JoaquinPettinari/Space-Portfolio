export const programs = [
  {
    id: 'computer',
    name: 'My Computer',
    command: 'explorer',
    width: 574,
    height: 433,
  },
  {
    id: 'paint',
    name: 'Paint',
    command: 'mspaint',
    width: 670,
    height: 475,
  },
  { id: 'notes', name: 'Notepad', command: 'notepad', width: 510, height: 354 },
  {
    id: 'command',
    name: 'Command Terminal',
    command: 'cmd',
    width: 580,
    height: 393,
  },
  {
    id: 'signal',
    name: 'Signal Puzzle',
    command: 'signal',
    width: 560,
    height: 372,
  },
  {
    id: 'mines',
    name: 'Minesweeper',
    command: 'winmine',
    width: 348,
    height: 445,
  },
  {
    id: 'solitaire',
    name: 'Solitaire',
    command: 'sol',
    width: 650,
    height: 469,
  },
  {
    id: 'trail',
    name: 'Photon Trail',
    command: 'trail',
    width: 580,
    height: 393,
  },
  {
    id: 'pairs',
    name: 'Star Pairs',
    command: 'pairs',
    width: 580,
    height: 393,
  },
  {
    id: 'documents',
    name: 'My Documents',
    command: 'documents',
    width: 635,
    height: 446,
  },
  {
    id: 'help',
    name: 'Help and Support',
    command: 'help',
    width: 486,
    height: 361,
  },
  { id: 'run', name: 'Run...', command: 'run', width: 426, height: 203 },
] as const
export type Program = (typeof programs)[number]
export type AppId = Program['id']
export type Launch = (program: Program) => void
export const shortcuts = programs.filter(
  (app) => app.id !== 'help' && app.id !== 'run',
)
export const games = programs.filter((app) =>
  ['mines', 'solitaire', 'trail', 'pairs', 'signal'].includes(app.id),
)
export const accessories = programs.filter(
  (app) => app.id === 'notes' || app.id === 'paint' || app.id === 'command',
)
export function program(id: AppId) {
  return programs.find((app) => app.id === id)!
}
