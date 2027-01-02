import { createBoard, snapStart, startPoint, strikerBlocked, withStripe } from '@/engines/geometry/board'
import { centeredSquare, fitsBoardArea } from '@/engines/geometry/polygon'
import { D, type Point } from '@/engines/geometry/vec'
import { map4 } from '@/engines/perspective/homography'
import { reframeCorners, rotateBoardPoint } from '@/engines/perspective/reframe'
import { detectPieces, locateBoard } from '@/lib/detectionClient'
import { buildSampleSession, buildSession, loadImage, loadImageFile, releaseCanvas } from '@/lib/photo'
import type { Coin, Side } from '@/types'
import { useBoardStore } from './boardStore'
import { useCoinStore } from './coinStore'
import { usePhotoStore, type PhotoSession } from './photoStore'
import { useSolutionStore } from './solutionStore'
import { useUiStore } from './uiStore'
import { usePlaybackStore } from './playbackStore'

const SAMPLE_URL = `${import.meta.env.BASE_URL}example.webp`
const SIDES_CLOCKWISE: Side[] = ['top', 'right', 'bottom', 'left']

// Latest photo wins; a newer load invalidates slower detection results.
let photoToken = 0
let detectToken = 0

export const notify = (message: string | null) => useUiStore.setState({ message })

const spec = () => {
  const { width, height, stripe } = useBoardStore.getState()
  return { width, height, stripe }
}
const currentBoard = () => {
  const { width, height, stripe } = useBoardStore.getState()
  return createBoard(width, height, stripe)
}

function replaceSession(session: PhotoSession) {
  const previous = usePhotoStore.getState().session
  usePhotoStore.setState((s) => ({ session, revision: s.revision + 1, error: null }))
  // Give the renderer a moment to swap images before freeing the old pixels.
  if (previous && previous.work !== session.work) setTimeout(() => releaseCanvas(previous.work), 500)
}

function resetForNewPhoto() {
  stopPlayback()
  detectToken++
  useCoinStore.setState({ coins: [], manual: false, target: null, striker: null, detecting: false })
  useBoardStore.setState({ corners: null, area: null })
  useSolutionStore.setState({ selected: 0, aimOn: false, bearing: 90 })
  useUiStore.setState({ editing: false, tool: 'select', message: null })
}

export function stopPlayback() {
  usePlaybackStore.setState({ playing: false, coin: null })
}

/** Re-target a coin after detection produced new coin objects. */
function remapTarget(coins: Coin[], target: Coin | null): Coin | null {
  return target ? (coins.find((o) => o.dark === target.dark && D(o.p, target.p) < 16) ?? null) : null
}

async function runDetection(corners: Point[]): Promise<Coin[] | null> {
  const session = usePhotoStore.getState().session
  if (!session) return null
  const my = ++detectToken
  useCoinStore.setState({ detecting: true })
  try {
    const coins = await detectPieces(session.work, spec(), corners)
    return my === detectToken ? coins : null
  } catch {
    notify('Coin detection failed. Add coins manually.')
    return my === detectToken ? [] : null
  } finally {
    if (my === detectToken) useCoinStore.setState({ detecting: false })
  }
}

async function calibrate(corners: Point[]) {
  useBoardStore.setState({ corners, area: null })
  useCoinStore.setState({ manual: false, target: null, striker: null })
  const coins = await runDetection(corners)
  if (coins) useCoinStore.setState({ coins })
}

async function adoptPhoto(session: PhotoSession, my: number) {
  resetForNewPhoto()
  replaceSession(session)
  const { w, h } = { w: session.work.width, h: session.work.height }
  let corners: Point[] | null = null
  try {
    corners = await locateBoard(session.work, spec())
  } catch {
    corners = null
  }
  if (my !== photoToken) return
  if (session.sample && corners && fitsBoardArea(corners, w, h)) await calibrate(corners)
  else beginArea(corners && fitsBoardArea(corners, w, h) ? corners : null)
}

export async function openSample() {
  const my = ++photoToken
  usePhotoStore.setState({ loading: true, error: null })
  try {
    const image = await loadImage(SAMPLE_URL)
    if (my === photoToken) await adoptPhoto(buildSampleSession(image), my)
  } catch (e) {
    usePhotoStore.setState({ error: (e as Error).message })
  } finally {
    if (my === photoToken) usePhotoStore.setState({ loading: false })
  }
}

