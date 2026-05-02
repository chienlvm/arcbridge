import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, XCircle, Info, X } from 'lucide-react'
import type { ToastLevel } from '../../hooks/useNetworkSwitch'

interface ToastItem {
  id: number
  message: string
  level: ToastLevel
  duration: number
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  useEffect(() => {
    const handler = (e: Event) => {
      const { message, level, duration } = (e as CustomEvent).detail as {
        message: string
        level: ToastLevel
        duration: number
      }
      const id = Date.now()
      setToasts((prev) => [...prev, { id, message, level, duration }])
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, duration)
    }

    window.addEventListener('arc:toast', handler)
    return () => window.removeEventListener('arc:toast', handler)
  }, [])

  const dismiss = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id))

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 40, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.9 }}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl backdrop-blur border text-sm font-medium max-w-[340px] ${
              toast.level === 'success'
                ? 'bg-green-900/80 border-green-500/30 text-green-200'
                : toast.level === 'error'
                ? 'bg-red-900/80 border-red-500/30 text-red-200'
                : 'bg-[#1A1B23]/90 border-white/10 text-gray-200'
            }`}
          >
            {toast.level === 'success' ? (
              <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
            ) : toast.level === 'error' ? (
              <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              onClick={() => dismiss(toast.id)}
              className="flex-shrink-0 opacity-50 hover:opacity-100 transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
