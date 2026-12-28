import { useEffect, useState } from 'react'
import { Icon } from './Icon'

type Content =
  /** A function is only called when copying, for text that is slow to make. */
  | { text: string | (() => string); image?: undefined }
  /** Makes a PNG. Undefined while there is nothing to copy. */
  | { text?: undefined; image: (() => Promise<Blob>) | undefined }

type Props = Content & {
  label?: string
  className?: string
}

export function CopyButton({ text, image, label = 'Copy', className }: Props) {
  const [state, setState] = useState<'ready' | 'copied' | 'failed'>('ready')

  useEffect(() => {
    if (state === 'ready') return
    const timer = setTimeout(() => setState('ready'), state === 'copied' ? 2000 : 5000)
    return () => clearTimeout(timer)
  }, [state])

  async function copy() {
    try {
      if (image) {
        // Safari only allows this when the image is still being made, and not after waiting for it.
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': image() })])
      } else if (text) {
        await navigator.clipboard.writeText(typeof text === 'string' ? text : text())
      }
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  const copied = state === 'copied'
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={!text && !image}
        aria-live="polite"
        onClick={() => void copy()}
      >
        <Icon name={copied ? 'check' : 'copy'} />
        {copied ? 'Copied' : label}
      </button>
      {state === 'failed' && (
        <span role="status">
          Could not copy. {image ? 'Download it instead.' : 'Select the text and copy it yourself.'}
        </span>
      )}
    </>
  )
}
