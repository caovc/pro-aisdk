export async function readImage(file: File) {
  if (!/image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP up to 8 MB.')
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result)), { once: true })
    reader.addEventListener('error', () => reject(new Error('The local file could not be read.')), { once: true })
    reader.readAsDataURL(file)
  })
  const image = new Image()
  image.src = data
  try { await image.decode() } catch { throw new Error('This file could not be decoded as an image.') }
  if (image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error('Choose an image under 16 megapixels.')
  return data
}

export type MergeMode = 'Side by side' | 'Blend' | 'Inset'

function cover(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const neededWidth = width / scale
  const neededHeight = height / scale
  const sourceX = (image.naturalWidth - neededWidth) / 2
  const sourceY = (image.naturalHeight - neededHeight) / 2
  context.drawImage(image, sourceX, sourceY, neededWidth, neededHeight, x, y, width, height)
}

export async function mergePhotos(sources: readonly [string, string], mode: MergeMode) {
  const [first, second] = await Promise.all(sources.map(async source => {
    const image = new Image()
    image.src = source
    await image.decode()
    return image
  }))
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 800
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas unavailable.')
  if (mode === 'Side by side') {
    cover(context, first, 0, 0, 600, 800)
    cover(context, second, 600, 0, 600, 800)
  } else {
    cover(context, first, 0, 0, 1200, 800)
    if (mode === 'Blend') {
      context.globalAlpha = .5
      cover(context, second, 0, 0, 1200, 800)
    } else {
      context.fillStyle = '#fff'
      context.fillRect(754, 506, 390, 238)
      cover(context, second, 763, 515, 372, 220)
    }
  }
  return canvas.toDataURL('image/png')
}
