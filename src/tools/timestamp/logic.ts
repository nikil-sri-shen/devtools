export const units = ['auto', 'seconds', 'milliseconds'] as const
export type Unit = (typeof units)[number]

export type TimestampResult =
  { ok: true; milliseconds: number; readAs: string } | { ok: false; message: string }

/** The largest time that a JavaScript date can hold. */
const MAX_MILLISECONDS = 8_640_000_000_000_000

/** Both limits are in the year 5138: the first as seconds, the second as milliseconds. */
const SECONDS_LIMIT = 100_000_000_000
const MILLISECONDS_LIMIT = SECONDS_LIMIT * 1000

const ISO =
  /^((?:\d{4}|[+-]\d{6})-(\d{2})-(\d{2}))(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?) ?(Z|[+-]\d{2}(?::?\d{2})?)?)?$/i

/** Reads a Unix time or an ISO 8601 date. `unit` is only used for numbers. */
export function parseTimestamp(input: string, unit: Unit): TimestampResult {
  const text = input.trim()
  return /^[+-]?\d+(\.\d+)?$/.test(text) ? parseUnix(Number(text), unit) : parseIso(text)
}

function parseUnix(value: number, unit: Unit): TimestampResult {
  const size = Math.abs(value)
  if (unit === 'auto' && size >= MILLISECONDS_LIMIT) {
    return {
      ok: false,
      message:
        'This number is too large for seconds or milliseconds. It may be in microseconds or nanoseconds.',
    }
  }
  const seconds = unit === 'seconds' || (unit === 'auto' && size < SECONDS_LIMIT)
  const milliseconds = Math.round(seconds ? value * 1000 : value)
  if (Math.abs(milliseconds) > MAX_MILLISECONDS) {
    return { ok: false, message: `This number is out of range for ${unit}.` }
  }
  return { ok: true, milliseconds, readAs: seconds ? 'Unix seconds' : 'Unix milliseconds' }
}

function parseIso(text: string): TimestampResult {
  const match = ISO.exec(text)
  if (!match) {
    return {
      ok: false,
      message: 'Enter a Unix time such as 1767225600, or a date such as 2026-01-01T05:30:00+05:30.',
    }
  }
  const [, date = '', month, day, time, zone] = match

  // Date.parse can turn 30 February into 2 March, so check the day first.
  const midnight = new Date(`${date}T00:00:00Z`)
  const exists =
    !Number.isNaN(midnight.getTime()) &&
    midnight.getUTCMonth() + 1 === Number(month) &&
    midnight.getUTCDate() === Number(day)
  const milliseconds = exists
    ? Date.parse(time === undefined ? `${date}T00:00:00Z` : `${date}T${time}${readZone(zone)}`)
    : NaN
  if (Number.isNaN(milliseconds)) {
    return { ok: false, message: 'This date or time does not exist.' }
  }

  let readAs = 'ISO 8601'
  if (time === undefined) readAs = 'ISO 8601 date, at midnight UTC'
  else if (zone === undefined) readAs = 'ISO 8601 without a time zone, in browser local time'
  return { ok: true, milliseconds, readAs }
}

/** Date.parse needs "+05:30", but "+0530" and "+05" are also valid ISO 8601. */
function readZone(zone = ''): string {
  if (zone === '' || zone.toUpperCase() === 'Z') return zone.toUpperCase()
  const digits = zone.slice(1).replace(':', '').padEnd(4, '0')
  return `${zone[0]}${digits.slice(0, 2)}:${digits.slice(2)}`
}

/** For people. Shows milliseconds only when there are any. */
export function formatTime(milliseconds: number, timeZone?: string, locale?: string): string {
  return new Date(milliseconds).toLocaleString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: milliseconds % 1000 === 0 ? undefined : 3,
    hourCycle: 'h23',
    timeZone,
  })
}
