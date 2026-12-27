import { useLayoutEffect, useRef, type ChangeEventHandler } from 'react'

/** Without a place, the whole text is wrong. The place is from `start` up to `end`. */
export type TextError = { message: string; start?: number; end?: number }

type Props = {
  id?: string
  'aria-label'?: string
  rows: number
  value: string
  onChange: ChangeEventHandler<HTMLTextAreaElement>
  error?: TextError
}

/** Laying out the text a second time is slow when the error is further than this. */
const MAX_MARKED = 200_000

/** A text box that underlines what is wrong. Pointing at it shows why. */
export function MarkedTextarea({ value, error, ...props }: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const { start = 0, end = 0 } = error ?? {}
  const hasPlace = end > start && end <= MAX_MARKED

  function followScroll() {
    if (!copy.current || !textarea.current) return
    copy.current.style.transform = `translateY(${-textarea.current.scrollTop}px)`
  }
  useLayoutEffect(followScroll)

  return (
    <div className="marked">
      <textarea
        {...props}
        ref={textarea}
        className={error && !hasPlace ? 'invalid' : undefined}
        autoComplete="off"
        spellCheck={false}
        value={value}
        aria-invalid={error !== undefined}
        title={error?.message}
        onScroll={followScroll}
      />
      {/* A text box cannot underline a part of its text, so an invisible copy on top does it. */}
      {hasPlace && (
        <div className="marked-copy" aria-hidden="true">
          <div ref={copy}>
            {value.slice(0, start)}
            <span className="invalid">{value.slice(start, end)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
