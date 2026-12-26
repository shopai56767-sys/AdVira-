// Absolute time, including particle positions, for repeatable scrubbing and export.
function cinemaStyle(selection,text){
 if(selection && selection!=='auto')return selection==='off'?'':selection
 const s=text.toLowerCase().replace(/без (?:светового кольца|осколков)/g,'')
 return /осколк|разл[её]т кристалл/.test(s)?'glass':/светов\w*[а-яё]* кольц|неонов[а-яё]* кольц|кольц[а-яё]* света/.test(s)?'ring':''
}
function cinemaPath(mode,u){
 const step=(a,b)=>{const x=Math.max(0,Math.min(1,(u-a)/(b-a)));return x*x*x*(10+x*(-15+6*x))}
 const glass=mode==='glass',burst=step(.16,.54),pass=step(.08,.34)-step(.38,.7)
 return {burst,pass,turn:360*step(.05,.92),sway:Math.sin(2*Math.PI*u),
  zoom:glass?.56+.44*step(0,.26)+.83*pass:.89+.11*step(0,.21)+.11*Math.sin(Math.PI*u)**2,
  lift:glass?.26*(1-step(0,.29))-.035*Math.sin(Math.PI*2*u):.032*Math.cos(Math.PI*4*u),
  drift:glass?.075*pass*Math.sin((u-.33)*12):0}
}
function cinemaSet(g,mode,u,W,H,front=false){
 const m=Math.min(W,H),p=cinemaPath(mode,u),dark=mode==='ring'
 g.save()
 if(!front){
  const x=W*(.5+.09*p.sway),y=H*.42
  const wall=g.createRadialGradient(x,y,0,x,y,Math.hypot(W,H)*.59)
  wall.addColorStop(0,dark?'#535664':'#fffdf3')
  wall.addColorStop(.61,dark?'#111219':'#e0e3cc')
  wall.addColorStop(1,dark?'#020308':'#9da28b')
  g.fillStyle=wall;g.fillRect(0,0,W,H)
  if(dark){
   const beam=g.createLinearGradient(0,H*.115,0,H*.81)
   beam.addColorStop(0,'#eefaff39');beam.addColorStop(1,'#d8ddff00')
   g.fillStyle=beam;g.beginPath()
   for(const [a,b] of [[.22,.115],[.78,.115],[1,.85],[0,.85]])g.lineTo(a*W,b*H)
   g.fill()
   for(const floor of [false,true]){
    const cy=H*(floor?.87:.115),rx=m*(.405+.018*p.sway),ry=m*.067
    g.beginPath();g.ellipse(W/2,cy,rx,ry,0,0,Math.PI*2)
    if(floor){
     const plate=g.createLinearGradient(0,cy-ry,0,cy+ry)
     plate.addColorStop(0,'#dadee8');plate.addColorStop(.46,'#737886');plate.addColorStop(1,'#191b24')
     g.fillStyle=plate;g.fill()
    }
    for(const [width,ink] of [[.034,'#e1ecff0e'],[.016,'#e1ecff33'],[.005,'#f9fdff']]){
     g.lineWidth=m*width;g.strokeStyle=ink;g.stroke()
    }
   }
  }
 }
 if(!dark && u>.155 && u<.96){
  // Two depth layers, perspective projection and tumbling triangular facets.
  for(let i=front?1:0;i<80;i+=2){
   const a=i*2.39996,k=(i*73%101)/101,v=Math.max(0,u-.155-k*.048)
   const z=(front?.42:-.43)*k+.12*Math.sin(a+v*4),q=1/(1-z)
   const d=(.12+(.28+.49*k)*(1-Math.exp(-v*8)))*m*q
   const x=W*.5+Math.cos(a)*d,y=H*.5+Math.sin(a)*d+H*(v*v*.61-v*.18)
   if(x<-.1*m||x>W+.1*m||y<-.1*m||y>H+.1*m)continue
   const size=m*q*(.006+.025*k)*(1-.68*p.burst),phase=a+v*(5+k*12),light=Math.cos(phase)
   g.save();g.globalAlpha=Math.min(1,v*16,Math.max(0,(.96-u)*3))*(front?.93:.56)
   g.translate(x,y);g.rotate(phase);g.scale(size,size*light)
   g.beginPath();g.moveTo(-1,-.35);g.lineTo(.88,-.6);g.lineTo(.27,.84);g.closePath()
   g.fillStyle=light>0?'#fffef3':'#716857';g.fill()
   g.beginPath();g.moveTo(-1,-.35);g.lineTo(.27,.84);g.lineTo(-.5,.63)
   g.fillStyle=light>0?'#a49580':'#fffef8';g.fill();g.restore()
  }
 }
 g.restore()
 return p
}
