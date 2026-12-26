// Local stereo score. The same seed, scene boundaries and style produce identical PCM.
const soundStyles={
 sale:['Продающая',116,45,.85,.82,1],
 luxe:['Люксовая',78,50,.19,.39,.45],
 editorial:['Quiet Luxury',100,38,.44,.78,.72],
 sport:['Спортивная',144,41,1,.95,1.3],
 chill:['Спокойная',70,48,.09,.26,.23],
 fashion:['Модный показ',124,43,.74,.7,1.1],
 drama:['Кинематографичная',90,45,.5,.5,.35]
}
function musicSpec(style,story,raw,duration,take){
 if(style==='auto'){
  style=/quiet luxury|fashion editorial|люкс[^\n]*электронн|электронн[^\n]*fashion|глубоким басом[^\n]*пианино/i.test(raw)?'editorial':/люкс|золот|духи|сумк|мрамор|шелк|шёлк|элеган|ювелир/i.test(raw)?'luxe':
   /спорт|бег|кроссов|энергетик|фитнес/i.test(raw)?'sport':
   /кино|эпич|драмат|космос/i.test(raw)?'drama':
   /спокойн|рассвет|море|медитац|релакс/i.test(raw)?'chill':
   /модн|подиум|одежд|платье/i.test(raw)?'fashion':'sale'
 }
 if(!soundStyles[style])return null
 const cuts=story.stages.map(x=>x.start).filter(x=>x>0&&x<duration)
 let seed=127
 for(const c of raw+style+'|'+take)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
 return {style,seed,cuts,duration}
}
function compose({style,seed,cuts,duration},rate=32000){
 const [,tempo,root,drums,bass,density]=soundStyles[style]
 const total=duration*rate,L=new Float32Array(total),R=new Float32Array(total)
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const sin=Math.sin,tau=2*Math.PI
 const beats=Math.max(6,style==='editorial'?Math.round(duration*tempo/60):2*Math.round(duration*tempo/120)),beat=duration/beats
 const soft=style==='luxe'||style==='chill'||style==='editorial',dramatic=style==='drama'
 // Voices have independent amplitude envelopes, stereo position and timbre.
 function voice(kind,at,note,length,level,pan=0){
  const first=Math.round(at*rate),end=Math.min(total,first+Math.round(length*rate))
  const speed=tau*440*2**((note-69)/12)/rate
  let prev=0
  for(let i=first;i<end;i++){
   const j=i-first,t=j/rate,u=t/length,p=speed*j
   let y
   if(kind==='kick')y=sin(295*t+14*(1-Math.exp(-38*t)))*Math.exp(-14*t)
   else if(kind==='hat'||kind==='snap'||kind==='air'){
    const noise=random()*2-1
    y=(noise-prev)*.55*(kind==='air'?sin(Math.PI*u)**3:Math.exp(-6*u))
    prev=noise
   }else if(kind==='bed')y=(sin(p)+.53*sin(p*1.003)+.17*sin(2*p))*.56*sin(Math.PI*u)**.76
   else if(kind==='bass')y=(sin(p)+.24*sin(2*p))*Math.exp(-1.9*u)
   else y=(sin(p+.65*Math.exp(-10*t)*sin(p*2))+.28*sin(p*2.002)+.11*sin(p*3.01)*Math.exp(-6*t))*Math.exp(-(soft?3.8:5.5)*u)
   y*=level*Math.min(1,t*(kind==='key'?180:900),(end-i)/rate*80)
   L[i]+=y*(1-pan);R[i]+=y*(1+pan)
  }
 }
 const key=root+Math.floor(random()*4)
 const steps=style==='sale'||style==='chill'?[0,2,4,7,9,12,14]:[0,3,5,7,10,12,15]
 const scheme=random()<.5?[0,3,4,2]:[0,2,1,3]
 let pos=1+Math.floor(random()*4)
 for(let i=0;i<beats;i++){
  const t=i*beat,final=i>=beats-2,base=final?0:scheme[Math.floor(i/4)%4]
  if(i%4===0||i===beats-2){
   for(let v=0;v<3;v++)voice('bed',t,key+steps[base+v]+12,beat*(final?2:4.7),dramatic?.12:.072,(v-1)*.39)
  }
  if(i===beats-1)break
  if(i%2===0||style==='editorial'||!soft&&!dramatic)voice('kick',t,0,.32,.5*drums)
  if(i%2===0||random()<density*.55)voice('bass',t,key+steps[base]-12,beat*(soft?1.88:.84),.32*bass)
  if(i%2&&!final)voice('snap',t,0,.16,.17*drums,-.08)
  if(!final){
   voice('hat',t+beat*.51,0,.105,.093*drums,.35)
   if(density>1)voice('hat',t+beat*.75,0,.061,.048,-.4)
  }
  for(let part=0;part<2;part++){
   if(part&&final||part&&random()>.46*density||!part&&i%2&&random()>.67*density)continue
   pos=Math.max(0,Math.min(6,pos+(random()>.5?1:-1)*(random()<.75?1:2)))
   const pitch=key+24+steps[final?0:i%4===0&&!part?base:pos]
   voice('key',t+part*.5*beat,pitch,beat*(soft?2.45:1.26),.146,(random()-.5)*.59)
  }
 }
 for(const t of cuts){
  const len=Math.min(t,.44)
  voice('air',t-len,0,len,.058,-.12)
  voice('key',t,key+31,.82,.127,.35)
  voice('kick',t,0,.24,.135)
 }
 // Cross-channel reflections, short attack and resolved fade to silence.
 const delay=Math.round(beat*.75*rate)
 let peak=.001
 for(let i=0;i<total;i++){
  if(i>=delay){L[i]+=R[i-delay]*.128;R[i]+=L[i-delay]*.128}
  peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]))
 }
 for(let i=0;i<total;i++){
  const gain=.87/peak*Math.min(1,i/(.012*rate),(total-1-i)/(.42*rate))
  L[i]*=gain;R[i]*=gain
 }
 return [L,R]
}
