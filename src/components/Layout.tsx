import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { AudioPlayer } from './AudioPlayer'

export function Layout() {
  return (
    <div className="h-full flex">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 overflow-auto bg-gradient-to-br from-bg via-bg to-surface">
          <Outlet />
        </main>
        <AudioPlayer />
      </div>
    </div>
  )
}
