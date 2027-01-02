import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { createBoard, nearestStripe, startPoint, strikerBlocked } from '../src/engines/geometry/board'
import { areaSize, fitsBoardArea, scaleArea, validCrop } from '../src/engines/geometry/polygon'
import type { Point } from '../src/engines/geometry/vec'
import { runDetection } from '../src/engines/image-detection/detection'
import { cropFrameLayout, cropFromFrame, cropHit, photoRotation, selectedPixels, turnCropPoints } from '../src/engines/perspective/crop'
import { type CropGeometry, reframeCorners, rotateBoardPoint } from '../src/engines/perspective/reframe'
import { buildRouteView, guideSegments, layoutLabels } from '../src/engines/rendering/routeView'
import { aimGuidance, aimReport, closestShot } from '../src/engines/shot-solver/aim'
import { difficulty } from '../src/engines/shot-solver/difficulty'
import { solve } from '../src/engines/shot-solver/solve'
import { traceAim } from '../src/engines/shot-solver/trace'
import { map4 } from '../src/engines/perspective/homography'
import type { Coin } from '../src/types'

const board = createBoard()
const identity = (p: ArrayLike<number>): Point => [p[0], p[1]]

describe('difficulty', () => {
  it('classifies by rebounds and cut', () => {
    expect(difficulty({ seq: [], cut: 10 })).toBe('Easy')
    expect(difficulty({ seq: [], cut: 45 })).toBe('Medium')
    expect(difficulty({ seq: [0], cut: 20 })).toBe('Medium')
    expect(difficulty({ seq: [0], cut: 50 })).toBe('Difficult')
    expect(difficulty({ seq: [], cut: 70 })).toBe('Difficult')
    expect(difficulty({ seq: [0, 2], cut: 5 })).toBe('Difficult')
  })
})

describe('striker stripes', () => {
  it('finds the stripe nearest a board point', () => {
    const bottom = nearestStripe(board, startPoint(board, 370))
    expect(bottom).toMatchObject({ side: 'bottom', pos: 370 })
    const left = nearestStripe(board, startPoint({ ...board, stripe: 'left' }, 300))
    expect(left).toMatchObject({ side: 'left', pos: 300 })
    expect(nearestStripe(board, [370, 370])).toBeNull()
  })
  it('detects a striker overlapping a coin', () => {
    const at = startPoint(board, 300)
    expect(strikerBlocked(board, 300, [{ p: [at[0] + 20, at[1]] }])).toBe(true)
    expect(strikerBlocked(board, 300, [{ p: [at[0] + 60, at[1]] }])).toBe(false)
  })
})

describe('manual aim helpers', () => {
  const coins: Coin[] = [
    { p: [370, 300], dark: true },
    { p: [500, 420], dark: false },
  ]
  const shots = solve(board, coins, true)
  it('finds the closest calculated angle and reports alignment', () => {
    expect(shots.length).toBeGreaterThan(0)
    const best = closestShot(shots, shots[0].angle + 2, null)
    expect(best.gap).toBeLessThanOrEqual(2.0001)
    expect(aimGuidance(shots[0].angle, closestShot(shots, shots[0].angle, null), null)).toMatch(/^Aligned at/)
    expect(aimGuidance(shots[0].angle + 3, closestShot(shots, shots[0].angle + 3, null), null)).toMatch(/^Turn /)
  })
  it('reports blocked and eligible traces', () => {
    const x = shots[0].x
    const trace = traceAim(board, x, shots[0].angle, coins)
    const report = aimReport(trace, true, null)
    expect(report.eligible).toBe(true)
    expect(aimReport(trace, false, null).blocked).toBe(true)
    expect(aimReport(trace, true, coins[1]).eligible).toBe(false)
  })
})

describe('route view', () => {
  const coins: Coin[] = [{ p: [370, 300], dark: true }]
  const [shot] = solve(board, coins, true)
  it('describes a solution in drawable primitives', () => {
    const view = buildRouteView(board, identity, { kind: 'shot', shot })
    expect(view.start).toEqual(shot.line[0])
    expect(view.arrows).toHaveLength(shot.line.length)
    expect(view.labels).toHaveLength(2 + shot.angles.length)
    expect(guideSegments(board, identity, view, 60)).toHaveLength(1 + shot.seq.length)
  })
  it('keeps labels inside the photo and nudges overlapping ones apart', () => {
    const placed = layoutLabels(
      [0, 1].map((i) => ({ at: [100 + i * 3, 100] as Point, text: '45.0°', color: '#fff', dy: -60 })),
      () => 80,
      1,
      400,
      400,
    )
    for (const l of placed) {
      expect(l.x).toBeGreaterThanOrEqual(2)
      expect(l.y).toBeGreaterThanOrEqual(3)
      expect(l.x + l.width).toBeLessThanOrEqual(398)
    }
    expect(Math.abs(placed[0].y - placed[1].y)).toBeGreaterThanOrEqual(39)
  })
})

