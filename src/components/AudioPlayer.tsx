import { Play, Pause, SkipBack, SkipForward, Volume2, Repeat, Shuffle, Upload, X } from 'lucide-react'
import { useStore } from '../state/store'
import { useState, useRef, useEffect } from 'react'
import clsx from 'clsx'

export function AudioPlayer() {
  const audioStarted = useStore(s => s.audioStarted)
  const levels = useStore(s => s.levels)
  const chain = useStore(s => s.chain)
  
  const [isPlaying, setIsPlaying] = useState(false)
  const [volume, setVolume] = useState(80)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  
  const audioRef = useRef<HTMLAudioElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const activePlugins = chain.filter(c => !c.bypassed)
  const currentPlugin = activePlugins[0]?.manifest.name || 'Sin plugins'

  // Cargar archivo de audio
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith('audio/')) {
      setAudioFile(file)
      const url = URL.createObjectURL(file)
      setAudioUrl(url)
      setIsPlaying(false)
    }
  }

  // Play/Pause
  const togglePlayPause = () => {
    if (!audioRef.current) return
    
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
    setIsPlaying(!isPlaying)
  }

  // Actualizar tiempo
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const updateTime = () => setCurrentTime(audio.currentTime)
    const updateDuration = () => setDuration(audio.duration)
    const handleEnded = () => setIsPlaying(false)

    audio.addEventListener('timeupdate', updateTime)
    audio.addEventListener('loadedmetadata', updateDuration)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('timeupdate', updateTime)
      audio.removeEventListener('loadedmetadata', updateDuration)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [audioUrl])

  // Actualizar volumen
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume / 100
    }
  }, [volume])

  // Formatear tiempo
  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Remover archivo
  const removeAudioFile = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
    }
    setAudioUrl(null)
    setAudioFile(null)
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
  }

  // Visualizador de onda simple (barras animadas)
  const bars = Array.from({ length: 60 }, (_, i) => {
    const intensity = isPlaying ? Math.abs(Math.sin(i * 0.5 + currentTime * 2)) : 0
    return (
      <div
        key={i}
        className="flex-1 bg-gold/30 rounded-sm transition-all duration-75"
        style={{
          height: `${20 + intensity * 60}%`,
          opacity: isPlaying ? 0.3 + intensity * 0.7 : 0.2,
        }}
      />
    )
  })

  return (
    <div className="h-20 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center px-6 gap-6">
      {/* Audio element oculto */}
      <audio ref={audioRef} src={audioUrl || undefined} />
      
      {/* Input file oculto */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Info de audio/plugin actual */}
      <div className="w-48 min-w-0">
        {audioFile ? (
          <>
            <div className="text-sm font-semibold text-text-primary truncate flex items-center gap-2">
              {audioFile.name}
              <button
                onClick={removeAudioFile}
                className="w-4 h-4 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <X size={12} className="text-text-muted" />
              </button>
            </div>
            <div className="text-xs text-text-muted truncate">
              {(audioFile.size / 1024 / 1024).toFixed(2)} MB
            </div>
          </>
        ) : (
          <>
            <div className="text-sm font-semibold text-text-primary truncate">
              {currentPlugin}
            </div>
            <div className="text-xs text-text-muted truncate">
              {activePlugins.length} efectos activos
            </div>
          </>
        )}
      </div>

      {/* Controles de reproducción */}
      <div className="flex items-center gap-3">
        {!audioFile ? (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-10 h-10 rounded-full bg-gold hover:bg-gold-bright flex items-center justify-center transition-all shadow-lg hover:shadow-glow-gold"
            title="Cargar audio"
          >
            <Upload size={18} className="text-bg" />
          </button>
        ) : (
          <>
            <button className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
              <Shuffle size={14} />
            </button>
            <button className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
              <SkipBack size={16} />
            </button>
            <button
              onClick={togglePlayPause}
              className="w-10 h-10 rounded-full bg-gold hover:bg-gold-bright flex items-center justify-center transition-all shadow-lg hover:shadow-glow-gold"
            >
              {isPlaying ? (
                <Pause size={18} className="text-bg" fill="currentColor" />
              ) : (
                <Play size={18} className="text-bg ml-0.5" fill="currentColor" />
              )}
            </button>
            <button className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
              <SkipForward size={16} />
            </button>
            <button className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
              <Repeat size={14} />
            </button>
          </>
        )}
      </div>

      {/* Visualizador de onda */}
      <div className="flex-1 h-12 flex items-end gap-0.5 px-8">
        {bars}
      </div>

      {/* Tiempo */}
      <div className="flex items-center gap-2 text-xs text-text-secondary tabular-nums min-w-[100px]">
        <span>{formatTime(currentTime)}</span>
        <span className="text-text-muted">/</span>
        <span>{formatTime(duration)}</span>
      </div>

      {/* Control de volumen */}
      <div className="flex items-center gap-3 w-32">
        <Volume2 size={16} className="text-text-secondary" />
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="flex-1 h-1 bg-white/10 rounded-full appearance-none cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-3
            [&::-webkit-slider-thumb]:h-3
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-gold
            [&::-webkit-slider-thumb]:cursor-pointer
            [&::-webkit-slider-thumb]:shadow-lg
            hover:[&::-webkit-slider-thumb]:bg-gold-bright"
        />
      </div>
    </div>
  )
}
