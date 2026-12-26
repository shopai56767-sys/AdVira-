// Angles follow the order of the four physical views, not mirrored copies.
function viewPair(yaw){
 const turn=((yaw%360)+360)%360/90,i=Math.floor(turn),u=turn-i
 const f=Math.min(1,Math.max(0,(u-.32)/.36))
 return [i,(i+1)%4,f*f*(3-2*f),u]
}
function viewSize(img){
 const scale=366/Math.max(img.width,img.height)
 return [img.width*scale,img.height*scale]
}
const drawViews=(()=>{
 const layer=document.createElement('canvas'),g=layer.getContext('2d')
 layer.width=layer.height=920
 return function(context,images,yaw,tilt,box,gleam,p){
  const [i,j,f,u]=viewPair(yaw)
  const rad=Math.PI/180
  // At a held angle draw straight from the upload, including during close-ups.
  if(!box&&!gleam&&(f===0||f===1)){
   const img=images[f===0?i:j],[w,h]=viewSize(img)
   context.save();context.rotate(Math.max(-30,Math.min(30,tilt))*rad*.45)

   context.drawImage(img,-w/2,-h/2,w,h);context.restore();return
  }
  g.setTransform(2,0,0,2,460,460)
  g.clearRect(-230,-230,460,460)
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
  g.save()
  if(box){
   // Parallel projection of a package with measured front and side ratios.
   const ratio=n=>images[n].width/images[n].height
   const x=(ratio(0)+ratio(2))/2,z=(ratio(1)+ratio(3))/2
   const h=352/Math.max(1,Math.hypot(x,z)),w=h*x,d=h*z
   const a=yaw*rad,c=Math.cos(a),s=Math.sin(a)
   const pitch=Math.max(-48,Math.min(48,tilt))*rad,v=Math.sin(pitch),k=Math.cos(pitch)
   if(Math.abs(v)>.001){
    g.save();g.transform(c,s*v,s,-c*v,0,Math.sign(v)*h*k/2)
    g.fillStyle='#bead99';g.fillRect(-w/2,-d/2,w,d);g.restore()
   }
   for(let n=0;n<4;n++){
    const angle=a-n*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle)
    if(cs<.0001)continue
    const width=n%2?d:w,offset=(n%2?w:d)/2
    g.save();g.transform(cs,sn*v,0,k,sn*offset,-cs*v*offset)
    const img=images[n],scale=Math.min(width/img.width,h/img.height)
    g.fillStyle='#e6dfd5';g.fillRect(-width/2,-h/2,width,h)
    g.drawImage(img,-img.width*scale/2,-img.height*scale/2,img.width*scale,img.height*scale)
    g.fillStyle='rgba(20,14,24,'+(.28*(1-cs))+')';g.fillRect(-width/2,-h/2,width,h)
    g.restore()
   }
  }else{
   // Dissolve in premultiplied alpha, keeping each source's aspect ratio.
   g.rotate(Math.max(-30,Math.min(30,tilt))*rad*.45)
   g.globalCompositeOperation='lighter'
   for(const [n,opacity] of [[i,1-f],[j,f]]){
    if(!opacity)continue
    const img=images[n],[w,h]=viewSize(img)
    g.globalAlpha=opacity
    g.drawImage(img,-w/2,-h/2,w,h)
   }
  }
  g.restore()
  if(gleam){
   const x=-400+800*p
   const light=g.createLinearGradient(x-80,80,x+80,40)
   light.addColorStop(0,'#fff0');light.addColorStop(.5,'#fff9e854');light.addColorStop(1,'#fff0')
   g.save();g.globalCompositeOperation='source-atop';g.fillStyle=light;g.fillRect(-230,-230,460,460);g.restore()
  }
  context.save()
  context.drawImage(layer,-230,-230,460,460);context.restore()
 }
})()
