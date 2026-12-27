/** For example "13 lines · 210 B". */
export function measure(text: string): string {
  let lines = 1
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) lines++
  const bytes = new Blob([text]).size
  const size =
    bytes < 1000
      ? `${bytes} B`
      : bytes < 1_000_000
        ? `${(bytes / 1000).toFixed(1)} kB`
        : `${(bytes / 1_000_000).toFixed(1)} MB`
  return `${lines.toLocaleString('en')} ${lines === 1 ? 'line' : 'lines'} · ${size}`
}