export async function openFile(file: File) {
  const my = ++photoToken
  usePhotoStore.setState({ loading: true, error: null })
  try {
    const image = await loadImageFile(file)
    if (my === photoToken) usePhotoStore.setState({ pendingCrop: { image, recrop: false } })
  } catch (e) {
    usePhotoStore.setState({ error: (e as Error).message })
  } finally {
    if (my === photoToken) usePhotoStore.setState({ loading: false })
  }
}

/** Opens the crop dialog for the current photo (legacy "Align & Snip"). */
export function realign() {
  const session = usePhotoStore.getState().session
  if (session) usePhotoStore.setState({ pendingCrop: { image: session.original, recrop: true } })
}

export function cancelCrop() {
  usePhotoStore.setState({ pendingCrop: null })
}

/** Applies a crop. Returns an error message when the crop can't be accepted. */
export async function commitCrop(turns: number, tilt: number, points: Point[], snip: boolean): Promise<string | null> {
  const { pendingCrop, session: current } = usePhotoStore.getState()
  if (!pendingCrop) return null
  const session = buildSession(pendingCrop.image, turns, tilt, points, snip)
  if (!pendingCrop.recrop || !current) {
    usePhotoStore.setState({ pendingCrop: null })
    await adoptPhoto(session, ++photoToken)
    return null
  }
  return reframe(current, session)
}

async function reframe(old: PhotoSession, next: PhotoSession): Promise<string | null> {
  const { area, corners } = useBoardStore.getState()
  const source = area?.points ?? corners
  const sameSize = (s: PhotoSession) => ({ width: s.work.width, height: s.work.height })
  if (!source) {
    usePhotoStore.setState({ pendingCrop: null })
    await adoptPhoto(next, ++photoToken)
    return null
  }
  const moved = reframeCorners(old.crop, next.crop, source, sameSize(old), sameSize(next))
  if (moved.clipped && corners) {
    releaseCanvas(next.work)
    return 'This crop cuts into the playing surface. Widen the crop to keep your board and coins.'
  }
  usePhotoStore.setState({ pendingCrop: null })
  const { w, h } = { w: next.work.width, h: next.work.height }
  if (!corners) {
    await adoptPhoto(next, ++photoToken)
    if (area && !moved.clipped && fitsBoardArea(moved.corners, w, h)) {
      useBoardStore.setState((s) => (s.area ? { area: { ...s.area, points: moved.corners } } : {}))
    }
    return null
  }
  // Calibrated board: carry corners, coins, size and baseline into the new crop.
  const board = currentBoard()
  const { stripe } = useBoardStore.getState()
  const steps = moved.steps
  if (steps) {
    useCoinStore.setState((s) => ({
      coins: s.coins.map((c) => ({ ...c, p: rotateBoardPoint(c.p, steps, board.bw, board.bh) })),
      target: null,
    }))
    if (steps % 2 && board.bw !== board.bh) useBoardStore.setState({ width: board.bh, height: board.bw })
    useBoardStore.setState({ stripe: SIDES_CLOCKWISE[(SIDES_CLOCKWISE.indexOf(stripe) + steps) % 4] })
    useCoinStore.setState({ striker: null })
  }
  stopPlayback()
  replaceSession(next)
  useBoardStore.setState({
    corners: moved.corners.map(([x, y]): Point => [Math.max(0, Math.min(w, x)), Math.max(0, Math.min(h, y))]),
  })
  return null
}

// ---- Board area --------------------------------------------------------------------------

export function beginArea(initial: Point[] | null = null) {
  const session = usePhotoStore.getState().session
  if (!session) return
  const { corners } = useBoardStore.getState()
  const { coins, manual, target, striker } = useCoinStore.getState()
  const { width: w, height: h } = session.work
  const saved = corners ? { corners, coins, manual, target, striker } : null
  const points = initial ?? (corners && fitsBoardArea(corners, w, h) ? corners : centeredSquare(w, h))
  stopPlayback()
  useBoardStore.setState({ corners: null, area: { points, saved } })
  useSolutionStore.setState({ aimOn: false })
  useUiStore.setState({ editing: false, message: null })
}

export function setAreaPoints(points: Point[]) {
  useBoardStore.setState((s) => (s.area ? { area: { ...s.area, points } } : {}))
}

export function resetArea() {
  const session = usePhotoStore.getState().session
  if (session) setAreaPoints(centeredSquare(session.work.width, session.work.height))
}

