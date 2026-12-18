export const dateKey = (d = new Date()) => [
  d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')
].join('-')
export const localDay = key => new Date(key+'T12:00')
export function shift(key,n) {
  const d=localDay(key)
  d.setDate(d.getDate()+n)
  return dateKey(d)
}
export function occurs(item,day) {
  if(day<item.date||item.skip?.includes(day))return false
  switch(item.repeat){
    case 'Daily':return true
    case 'Weekly':return localDay(day).getDay()===localDay(item.date).getDay()
    case 'Monthly':return day.slice(-2)===item.date.slice(-2)
    case 'Weekdays':return item.days.includes(localDay(day).getDay())
    default:return item.date===day
  }
}
export function events(items,day) {
  return items.filter(i=>occurs(i,day)).map(i=>({
    ...i,day,checked:i.done.includes(day),
    from:+new Date(day+'T'+i.start),
    until:+new Date((i.end<i.start?shift(day,1):day)+'T'+i.end)
  })).sort((a,b)=>a.from-b.from)
}
export function nextEvent(items,now) {
  const today=dateKey(new Date(now))
  let first=null
  for(const item of items){
    let day=[shift(today,-1),item.date].sort()[1]
    for(let n=0;n<64+64*(item.skip?.length+item.done.length||0);n++,day=shift(day,1)){
      if(first&&day>first.day)break
      const e=events([item],day)[0]
      if(e&&!e.checked&&e.until>now){
        if(!first||first.from>e.from)first=e
        break
      }
      if(item.repeat==='Once')break
    }
  }
  return first
}
export function moveItem(items,id,source,target,newId){
  if(source===target)return items
  const item=items.find(x=>x.id===id)
  if(!item||!occurs(item,source))return items
  const moved={...item,id:newId,date:target,repeat:'Once',done:item.done.includes(source)?[target]:[],skip:[]}
  if(item.repeat==='Once')return items.map(x=>x.id===id?{...moved,id}:x)
  return [...items.map(x=>x.id===id?{...item,skip:[...item.skip,source]}:x),moved]
}
