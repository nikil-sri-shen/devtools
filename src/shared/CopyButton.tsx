import { useEffect, useState } from 'react'

type Props = { text: string; label?: string }

export function CopyButton({ text, label = 'Copy' }: Props) {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3000)
    return () => clearTimeout(timer)
  }, [message])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied')
    } catch {
      setMessage('Could not copy. Select the text and copy it yourself.')
    }
  }

  return (
    <>
      <button type="button" disabled={!text} onClick={() => void copy()}>
        {label}
      </button>
      <span role="status">{message}</span>
    </>
  )
}
