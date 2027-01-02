import { create } from 'zustand'
import type { Coin } from '@/types'

interface CoinState {
  coins: Coin[]
  /** True once the player has edited coins, so re-detection must not overwrite them. */
  manual: boolean
  /** Player colour: true = black coins, false = gold (white) coins. */
  playerDark: boolean
  target: Coin | null
  /** Pinned striker offset along the baseline in mm, or null to consider every position. */
  striker: number | null
  detecting: boolean
}

export const useCoinStore = create<CoinState>(() => ({
  coins: [],
  manual: false,
  playerDark: true,
  target: null,
  striker: null,
  detecting: false,
}))
