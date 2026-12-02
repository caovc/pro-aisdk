export const catalog = {wordCount:'passage', initials:'name'}
export function transformLabel(name,input){
  const field=Object.hasOwn(catalog,name)?catalog[name]:null
  const text=field&&input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).length===1?input[field]:null
  if(typeof text!=='string'||!text.trim()||text.length>100)throw new Error('Supply the registered label field with 1–100 characters.')
  const words=text.trim().split(/\s+/u)
  return name==='wordCount'?words.length:words.map(word=>Array.from(word)[0]).join('').toUpperCase()
}
