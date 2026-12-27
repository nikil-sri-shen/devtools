import { useEffect } from 'react'
import { matchPath, Outlet, useLocation } from 'react-router'
import { tools } from '../tools/registry'
import { saveLastTool } from './lastTool'
import { Sidebar } from './Sidebar'
import { ThemeSelect } from './ThemeSelect'
import { ToolSearch } from './ToolSearch'

export function Layout() {
  const { pathname } = useLocation()
  const tool = tools.find(({ path }) => matchPath(path, pathname))

  useEffect(() => {
    document.title = tool ? `${tool.name} - DevTools` : 'DevTools'
    if (tool) saveLastTool(tool.id)
  }, [tool])

  return (
    <div className="layout">
      <header className="sidebar">
        <strong>DevTools</strong>
        <ToolSearch />
        <Sidebar />
        <ThemeSelect />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
