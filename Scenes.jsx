import React from "react";
import { scenes } from "./themes";
import "./scenes.css";

function Mascot({name}) {
  const [, , ,fur] = scenes[name];
  const bot = name==="Orbit Bot";
  const owl = name==="Moon Owl";
  const bird = owl || name==="Polar Penguin";
  const frog = name==="Frog Pond";
  const fox = name==="Lantern Fox";
  const eye = bot ? "#68ffff" : "#2d2039";
  return <g stroke="#211832" strokeWidth="2" strokeLinejoin="round" fill={fur}>
    {bot && <><path stroke="#ccdcff" strokeWidth="4" d="M0 -24V-41"/><circle cy="-43" r="6" fill="#ff8ac6"/><rect x="-44" y="-9" width="88" height="21" rx="6" fill="#77bbff"/></>}
    {[-1,1].map(d=><g key={d} transform={'scale('+d+' 1)'}>
      {name==="Sakura Bunny" && <g transform="rotate(16 17 -19)"><ellipse cx="17" cy="-31" rx="10" ry="26"/><ellipse cx="17" cy="-33" rx="5" ry="17" fill="#ffaaba" stroke="none"/></g>}
      {name==="Honey Bear" && <><circle cx="25" cy="-21" r="13"/><circle cx="25" cy="-21" r="7" fill="#804438" stroke="none"/></>}
      {(fox||owl) && <><path d="M9 -22L34 -39 30 2Z"/><path d="M16 -19L29 -30 26 -8Z" fill="#713850" stroke="none"/></>}
      {frog && <circle cx="19" cy="-18" r="15"/>}
    </g>)}
    <rect x="-36" y="-27" width="72" height="58" rx={bot?14:28}/>
    {bot && <rect x="-29" y="-19" width="58" height="37" rx="12" fill="#19234e"/>}
    {(bird||fox) && <path fill="#fff4de" stroke="none" d={fox?"M-34 0Q-14 -2 0 11Q14 -2 34 0Q34 28 0 30Q-34 28 -34 0":"M0 -9C-32 -39 -48 30 0 30C48 30 32 -39 0 -9"}/>}
    {[-1,1].map(d=><g key={d} transform={'scale('+d+' 1)'} stroke="none">
      {frog && <circle cx="19" cy="-17" r="13"/>}
      <ellipse cx={frog?19:14} cy={frog?-17:0} rx={owl?8:4} ry={owl?9:6} fill={eye}/>
      <circle cx={frog?18:13} cy={frog?-19:-2} r="1.6" fill="white"/>
      <ellipse cx="23" cy="9" rx="6" ry="3" fill="#ff8296"/>
      <ellipse cx="19" cy="29" rx="9" ry="6" stroke="#32213d"/>
    </g>)}
    {bird ? <path d="M-5 6L0 12 5 6 0 3Z" fill="#ffa642"/> : <path d={frog?"M-12 0Q0 11 12 0":"M-7 8Q-4 13 0 8Q4 13 7 8"} fill="none" strokeLinecap="round"/>}
    {fox && <path d="M-4 5H4L0 8Z" fill="#29132b"/>}
  </g>
}

function Landscape({name}) {
  const [accent,base,sky] = scenes[name];
  const repeat = (n,draw)=>Array.from({length:n},(_,i)=><g key={i}>{draw(i)}</g>);
  switch(name) {
    case "Sakura Bunny": return <g fill={accent}>
      <path d="M400 0Q339 47 221 18Q337 34 383 0" fill={base}/>
      {repeat(22,i=><g transform={`translate(${238+i*8} ${19+12*Math.sin(i*4)}) rotate(${i*17})`}>{repeat(5,j=><ellipse cy="-6" rx="4" ry="7" transform={'rotate('+72*j+')'}/>)}<circle r="3" fill="#fff0bd"/></g>)}
      {repeat(15,i=><ellipse cx={i*29} cy={40+i*43%144} rx="5" ry="2" transform={`rotate(25 ${i*29} ${40+i*43%144})`}/>)}
    </g>;
    case "Lantern Fox": return <>{repeat(6,i=><g transform={`translate(${35+i*66} ${29+i*39%62})`}>
      <path d="M0 -100V32" stroke={accent} strokeWidth="2"/><rect x="-9" y="-20" width="18" height="40" fill={base}/><rect x="-14" y="-16" width="28" height="32" rx="10" fill="#ff6947"/><ellipse rx="7" ry="16" fill={accent}/></g>)}</>;
    case "Frog Pond": return <>{repeat(10,i=><g transform={`translate(${i*43} ${112+i*31%76})`}>
      <ellipse rx="38" ry="11" stroke={accent} fill="none" opacity=".45"/><ellipse rx="24" ry="7" fill="#43995d"/>
      {i%2===0 && <path d="M0 0Q-12 0 -16 -14L-5 -10 0 -22 5 -10 16 -14Q12 0 0 0" fill="#ffb7da"/>}</g>)}</>;
    case "Orbit Bot": return <g transform="translate(237 56) rotate(-22)"><circle r="32" fill="#a38cff"/><ellipse rx="58" ry="10" fill="none" stroke={accent} strokeWidth="4"/><circle cx="72" cy="-5" r="7" fill="#ffc988"/></g>;
    case "Polar Penguin": return <>{repeat(6,i=><g transform={`translate(${i*77} ${52+i*57%75})`}><path d="M-90 165L0 0 110 165" fill={sky}/><path d="M-31 57L0 0 38 57 8 40 0 59 -10 39Z" fill="white"/></g>)}</>;
    case "Honey Bear": return <g fill={accent}>{repeat(12,i=><path d="M0 -20L17 -10V10L0 20 -17 10V-10Z" opacity={i%3===0?.7:.22} transform={`translate(${230+i%4*38+Math.floor(i/4)%2*19} ${8+Math.floor(i/4)*34})`}/>)}</g>;
    default: return <><path d="M267 19A39 39 0 1 0 302 76A41 41 0 0 1 267 19" fill="#fff2bd"/>{repeat(14,i=><path transform={`translate(${i*32} ${98+i*19%60})`} d="M0 0L-30 64H-19L-43 105H43L19 64H30Z" fill={base}/>)}</>;
  }
}

export const Scene = React.memo(function Scene({name, icon=false, preview=false}) {
  const [accent,base,sky] = scenes[name];
  if(icon) return <svg viewBox="-46 -58 92 98" aria-hidden="true"><Mascot name={name}/></svg>;
  return <div className={preview?"sceneSample":"sceneWorld"} aria-hidden="true"
    style={{background:'radial-gradient(ellipse at bottom right,'+sky+', '+base+' 80%)'}}>
    <svg viewBox="0 0 400 200" preserveAspectRatio="none">
      {Array.from({length:45},(_,i)=><circle key={i} cx={i*79%400} cy={i*i*11%197} r={i%3*.55+.45} fill={accent}/>)}
      <Landscape name={name}/>
      <path d="M0 150 Q85 200 170 175 T400 162V200H0Z" fill={base} opacity=".8"/>
    </svg>
    <svg viewBox="-46 -58 92 98"><Mascot name={name}/></svg>
  </div>
});
