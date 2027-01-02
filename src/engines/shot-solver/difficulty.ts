import type { Shot } from '../../types'

export type Difficulty = 'Easy' | 'Medium' | 'Difficult'

/**
 * Player-facing difficulty label. Ordering of solutions still follows the solver score;
 * this only classifies: direct shots with a small cut are easy, larger cuts and single
 * rebounds are medium, everything else is difficult.
 */
export function difficulty(s: Pick<Shot, 'seq' | 'cut'>): Difficulty {
  const rebounds = s.seq.length
  if (rebounds === 0 && s.cut <= 30) return 'Easy'
  if ((rebounds === 0 && s.cut <= 60) || (rebounds === 1 && s.cut <= 30)) return 'Medium'
  return 'Difficult'
}
