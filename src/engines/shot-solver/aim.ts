import type { AimTrace, Coin, Shot } from '../../types'
import { circleAngle, pocketName } from '../../utils/format'

export interface ClosestShot {
  shot: Shot | null
  /** Absolute angular gap in degrees. */
  gap: number
  /** Signed gap: positive means the calculated angle is clockwise of the aim. */
  delta: number
}

/** The calculated shot whose striker angle is nearest to the current manual bearing. */
export function closestShot(shots: Shot[], bearing: number, target: Coin | null): ClosestShot {
  let gap = Infinity
  let delta = 0
  let shot: Shot | null = null
  for (const s of shots) {
    if (target && s.p !== target.p) continue
    const diff = circleAngle(s.angle - bearing + 180) - 180
    if (Math.abs(diff) < gap) {
      gap = Math.abs(diff)
      delta = diff
      shot = s
    }
  }
  return { shot, gap, delta }
}

export interface AimReport {
  status: string
  /** The traced coin is the player's colour and matches the locked target. */
  eligible: boolean
  /** The trace hits a coin the player may not play. */
  blocked: boolean
}

export function aimReport(trace: AimTrace, side: boolean, target: Coin | null): AimReport {
  const eligible = !!trace.coin && trace.coin.dark === side && (!target || target === trace.coin)
  let status = trace.reason ?? ''
  if (trace.coin) {
    if (!eligible) status = trace.coin.dark !== side ? 'Blocked by an opposing coin' : 'Another coin blocks your target'
    else if (trace.end?.coin) status = 'Coin path blocked'
    else if (trace.end?.pocket != null) status = 'Pocket possible · ' + pocketName({ pi: trace.end.pocket })
    else status = 'Coin hits cushion'
  }
  return { status, eligible, blocked: !!trace.coin && !eligible }
}

export function aimGuidance(bearing: number, closest: ClosestShot, target: Coin | null): string {
  const lock = target ? 'Target locked. ' : ''
  if (!closest.shot) return lock + 'No matching route. Try another position.'
  if (closest.gap < 0.05) return lock + 'Aligned at ' + bearing.toFixed(1) + '°'
  return (
    lock +
    'Turn ' +
    closest.gap.toFixed(1) +
    '° ' +
    (closest.delta > 0 ? 'anticlockwise' : 'clockwise') +
    ' to ' +
    circleAngle(closest.shot.angle).toFixed(1) +
    '°'
  )
}
