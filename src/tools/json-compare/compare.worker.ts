import { compareJson, type CompareOptions } from './logic'

export type CompareRequest = { left: string; right: string; options: CompareOptions }

self.onmessage = ({ data }: MessageEvent<CompareRequest>) => {
  self.postMessage(compareJson(data.left, data.right, data.options))
}