export function cancelArea() {
  const area = useBoardStore.getState().area
  if (!area?.saved) return
  const { corners, coins, manual, target, striker } = area.saved
  useBoardStore.setState({ corners, area: null })
  useCoinStore.setState({ coins, manual, target, striker })
}

export async function applyArea() {
  const { area } = useBoardStore.getState()
  const session = usePhotoStore.getState().session
  if (!area || !session || !fitsBoardArea(area.points, session.work.width, session.work.height)) return
  const { saved, points } = area
  useBoardStore.setState({ corners: points, area: null })
  useCoinStore.setState({ target: null, striker: null })
  useSolutionStore.setState({ selected: 0 })
  if (saved && points === saved.corners) {
    useCoinStore.setState({ coins: saved.coins, manual: saved.manual, target: saved.target, striker: saved.striker })
  } else if (saved?.manual) {
    // Keep manually corrected coins anchored to the photograph.
    const board = currentBoard()
    const oldProj = map4(board.square, saved.corners)
    const newBack = map4(points, board.square)
    const coins = saved.coins
      .map((o) => ({ ...o, p: newBack(oldProj(o.p)) }))
      .filter((o) => o.p.every((x, i) => x >= 0 && x <= (i ? board.bh : board.bw)))
    useCoinStore.setState({ coins, manual: true })
  } else {
    useCoinStore.setState({ manual: false })
    const coins = await runDetection(points)
    if (coins) useCoinStore.setState({ coins })
  }
}

// ---- Board settings ----------------------------------------------------------------------

export async function setBoardSize(widthMm: number, heightMm: number, frameMm: number) {
  const before = currentBoard()
  const { frame, corners } = useBoardStore.getState()
  if (widthMm === before.bw && heightMm === before.bh) {
    if (frame !== frameMm) useBoardStore.setState({ frame: frameMm })
    return
  }
  const { striker, manual, coins } = useCoinStore.getState()
  const next = createBoard(widthMm, heightMm, before.stripe)
  useBoardStore.setState({ width: widthMm, height: heightMm, frame: frameMm })
  useCoinStore.setState({ striker: striker === null ? null : snapStart(next, (striker * next.span) / before.span), target: null })
  if (!corners) return
  if (manual) {
    const oldProj = map4(before.square, corners)
    const newBack = map4(corners, next.square)
    useCoinStore.setState({ coins: coins.map((c) => ({ ...c, p: newBack(oldProj(c.p)) })) })
  } else {
    const found = await runDetection(corners)
    if (found) useCoinStore.setState({ coins: found })
  }
}

export async function setStripe(side: Side) {
  const before = currentBoard()
  if (side === before.stripe) return
  const next = withStripe(before, side)
  const { striker, coins, manual, target } = useCoinStore.getState()
  const ratio = striker === null ? null : striker / before.span
  stopPlayback()
  useBoardStore.setState({ stripe: side })
  let pos = ratio === null ? null : snapStart(next, ratio * next.span)
  let list = coins
  const { corners } = useBoardStore.getState()
  if (!manual && corners) {
    const found = await runDetection(corners)
    if (found) list = found
  }
  if (pos !== null && strikerBlocked(next, pos, list)) pos = null
  useCoinStore.setState({ coins: list, striker: pos, target: remapTarget(list, target) })
  useSolutionStore.setState({ selected: 0 })
}

export function setPlayerDark(dark: boolean) {
  useCoinStore.setState({ playerDark: dark, target: null })
  useSolutionStore.setState({ selected: 0 })
}

export async function resetDetection() {
  const { corners } = useBoardStore.getState()
  if (!corners) return
  useCoinStore.setState({ manual: false, target: null })
  const coins = await runDetection(corners)
  if (coins) useCoinStore.setState({ coins })
}

// ---- Coins and striker -------------------------------------------------------------------

export function toggleTarget(coin: Coin) {
  const { playerDark, target } = useCoinStore.getState()
  if (coin.dark !== playerDark) {
    notify(`${coin.dark ? 'Black' : 'Gold'} coins block your shot. Select a ${coin.dark ? 'gold' : 'black'} coin.`)
    return
  }
  stopPlayback()
  notify(null)
  useCoinStore.setState({ target: target === coin ? null : coin })
  useSolutionStore.setState({ selected: 0 })
}

