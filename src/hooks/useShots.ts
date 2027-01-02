import type { PlayableShot } from '@/engines/animation/shotPath'
import { useMemo } from 'react'
import { snapStart } from '@/engines/geometry/board'
import { aimGuidance, aimReport, closestShot } from '@/engines/shot-solver/aim'
import { solve } from '@/engines/shot-solver/solve'
import { traceAim } from '@/engines/shot-solver/trace'
import { useBoardStore } from '@/store/boardStore'
import { useCoinStore } from '@/store/coinStore'
import { useSolutionStore } from '@/store/solutionStore'
import { useUiStore } from '@/store/uiStore'
import { useGeometry } from './useGeometry'

/** Solutions for the current coins, colour, target and (optionally pinned) striker. */
export function useShots() {
  const { board, proj } = useGeometry()
  const { coins, playerDark, target, striker } = useCoinStore()
  const editing = useUiStore((s) => s.editing)
  const area = useBoardStore((s) => s.area)
  const selected = useSolutionStore((s) => s.selected)
  const shots = useMemo(
    () => (proj && !area && !editing ? solve(board, coins, playerDark, striker, target) : []),
    [board, coins, playerDark, striker, target, proj, area, editing],
  )
  const shot = shots.length ? shots[Math.min(selected, shots.length - 1)] : null
  const strikerX = striker ?? shot?.x ?? snapStart(board, Math.round(board.span / 2))
  return { shots, shot, strikerX }
}

/** The live aim trace and its guidance text while manual aiming is on. */
export function useAim() {
  const { board } = useGeometry()
  const { coins, playerDark, target } = useCoinStore()
  const { aimOn, bearing } = useSolutionStore()
  const { shots, strikerX } = useShots()
  return useMemo(() => {
    if (!aimOn) return null
    const trace = traceAim(board, strikerX, bearing, coins)
    const report = aimReport(trace, playerDark, target)
    const closest = closestShot(shots, bearing, target)
    const text = bearing.toFixed(1) + '°'
    return { trace, report, closest, text, guidance: aimGuidance(bearing, closest, target), x: strikerX }
  }, [aimOn, board, strikerX, bearing, coins, playerDark, target, shots])
}


/** What the strike animation should play: the live aim, else the selected solution. */
export function usePlayable() {
  const aim = useAim()
  const { shot } = useShots()
  const coins = useCoinStore((s) => s.coins)
  return useMemo(() => {
    if (aim) {
      const { trace, report } = aim
      return { playable: { trace, eligible: report.eligible } as PlayableShot, coin: trace.coin ?? null }
    }
    if (shot) return { playable: shot as PlayableShot, coin: coins.find((c) => c.p === shot.p) ?? null }
    return { playable: null, coin: null }
  }, [aim, shot, coins])
}
