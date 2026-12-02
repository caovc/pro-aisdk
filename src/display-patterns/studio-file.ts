export interface StudioFile { name: string; text?: string; image?: string; summary: string }
export async function readStudioFile(file: File): Promise<StudioFile> {
  if (file.size > 2 * 1024 * 1024) throw new Error('Choose an attachment no larger than 2 MiB.')
  if (/^image\/(png|jpeg|webp)$/.test(file.type)) {
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('Could not read the image.'))
      reader.readAsDataURL(file)
    })
    return { name: file.name, image, summary: `${Math.ceil(file.size / 1024)} KiB image` }
  }
  if (file.type.startsWith('text/') || /\.(txt|csv|md|json)$/i.test(file.name)) {
    const text = await file.text()
    return { name: file.name, text: text.slice(0, 12000), summary: text.length > 12000 ? 'First 12,000 characters' : `${text.length} characters` }
  }
  return { name: file.name, summary: 'Attached by filename. Use text, JSON, CSV or an image to preview its contents.' }
}
