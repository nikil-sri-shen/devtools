const paths = {
  binary: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  braces:
    'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1',
  check: 'm4 12 5 5L20 6',
  clear: 'm6 6 12 12M18 6 6 18',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  collapse: 'M4 12h16M8 3l4 4 4-4M8 21l4-4 4 4',
  columns: 'M4 4h6v16H4zM14 4h6v16h-6z',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  down: 'm6 9 6 6 6-6',
  expand: 'M4 12h16M8 7l4-4 4 4M8 17l4 4 4-4',
  file: 'M6 2h8l5 5v15H6zM14 2v5h5M9 13h7M9 17h7',
  folder: 'M3 19V5h6l2 3h10v11z',
  hash: 'M4 9h16M4 15h16M10 3 8 21M16 3l-2 18',
  key: 'M7.5 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM11.4 11.6 21 2M16 7l3 3',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2M14 20h2M19 20h1',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  sidebar: 'M3 4h18v16H3zM9 4v16',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  swap: 'M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4',
  text: 'M4 6h7M4 12h5M4 18h7M15 6h5M17 12h3M15 18h5',
  tree: 'M4 3v15h7M4 8h7M11 5h9v6h-9zM11 15h9v6h-9z',
  up: 'm6 15 6-6 6 6',
}

export type IconName = keyof typeof paths

/** Only decoration. The control around it needs its own name. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
