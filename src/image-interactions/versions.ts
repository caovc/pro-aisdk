import {readImage} from '../media-patterns/tools'
import type {LocalPhoto} from './uploads'

interface EncodedVersion {name:string; url:string}
function object(value:unknown):value is Record<string,unknown>{return typeof value==='object' && value!==null && !Array.isArray(value)}

/** Read JSON-safe SDK image result images and file parts from an editing conversation. */
export async function readVersions(file:File):Promise<LocalPhoto[]> {
  if(file.size>48*1024*1024)throw new Error('Choose a JSON file smaller than 48 MB.')
  return versionsFromSdk(JSON.parse(await file.text()))
}

export async function versionsFromSdk(input:unknown):Promise<LocalPhoto[]> {
  const entries:EncodedVersion[]=[]
  const messages=Array.isArray(input)?input:object(input)&&Array.isArray(input.messages)?input.messages:[input]
  for(const message of messages){
    if(!object(message))continue
    if(Array.isArray(message.parts)){
      for(const part of message.parts){
        if(object(part)&&part.type==='file'&&typeof part.url==='string'&&/^image\/(png|jpeg|webp)$/.test(String(part.mediaType))){
          entries.push({url:part.url,name:typeof part.filename==='string'?part.filename:'Chat image '+(entries.length+1)})
        }
      }
    }
    if(Array.isArray(message.images)){
      for(const image of message.images){
        if(object(image)&&typeof image.base64==='string'&&/^image\/(png|jpeg|webp)$/.test(String(image.mediaType))){
          entries.push({url:'data:'+image.mediaType+';base64,'+image.base64,name:'Generated image '+(entries.length+1)})
        }
      }
    }
  }
  if(!entries.length)throw new Error('Choose a chat with image file parts or a result with base64 images.')
  const photos:LocalPhoto[]=[]
  for(const entry of entries.slice(-8)){
    const head=/^data:(image\/(?:png|jpeg|webp));base64,/i.exec(entry.url)
    if(!head)throw new Error('Embed the image bytes in the JSON to import offline.')
    const encoded=entry.url.slice(head[0].length)
    if(encoded.length>Math.ceil(8*1024*1024/3)*4)throw new Error('Each image must be 8 MB or smaller.')
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    const url=await readImage(new File([bytes],entry.name,{type:head[1].toLowerCase()}))
    const image=new Image();image.src=url;await image.decode()
    photos.push({url,name:entry.name,width:image.naturalWidth,height:image.naturalHeight})
  }
  return photos
}
