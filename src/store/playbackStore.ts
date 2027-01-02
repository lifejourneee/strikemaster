import { create } from 'zustand'
import type { Coin } from '@/types'

interface PlaybackState {
  playing: boolean
  /** The coin being animated; hidden from the static layer while it moves. */
  coin: Coin | null
  /** Bumped to request a (re)start of the current shot's animation. */
  request: number
}

/** Only coarse state lives here; per-frame positions are drawn imperatively. */
export const usePlaybackStore = create<PlaybackState>(() => ({ playing: false, coin: null, request: 0 }))
