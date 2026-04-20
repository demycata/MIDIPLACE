import { Play, Pause, SkipBack, SkipForward, Volume2, Repeat, Shuffle, Upload, X, Music, MoreVertical } from 'lucide-react'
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
  const [showMenu, setShowMenu] = useState(false)

  const audioRef = useRef<HTMLAudioElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const activePlugins = chain.filter(c => !c.bypassed)
  const currentPlugin = activePlugins[0]?.manifest.name || 'Sin plugins'

  // Cerrar menú al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false)
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showMenu])

  // Cargar archivo de audio
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith('audio/')) {
      setAudioFile(file)
      const url = URL.createObjectURL(file)
      setAudioUrl(url)
      setIsPlaying(false)
      setShowMenu(false)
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
    setShowMenu(false)
  }

  // Visualizador de onda simple (barras animadas)
  const bars = Array.from({ length: 60 }, (_, i) => {
    const intensity = isPlaying ? Math.abs(Math.sin(i * 0.5 + currentTime * 2)) : 0
    return (
      <div
        key={i}
        className="flex-1 bg-gradient-to-t from-gold/20 to-gold/60 rounded-sm transition-all duration-75"
        style={{
          height: `${20 + intensity * 60}%`,
          opacity: isPlaying ? 0.4 + intensity * 0.6 : 0.2,
        }}
      />
    )
  })

  // Barra de progreso
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="h-20 bg-black/80 backdrop-blur-md border-t border-white/10 flex flex-col">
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

      {/* Parte superior: Info + Visualizador + Barra de progreso */}
      <div className="flex-1 flex flex-col justify-center px-6 gap-2">
        {/* Fila superior: Info + Controles + Visualizador + Volumen */}
        <div className="flex items-center gap-6">
          {/* Info de audio/plugin actual */}
          <div className="w-56 min-w-0 relative" ref={menuRef}>
            {audioFile ? (
              <>
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="text-sm font-semibold text-text-primary truncate flex items-center gap-2 hover:text-gold transition-colors w-full"
                >
                  <Music size={14} className="text-gold shrink-0" />
                  <span className="truncate">{audioFile.name}</span>
                  <MoreVertical size={14} className="text-text-muted shrink-0" />
                </button>
                <div className="text-xs text-text-muted truncate">
                  {(audioFile.size / 1024 / 1024).toFixed(2)} MB
                </div>

                {/* Menú Liquid Glass - abre hacia arriba */}
                {showMenu && (
                  <div className="absolute bottom-full left-0 mb-2 w-56 bg-black/70 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden">
                    <div className="p-2 space-y-1">
                      <button
                        onClick={() => {
                          fileInputRef.current?.click()
                          setShowMenu(false)
                        }}
                        className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-white/10 flex items-center gap-2 transition-colors"
                      >
                        <Upload size={14} className="text-gold" />
                        <span className="text-text-primary">Cambiar archivo</span>
                      </button>
                      <button
                        onClick={removeAudioFile}
                        className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-white/10 flex items-center gap-2 transition-colors"
                      >
                        <X size={14} className="text-red-400" />
                        <span className="text-red-400">Eliminar</span>
                      </button>
                    </div>
                  </div>
                )}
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
          <div className="flex items-center gap-2">
            {!audioFile ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-9 h-9 rounded-full bg-gold/20 border border-gold/30 hover:bg-gold/30 flex items-center justify-center transition-all"
                title="Cargar audio"
              >
                <Upload size={16} className="text-gold" />
              </button>
            ) : (
              <>
                <button className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
                  <Shuffle size={13} />
                </button>
                <button className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
                  <SkipBack size={14} />
                </button>
                <button
                  onClick={togglePlayPause}
                  className="w-10 h-10 rounded-full bg-gradient-to-br from-gold to-gold-bright flex items-center justify-center transition-all shadow-lg hover:shadow-glow-gold hover:scale-105"
                >
                  {isPlaying ? (
                    <Pause size={18} className="text-bg" fill="currentColor" />
                  ) : (
                    <Play size={18} className="text-bg ml-0.5" fill="currentColor" />
                  )}
                </button>
                <button className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
                  <SkipForward size={14} />
                </button>
                <button className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors text-text-secondary hover:text-text-primary">
                  <Repeat size={13} />
                </button>
              </>
            )}
          </div>

          {/* Visualizador de onda */}
          <div className="flex-1 h-12 flex items-end gap-0.5 px-4">
            {bars}
          </div>

          {/* Control de volumen */}
          <div className="flex items-center gap-2 w-28">
            <Volume2 size={14} className="text-text-secondary" />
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

        {/* Barra de progreso */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-secondary tabular-nums w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <div className="flex-1 h-1.5 bg-white/10 rounded-full relative group cursor-pointer">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-gold/60 to-gold rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={(e) => {
                if (audioRef.current) {
                  audioRef.current.currentTime = Number(e.target.value)
                  setCurrentTime(Number(e.target.value))
                }
              }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-gold rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
              style={{ left: `calc(${progressPercent}% - 6px)` }}
            />
          </div>
          <span className="text-xs text-text-secondary tabular-nums w-10">
            {formatTime(duration)}
          </span>
        </div>
      </div>
    </div>
  )
}
