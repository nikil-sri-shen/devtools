import { FileButton } from './FileButton'
import { openTextFile } from './files'

type Props = {
  accept?: string
  className?: string
  onOpen: (text: string) => void
  onError: (message: string) => void
}

export function OpenFileButton({ accept, className, onOpen, onError }: Props) {
  return (
    <FileButton
      label="Open file"
      accept={accept}
      className={className}
      onFile={(file) => void openTextFile(file, onOpen, onError)}
    />
  )
}
