import { useEffect, useState } from 'react'
import { Icon } from './Icon'

type Props = {
  /** A function is only called when copying, for text that is slow to make. */
  text: string | (() => string)
  label?: string
  className?: string
}

export function CopyButton({ text, label = 'Copy', className }: Props) {
  const [state, setState] = useState<'ready' | 'copied' | 'failed'>('ready')

  useEffect(() => {
    if (state === 'ready') return
    const timer = setTimeout(() => setState('ready'), state === 'copied' ? 2000 : 5000)
    return () => clearTimeout(timer)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(typeof text === 'string' ? text : text())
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
        disabled={!text}
        aria-live="polite"
        onClick={() => void copy()}
      >
        <Icon name={copied ? 'check' : 'copy'} />
        {copied ? 'Copied' : label}
      </button>
      {state === 'failed' && (
        <span role="status">Could not copy. Select the text and copy it yourself.</span>
      )}
    </>
  )
}
