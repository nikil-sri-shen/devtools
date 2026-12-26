import { useEffect, useState } from 'react'

export function CopyButton({ text }: { text: string }) {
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
        Copy
      </button>
      <span role="status">{message}</span>
    </>
  )
}
