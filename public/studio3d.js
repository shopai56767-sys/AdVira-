// Perspective renderer. Depth testing and perspective-correct UVs run locally.
const render3D=(()=>{
 const N=512, surface=document.createElement('canvas')
 surface.width=surface.height=N
 const paint=surface.getContext('2d'), frame=paint.createImageData(N,N), pixels=frame.data,depth=new Float32Array(N*N)
 const tex=document.createElement('canvas'),pen=tex.getContext('2d',{willReadFrequently:true})
 tex.width=tex.height=512
 let lastKey,lastImage,texture,cutout=false
 const amber=[205,108,32],ivory=[244,220,186],onyx=[38,27,34],silver=[197,201,216],gold=[245,192,87]
 function triangle(A,B,C,color,uv){
  let [x,y]=A, dx=B[0]-x,dy=B[1]-y,ex=C[0]-x,ey=C[1]-y,D=dx*ey-dy*ex
  if(Math.abs(D)<.001)return
  let L=Math.max(0,Math.ceil(Math.min(x,B[0],C[0]))),R=Math.min(N-1,Math.floor(Math.max(x,B[0],C[0]))),
      T=Math.max(0,Math.ceil(Math.min(y,B[1],C[1]))),U=Math.min(N-1,Math.floor(Math.max(y,B[1],C[1])))
  for(let j=T;j<=U;j++)for(let i=L;i<=R;i++){
   let b=((i-x)*ey-(j-y)*ex)/D,c=((j-y)*dx-(i-x)*dy)/D,a=1-b-c
   if(a<-.00001||b<-.00001||c<-.00001)continue
   let idx=j*N+i,z=a*A[2]+b*B[2]+c*C[2]
   if(z<depth[idx])continue
   let p=idx*4,alpha=255
   if(uv){
    let u=Math.min(511,Math.max(0,Math.round((a*A[3]+b*B[3]+c*C[3])/z*511)))
    let v=Math.min(511,Math.max(0,Math.round((a*A[4]+b*B[4]+c*C[4])/z*511)))
    let q=(v*512+u)*4
    if(!texture[q+3])continue
    if(cutout)alpha=texture[q+3]
    for(let k=0;k<3;k++)pixels[p+k]=texture[q+k]*color[0]
   }else for(let k=0;k<3;k++)pixels[p+k]=color[k]
   depth[idx]=z;pixels[p+3]=alpha
  }
 }
 function quad(A,B,C,D,color,map=false){triangle(A,B,C,color,map);triangle(A,C,D,color,map)}
 return function(ctx,s,yaw,tilt,img,t,lift=0,camX=0,camY=0,dolly=1){
  const key=s.brand+'|'+s.kind+'|'+s.gold+'|'+s.noir
  if(key!==lastKey||img!==lastImage){
   if(img){
    pen.clearRect(0,0,512,512)
    pen.drawImage(img,0,0,512,512)
   }
   else if(s.noir){
    pen.clearRect(0,0,512,512)
    pen.fillStyle='#ffe0a2';pen.textAlign='center';pen.font='66px Georgia';pen.fillText(s.brand,256,255,480)
    pen.fillRect(196,300,120,4)
   }else{
    pen.fillStyle='#fff4dd';pen.fillRect(0,0,512,512)
    pen.strokeStyle=s.gold?'#ae7424':'#746653';pen.lineWidth=7;pen.strokeRect(17,17,478,478)
    pen.fillStyle='#352126';pen.textAlign='center';pen.font='112px Georgia';pen.fillText(s.brand,256,295,430)
    pen.fillStyle=pen.strokeStyle;pen.fillRect(178,361,156,5)
   }
   texture=pen.getImageData(0,0,512,512).data;lastImage=img;lastKey=key
   cutout=false
   if(img)for(let i=3;i<texture.length;i+=4){
    if(texture[i]<255){cutout=true;break}
   }
  }
  pixels.fill(0);depth.fill(0)
  const Y=yaw*Math.PI/180,X=tilt*Math.PI/180,cy=Math.cos(Y),sy=Math.sin(Y),cx=Math.cos(X),sx=Math.sin(X)
  function project(x,y,z,u=0,v=0){
   let Z=z*cy-x*sy,q=900/(900-(Z*cx+y*sx)*dolly)
   return [256+(x*cy+z*sy)*q+camX*(1-q),256+(y*cx-Z*sx)*q+camY*(1-q),q,u*q,v*q]
  }
  const metal=s.gold?gold:silver
  if(img){
   let k=178/Math.max(img.width,img.height),w=k*img.width,h=k*img.height
   const face=(r)=>[project(-w,-h,r,0,0),project(w,-h,r,1,0),project(w,h,r,1,1),project(-w,h,r,0,1)]
   if(cutout){
    // One two-sided plane: neither a metal rim nor a second copy through holes.
    const corners=face(0)
    const [a,b,c]=corners
    const front=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>=0
    if(!front)for(const p of corners)p[3]=p[2]-p[3]
    quad(...corners,[1],true)
   }else{
   let a=face(6),b=face(-6)
   for(let i=0;i<4;i++){let j=(i+1)%4;quad(a[i],a[j],b[j],b[i],metal)}
   quad(...a,[1],true)
   quad(project(w,-h,-6,0,0),project(-w,-h,-6,1,0),project(-w,h,-6,1,1),project(w,h,-6,0,1),[.96],true)
   }
  }else{
   // Each profile row specifies height, radius and material of the preceding band.
   let profiles=[
    [[-172,0],[-172,52,onyx],[-166,59,onyx],[-108,59,onyx],[-103,56,metal],[-103,34,metal],[-75,34,metal],[-70,81,amber],[-60,97,amber],[-44,104,amber],[139,104,amber],[153,99,amber],[160,90,metal],[160,0,metal]],
    [[-94,0],[-94,122,metal],[-87,134,metal],[-37,134,metal],[-32,128,onyx],[-26,132,ivory],[76,132,ivory],[94,120,ivory],[94,0,ivory]],
    [[-158,0],[-158,67,silver],[-154,72,silver],[-149,72,silver],[-146,66,silver],[-127,80,metal],[128,80,metal],[146,68,metal],[152,70,silver],[156,65,silver],[156,0,silver]]
   ]
   if(s.noir)profiles[0]=[[-168,0],[-168,49,onyx],[-164,54,onyx],[-132,54,onyx],[-130,52,metal],[-130,0,onyx],[-128,0,onyx],[-128,17,metal],[-108,17,onyx],[-107,32,metal],[-80,32,onyx],[-78,54,amber],[-72,66,amber],[-60,74,amber],[-45,77,amber],[146,77,amber],[157,73,amber],[160,65,onyx],[160,0,onyx]]
   if(lift&&s.kind===0){
    if(!s.noir)profiles[0].splice(5,0,[-103,0,onyx],[-103,0,metal])
    for(let i=0;i<6;i++)profiles[0][i][0]-=lift*52
   }
   let rows=profiles[s.kind],count=s.noir?144:64
   let rings=rows.map(([y,r])=>Array.from({length:count+1},(_,i)=>{let a=i*2*Math.PI/count;return project(Math.sin(a)*r,y,Math.cos(a)*r)}))
   for(let j=1;j<rows.length;j++){
    let [y,r,m]=rows[j],dy=y-rows[j-1][0],dr=r-rows[j-1][1],len=Math.hypot(dy,dr)
    if(!len)continue
    for(let i=0;i<count;i++){
     let a=(i+.5)*Math.PI*2/count+Y, nx=Math.sin(a)*dy/len,ny=-dr/len,nz=Math.cos(a)*dy/len
     let up=ny*cx-nz*sx,front=nz*cx+ny*sx
     let light=.31+.72*Math.max(0,-.46*nx-.57*up+.66*front)+.15*Math.sin(3*a)
     let glint=(Math.exp(-95*(nx-.56-.15*Math.sin(t))**2)+.7*Math.exp(-42*(nx+.78)**2))*Math.max(0,front)*190
     let col=m.map(v=>v*light+glint)
     if(s.noir&&m!==metal){
      const edge=180*Math.exp(-900*(nx+.92)**2)+125*Math.exp(-700*(nx-.94)**2)
      const band=75*Math.exp(-90*(nx-.55*Math.sin(t*1.6))**2)
      const shine=(edge+band)*Math.max(0,front)+12*light
      const warmth=m===amber?Math.max(0,front)**4*1.05:0
      col=[shine+98*warmth,shine+44*warmth,shine+15*warmth]
     }
     quad(rings[j-1][i],rings[j-1][i+1],rings[j][i+1],rings[j][i],col)
    }
   }
   if(s.brand){
    let [radius,y,h,arc]=s.noir?[78,42,99,1.08]:[[105,42,100,.87],[133,26,78,.75],[81,0,120,1.02]][s.kind]
    for(let side of [0,Math.PI]){
     function point(u,v){let a=side+(u*2-1)*arc;return project(Math.sin(a)*radius,y+(v-.5)*h,Math.cos(a)*radius,u,v)}
     for(let i=0;i<32;i++){
      let u=i/32,v=(i+1)/32
      quad(point(u,0),point(v,0),point(v,1),point(u,1),[.78+.22*Math.cos(Y+side+(u*2-1)*arc)],true)
     }
    }
   }
  }
  paint.putImageData(frame,0,0)
  ctx.save();ctx.drawImage(surface,-256,-256);ctx.restore()
 }
})()
