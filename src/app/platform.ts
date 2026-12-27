export const isMac = navigator.platform.startsWith('Mac')

/** How a shortcut is written on this computer. */
export const shortcut = (key: string) => (isMac ? `⌘${key}` : `Ctrl+${key}`)
