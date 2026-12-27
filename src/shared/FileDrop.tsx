import { useState, type DragEvent, type ReactNode } from 'react'
import { openTextFile } from './files'

type Props = {
  label: string
  onOpen: (text: string) => void
  onError: (message: string) => void
  children: ReactNode
}

const hasFile = (event: DragEvent) => event.dataTransfer.types.includes('Files')

/** A panel that opens a text file dropped anywhere on it. */
export function FileDrop({ label, onOpen, onError, children }: Props) {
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
        if (file) void openTextFile(file, onOpen, onError)
      }}
    >
      {children}
    </section>
  )
}
