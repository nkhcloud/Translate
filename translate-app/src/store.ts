import { create } from 'zustand'

export type Engine = 'google' | 'ollama'

interface AppState {
  engine: Engine
  setEngine: (engine: Engine) => void
  sourceLang: string
  setSourceLang: (lang: string) => void
  targetLang: string
  setTargetLang: (lang: string) => void
  sourceText: string
  setSourceText: (text: string) => void
  translatedText: string
  setTranslatedText: (text: string) => void
  isTranslating: boolean
  setIsTranslating: (val: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  engine: 'google',
  setEngine: (engine) => set({ engine }),
  sourceLang: 'auto',
  setSourceLang: (sourceLang) => set({ sourceLang }),
  targetLang: 'vi',
  setTargetLang: (targetLang) => set({ targetLang }),
  sourceText: '',
  setSourceText: (sourceText) => set({ sourceText }),
  translatedText: '',
  setTranslatedText: (translatedText) => set({ translatedText }),
  isTranslating: false,
  setIsTranslating: (isTranslating) => set({ isTranslating }),
}))
