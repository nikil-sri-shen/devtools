import { useRef } from 'react'
import { readTextFile } from './files'

type Props = {
  accept?: string
  onOpen: (text: string) => void
  onError: (message: string) => void
}

export function OpenFileButton({ accept, onOpen, onError }: Props) {
  const input = useRef<HTMLInputElement>(null)

  async function open(file: File) {
    try {
      onOpen(await readTextFile(file))
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Could not open the file.')
    }
  }

  return (
    <>
      <button type="button" onClick={() => input.current?.click()}>
        Open file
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
          if (file) void open(file)
        }}
      />
    </>
  )
}
