import { parseJson, type JsonError } from './json'

self.onmessage = ({ data }: MessageEvent<string>) => {
  const parsed = parseJson(data)
  const error: JsonError | null = parsed.ok
    ? null
    : { message: parsed.message, line: parsed.line, column: parsed.column }
  self.postMessage(error)
}
