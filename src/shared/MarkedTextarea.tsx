import { Fragment, useLayoutEffect, useRef, type ChangeEventHandler } from 'react'

/** Without a place, the whole text is wrong. The place is from `start` up to `end`. */
export type TextError = { message: string; start?: number; end?: number }

export type TextPart = { start: number; end: number; className: string }

type Props = {
  id?: string
  'aria-label'?: string
  /** Without it, the box fills its panel. */
  rows?: number
  placeholder?: string
  value: string
  onChange: ChangeEventHandler<HTMLTextAreaElement>
  error?: TextError
  /** Parts to colour while there is no error, in order. */
  parts?: TextPart[]
}

/** Laying out the text a second time is slow when the error is further than this. */
const MAX_MARKED = 200_000

/** A text box that underlines what is wrong. Pointing at it shows why. */
export function MarkedTextarea({ value, error, parts = [], ...props }: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const { start = 0, end = 0 } = error ?? {}
  const hasPlace = end > start && end <= MAX_MARKED
  const marks = error ? (hasPlace ? [{ start, end, className: 'invalid' }] : []) : parts
  const last = marks.at(-1)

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
      {/* A text box cannot mark a part of its text, so an invisible copy on top does it. */}
      {last && last.end <= MAX_MARKED && (
        <div className="marked-copy" aria-hidden="true">
          <div ref={copy}>
            {marks.map((mark, index) => (
              <Fragment key={mark.start}>
                {value.slice(marks[index - 1]?.end ?? 0, mark.start)}
                <span className={mark.className}>{value.slice(mark.start, mark.end)}</span>
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