describe('crop maths', () => {
  const geometry = (turns: number): CropGeometry => {
    const r = photoRotation(1000, 800, turns, 0)
    return { ...r, turns, rect: [0, 0, r.width, r.height], points: [[0, 0], [1, 0], [1, 1], [0, 1]] }
  }
  it('carries corners unchanged between identical crops', () => {
    const corners: Point[] = [[100, 100], [700, 120], [680, 600], [90, 580]]
    const size = { width: 800, height: 640 }
    const out = reframeCorners(geometry(0), geometry(0), corners, size, size)
    out.corners.forEach((p, i) => expect(p[0]).toBeCloseTo(corners[i][0], 6))
    expect(out).toMatchObject({ steps: 0, clipped: false })
  })
  it('re-orders corners after a quarter turn', () => {
    const corners: Point[] = [[100, 100], [700, 100], [700, 600], [100, 600]]
    const out = reframeCorners(geometry(0), geometry(1), corners, { width: 800, height: 640 }, { width: 640, height: 800 })
    expect(out.steps).toBe(1)
    expect(out.clipped).toBe(false)
  })
  it('flags corners that fall outside a tight crop', () => {
    const tight: CropGeometry = { ...geometry(0), points: [[0.4, 0.4], [0.6, 0.4], [0.6, 0.6], [0.4, 0.6]] }
    const size = { width: 800, height: 640 }
    expect(reframeCorners(geometry(0), tight, [[100, 100], [700, 100], [700, 600], [100, 600]], size, size).clipped).toBe(true)
  })
  it('rotates board points consistently with the coin rotation', () => {
    expect(rotateBoardPoint([100, 200], 1, 740, 740)).toEqual([540, 100])
    expect(rotateBoardPoint([100, 200], 2, 740, 740)).toEqual([640, 540])
    expect(rotateBoardPoint([100, 200], 3, 740, 740)).toEqual([200, 640])
  })
  it('turns crop points a quarter turn and back', () => {
    const points: Point[] = [[0.1, 0.2], [0.9, 0.2], [0.9, 0.8], [0.1, 0.8]]
    const back = turnCropPoints(turnCropPoints(points, 1), -1)
    back.forEach((p, i) => {
      expect(p[0]).toBeCloseTo(points[i][0])
      expect(p[1]).toBeCloseTo(points[i][1])
    })
  })
  it('selects pixels, hits corners and pads an auto-snap frame', () => {
    expect(selectedPixels([[0.1, 0.1], [0.5, 0.1], [0.5, 0.5], [0.1, 0.5]], 1000, 500)).toEqual([100, 50, 400, 200])
    const frame = cropFrameLayout(400, 300, photoRotation(1000, 750, 0, 0))
    const unit: Point[] = [[0, 0], [1, 0], [1, 1], [0, 1]]
    expect(cropHit(unit, frame, [0.01, 0.01])).toEqual([0])
    expect(cropHit(unit, frame, [0.5, 0.5])).toEqual([0, 1, 2, 3])
    const found = cropFromFrame([[100, 100], [900, 100], [900, 700], [100, 700]], { width: 1000, height: 800 }, { width: 1000, height: 800 }, photoRotation(1000, 800, 0, 0))
    expect(validCrop(found.points)).toBe(true)
    expect(found.outOfBounds).toBe(false)
  })
  it('sizes and scales the board area selection', () => {
    const area: Point[] = [[100, 100], [500, 100], [500, 500], [100, 500]]
    expect(fitsBoardArea(area, 1000, 800)).toBe(true)
    expect(areaSize(area, 1000, 800).value).toBe(50)
    const bigger = scaleArea(area, 80, 1000, 800)
    expect(bigger[0][0]).toBeLessThan(100)
    expect(fitsBoardArea(bigger, 1000, 800)).toBe(true)
  })
})

describe('detection worker entry point', async () => {
  const { data, info } = await sharp(new URL('../dist/example.webp', import.meta.url).pathname)
    .resize({ width: 1000, height: 1000, fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const pixels = () => new Uint8ClampedArray(data)
  const spec = { width: 740, height: 740, stripe: 'bottom' as const }
  it('locates the board, finds coins and the outer frame', () => {
    const located = runDetection({ type: 'locate', id: 1, data: pixels(), w: info.width, h: info.height, board: spec })
    expect(located.type === 'locate' && located.corners).toHaveLength(4)
    const corners = (located as { corners: Point[] }).corners
    expect(fitsBoardArea(corners, info.width, info.height)).toBe(true)
    const coins = runDetection({ type: 'coins', id: 2, data: pixels(), w: info.width, h: info.height, board: spec, corners })
    expect(coins.type === 'coins' && coins.coins.filter((c) => c.dark)).toHaveLength(1)
    const frame = runDetection({ type: 'frame', id: 3, data: pixels(), w: info.width, h: info.height, board: spec, frame: 60 })
    expect(frame.type === 'frame' && frame.outer).toHaveLength(4)
    expect(map4(createBoard().square, corners)([370, 370]).every(Number.isFinite)).toBe(true)
  })
})
