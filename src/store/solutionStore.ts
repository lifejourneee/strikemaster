import { create } from 'zustand'

interface SolutionState {
  /** Index into the solutions list for the current target and striker. */
  selected: number
  aimOn: boolean
  /** Manual aim angle in degrees measured from the player's right. */
  bearing: number
}

export const useSolutionStore = create<SolutionState>(() => ({
  selected: 0,
  aimOn: false,
  bearing: 90,
}))
