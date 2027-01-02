import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { detectCoins } from '../src/engines/coin-detection/detectCoins'
import { createBoard, playerPoint, snapStart, startPoint } from '../src/engines/geometry/board'
import {
  distanceToSegment as cropDistance,
  edgesCross as cropEdgesCross,
  polygonContains as cropContains,
  validCrop,
} from '../src/engines/geometry/polygon'
import { fieldOutline, outerBoard } from '../src/engines/image-detection/outerBoard'
import { locate } from '../src/engines/image-detection/locate'
import { shotFrame, shotPath } from '../src/engines/animation/shotPath'
import { map4 } from '../src/engines/perspective/homography'
import { solve } from '../src/engines/shot-solver/solve'
import { traceAim } from '../src/engines/shot-solver/trace'
import { SIDES, type Coin, type Side } from '../src/types'
import { loadLegacy, mulberry32, plain } from './legacy'

const legacy = loadLegacy()

function randomCoins(seed: number, count: number, w: number, h: number): Coin[] {
  const rnd = mulberry32(seed)
  const coins: Coin[] = []
  while (coins.length < count) {
    const p: [number, number] = [40 + rnd() * (w - 80), 40 + rnd() * (h - 80)]
    if (coins.some((c) => Math.hypot(c.p[0] - p[0], c.p[1] - p[1]) < 32)) continue
    const roll = rnd()
    coins.push({ p, dark: roll < 0.08 ? null : roll < 0.54 })
  }
  return coins
}

const sizes: [number, number][] = [
  [740, 740],
  [800, 700],
]

function useLegacy(w: number, h: number, side: Side) {
  legacy.setSize(w, h)
  legacy.setStripe(side)
}

describe('board geometry matches the original engine', () => {
  for (const [w, h] of sizes)
    for (const side of SIDES)
      it(`${w}x${h} ${side}`, () => {
        useLegacy(w, h, side)
        const board = createBoard(w, h, side)
        for (const x of [board.leftEnd, board.lo, 333, board.hi, board.rightEnd]) {
          expect(startPoint(board, x)).toEqual(plain(legacy.startPoint(x)))
          expect(snapStart(board, x + 7)).toBe(legacy.snap(x + 7))
        }
        expect(playerPoint(board, [123, 456])).toEqual(plain(legacy.playerPoint([123, 456])))
        expect(plain(board.square)).toEqual(plain(legacy.square))
      })
})

describe('shot solver matches the original engine', () => {
  for (const [w, h] of sizes)
    for (const side of SIDES)
      for (let seed = 1; seed <= 6; seed++)
        it(`${w}x${h} ${side} seed ${seed}`, () => {
          const coins = randomCoins(seed * 97 + side.length, 4 + seed * 2, w, h)
          const board = createBoard(w, h, side)
          useLegacy(w, h, side)
          for (const colour of [true, false]) {
            expect(plain(solve(board, coins, colour))).toEqual(plain(legacy.solve(coins, colour)))
            expect(plain(solve(board, coins, colour, null, null, true))).toEqual(
              plain(legacy.solve(coins, colour, null, null, true)),
            )
            const fixed = board.lo + 30 + seed * 11
            const pinned = solve(board, coins, colour, fixed)
            expect(plain(pinned)).toEqual(plain(legacy.solve(coins, colour, fixed)))
            const target = coins.find((c) => c.dark === colour)
            if (target) {
              expect(plain(solve(board, coins, colour, null, target))).toEqual(plain(legacy.solve(coins, colour, null, target)))
            }
          }
        })
})

describe('aim tracing matches the original engine', () => {
  for (const side of SIDES)
    it(`${side} baseline, every 7.3 degrees`, () => {
      const coins = randomCoins(7, 10, 740, 740)
      const board = createBoard(740, 740, side)
      useLegacy(740, 740, side)
      for (const x of [board.leftEnd, 370, board.rightEnd])
        for (let deg = 0; deg <= 360; deg += 7.3)
          expect(plain(traceAim(board, x, deg, coins))).toEqual(plain(legacy.traceAim(x, deg, coins)))
    })
})

