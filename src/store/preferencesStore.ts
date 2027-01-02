import { create } from 'zustand'
import { z } from 'zod'

const STORAGE_KEY = 'strikemaster.preferences'
// The original app stored this single flag as 'on' / 'off'; keep honouring it.
const LEGACY_GUIDES_KEY = 'strikemaster.whiteGuides'

const preferencesSchema = z.object({
  whiteGuides: z.boolean().default(true),
  angleLabels: z.boolean().default(true),
})

export type Preferences = z.infer<typeof preferencesSchema>

function load(): Preferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return preferencesSchema.parse(JSON.parse(stored))
    const legacy = localStorage.getItem(LEGACY_GUIDES_KEY)
    return preferencesSchema.parse({ whiteGuides: legacy !== 'off' })
  } catch {
    return preferencesSchema.parse({})
  }
}

interface PreferencesState extends Preferences {
  set: (patch: Partial<Preferences>) => void
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  ...load(),
  set: (patch) => {
    set(patch)
    const { whiteGuides, angleLabels } = get()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ whiteGuides, angleLabels }))
    } catch {
      // Storage may be unavailable (private mode); preferences then last for the session.
    }
  },
}))
