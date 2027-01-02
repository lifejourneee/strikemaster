import { create } from 'zustand'

export type EditTool = 'select' | 'addBlack' | 'addGold' | 'recolor' | 'remove'

interface UiState {
  editing: boolean
  tool: EditTool
  message: string | null
  /** Draw every solution at once instead of only the selected one. */
  showAll: boolean
}

export const useUiStore = create<UiState>(() => ({
  editing: false,
  tool: 'select',
  message: null,
  showAll: false,
}))
