import type { ComponentProps } from 'react'
import { downloadText } from './files'
import { Icon, type IconName } from './Icon'

type Props = ComponentProps<'button'> & { icon: IconName }

/** A quiet button for actions that are not the main one of a page. */
export function ActionButton({ icon, children, ...props }: Props) {
  return (
    <button type="button" className="quiet" {...props}>
      <Icon name={icon} />
      {children}
    </button>
  )
}

/** Only a picture. The label is read by screen readers, and shown when pointing at it. */
export function IconButton({ label, ...props }: Props & { label: string }) {
  return <ActionButton aria-label={label} title={label} {...props} />
}

type DownloadProps = { name: string; text: string; type?: string }

export function DownloadButton({ name, text, type }: DownloadProps) {
  return (
    <ActionButton icon="download" disabled={!text} onClick={() => downloadText(name, text, type)}>
      Download
    </ActionButton>
  )
}
