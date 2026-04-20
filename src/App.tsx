import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Marketplace } from './pages/Marketplace'
import { Library } from './pages/Library'
import { Settings } from './pages/Settings'
import { useStore } from './state/store'

export default function App() {
  const boot = useStore(s => s.boot)

  useEffect(() => {
    // Boot sin arrancar audio: inicializamos engine + MIDI pero NO resumimos el AudioContext
    // (Chrome requiere gesto del usuario; el botón "Iniciar Audio" se ocupa).
    boot()
  }, [boot])

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/library" element={<Library />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  )
}
