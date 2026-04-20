# Code Snippets - Implementaciones Útiles

## 🎵 Integrar AudioPlayer con el Engine Real

### 1. Conectar Play/Pause al AudioEngine

```typescript
// En AudioPlayer.tsx
import { useStore } from '../state/store'

export function AudioPlayer() {
  const audioStarted = useStore(s => s.audioStarted)
  const startAudio = useStore(s => s.startAudio)
  const stopAudio = useStore(s => s.stopAudio)
  
  const handlePlayPause = () => {
    if (audioStarted) {
      stopAudio()
    } else {
      startAudio()
    }
  }

  return (
    <button onClick={handlePlayPause}>
      {audioStarted ? <Pause /> : <Play />}
    </button>
  )
}
```

### 2. Visualizador de Onda en Tiempo Real

```typescript
// Actualizar el visualizador con datos reales del AnalyserNode
import { useEffect, useRef } from 'react'

export function WaveformVisualizer() {
  const engine = useStore(s => s.engine)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  
  useEffect(() => {
    if (!engine?.outputAnalyser || !canvasRef.current) return
    
    const analyser = engine.outputAnalyser
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')!
    
    let animationId: number
    
    const draw = () => {
      analyser.getByteFrequencyData(dataArray)
      
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      
      const barWidth = canvas.width / 60
      const barCount = 60
      
      for (let i = 0; i < barCount; i++) {
        const dataIndex = Math.floor(i * bufferLength / barCount)
        const height = (dataArray[dataIndex] / 255) * canvas.height
        
        ctx.fillStyle = `rgba(212, 165, 116, ${0.3 + (dataArray[dataIndex] / 255) * 0.7})`
        ctx.fillRect(
          i * barWidth, 
          canvas.height - height, 
          barWidth - 2, 
          height
        )
      }
      
      animationId = requestAnimationFrame(draw)
    }
    
    draw()
    
    return () => cancelAnimationFrame(animationId)
  }, [engine])
  
  return <canvas ref={canvasRef} width={600} height={48} />
}
```

### 3. Control de Volumen Funcional

```typescript
// En AudioPlayer.tsx
const engine = useStore(s => s.engine)
const [volume, setVolume] = useState(80)

const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const newVolume = Number(e.target.value)
  setVolume(newVolume)
  
  if (engine?.master) {
    // Convertir 0-100 a 0-1 (ganancia lineal)
    engine.master.gain.value = newVolume / 100
  }
}

return (
  <input
    type="range"
    min="0"
    max="100"
    value={volume}
    onChange={handleVolumeChange}
  />
)
```

## 🎨 Componentes de UI Adicionales

### Modal para Detalles de Plugin

```typescript
// components/PluginDetailModal.tsx
import { X } from 'lucide-react'

interface Props {
  plugin: PluginManifest
  onClose: () => void
}

export function PluginDetailModal({ plugin, onClose }: Props) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface border border-white/10 rounded-2xl p-8 max-w-2xl w-full mx-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-text-primary mb-2">
              {plugin.name}
            </h2>
            <p className="text-sm text-text-muted uppercase tracking-wide">
              {plugin.vendor}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <X size={20} className="text-text-secondary" />
          </button>
        </div>
        
        {/* Content */}
        <div className="space-y-6">
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide mb-2">
              Descripción
            </h3>
            <p className="text-text-secondary leading-relaxed">
              {plugin.description}
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5 rounded-lg p-4">
              <div className="text-xs text-text-muted uppercase tracking-wide mb-1">
                Categoría
              </div>
              <div className="text-text-primary font-semibold">
                {plugin.category}
              </div>
            </div>
            <div className="bg-white/5 rounded-lg p-4">
              <div className="text-xs text-text-muted uppercase tracking-wide mb-1">
                Precio
              </div>
              <div className="text-gold font-bold text-lg">
                {plugin.price === 0 ? 'Gratis' : `$${plugin.price}`}
              </div>
            </div>
          </div>
          
          {/* Tags */}
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide mb-2">
              Etiquetas
            </h3>
            <div className="flex flex-wrap gap-2">
              {plugin.tags.map(tag => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-md bg-white/5 border border-white/10 text-text-secondary text-xs font-medium"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
```

### Toast Notifications

