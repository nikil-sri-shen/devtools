import { useEffect, useEffectEvent, useState } from 'react'
import { Link, matchPath, Outlet, useLocation } from 'react-router'
import { Icon } from '../shared/Icon'
import { readPreferences, savePreferences } from '../shared/preferences'
import { tools } from '../tools/registry'
import { isMac, shortcut } from './platform'
import { Logo } from './Logo'
import { saveRecentTool } from './recentTools'
import { Sidebar } from './Sidebar'
import { ThemeSelect } from './ThemeSelect'
import { ToolSearch } from './ToolSearch'

export function Layout() {
  const { pathname, key } = useLocation()
  const tool = tools.find(({ path }) => matchPath(path, pathname))
  const [collapsed, setCollapsed] = useState(() => readPreferences().sidebarCollapsed)
  /** Phones only: the visit in which the menu was opened, so opening a tool closes it. */
  const [menuOpenedAt, setMenuOpenedAt] = useState<string | null>(null)
  const menuOpen = menuOpenedAt === key

  useEffect(() => {
    document.title = tool ? `${tool.name} - DevTools` : 'DevTools'
    if (tool) saveRecentTool(tools, tool)
  }, [tool])

  const toggleMenu = () => setMenuOpenedAt(menuOpen ? null : key)

  function toggleSidebar() {
    setCollapsed(!collapsed)
    savePreferences({ sidebarCollapsed: !collapsed })
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && menuOpen) setMenuOpenedAt(null)
    // On a Mac, Control+B moves the cursor back in a text box.
    const modifier = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
    if (!modifier || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'b') return
    event.preventDefault()
    event.stopPropagation()
    // The same width as in app.css.
    if (window.matchMedia('(max-width: 760px)').matches) toggleMenu()
    else toggleSidebar()
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handleKey(event)
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true })
  }, [])

  useEffect(() => {
    // A file dropped next to an editor would replace the whole site, and lose all input.
    function ignoreFile(event: DragEvent) {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', ignoreFile)
    window.addEventListener('drop', ignoreFile)
    return () => {
      window.removeEventListener('dragover', ignoreFile)
      window.removeEventListener('drop', ignoreFile)
    }
  }, [])

  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <div className={`layout${collapsed ? ' collapsed' : ''}${menuOpen ? ' menu-open' : ''}`}>
      <div className="topbar">
        <button
          type="button"
          className="quiet"
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={toggleMenu}
        >
          <Icon name="menu" />
        </button>
        <Link to="/" className="brand">
          <Logo />
          DevTools
        </Link>
      </div>
      <header className="sidebar">
        <div className="sidebar-top">
          <Link to="/" className="brand" aria-label="DevTools home">
            <Logo />
            <span className="brand-name">DevTools</span>
          </Link>
          <button
            type="button"
            className="quiet"
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={`${toggleLabel} (${shortcut('B')})`}
            onClick={toggleSidebar}
          >
            <Icon name="sidebar" />
          </button>
        </div>
        <ToolSearch />
        <Sidebar />
        <ThemeSelect />
      </header>
      {menuOpen && <div className="scrim" onClick={toggleMenu} />}
      <main>
        <Outlet />
      </main>
    </div>
  )
}
