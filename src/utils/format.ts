import type { Shot } from '../types'

export const heading = (s: Pick<Shot, 'seq'>): string =>
  s.seq.length ? ['', 'Single', 'Double', 'Triple'][s.seq.length] + ' rebound' : 'Direct shot'

/** Striker angle as "12.3° forward right", measured from the player's seat. */
export const aimLabel = (s: Pick<Shot, 'angle'>): string =>
  Math.min(Math.abs(s.angle), 180 - Math.abs(s.angle)).toFixed(1) +
  '° ' +
  (s.angle < 0 ? 'back' : 'forward') +
  ' ' +
  (Math.abs(s.angle) > 90 ? 'left' : 'right')

export const POCKET_NAMES = ['top left', 'top right', 'bottom right', 'bottom left'] as const

export const pocketName = (s: Pick<Shot, 'pi'>): string => POCKET_NAMES[s.pi]

export const circleAngle = (a: number): number => ((a % 360) + 360) % 360
