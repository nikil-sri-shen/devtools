import type { QrStyle } from '../../shared/preferences'
import type { Drawing } from './logic'

const MAX_LOGO_MB = 10
/** Logos are made this small, so they do not make the SVG file huge. */
const LOGO_PIXELS = 512

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load the image.'))
    image.src = url
  })
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Could not read the file.'))
    reader.readAsDataURL(file)
  })
}

function makeCanvas(width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot draw images.')
  return { canvas, context }
}

/**
 * The image as a square PNG in a data URL. Drawing it again removes everything but its pixels, such
 * as scripts in an SVG or the place a photo was taken. The error message can be shown to the user.
 */
export async function readLogo(file: File): Promise<string> {
  if (file.size > MAX_LOGO_MB * 1024 * 1024) {
    throw new Error(`"${file.name}" is larger than ${MAX_LOGO_MB} MB.`)
  }
  let image: HTMLImageElement
  try {
    image = await loadImage(await readDataUrl(file))
  } catch {
    throw new Error(`"${file.name}" is not an image that this browser can open.`)
  }
  const { naturalWidth, naturalHeight } = image
  if (!naturalWidth || !naturalHeight) throw new Error(`"${file.name}" has no size.`)
  const { canvas, context } = makeCanvas(LOGO_PIXELS)
  const scale = LOGO_PIXELS / Math.max(naturalWidth, naturalHeight)
  const [width, height] = [naturalWidth * scale, naturalHeight * scale]
  context.drawImage(image, (LOGO_PIXELS - width) / 2, (LOGO_PIXELS - height) / 2, width, height)
  return canvas.toDataURL('image/png')
}

/** Draws the same as toSvg(). Browsers do not all wait for a logo inside an SVG. */
export async function toPng(drawing: Drawing, style: QrStyle, logo: string | null): Promise<Blob> {
  const { canvas, context } = makeCanvas(style.size)
  if (!style.transparent) {
    context.fillStyle = style.background
    context.fillRect(0, 0, style.size, style.size)
  }
  context.scale(style.size / drawing.width, style.size / drawing.width)
  context.fillStyle = style.foreground
  context.fill(new Path2D(drawing.path), 'evenodd')
  if (logo && drawing.logo) {
    const { at, width } = drawing.logo
    context.imageSmoothingQuality = 'high'
    context.drawImage(await loadImage(logo), at, at, width, width)
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not make the image.'))
    }, 'image/png'),
  )
}
