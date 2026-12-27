import { diffLines, type Diff, type DiffOptions } from './diff'

export type DiffRequest = { left: string[]; right: string[]; options: DiffOptions }

self.onmessage = ({ data }: MessageEvent<DiffRequest>) => {
  const diff: Diff = diffLines(data.left, data.right, data.options)
  self.postMessage(diff)
}