export function chooseSolution(index: number) {
  stopPlayback()
  useSolutionStore.setState({ selected: index })
}

function coinFree(p: Point, ignore?: Coin): boolean {
  const board = currentBoard()
  const { coins, striker } = useCoinStore.getState()
  return (
    p.every(Number.isFinite) &&
    !coins.some((o) => o !== ignore && D(o.p, p) < 31.8) &&
    (striker === null || D(startPoint(board, striker), p) >= 37)
  )
}

export function clampToBoard(p: Point, margin = 15.9): Point {
  const board = currentBoard()
  return [Math.max(margin, Math.min(board.bw - margin, p[0])), Math.max(margin, Math.min(board.bh - margin, p[1]))]
}

export function canPlaceCoin(p: Point, ignore?: Coin) {
  return coinFree(p, ignore)
}

export function addCoin(p: Point, dark: boolean): boolean {
  const board = currentBoard()
  if (p.some((x, i) => x < 0 || x > (i ? board.bh : board.bw)) || !coinFree(p)) return false
  stopPlayback()
  useCoinStore.setState((s) => ({ coins: [...s.coins, { p, dark }], manual: true }))
  return true
}

export function removeCoin(coin: Coin) {
  stopPlayback()
  useCoinStore.setState((s) => ({
    coins: s.coins.filter((o) => o !== coin),
    manual: true,
    target: s.target === coin ? null : s.target,
  }))
}

export function recolorCoin(coin: Coin) {
  const recolored: Coin = { ...coin, dark: !coin.dark }
  stopPlayback()
  useCoinStore.setState((s) => ({
    coins: s.coins.map((o) => (o === coin ? recolored : o)),
    manual: true,
    target: s.target === coin ? null : s.target,
  }))
}

export function moveCoin(coin: Coin, p: Point): boolean {
  if (!coinFree(p, coin)) return false
  const moved: Coin = { ...coin, p }
  stopPlayback()
  useCoinStore.setState((s) => ({
    coins: s.coins.map((o) => (o === coin ? moved : o)),
    manual: true,
    target: s.target === coin ? moved : s.target,
  }))
  return true
}

/** Pin the striker to a baseline position, optionally switching stripe. */
export async function placeStriker(side: Side, pos: number): Promise<boolean> {
  const before = currentBoard()
  const { coins, manual } = useCoinStore.getState()
  const next = side === before.stripe ? before : withStripe(before, side)
  stopPlayback()
  if (side === before.stripe) {
    if (strikerBlocked(next, pos, coins)) {
      notify('Blocked by a coin. Try another spot.')
      return false
    }
  } else {
    useBoardStore.setState({ stripe: side })
    let list = coins
    const { corners } = useBoardStore.getState()
    if (!manual && corners) {
      const found = await runDetection(corners)
      if (found) list = found
    }
    if (strikerBlocked(next, pos, list)) {
      useBoardStore.setState({ stripe: before.stripe })
      notify('That position is occupied. Try another spot.')
      return false
    }
    useCoinStore.setState((s) => ({ coins: list, target: remapTarget(list, s.target) }))
  }
  useCoinStore.setState({ striker: pos })
  useSolutionStore.setState({ selected: 0 })
  return true
}

export function clearStriker() {
  useCoinStore.setState({ striker: null })
  useSolutionStore.setState({ selected: 0 })
}

// ---- Manual aim --------------------------------------------------------------------------

let strikerBeforeAim: number | null = null

const normalizeBearing = (a: number) => (a === 360 ? 360 : ((a % 360) + 360) % 360)

/** Starts live aiming from striker offset x, optionally at a given angle. */
export function startAim(x: number, bearing = 90) {
  stopPlayback()
  if (!useSolutionStore.getState().aimOn) strikerBeforeAim = useCoinStore.getState().striker
  useCoinStore.setState({ striker: x })
  useSolutionStore.setState({ aimOn: true, bearing: normalizeBearing(bearing) })
}

export function stopAim() {
  if (!useSolutionStore.getState().aimOn) return
  useCoinStore.setState({ striker: strikerBeforeAim })
  useSolutionStore.setState({ aimOn: false, selected: 0 })
}

export function setBearing(deg: number) {
  useSolutionStore.setState({ bearing: normalizeBearing(deg) })
}

export function startPlayback(coin: Coin | null) {
  usePlaybackStore.setState((s) => ({ playing: true, coin, request: s.request + 1 }))
}
