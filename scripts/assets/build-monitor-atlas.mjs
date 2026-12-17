// Offline only. Run with node scripts/assets/build-monitor-atlas.mjs.
// The 32 px rim maps to the four bevels in createConsoleScreenGeometry.
import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1536
    canvas.height = 1024
    const c = canvas.getContext('2d')
    const aqua = '#48f9f1',
      gold = '#ffc16c',
      ice = '#cbffff',
      grid = '#21626a'
    function rect(x, y, w, h, color) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    function line(points, color, width = 1) {
      c.beginPath()
      for (const [x, y] of points) c.lineTo(x, y)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    function ring(x, y, rx, ry, color, width = 1, tilt = 0) {
      c.beginPath()
      c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    function text(str, x, y, size, color = ice) {
      c.fillStyle = color
      c.font = 'bold ' + size + 'px monospace'
      c.fillText(str, x, y)
    }
    function gradient(x, y, colors) {
      const g = c.createLinearGradient(0, 0, x, y)
      colors.forEach((color, i) =>
        g.addColorStop(i / (colors.length - 1), color),
      )
      return g
    }
    function housing(slot) {
      rect(
        0,
        0,
        768,
        512,
        gradient(740, 320, [
          '#1c2021',
          '#544e45',
          '#242424',
          '#575149',
          '#27292b',
        ]),
      )
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = ['#0e1113', '#877663', '#090c0e'][i]
        c.lineWidth = [6, 1, 7][i]
        const d = [3, 7, 28][i]
        c.strokeRect(d, d, 768 - 2 * d, 512 - 2 * d)
      }
      for (const x of [16, 752]) {
        for (const y of [16, 496]) {
          ring(x, y, 7, 7, '#957d60', 2)
          ring(x, y, 4, 4, '#101113', 6)
          line(
            [
              [x - 3, y + 3],
              [x + 3, y - 3],
            ],
            '#8b8376',
            2,
          )
        }
        for (const y of [58, 360]) {
          rect(x - 6, y, 12, 94, '#0e1011')
          for (let i = 0; i < 8; i++)
            rect(x - 4, y + 4 + i * 11, 8, 4, '#4a4742')
        }
        rect(x - 5, 203, 10, 106, '#0b0b0a')
        rect(x - 2, 215, 4, 82, '#ffd894')
      }
      for (const x of [64, 560]) {
        rect(x, 9, 144, 14, '#101316')
        for (let i = 0; i < 3; i++) {
          rect(x + 6 + 45 * i, 13, 42, 6, '#ffa438')
          rect(x + 6 + 45 * i, 14, 42, 3, '#fff6cd')
        }
      }
      rect(276, 6, 216, 20, '#111416')
      text('C R U Z  D E L  S U R', 305, 20, 12, '#e6d5ba')
      rect(273, 486, 222, 22, '#13171a')
      text('CDS-01    /    SYS 0' + slot, 309, 502, 13, '#ffda96')
      for (let i = 0; i < 8; i++) {
        rect(56 + i * 16, 493, 10, 6, i < 3 ? aqua : '#101415')
        line(
          [
            [614 + 11 * i, 502],
            [620 + 11 * i, 491],
          ],
          i < 4 ? gold : '#1b1f22',
          5,
        )
      }
    }
    function plot(slot) {
      c.save()
      c.translate(262, 280)
      // The forward displays are wider than the two side ones.
      if (slot < 3) c.scale(0.88, 1)
      c.setLineDash([2, 7])
      ring(0, 0, 145, 145, grid, 3)
      c.setLineDash([])
      if (slot === 1) {
        for (let y = 62; y >= -58; y -= 40) {
          const tile = [
            [0, y - 64],
            [172, y],
            [0, y + 64],
            [-172, y],
            [0, y - 64],
          ]
          line(tile, aqua, 2)
          c.fillStyle = '#063e49df'
          c.fill()
          line(
            [
              [-165, y + 7],
              [0, y + 69],
              [165, y + 7],
            ],
            '#11a3b0',
            3,
          )
          for (let i = 0; i < 4; i++)
            line(
              [
                [90 + i * 13, y + 36 - i * 5],
                [98 + i * 13, y + 33 - i * 5],
              ],
              gold,
              4,
            )
        }
        for (let i = -2; i <= 2; i++)
          line(
            [
              [-72 + i * 15, -29 + i * 6],
              [67 + i * 15, -81 + i * 6],
            ],
            i === -2 ? gold : aqua,
            3,
          )
      } else if (slot === 2) {
        for (let i = 1; i < 7; i++) {
          ring(0, 0, 18 * i, 108, '#23baca', 1.5, -0.32)
          ring(0, 0, 108, 18 * i, '#23baca', 1.5, -0.32)
        }
        ring(0, 0, 109, 109, aqua, 3)
        ring(0, 0, 211, 61, gold, 2, -0.43)
        ring(168, -88, 9, 9, gold, 5)
        ring(-139, 13, 6, 6, ice, 4)
      } else if (slot === 3) {
        for (let i = 0; i < 3; i++)
          ring(0, 0, 104 + 11 * i, 104 + 11 * i, i === 1 ? aqua : grid, 2)
        ring(0, -29, 39, 45, ice, 4)
        line(
          [
            [-77, 60],
            [-64, 35],
            [-32, 21],
            [0, 38],
            [32, 21],
            [64, 35],
            [77, 60],
          ],
          aqua,
          5,
        )
        for (const sign of [-1, 1])
          line(
            [
              [sign * 125, -42],
              [sign * 125, 42],
            ],
            gold,
            6,
          )
      } else {
        for (let j = -12; j <= 12; j++) {
          const wave = Array.from({ length: 100 }, (_, i) => [
            i * 4 - 200,
            j * 7 + 50 * Math.sin(i / 10 + j * 0.1) * Math.cos(j / 10),
          ])
          line(wave, j === 0 ? gold : aqua, j === 0 ? 4 : 1.25)
        }
      }
      c.restore()
    }
    const displays = [
      [
        'CENTRAL ARCHIVE',
        'RECORD INDEX',
        'PROFILE',
        'PROJECTS',
        'SERVICE',
        'EDUCATION',
      ],
      [
        'EARTH COMMUNICATIONS',
        'ORBITAL RELAY',
        'POWER',
        'SIGNAL',
        'SYNC',
        'UPLINK',
      ],
      [
        'PERSONAL WORKSTATION',
        'CREW ACCESS',
        'DOSSIER',
        'GALLERY',
        'SETTINGS',
        'TERMINAL',
      ],
      [
        'RECREATION TERMINAL',
        'SIGNAL ARRAY',
        'CHANNEL 1',
        'CHANNEL 2',
        'CHANNEL 3',
        'CHANNEL 4',
      ],
    ]
    displays.forEach(([name, category, ...rows], index) => {
      c.save()
      c.translate((index % 2) * 768, Math.floor(index / 2) * 512)
      const slot = index + 1
      housing(slot)
      const light = c.createRadialGradient(262, 275, 0, 262, 275, 308)
      light.addColorStop(0, '#064356')
      light.addColorStop(1, '#011017')
      rect(32, 32, 704, 448, light)
      for (let x = 62; x < 474; x += 22) rect(x, 125, 1, 303, '#20748260')
      for (let y = 125; y < 436; y += 22) rect(62, y, 408, 1, '#20748260')
      rect(52, 51, 5, 42, gold)
      text(name, 74, 83, 30)
      text('SYS / 0' + slot, 595, 80, 20, aqua)
      rect(52, 107, 658, 2, grid)
      rect(52, 107, 100, 2, aqua)
      plot(slot)
      text(category, 489, 151, 18, gold)
      rows.forEach((label, j) => {
        const y = 196 + 51 * j
        text(label, 490, y, 17)
        for (let i = 0; i < 20; i++)
          rect(
            490 + i * 11,
            y + 12,
            8,
            5,
            i < 13 + ((j * 5 + slot) % 7) ? '#2edddd' : grid,
          )
      })
      for (let i = 0; i < 70; i++)
        rect(
          490 + i * 3,
          417,
          2,
          -(
            8 +
            17 * Math.sin(i * 0.18 + slot) ** 2 +
            10 * Math.cos(i * 0.5) ** 2
          ),
          aqua,
        )
      rect(52, 443, 658, 1, grid)
      text('CRUZ DEL SUR    /    PAMPA-07', 54, 466, 14, '#76cacf')
      for (let i = 0; i < 8; i++)
        rect(600 + i * 14, 456, 9, 5, i < 3 ? gold : grid)
      c.restore()
    })
    return canvas.toDataURL('image/webp', 0.93)
  })
  await writeFile(
    'public/textures/cruz-del-sur/monitor-panels.webp',
    Buffer.from(data.split(',')[1], 'base64'),
  )
} finally {
  await browser.close()
}
