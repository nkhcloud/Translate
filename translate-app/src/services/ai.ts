import axios from 'axios'
import { GoogleGenAI } from '@google/genai'

// --- OLLAMA LOGIC ---
const OLLAMA_BASE_URL = 'http://localhost:11434'
const OLLAMA_MODEL = 'translategemma'

export async function checkOllamaModelExists(): Promise<boolean> {
  try {
    const res = await axios.get(`${OLLAMA_BASE_URL}/api/tags`)
    return res.data.models?.some((m: any) => m.name.includes(OLLAMA_MODEL)) || false
  } catch (error) {
    console.error('Không kết nối được Ollama:', error)
    return false
  }
}

export async function pullOllamaModel(onProgress: (percent: number) => void): Promise<void> {
  // Lệnh kéo model thông qua stream API
  const response = await fetch(`${OLLAMA_BASE_URL}/api/pull`, {
    method: 'POST',
    body: JSON.stringify({ name: OLLAMA_MODEL }),
  })
  
  if (!response.body) throw new Error('Không có stream trả về')
  
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    
    // Parse từng dòng JSON data
    const chunk = decoder.decode(value, { stream: true })
    const lines = chunk.split('\n').filter(Boolean)
    
    for (const line of lines) {
      try {
        const data = JSON.parse(line)
        if (data.total && data.completed) {
          const percent = Math.round((data.completed / data.total) * 100)
          onProgress(percent)
        }
      } catch (e) {
        // Bỏ qua JSON parse error từng đoạn nhỏ
      }
    }
  }
}

export async function translateWithOllama(text: string, sourceLang: string, targetLang: string): Promise<string> {
  const prompt = `Translate the following text from ${sourceLang === 'auto' ? 'auto-detect' : sourceLang} to ${targetLang}. Respond ONLY with the translated text, nothing else:
Text: ${text}`

  const res = await axios.post(`${OLLAMA_BASE_URL}/api/generate`, {
    model: OLLAMA_MODEL,
    prompt: prompt,
    stream: false
  })
  
  return res.data.response?.trim() || ''
}

// --- GOOGLE GEMINI LOGIC ---
// WARNING: Lưu ý trong production không nên để KEY tĩnh ở Frontend, cần đưa vào Backend hoặc biến môi trường
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || ''
// Khởi tạo SDK
let ai: GoogleGenAI | null = null
if (GEMINI_API_KEY) {
  ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
}

// Return type khi có detect ngôn ngữ
export interface TranslateResult {
  text: string
  detectedLang?: string // ISO 639-1 code, e.g. 'en', 'vi', 'ja'
}

const LANG_NAME_MAP: Record<string, string> = {
  english: 'en', vietnamese: 'vi', japanese: 'ja', korean: 'ko',
  chinese: 'zh', french: 'fr', german: 'de', spanish: 'es',
  thai: 'th', indonesian: 'id', portuguese: 'pt', italian: 'it',
  russian: 'ru', arabic: 'ar', hindi: 'hi',
}

export async function translateWithGoogle(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<TranslateResult> {
  if (!ai) throw new Error('Chưa thiết lập Google API Key (VITE_GEMINI_API_KEY)')

  let prompt: string

  if (sourceLang === 'auto') {
    prompt = `Detect the language of the following text and translate it to ${targetLang}.
Respond ONLY with a valid JSON object (no markdown, no extra text):
{"detectedLang":"<ISO 639-1 code e.g. en vi ja ko zh>","translation":"<translated text>"}
Text: ${text}`
  } else {
    prompt = `Translate the following text from ${sourceLang} to ${targetLang}. Respond ONLY with the translated text, nothing else:
Text: ${text}`
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt
  })

  const raw = response.text?.trim() || ''

  if (sourceLang === 'auto') {
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        const detected = parsed.detectedLang?.toLowerCase()
        const langCode = LANG_NAME_MAP[detected] || detected || 'en'
        return { text: parsed.translation?.trim() || raw, detectedLang: langCode }
      }
    } catch (_) { /* fallback */ }
    return { text: raw }
  }

  return { text: raw }
}
