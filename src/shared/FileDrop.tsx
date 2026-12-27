import { useState, type DragEvent, type ReactNode } from 'react'

type Props = {
  label: string
  onFile: (file: File, half: 'left' | 'right') => void
  children: ReactNode
}

const hasFile = (event: DragEvent) => event.dataTransfer.types.includes('Files')

/** A panel that takes a file dropped anywhere on it. */
export function FileDrop({ label, onFile, children }: Props) {
  const [over, setOver] = useState(false)
  return (
    <section
      aria-label={label}
      className={over ? 'panel drop-target' : 'panel'}
      // Capture: the editor would otherwise handle the file itself.
      onDragOverCapture={(event) => {
        if (!hasFile(event)) return
        event.preventDefault()
        event.stopPropagation()
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDropCapture={(event) => {
        setOver(false)
        if (!hasFile(event)) return
        event.preventDefault()
        event.stopPropagation()
        const file = event.dataTransfer.files[0]
        const box = event.currentTarget.getBoundingClientRect()
        if (file) onFile(file, event.clientX < box.left + box.width / 2 ? 'left' : 'right')
      }}
    >
      {children}
    </section>
  )
}
