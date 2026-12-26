// Compose surfaces, light and depth from independent prompt attributes.
function scenery(g,s,t,W,H){
 const d=s.design
 if(!d)return
 const {rgb,light,seed,layers,hits}=d,has=x=>layers.includes(x),inScene=x=>hits.includes(x)
 const rnd=i=>{const n=Math.sin(i*81.3+seed%65521)*4491;return n-Math.floor(n)}
 const sin=Math.sin,m=Math.min(W,H),drift=sin((d.still?0:t)*.46+seed%31)*.045,x=W*(d.side+drift)
 const fill=(c,a=0,b=0,w=W,h=H)=>{g.fillStyle=c;g.fillRect(a,b,w,h)}
 const grad=(a,b,c,e,...stops)=>{const z=g.createLinearGradient(a,b,c,e);stops.forEach((v,i)=>z.addColorStop(i/(stops.length-1),v));return z}
 const glow=(a,b,r,c)=>{const z=g.createRadialGradient(a,b,0,a,b,r);z.addColorStop(0,c);z.addColorStop(1,c.slice(0,7)+'00');fill(z,a-r,b-r,r*2,r*2)}
 const line=(c,w)=>{g.lineWidth=w;g.strokeStyle=c;g.stroke()}
 const oval=(a,b,w,h,c)=>{g.beginPath();g.ellipse(a,b,w,h,0,0,2*Math.PI);g.fillStyle=c;g.fill()}
 g.save()
 fill(d.gradient?grad(0,0,W*.35,H,rgb,light):rgb)
 if(d.flat||d.gradient){g.restore();return}
 fill(grad(0,0,W,H,'#00000051','#ffffff0a','#00000048'))
 glow(x,H*.32,Math.max(W,H)*(d.soft?.83:.55),light+(d.soft?'79':'62'))
 if(has('Шёлк')||has('Металл')||inScene('aurora')||s.light===1){
  const metal=has('Металл'),n=metal?9:6
  for(let i=-1;i<n;i++){
   const a=(i+.45*rnd(i)+drift)*W/n,w=W/n*1.7
   g.beginPath();g.moveTo(a,0);g.bezierCurveTo(a+w,H*.34,a-w*.95,H*.63,a+drift*W,H)
   g.lineTo(a+w,H);g.bezierCurveTo(a+w*.3,H*.62,a+w*2,H*.34,a+w,0);g.closePath()
   g.fillStyle=grad(a-w*.4,0,a+w,0,'#00000000','#00000068',(inScene('aurora')?'#48ffca':light)+(metal?'b8':'50'),'#ffffff00');g.fill()
  }
 }
 if(has('Мрамор')){
  for(let i=0;i<14;i++){
   const y=rnd(i)*1.6-.4
   for(let j=0;j<3;j++){
    g.beginPath()
    for(let k=0;k<=85;k++){
     let u=k/85,v=y+.53*u+.078*sin(7*u+i)+.021*sin(26*u+i)+.009*sin(73*u+i)+.005*rnd(i*98+k)+j*.014*sin(31*u)
     g.lineTo(u*W,v*H)
    }
    line(j===0?'#00000014':light+(j===1?'73':'36'),j===0?m*.012:j===1?1.1:.55)
   }
  }
 }
 if(inScene('space')||inScene('aurora'))for(let i=0;i<115;i++)fill(light+'a0',rnd(i)*W,rnd(i+200)*H,1+rnd(i)*1.2,1.4)
 if(s.moon||s.sunset) {glow(x,.23*H,.27*m,light+'88');oval(x,.23*H,m*.062,m*.062,light)}
 for(const k of ['peaks','forest','desert','city','sea'])if(inScene(k)){
  for(let j=0;j<3;j++){
   g.beginPath();g.moveTo(0,H)
   for(let i=0;i<=100;i++){
    const u=i/100,r=rnd(i+j*37),y=.61+.09*j+.065*sin(u*8+j)
    if(k==='city'){if(i%4)continue;const h=(.32*r+.06)*H;fill('#06081988',u*W,H*.78-h,W*.041,h);for(let l=0;l<9;l++)if(rnd(i*l+j)>.56)fill(light+'8a',u*W+3,H*.78-h+l*h/10,2,2)}
    else g.lineTo(u*W,H*(k==='sea'?.62+j*.04+.003*sin(u*60+t):k==='desert'?y:y-.09*Math.abs(sin(15*u+j))-r*(k==='forest'?.17:.036)))
   }
   g.lineTo(W,H);g.fillStyle='#06091e51';g.fill()
  }
  if(k==='sea')for(let i=0;i<70;i++)fill(light+'55',W*(rnd(i)+drift),H*(.63+rnd(i+55)*.35),m*.07*rnd(i+20),1)
 }
 if(has('Арки'))for(let i=0;i<3;i++){
  const r=m*(.48-i*.075),mid=W*.5+drift*m,top=H*.12+r
  g.beginPath();g.moveTo(mid-r,H);g.arc(mid,top,r,Math.PI,2*Math.PI);g.lineTo(mid+r,H)
  line(grad(mid-r,0,mid+r,0,'#00000047',light+'33','#00000068'),m*.069);line(light+'70',1.2)
 }
 if(has('Стекло'))for(let i=0;i<28;i++){
  const w=W/28,a=i*w
  if(i<7||i>20)fill(grad(a,0,a+w,0,'#00000059','#ffffff09',light+'4c','#ffffff13'),a,0,w,H)
 }
 if(has('Окно')||d.beam){
  g.save();g.transform(1,0,d.side<.5?.38:-.38,1,x,0)
  for(let i=-2;i<=2;i++){let a=m*.19*i,w=m*(has('Окно')?.166:.12)
   fill(grad(a,0,a+w,0,light+'00',light+(has('Окно')?'47':'2f'),light+'00'),a,0,w,H)}
  g.restore()
 }
 if(has('Кольцо')||d.neon){
  g.beginPath();g.arc(W/2,H*.45,m*.373,0,Math.PI*2)
  line(light+'14',24);line(light+'33',8);line(light+'cc',2)
 }
 const floor=H*.76
 if(has('Отражение')||has('Подиум')||inScene('studio')){
  fill(grad(0,floor,0,H,'#00000069',rgb,'#00000080'),0,floor,W,H-floor)
  g.save();g.translate(x,H*.81);g.scale(1,.23);glow(0,0,m*.53,light+'83');g.restore()
  fill(grad(0,0,W,0,light+'00',light+'79',light+'00'),0,floor,W,1)
  if(has('Отражение'))for(let i=0;i<9;i++){let a=rnd(i)*W;fill(grad(a,floor,a,H,light+'28',light+'00'),a,floor,m*.034*rnd(i),H-floor)}
 }
 if(has('Подиум')){
  const w=m*.38,y=H/2+Math.min(W/540,H/760)*180,h=m*.084
  const side=grad(W/2-w,0,W/2+w,0,'#141016',rgb,light,rgb,'#191620')
  oval(W/2,y+h,w,h*.48,side);fill(side,W/2-w,y,w*2,h)
  oval(W/2,y,w,h*.48,grad(0,y-h,0,y+h,light,rgb))
 }
 g.restore()
}
function mist(g,t,m){
 g.save()
 g.globalCompositeOperation='screen'
 for(let i=0;i<62;i++){
  const u=i/62
  g.beginPath()
  for(let j=0;j<=96;j++){
   const a=j/96*Math.PI*2+t*.94
   const x=m*(.34+.055*Math.sin(3*a+t+u))*Math.cos(a+.44*u)
   const y=m*(-.225+.13*Math.sin(a*2+u+t*.42)+.085*Math.cos(a*3+u*.44)-.09*u)
   g.lineTo(x,y)
  }
  g.strokeStyle='rgba(240,226,210,'+(.008+.025*Math.sin(u*9)**2)+')'
  g.lineWidth=1.65;g.stroke()
 }
 g.restore()
}
function lens(g,t,W,H){
 g.save();g.globalCompositeOperation='screen'
 for(let i=0;i<24;i++){
  const m=Math.min(W,H),x=W*.48*Math.sin(13*i+t*.15),y=H*(.5-((i*.617+t*.035)%1)),r=m*(.008+i%6*.009)
  const l=g.createRadialGradient(x,y,0,x,y,r)
  l.addColorStop(0,'#ffdf9432');l.addColorStop(.8,'#ffe7c344');l.addColorStop(1,'#fff0')
  g.fillStyle=l;g.fillRect(x-r,y-r,2*r,2*r)
 }
 g.restore()
}
function lightSweep(g,p,W,H){
 g.save();g.globalCompositeOperation='screen'
 const x=W*(2.6*p-.8)
 const light=g.createLinearGradient(x-W*.48,H*.08,x+W*.48,-H*.08)
 ;['#fff0','#ffac5233','#ffe8b5ed','#fff6df77','#fff0'].forEach((v,i)=>light.addColorStop(i/4,v))
 g.fillStyle=light;g.fillRect(-W/2,-H/2,W,H);g.restore()
}
