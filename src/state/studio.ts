import { create } from 'zustand'

interface StudioState {
  intensity: number
  setIntensity: (intensity: number) => void
}

export const useStudioStore = create<StudioState>(set => ({
  intensity: 8,
  setIntensity: intensity => set({ intensity }),
}))