describe('playback path matches the original engine', () => {
  it('produces identical routes and frames', () => {
    const coins = randomCoins(11, 9, 740, 740)
    const board = createBoard()
    useLegacy(740, 740, 'bottom')
    const shots = solve(board, coins, true).slice(0, 5)
    expect(shots.length).toBeGreaterThan(0)
    for (const shot of shots) {
      const route = shotPath(board, shot)
      const old = legacy.shotPath(shot) as Record<string, unknown>
      expect(plain(route)).toMatchObject(plain({ line: old.line, legs: old.legs, hit: old.hit, roll: old.roll, distance: old.distance, pocket: old.pocket }))
      for (const ms of [0, 200, 600, 1400, 2500])
        expect(plain(shotFrame(route, ms))).toEqual(plain(legacy.shotFrame(old, ms)))
    }
  })
})

describe('perspective and crop helpers match the original engine', () => {
  it('map4 agrees with the original', () => {
    const from: [number, number][] = [[0, 0], [740, 0], [740, 740], [0, 740]]
    const to: [number, number][] = [[120, 80], [880, 110], [910, 930], [60, 870]]
    const a = map4(from, to)
    const b = legacy.map4(from, to)
    for (const p of [[0, 0], [370, 370], [700, 55]]) expect(a(p)).toEqual(plain(b(p)))
    expect(a([740, 740])[0]).toBeCloseTo(910, 6)
  })
  it('crop validation agrees', () => {
    const quads: [number, number][][] = [
      [[0, 0], [1, 0], [1, 1], [0, 1]],
      [[0, 0], [1, 1], [1, 0], [0, 1]],
      [[0.1, 0.1], [0.1, 0.1], [0.9, 0.9], [0.1, 0.9]],
      [[0.2, 0.1], [0.8, 0.2], [0.9, 0.8], [0.1, 0.9]],
    ]
    for (const q of quads) expect(validCrop(q)).toBe(legacy.validCrop(q))
    expect(cropContains(quads[0], [0.5, 0.5])).toBe(legacy.cropContains(quads[0], [0.5, 0.5]))
    expect(cropContains(quads[0], [1.5, 0.5])).toBe(legacy.cropContains(quads[0], [1.5, 0.5]))
    expect(cropEdgesCross([0, 0], [1, 1], [0, 1], [1, 0])).toBe(legacy.cropEdgesCross([0, 0], [1, 1], [0, 1], [1, 0]))
    expect(cropDistance([0.5, 1], [0, 0], [1, 0])).toBe(legacy.cropDistance([0.5, 1], [0, 0], [1, 0]))
  })
})

describe('image detection on the sample board matches the original engine', async () => {
  const { data, info } = await sharp(new URL('../dist/example.webp', import.meta.url).pathname)
    .resize({ width: 1000, height: 1000, fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const board = createBoard()
  legacy.setSize(740, 740)
  legacy.setStripe('bottom')

  it('locates the same board corners', () => {
    const corners = locate(board, data, w, h)
    expect(corners).toBeDefined()
    expect(plain(corners)).toEqual(plain(legacy.locate(data, w, h)))
  })

  it('detects the same coins', () => {
    const corners = locate(board, data, w, h)!
    const coins = detectCoins(board, data, w, map4(board.square, corners))
    // The sample photo shows a single black coin; the white piece on the baseline is the striker.
    expect(coins.filter((c) => c.dark)).toHaveLength(1)
    expect(plain(coins)).toEqual(plain(legacy.detect(data, w, h, legacy.map4(legacy.square, corners))))
  })

  it('finds the same outer frame and field outline', () => {
    expect(plain(outerBoard(board, data, w, h, 60))).toEqual(plain(legacy.outerBoard(data, w, h, 60)))
    expect(plain(fieldOutline(data, w, h))).toEqual(plain(legacy.fieldOutline(data, w, h)))
  })

  it('solves the detected sample with the same solutions', () => {
    const corners = locate(board, data, w, h)!
    const coins = detectCoins(board, data, w, map4(board.square, corners))
    for (const colour of [true, false]) {
      const ours = solve(board, coins, colour)
      expect(plain(ours)).toEqual(plain(legacy.solve(coins, colour)))
      if (colour) expect(ours.length).toBeGreaterThan(0)
    }
  })
})
