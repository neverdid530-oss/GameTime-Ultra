export function activity(games, start, end) {
  const events = [];
  for (const game of games)
    for (const [a, b] of game.sessions) {
      const x = Math.max(a, start),
        y = Math.min(b, end);
      if (y > x) events.push([x, 1], [y, -1]);
    }
  let depth = 0,
    last = start,
    total = 0;
  for (const [time, step] of events.sort((a, b) => a[0] - b[0])) {
    if (depth) total += time - last;
    depth += step;
    last = time;
  }
  return total;
}
export const fonts = [
  "Nunito",
  "Inter",
  "Space",
  "Segoe UI",
  "Poppins",
  "Manrope",
  "Outfit",
  "Quicksand",
  "JetBrains Mono",
  "Consolas",
  "Georgia",
];
export const hours = (n) =>
  Math.floor(n / 3600) + "h " + Math.floor((n % 3600) / 60) + "m";

// Divide simultaneous activity equally so chart segments always sum to elapsed time.
export function breakdown(games,edges){
 const buckets=edges.slice(1).map(()=>new Map()),total=new Map(),events=[]
 for(const g of games)for(const [a,b] of g.sessions){
  const x=Math.max(edges[0],a),y=Math.min(edges.at(-1),b)
  if(y>x)events.push([x,g.title,1],[y,g.title,-1])
 }
 const active=new Map()
 let last=edges[0],i=0
 for(const [time,title,step] of events.sort((a,b)=>a[0]-b[0])){
  while(last<time){
   const end=Math.min(time,edges[i+1]),part=(end-last)/active.size
   for(const key of active.keys()){
    buckets[i].set(key,(buckets[i].get(key)||0)+part)
    total.set(key,(total.get(key)||0)+part)
   }
   last=end
   if(last===edges[i+1])i++
  }
  const count=(active.get(title)||0)+step
  if(count)active.set(title,count)
  else active.delete(title)
 }
 return {buckets,rank:[...total].sort((a,b)=>b[1]-a[1])}
}
