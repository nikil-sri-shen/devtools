import { useRef } from 'react'

type Props = { label: string; accept?: string; onFile: (file: File) => void }

export function FileButton({ label, accept, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" onClick={() => input.current?.click()}>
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
