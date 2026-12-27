import { FileButton } from './FileButton'
import { readTextFile } from './files'

type Props = {
  accept?: string
  onOpen: (text: string) => void
  onError: (message: string) => void
}

export function OpenFileButton({ accept, onOpen, onError }: Props) {
  async function open(file: File) {
    try {
      onOpen(await readTextFile(file))
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Could not open the file.')
    }
  }

  return <FileButton label="Open file" accept={accept} onFile={(file) => void open(file)} />
}
