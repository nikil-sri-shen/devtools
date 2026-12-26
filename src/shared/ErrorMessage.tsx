import type { ReactNode } from 'react'

type Props = { kind?: 'error' | 'warning'; children: ReactNode }

export function ErrorMessage({ kind = 'error', children }: Props) {
  return (
    <p className={`message ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <strong>{kind === 'error' ? 'Error:' : 'Warning:'}</strong> {children}
    </p>
  )
}
