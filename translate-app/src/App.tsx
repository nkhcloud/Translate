import { useEffect, useState, useRef } from 'react'
import { useAppStore } from './store'
import { Languages, Download, Loader2, ArrowLeftRight } from 'lucide-react'
import { checkOllamaModelExists, pullOllamaModel, translateWithGoogle, translateWithOllama } from './services/ai'
import type { TranslateResult } from './services/ai'

function App() {
  const { 
    engine, setEngine,
    sourceLang, setSourceLang,
    targetLang, setTargetLang,
    sourceText, setSourceText,
    translatedText, setTranslatedText,
    isTranslating, setIsTranslating
  } = useAppStore()

  const [translationError, setTranslationError] = useState('')

  const [hasModel, setHasModel] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState(0)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  const debounceTimeout = useRef<number | null>(null)

  useEffect(() => {
    if (engine === 'ollama') {
      checkOllamaModelExists().then(exists => setHasModel(exists))
    }
  }, [engine])

  useEffect(() => {
    if (!sourceText.trim()) {
      setTranslatedText('')
      setTranslationError('')
      setIsTranslating(false)
      return
    }

    if (engine === 'ollama' && !hasModel) return // Không dịch nếu chưa có model

    setIsTranslating(true)
    setTranslationError('')
    if (debounceTimeout.current) window.clearTimeout(debounceTimeout.current)

    debounceTimeout.current = window.setTimeout(async () => {
      try {
        let result: TranslateResult = { text: '' }
        if (engine === 'google') {
          result = await translateWithGoogle(sourceText, sourceLang, targetLang)
          // Nếu đang auto-detect và phát hiện được ngôn ngữ → tự chọn
          if (sourceLang === 'auto' && result.detectedLang) {
            setSourceLang(result.detectedLang)
            // Nếu ngôn ngữ phát hiện trùng với ngôn ngữ đích → tự đổi đích sang ngôn ngữ đối lập
            if (result.detectedLang === targetLang) {
              const opposite = result.detectedLang === 'vi' ? 'en' : 'vi'
              setTargetLang(opposite)
            }
          }
        } else {
          result = { text: await translateWithOllama(sourceText, sourceLang, targetLang) }
        }
        setTranslatedText(result.text)
        setTranslationError('')
      } catch (err: any) {
        console.error(err)
        setTranslatedText('')
        // Tóm tắt lỗi thân thiện hơn
        if (err?.response?.status === 429 || err?.message?.includes('429') || err?.message?.includes('quota')) {
          setTranslationError('⚠️ API quota vượt giới hạn. Vui lòng thử lại sau ít phút.')
        } else if (err?.response?.status === 404 || err?.message?.includes('404')) {
          setTranslationError('❌ Model Ollama không tìm thấy. Vui lòng tải model trước.')
        } else if (err?.message?.includes('Network Error') || err?.message?.includes('ECONNREFUSED')) {
          setTranslationError('🔌 Không kết nối được Ollama. Hãy khởi động Ollama trên máy tính.')
        } else {
          setTranslationError(`Lỗi: ${err.message}`)
        }
      } finally {
        setIsTranslating(false)
      }
    }, 800)

    return () => {
      if (debounceTimeout.current) window.clearTimeout(debounceTimeout.current)
    }
  }, [sourceText, sourceLang, targetLang, engine, hasModel])

  const handleSwap = () => {
    // Không swap nếu bên phải đang chứa lỗi hoặc trống
    if (translationError || !translatedText.trim()) return
    const prevSource = sourceLang
    const prevTarget = targetLang
    const prevText = sourceText
    const prevTranslated = translatedText
    setSourceLang(prevTarget)
    setTargetLang(prevSource)
    setSourceText(prevTranslated)
    setTranslatedText(prevText)
    setTranslationError('')
  }

  const handleDownloadModel = async () => {
    try {
      setIsDownloading(true)
      setDownloadError('')
      await pullOllamaModel((percent) => setDownloadProgress(percent))
      setHasModel(true)
      setIsDownloading(false)
    } catch (err: any) {
      setDownloadError('Không thể kết nối đến Ollama. Hãy chắc chắn bạn đã chạy Ollama trên máy tính.')
      setIsDownloading(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 flex flex-col font-sans">
      <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 shadow-sm">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <Languages className="w-7 h-7" />
          <h1 className="text-xl font-semibold tracking-tight">AI Translate</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-neutral-100 dark:bg-neutral-900 p-1 rounded-lg border border-neutral-200 dark:border-neutral-700">
            <button 
              onClick={() => setEngine('google')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${engine === 'google' ? 'bg-white dark:bg-neutral-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
            >
              Google API
            </button>
            <button 
              onClick={() => setEngine('ollama')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${engine === 'ollama' ? 'bg-white dark:bg-neutral-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
            >
              Ollama Local
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 lg:p-8 flex flex-col md:flex-row gap-4 items-stretch">
        
        {/* Source Text Area */}
        <div className="flex-1 flex flex-col bg-white dark:bg-neutral-800 rounded-2xl shadow-sm border border-neutral-200 dark:border-neutral-700 overflow-hidden focus-within:ring-2 focus-within:ring-blue-500/50 transition-all">
          <div className="flex items-center px-4 py-3 border-b border-neutral-100 dark:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-800/50">
            <select 
              value={sourceLang}
              onChange={e => setSourceLang(e.target.value)}
              className="bg-transparent text-sm font-medium text-blue-600 dark:text-blue-400 outline-none cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-700 px-2 py-1 rounded"
            >
              <option value="auto">Detect language</option>
              <option value="en">English</option>
              <option value="vi">Vietnamese</option>
              <option value="ja">Japanese</option>
              <option value="ko">Korean</option>
              <option value="zh">Chinese</option>
            </select>
          </div>
          <textarea 
            value={sourceText}
            onChange={e => setSourceText(e.target.value)}
            placeholder="Type text to translate..."
            className="flex-1 w-full bg-transparent p-4 min-h-[300px] outline-none resize-none text-lg text-neutral-800 dark:text-neutral-200 placeholder-neutral-400"
          ></textarea>
        </div>

        {/* Swap Button */}
        <div className="flex items-center justify-center py-2">
          <button
            onClick={handleSwap}
            title={sourceLang === 'auto' ? 'Cannot swap while detecting language' : 'Swap languages'}
            disabled={sourceLang === 'auto'}
            className="p-2.5 rounded-full bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-400 hover:shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowLeftRight className="w-5 h-5" />
          </button>
        </div>

        {/* Target Text Area */}
        <div className="flex-1 flex flex-col justify-start bg-neutral-50 dark:bg-neutral-800/50 rounded-2xl border border-neutral-200 dark:border-neutral-700 relative overflow-hidden">
          <div className="flex items-center px-4 py-3 border-b border-neutral-200 dark:border-neutral-700 bg-neutral-100/50 dark:bg-neutral-800/80">
             <select 
              value={targetLang}
              onChange={e => setTargetLang(e.target.value)}
              className="bg-transparent text-sm font-medium outline-none cursor-pointer hover:bg-neutral-200 dark:hover:bg-neutral-700 px-2 py-1 rounded text-neutral-800 dark:text-neutral-200"
            >
              <option value="en">English</option>
              <option value="vi">Vietnamese</option>
              <option value="ja">Japanese</option>
              <option value="ko">Korean</option>
              <option value="zh">Chinese</option>
            </select>
            {isTranslating && <Loader2 className="w-4 h-4 ml-3 animate-spin text-neutral-500" />}
          </div>
          
          <div className="flex-1 flex flex-col p-4 min-h-[300px] text-lg text-neutral-800 dark:text-neutral-200 h-full">
            {engine === 'ollama' && !hasModel && (
              <div className="mb-4 p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl flex items-start gap-4 shadow-sm">
                <div className="p-2 bg-orange-100 dark:bg-orange-800/50 rounded-lg text-orange-600 dark:text-orange-400">
                  <Download className="w-5 h-5" />
                </div>
                <div className="flex-1 w-full relative h-[60px]">
                  <h3 className="font-semibold text-orange-900 dark:text-orange-300 text-base">Model Required</h3>
                  <p className="text-sm text-orange-700 dark:text-orange-400 mt-1 mb-3">
                    You need to download the `translategemma` model to use Offline Translation.
                  </p>
                  
                  {downloadError && <p className="text-sm text-red-600 dark:text-red-400 mb-2">{downloadError}</p>}
                  
                  {!isDownloading ? (
                    <button onClick={handleDownloadModel} className="bg-orange-600 hover:bg-orange-700 dark:bg-orange-500 dark:hover:bg-orange-600 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm">
                      Download Model (1.5GB)
                    </button>
                  ) : (
                    <div className="w-full relative mt-4">
                      <div className="w-full bg-orange-200 dark:bg-orange-800 rounded-full h-2.5 overflow-hidden">
                        <div className="bg-orange-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${downloadProgress}%` }}></div>
                      </div>
                      <span className="text-xs text-orange-700 dark:text-orange-400 font-medium mt-1">{downloadProgress}%</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {translationError ? (
              <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-700 dark:text-red-400">
                <span>{translationError}</span>
              </div>
            ) : translatedText ? (
              <p className="whitespace-pre-wrap flex-1">{translatedText}</p>
            ) : (
              <p className="text-neutral-400 dark:text-neutral-500 italic flex-1 flex items-center justify-center">Translation will appear here...</p>
            )}
          </div>
        </div>

      </main>
    </div>
  )
}

export default App
