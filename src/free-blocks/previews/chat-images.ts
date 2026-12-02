import type { ChatDocument } from './chat-history'

function preview(image:CanvasImageSource, width:number, height:number, name:string): ChatDocument {
  const scale = Math.min(1,192 / Math.max(width,height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width*scale))
  canvas.height = Math.max(1, Math.round(height*scale))
  const context = canvas.getContext('2d')
  if (!context) throw Error('Image preview is unavailable.')
  context.drawImage(image,0,0,canvas.width,canvas.height)
  return {name, text:`Image attachment, ${width} × ${height} pixels. The text model receives the file description.`, preview:canvas.toDataURL('image/jpeg',0.72)}
}

export async function describePhoto(file:File) {
  if (!file.type.startsWith('image/') || file.size > 5*1024*1024) throw Error('Choose an image up to 5 MB.')
  const image = await createImageBitmap(file)
  try { return preview(image,image.width,image.height,file.name) } finally { image.close() }
}

export async function takeScreenshot() {
  if (!navigator.mediaDevices?.getDisplayMedia) throw Error('Screen capture is unavailable in this browser.')
  const stream = await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
  const video = document.createElement('video')
  video.muted = true
  video.srcObject = stream
  try {
    await video.play()
    return preview(video,video.videoWidth,video.videoHeight,'screen-capture.jpg')
  } finally {
    for (const track of stream.getTracks()) track.stop()
    video.srcObject = null
  }
}
