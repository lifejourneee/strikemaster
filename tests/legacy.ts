import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'

/**
 * Loads the original vanilla-JS engine (dist/engine.js, solve.js, aim.js) plus the pure
 * helper functions from dist/app.js into an isolated context, so regression tests can
 * compare the TypeScript port against the source of truth.
 */
function slice(source: string, from: string, to: string): string {
  const start = source.indexOf(from)
  const end = source.indexOf(to, start)
  if (start < 0 || end < 0) throw new Error(`Cannot extract ${from}`)
  return source.slice(start, end)
}

export interface Legacy {
  setSize(w: number, h: number): void
  setStripe(side: string): void
  solve(coins: unknown[], side: boolean, fixed?: number | null, target?: unknown, nearest?: boolean): unknown[]
  traceAim(x: number, deg: number, items: unknown[]): unknown
  startPoint(x: number): number[]
  playerPoint(p: number[]): number[]
  locate(data: ArrayLike<number>, w: number, h: number): number[][] | undefined
  detect(data: ArrayLike<number>, w: number, h: number, proj: (p: number[]) => number[]): unknown[]
  outerBoard(data: ArrayLike<number>, w: number, h: number, frame: number): number[][] | null
  fieldOutline(data: ArrayLike<number>, w: number, h: number): number[][] | null
  map4(from: number[][], to: number[][]): (p: number[]) => number[]
  shotPath(s: unknown): unknown
  shotFrame(route: unknown, ms: number): unknown
  validCrop(points: number[][]): boolean
  cropContains(points: number[][], p: number[], tolerance?: number): boolean
  cropEdgesCross(a: number[], b: number[], c: number[], d: number[]): boolean
  cropDistance(p: number[], a: number[], b: number[]): number
  snap(x: number): number
  square: number[][]
}

export function loadLegacy(): Legacy {
  const read = (f: string) => readFileSync(new URL(`../dist/${f}`, import.meta.url), 'utf8')
  const app = read('app.js')
  const code = [
    read('engine.js'),
    read('solve.js'),
    read('aim.js'),
    "const mint='#42ffcb'",
    slice(app, 'function shotPath', 'let playingShot'),
    slice(app, 'function cropCross', '// Where the photo sits'),
    'const snap=x=>x<leftEnd+19?leftEnd:x>rightEnd-19?rightEnd:Math.max(lo,Math.min(hi,Math.round(x)))',
    `;({setSize,setStripe,solve,traceAim,startPoint,playerPoint,locate,detect,outerBoard,fieldOutline,map4,
       shotPath,shotFrame,validCrop:validCrop,cropContains,cropEdgesCross,cropDistance,snap,
       get square(){return square}})`,
  ].join('\n')
  return runInContext(code, createContext({ Math, Infinity, Number, Float32Array, Uint8Array, Array })) as Legacy
}

/** Small deterministic PRNG so regression inputs are reproducible. */
export function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value))
