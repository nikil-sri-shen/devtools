/** Reads a UTF-8 text file. The error message can be shown to the user. */
export async function readTextFile(file: File): Promise<string> {
  let bytes: ArrayBuffer
  try {
    bytes = await file.arrayBuffer()
  } catch {
    throw new Error(`Could not read "${file.name}".`)
  }

  let text: string | undefined
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // Not UTF-8. Handled below.
  }
  if (text === undefined || text.includes('\0')) {
    throw new Error(`"${file.name}" is not a UTF-8 text file.`)
  }
  return text
}

export async function openTextFile(
  file: File,
  onOpen: (text: string) => void,
  onError: (message: string) => void,
): Promise<void> {
  try {
    onOpen(await readTextFile(file))
  } catch (error) {
    onError(error instanceof Error ? error.message : 'Could not open the file.')
  }
}

export function downloadText(name: string, text: string, type = 'text/plain'): void {
  downloadBlob(name, new Blob([text], { type }))
}

export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
