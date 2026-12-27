import { useRef } from 'react'
import { Icon } from './Icon'

type Props = {
  label: string
  accept?: string
  className?: string
  onFile: (file: File) => void
}

export function FileButton({ label, accept, className, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} onClick={() => input.current?.click()}>
        <Icon name="folder" />
        {label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Lets the same file be opened again.
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
    </>
  )
}
