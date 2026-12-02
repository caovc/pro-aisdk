import lake from './lake.webp'

export { lake }
export const lakeAlt = 'Autumn mountain lake at dawn, with a cedar boathouse at the right shoreline.'
export interface Point { x: number; y: number }
export interface Region extends Point { width: number; height: number }

export function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

export function relativePoint(event: { clientX: number; clientY: number }, surface: Element): Point {
  const bounds = surface.getBoundingClientRect()
  return { x: clamp((event.clientX - bounds.left) / bounds.width * 100), y: clamp((event.clientY - bounds.top) / bounds.height * 100) }
}

export function centeredRegion(point: Point, size: number): Region {
  return { x: clamp(point.x - size / 2, 0, 100 - size), y: clamp(point.y - size / 2, 0, 100 - size), width: size, height: size }
}

export function draggedRegion(start: Point, end: Point): Region {
  const width = Math.max(2, Math.abs(start.x - end.x))
  const height = Math.max(2, Math.abs(start.y - end.y))
  return { x: clamp(Math.min(start.x, end.x), 0, 100 - width), y: clamp(Math.min(start.y, end.y), 0, 100 - height), width, height }
}

export const grades = [
  { id: 'original', name: 'As photographed', filter: 'none' },
  { id: 'gold', name: 'Warm sunrise', filter: 'sepia(.62) saturate(1.48) brightness(1.09)' },
  { id: 'cool', name: 'Glacier blue', filter: 'hue-rotate(28deg) saturate(.7) brightness(.87) contrast(1.18)' },
  { id: 'mono', name: 'Graphite', filter: 'grayscale(1) contrast(1.24)' },
  { id: 'soft', name: 'Mist', filter: 'contrast(.8) brightness(1.21) saturate(.72)' },
  { id: 'bright', name: 'Clear light', filter: 'brightness(1.35) saturate(1.18)' },
] as const

export type Grade = (typeof grades)[number]

export function gradeFromInstruction(instruction: string): Grade | undefined {
  if (/\b(grayscale|monochrome|black and white|graphite)\b/i.test(instruction)) return grades[3]
  if (/\b(cool|blue|cold|glacier)\b/i.test(instruction)) return grades[2]
  if (/\b(soft|mist|muted|matte)\b/i.test(instruction)) return grades[4]
  if (/\b(bright|brighter|lighten|clear)\b/i.test(instruction)) return grades[5]
  if (/\b(warm|warmer|gold|golden|sepia|sunrise)\b/i.test(instruction)) return grades[1]
}

export interface Stroke {points:Point[];size:number}
export interface EditStep {grade:Grade;region?:Region;strokes?:Stroke[]}
export async function imageCanvas(source:string) {
  const image=new Image();image.src=source;await image.decode()
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight
  const context=canvas.getContext('2d');if(!context)throw new Error('Canvas unavailable.')
  context.drawImage(image,0,0)
  return {canvas,context}
}
export function drawStroke(context:CanvasRenderingContext2D,stroke:Stroke,width:number,height:number) {
  const start=stroke.points[0];if(!start)return
  const diameter=stroke.size*Math.min(width,height)/100
  const x=(point:Point)=>point.x*width/100,y=(point:Point)=>point.y*height/100
  context.save();context.beginPath();context.lineCap='round';context.lineJoin='round';context.lineWidth=diameter
  if(stroke.points.length===1){context.arc(x(start),y(start),diameter/2,0,2*Math.PI);context.fill()}
  else{context.moveTo(x(start),y(start));for(const point of stroke.points.slice(1))context.lineTo(x(point),y(point));context.stroke()}
  context.restore()
}
export function editMask(width:number,height:number,selection:{region?:Region;strokes?:Stroke[]}) {
  const mask=document.createElement('canvas')
  mask.width=width;mask.height=height
  const ctx=mask.getContext('2d')
  if(!ctx)throw new Error('Canvas unavailable.')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,width,height)
  ctx.globalCompositeOperation='destination-out'
  if(selection.region){
    const r=selection.region
    ctx.fillRect(r.x*width/100,r.y*height/100,r.width*width/100,r.height*height/100)
  }
  for(const stroke of selection.strokes??[])drawStroke(ctx,stroke,width,height)
  return mask.toDataURL('image/png')
}
export async function renderEdits(source:string,steps:EditStep[]) {
  const {canvas,context}=await imageCanvas(source)
  const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height
  const ctx=layer.getContext('2d');if(!ctx)throw new Error('Canvas unavailable.')
  for(const step of steps){
    ctx.clearRect(0,0,layer.width,layer.height);ctx.save();ctx.filter=step.grade.filter;ctx.drawImage(canvas,0,0);ctx.restore()
    context.save()
    if(step.strokes){
      const mask=document.createElement('canvas');mask.width=canvas.width;mask.height=canvas.height
      const pen=mask.getContext('2d')!;for(const stroke of step.strokes)drawStroke(pen,stroke,mask.width,mask.height)
      ctx.save();ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);ctx.restore();
      context.save();context.globalCompositeOperation='destination-out';context.drawImage(mask,0,0);context.restore();mask.width=mask.height=0
    }else if(step.region){const r=step.region;context.beginPath();context.rect(canvas.width*r.x/100,canvas.height*r.y/100,canvas.width*r.width/100,canvas.height*r.height/100);context.clip()}
    if(!step.strokes)context.clearRect(0,0,canvas.width,canvas.height)
    context.drawImage(layer,0,0);context.restore()
  }
  layer.width=layer.height=0
  return canvas.toDataURL('image/png')
}
export function gradePhoto(source:string,grade:Grade,region?:Region){return renderEdits(source,[{grade,region}])}
export async function comparePhoto(source:string,after:string,split:number,filter:string){
  const {canvas,context}=await imageCanvas(source)
  const image=new Image();image.src=after;await image.decode()
  const scale=Math.max(canvas.width/image.width,canvas.height/image.height)
  const w=image.width*scale,h=image.height*scale
  context.save();context.beginPath();context.rect(canvas.width*split/100,0,canvas.width,canvas.height);context.clip();context.filter=filter
  context.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);context.restore()
  return canvas.toDataURL('image/png')
}

export function downloadPhoto(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
}
