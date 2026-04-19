import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { AudioPlayer } from './AudioPlayer'

export function Layout() {
  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-auto bg-gradient-to-br from-bg via-bg to-surface">
          <Outlet />
        </main>
      </div>
      <AudioPlayer />
    </div>
  )
}