```typescript
// components/Toast.tsx
import { CheckCircle2, XCircle, Info, AlertTriangle } from 'lucide-react'
import { useEffect } from 'react'

type ToastType = 'success' | 'error' | 'info' | 'warning'

interface Props {
  type: ToastType
  message: string
  onClose: () => void
  duration?: number
}

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
}

const styles = {
  success: 'bg-gold/10 border-gold/30 text-gold',
  error: 'bg-red-500/10 border-red-500/30 text-red-400',
  info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
  warning: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400',
}

export function Toast({ type, message, onClose, duration = 3000 }: Props) {
  const Icon = icons[type]
  
  useEffect(() => {
    const timer = setTimeout(onClose, duration)
    return () => clearTimeout(timer)
  }, [duration, onClose])
  
  return (
    <div className={`
      fixed bottom-24 right-6 z-50
      flex items-center gap-3 px-4 py-3 rounded-lg
      border backdrop-blur-sm shadow-lg
      animate-in slide-in-from-bottom-5 duration-300
      ${styles[type]}
    `}>
      <Icon size={20} />
      <span className="text-sm font-medium">{message}</span>
      <button onClick={onClose} className="ml-2 hover:opacity-70">
        <XCircle size={16} />
      </button>
    </div>
  )
}

// Store para manejar toasts
import { create } from 'zustand'

interface ToastState {
  toasts: Array<{ id: string; type: ToastType; message: string }>
  addToast: (type: ToastType, message: string) => void
  removeToast: (id: string) => void
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (type, message) => {
    const id = Math.random().toString(36).slice(2)
    set(state => ({
      toasts: [...state.toasts, { id, type, message }]
    }))
  },
  removeToast: (id) => {
    set(state => ({
      toasts: state.toasts.filter(t => t.id !== id)
    }))
  },
}))

// Uso:
const { addToast } = useToastStore()
addToast('success', 'Plugin instalado correctamente')
```

### Loading Spinner

```typescript
// components/LoadingSpinner.tsx
export function LoadingSpinner({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  )
}

// Uso:
<LoadingSpinner size={24} className="text-gold" />
```

## 🎛️ Mejoras de UX

### Sidebar Colapsable (Móvil)

```typescript
// components/Sidebar.tsx
import { Menu, X } from 'lucide-react'
import { useState } from 'react'

export function Sidebar() {
  const [isOpen, setIsOpen] = useState(false)
  
  return (
    <>
      {/* Toggle móvil */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 w-10 h-10 rounded-lg bg-surface border border-white/10 flex items-center justify-center"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      
      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-40
        w-64 bg-black/90 backdrop-blur-sm
        transform transition-transform duration-300
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Contenido del sidebar */}
      </aside>
      
      {/* Overlay móvil */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
        />
      )}
    </>
  )
}
```

### Keyboard Shortcuts

```typescript
// hooks/useKeyboardShortcuts.ts
import { useEffect } from 'react'

export function useKeyboardShortcuts() {
  const { audioStarted, startAudio, stopAudio } = useStore()
  
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Space: Play/Pause
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault()
        audioStarted ? stopAudio() : startAudio()
      }
      
      // Cmd/Ctrl + K: Abrir búsqueda de plugins
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        // Abrir modal de búsqueda
      }
    }
    
    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [audioStarted, startAudio, stopAudio])
}

// Uso en App.tsx:
function App() {
  useKeyboardShortcuts()
  // ...
}
```

### Drag & Drop para Archivos

```typescript
// components/FileDropZone.tsx
import { Upload } from 'lucide-react'
import { useState } from 'react'

export function FileDropZone({ onFileDrop }: { onFileDrop: (file: File) => void }) {
  const [isDragging, setIsDragging] = useState(false)
  
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    
    const file = e.dataTransfer.files[0]
    if (file && file.type.startsWith('audio/')) {
      onFileDrop(file)
    }
  }
  
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`
        border-2 border-dashed rounded-xl p-12 text-center
        transition-all duration-300
        ${isDragging 
          ? 'border-gold bg-gold/5 scale-105' 
          : 'border-white/10 hover:border-white/20'}
      `}
    >
      <Upload size={48} className={`mx-auto mb-4 ${isDragging ? 'text-gold' : 'text-text-muted'}`} />
      <p className="text-text-primary font-semibold mb-1">
        Arrastra un archivo de audio aquí
      </p>
      <p className="text-sm text-text-muted">
        o haz clic para seleccionar
      </p>
    </div>
  )
}
```

## 🔧 Utilidades

### Format Time

```typescript
// utils/formatTime.ts
export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Uso:
formatTime(125) // "2:05"
```

### Debounce Hook

```typescript
// hooks/useDebounce.ts
import { useEffect, useState } from 'react'

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value)
  
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  
  return debouncedValue
}

// Uso:
const [search, setSearch] = useState('')
const debouncedSearch = useDebounce(search, 500)

useEffect(() => {
  // Hacer búsqueda con debouncedSearch
}, [debouncedSearch])
```

### Local Storage Hook

```typescript
// hooks/useLocalStorage.ts
import { useState, useEffect } from 'react'

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) : initialValue
  })
  
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  
  return [value, setValue] as const
}

// Uso:
const [volume, setVolume] = useLocalStorage('audioVolume', 80)
```

---

Estos snippets te ayudarán a extender la funcionalidad del proyecto manteniendo la coherencia del diseño Voicebox.
