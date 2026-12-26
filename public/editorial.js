// Normalized anchor coordinates refer to the unused space after fitting the photo.
const framePoints={
 'верхний левый угол':[0,0],'верхний край':[.5,0],'верхний правый угол':[1,0],
 'левый край':[0,.5],'центр':[.5,.5],'правый край':[1,.5],
 'нижний левый угол':[0,1],'нижний край':[.5,1],'нижний правый угол':[1,1]
}
function frameRoutes(input,accept){
 const edge=word=>{
  const x=/лев/.test(word)?0:/прав/.test(word)?1:.5
  const y=/верх/.test(word)?0:/ниж|низ/.test(word)?1:.5
  return Object.keys(framePoints).find(k=>framePoints[k][0]===x&&framePoints[k][1]===y)
 }
 const commands=/\[маршрут:\s*([а-яё ]+?)\s*→\s*([а-яё ]+?)\s*\]|(?:из|от|с|со|у|в|к|до|на)\s+(?:(?:сам[а-яё]*|максимальн[а-яё]*|крайн[а-яё]*)\s+)?(?:(?:прав|лев|верхн|нижн)[а-яё]*\s+){1,2}(?:кра[яюйе]|сторон[а-яё]*|уг(?:ол|л[а-яё]*))(?=\s|[.,!;]|$)|(?:к|до|на|в|из|от)\s+(?:сам[а-яё]*\s+)?(?:лев|прав|верхн|нижн)[а-яё]*(?=$|[\s,.!;])|(?:из|от|в|к|до)\s+центр[ау]?|справа налево|слева направо|сверху вниз|снизу вверх|по (?:всем )?(?:углам|периметру|краям)(?: кадра| рамки)?/gu
 const found=[...input.matchAll(commands)]
 let last=0,out=''
 for(let i=0;i<found.length;i++){
  const a=found[i],b=found[i+1],word=a[0],prefix=input.slice(last,a.index)
  let from,to,end=a.index+word.length
  const actor=prefix.match(/камер[а-яё]*|товар[а-яё]*|сумк[а-яё]*|флакон[а-яё]*|предмет[а-яё]*|обув[а-яё]*/gu)?.at(-1)
  if(!a[1]&&((actor?.startsWith('камер')&&!/неподвиж|статич|без движения камеры/.test(prefix))||/(?:без движения|без перемещения|не двигай)\s*$/.test(prefix)))continue
  if(a[1]){
   from=a[1];to=a[2]
   if(!framePoints[from]||!framePoints[to])continue
  }else if(word.startsWith('по ')){
   const corners=['верхний левый угол','верхний правый угол','нижний правый угол','нижний левый угол','верхний левый угол']
   out+=prefix+corners.slice(1).map((p,j)=>accept(corners[j],p)).join(' ')
   last=end;continue
  }else if(/^(справа|слева|сверху|снизу)/.test(word)){
   if(/пада[а-яё]*\s*$/.test(prefix))continue
   ;[from,to]=word.split(' ').map(edge)
  }else if(b&&!b[1]&&/^(с |со |от |из |у |на |в )/.test(word)&&/^(к |до |в |на )/.test(b[0])&&/^[^.;!]{0,55}$/.test(input.slice(end,b.index))&&!/затем|потом|прыж|прыг|пад|макро|прибли/.test(input.slice(end,b.index))){
   from=edge(word);to=edge(b[0]);end=b.index+b[0].length;i++
  }else if(/кра[яюйе]|угол|угл|сторон/.test(word)&&!/подъ[её]м\s*$/.test(prefix)){
   from='центр';to=edge(word)
  }else continue
  out+=prefix+accept(from,to)
  last=end
 }
 return out+input.slice(last)
}
function frameRect(name,W,H,dw,dh){
 const [x,y]=framePoints[name]
 return {x:(W-dw)*x,y:(H-dh)*y,dw,dh}
}
// Timed, flat-photo fashion storyboard. The image is never warped or turned.
function editorialSettings(raw,force=false){
 const s=raw.toLowerCase(),flat=/\b2\s*[dд]|без\s+3\s*[dд]|запрещено[^\n]*3\s*[dд]|не в 3\s*[dд]/iu.test(s)
 const ranges=[...maskQuotes(raw).matchAll(/(?:^|(?<=\s))(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)\s*(?:секунд[ыау]?|сек|с|s)\.?\s*[:—–-]?\s*/giu)]
 const oneShot=/одним кадром|один непрерывн|без склеек|единый ролик|непрерывн\S* (?:ролик|видео|кадр)/iu.test(s)
 if(!flat&&(!force||/(?:^|[^а-яёa-z0-9])3\s*[dд](?=$|[^а-яёa-z])/iu.test(s)))return null
 if(!ranges.length&&!oneShot&&!force)return null
 const num=v=>Number(v.replace(',','.')),last=ranges.length?num(ranges.at(-1)[2]):Number(s.match(/(\d{1,2})\s*(?:секунд[ыау]?|сек|с)(?=$|[^а-яё])/u)?.[1])
 return {ranges,oneShot,seconds:Number.isInteger(last)&&last>=5&&last<=30?last:null,ratio:raw.match(/(?:формат|ratio)\s*[:—-]?\s*(9:16|1:1|16:9)/iu)?.[1],quality:/\b4\s*[kк]\b/iu.test(raw)?'4':null,photo:/фото|photograph|image|photo/iu.test(raw)}
}
function editorialPlan(raw,n,photoMode,multi,brand,caption,force=false){
 const config=editorialSettings(raw,force)
 if(!config||!photoMode||multi)return null
 const stages=[],issues=[]
 let previous=null
 const ranges=config.ranges.length?config.ranges:[Object.assign(['','0',String(n)],{index:0})]
 for(let i=0;i<ranges.length;i++){
  const m=ranges[i],from=m.index,body=from+m[0].length
  let to=ranges[i+1]?.index??raw.length
  // Settings after the last interval are global, not an additional shot.
  const tail=raw.slice(body,to).match(/\n\s*(?:добавь\s+(?:оригинальн|музык)|музыка\s*:|сохрани\s+оригинальн|запрещено\s*:|формат\s*:|качество\s*:|частота\s*:|стиль\s*:)/iu)
  if(tail)to=body+tail.index
  const text=raw.slice(body,to).trim(),s=maskQuotes(text).toLowerCase(),start=Number(m[1].replace(',','.')),end=Math.min(n,Number(m[2].replace(',','.')))
  if(end<=start||start>=n||start<(stages.at(-1)?.end??0)){issues.push('Проверь время сцены '+(i+1));continue}
  if(start!==(stages.at(-1)?.end??0))issues.push('Между сценами есть разрыв')
  let base={set:'',color:4,light:0,plain:false,fixed:false,sunset:false}
  background(s,base,base,issues)
  const d=design(s,{},base,issues)
  const hasNew=/фон|студи|ш[её]лк|под[иь]ум|кам(?:енн|ень|ня|нем|не)|мрамор|архитектур|шоколад|бетон|стекл|градиент/iu.test(s)
  const look=hasNew||!previous?d:previous.design
  let silk=/ш[её]лк|silk/iu.test(s),reveal=silk&&/появ|из-за|открыва|reveal/iu.test(s)
  const macro=/макро|текстур[ауы]|детал[ией]|macro/iu.test(s),shadows=/тени|тень|архитектур|shadow/iu.test(s),podium=/подиум|пьедестал|podium/iu.test(s),rim=/контурн|контров|rim light/iu.test(s)
  const waves=/светов\S* волн|light waves/iu.test(s),wipe=/переход через свет|переход.*свет|светов\S* шторк|light wipe/iu.test(s)
  const pan=/горизонтальн|слева направо|справа налево|камера\S*\s+(?:влево|вправо)|horizontal/iu.test(s)
  const vertical=/снизу вверх|сверху вниз|vertical/iu.test(s),push=/приближ|наезд|zoom in/iu.test(s),pull=/отдал|отъезд|zoom out/iu.test(s),center=/по центру|строго по центру|центр кадра/iu.test(s)
  // Never apply rotation, yaw, perspective deformation or fake back views.
  const still=/без движения камеры|неподвижн|статичн/iu.test(s)
  const sign=/справа налево|влево|сверху вниз/iu.test(s)?-1:1
  const a={camX:!still&&pan?-sign:0,camY:!still&&vertical?sign:0,camZ:0}
  const b={...base,design:look,three:false,yaw:0,tilt:0,angle:0,camX:!still&&pan?sign:0,camY:!still&&vertical?-sign:0,camZ:0,macro,silk,reveal,shadows,podium,rim,waves,wipe,pan,vertical,push:!still&&(push||(!macro&&!pan&&!vertical&&!pull&&!center)),pull:pull&&!still,center,still,brand,caption:text.match(/(?:текст[а-яё]*|слоган[а-яё]*|надпис[а-яё]*|caption)\s*[:—-]?\s*[«"“]([^»"”]+)[»"”]/iu)?.[1]||(i===ranges.length-1?caption:''),parallax:/параллакс|глубин|parallax/iu.test(s),gleam:/золот\S* блик|золот\S* свет|gold glint/iu.test(s)}
  b.solid=/\[фон:\s*однотон/iu.test(s)
  if(!hasNew&&previous)b.solid=previous.solid
  b.shift=s.match(/смещение товара (влево|вправо|вверх|вниз)/u)?.[1]
  const motion=s.replace(/(?:без|не|убери)\s+(?:прыг|подпрыг|прыж|пад|парени|невесом)\S*/gu,'')
  b.flight=/подъ[её]м к верхнему краю/.test(motion)?'rise':/падает|падение|упад[её]т/.test(motion)?'drop':/невесом|парит|парени|теряет гравитацию|без гравитации/.test(motion)?'hover':/прыж|прыг|отскок/.test(motion)?'jump':''
  if(!b.flight)frameRoutes(s,(from,to)=>{if(!b.route)b.route={from,to};return ''})
  if(b.shift||b.flight||b.route)b.push=false
  const title=[b.route?b.route.from+' → '+b.route.to:'',({rise:'Подъём',drop:'Падение',hover:'Невесомость',jump:'Прыжок'})[b.flight],b.shift?'Товар '+b.shift:'',b.solid?'Однотонный фон':'','2D-фото',silk?'Шёлк':'',macro?'Макро': '',shadows?'Тени':'',podium?'Подиум':'',rim?'Контурный свет':'',waves?'Световые волны':'',pan?'Камера по горизонтали':'',vertical?'Камера по вертикали':'',push?'Приближение':'',pull?'Отдаление':'',b.caption].filter(Boolean).join(' · ')
  stages.push({block:{from,body,to,text},start,end,a,b,title,still,float:false,speed:1,type:false,flash:false})
  previous=b
 }
 if(!stages.length)return null
 if(stages.at(-1).end<n)issues.push('Последняя сцена продолжится до '+n+' с')
 return {stages,issues,airborne:stages.some(x=>x.b.flight),editorial:true,config,singleBackdrop:/один фон|единый фон|однофонн|без смены фона|одинаковый фон/iu.test(raw)}
}
// Conservative flood fill for an opaque JPEG with a uniform border. Never modify RGB.
function editorialMask(rgba,w,h){
 const n=w*h,alpha=i=>rgba[i*4+3]
 let transparent=0
 for(let i=0;i<n;i++)if(alpha(i)<24)transparent++
 if(transparent>n*.008)return {rgba,kind:'alpha'}
 const corners=[0,w-1,(h-1)*w,n-1],rgb=[0,1,2].map(c=>Math.round(corners.reduce((a,i)=>a+rgba[4*i+c],0)/4))
 const distance=i=>Math.max(...rgb.map((v,c)=>Math.abs(v-rgba[4*i+c])))
 if(corners.some(i=>distance(i)>16))return {rgba,kind:'original'}
 let border=0,total=0
 for(let x=0;x<w;x++){border+=Number(distance(x)<24)+Number(distance((h-1)*w+x)<24);total+=2}
 for(let y=1;y<h-1;y++){border+=Number(distance(y*w)<24)+Number(distance(y*w+w-1)<24);total+=2}
 if(border<total*.85)return {rgba,kind:'original'}
 const queue=new Int32Array(n),seen=new Uint8Array(n);let head=0,end=0
 function add(i){if(!seen[i]&&distance(i)<25){seen[i]=1;queue[end++]=i}}
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}
 for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}
 while(head<end){const i=queue[head++],x=i%w,y=(i-x)/w;if(x>0)add(i-1);if(x<w-1)add(i+1);if(y>0)add(i-w);if(y<h-1)add(i+w)}
 if(end<n*.08||end>n*.9)return {rgba,kind:'original'}
 const out=new Uint8ClampedArray(rgba);for(let i=0;i<n;i++)if(seen[i])out[4*i+3]=0
 return {rgba:out,kind:'cut'}
}
function prepareEditorialPhoto(source){
 const w=source.width,h=source.height,small=document.createElement('canvas'),s=Math.min(1,768/Math.max(w,h))
 small.width=Math.max(1,Math.round(w*s));small.height=Math.max(1,Math.round(h*s))
 const g=small.getContext('2d',{willReadFrequently:true});g.drawImage(source,0,0,small.width,small.height)
 const p=g.getImageData(0,0,small.width,small.height),mask=editorialMask(p.data,small.width,small.height)
 if(mask.kind==='original')return {image:source,kind:'original'}
 let out=source
 if(mask.kind==='cut'){
  const matte=g.createImageData(small.width,small.height)
  for(let i=3;i<matte.data.length;i+=4)matte.data[i]=mask.rgba[i]
  g.putImageData(matte,0,0)
  out=document.createElement('canvas');out.width=w;out.height=h
  const o=out.getContext('2d');o.drawImage(source,0,0);o.globalCompositeOperation='destination-in';o.drawImage(small,0,0,w,h);o.globalCompositeOperation='source-over'
 }
 // Trim empty transparent margins so camera zoom and podium use product bounds.
 const rgba=mask.rgba,sw=small.width,sh=small.height
 let left=sw,top=sh,right=-1,bottom=-1
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(rgba[(y*sw+x)*4+3]>16){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}
 if(right<left)return {image:source,kind:'original'}
 const l=Math.max(0,Math.floor(left*w/sw)-3),t=Math.max(0,Math.floor(top*h/sh)-3),r=Math.min(w,Math.ceil((right+1)*w/sw)+3),b=Math.min(h,Math.ceil((bottom+1)*h/sh)+3)
 if(l===0&&t===0&&r===w&&b===h)return {image:out,kind:mask.kind}
 const crop=document.createElement('canvas');crop.width=r-l;crop.height=b-t;crop.getContext('2d').drawImage(out,l,t,r-l,b-t,0,0,r-l,b-t)
 return {image:crop,kind:mask.kind}
}
function editorialBackdrop(g,b,t,p,W,H){
 const d=b.design,m=Math.min(W,H)
 const fill=(f,x=0,y=0,w=W,h=H)=>{g.fillStyle=f;g.fillRect(x,y,w,h)}
 const grad=(x,y,x2,y2,stops)=>{const a=g.createLinearGradient(x,y,x2,y2);stops.forEach(([pos,color])=>a.addColorStop(pos,color));return a}
 const glow=(x,y,r,color)=>{const z=g.createRadialGradient(x,y,0,x,y,r);z.addColorStop(0,color);z.addColorStop(1,color.slice(0,7)+'00');fill(z,x-r,y-r,2*r,2*r)}
 if(b.solid){g.save();fill(d.rgb);g.restore();return}
 g.save();fill(d.rgb);fill(grad(0,0,W,H,[[0,'#ffffff25'],[.46,'#00000000'],[1,'#00000051']]))
 glow(W*(.4+.12*Math.sin(t*.5)),H*.29,m*.94,d.light+'65')
 if(b.silk||d.layers.includes('Шёлк')){
  for(let i=-1;i<7;i++){
   const x=W*(i/6+.05*Math.sin(t*.7+i)),w=W*.25
   g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+w,H*.34,x-w*.4,H*.68,x+w*.25,H);g.lineTo(x+w,H);g.bezierCurveTo(x+w*.6,H*.66,x+w*2.1,H*.33,x+w*.7,0);g.closePath()
   g.fillStyle=grad(x-w*.4,0,x+w,0,[[0,'#00000000'],[.35,'#00000035'],[.65,d.light+'6b'],[1,'#ffffff00']]);g.fill()
  }
 }
 if(b.shadows){
  g.save();g.translate(W*.3+Math.sin(t*.55)*W*.08,-H*.08);g.transform(1,0,-.55,1,0,0)
  for(let i=-2;i<6;i++)fill(grad(i*m*.25,0,i*m*.25+m*.09,0,[[0,'#00000000'],[.22,'#25160e35'],[.78,'#25160e35'],[1,'#00000000']]),i*m*.25,0,m*.09,H*1.25)
  g.restore()
 }
 if(b.waves){
  const x=W*(-.4+1.8*p);fill(grad(x-m*.45,0,x+m*.45,H,[[0,'#00000000'],[.5,d.light+'50'],[1,'#00000000']]))
 }
 if(b.gleam){const xx=W*(.18+.64*p);glow(xx,H*.34,m*.26,'#ffd99154')}
 if(b.rim){fill(grad(0,0,W,0,[[0,'#00000000'],[.32,'#f1ae4c15'],[.5,'#ffcf7a52'],[.68,'#f1ae4c15'],[1,'#00000000']]))}
 if(d.hits.some(k=>!['studio','stone','silk'].includes(k))||d.layers.some(k=>['Мрамор','Стекло','Арки','Металл','Кольцо','Отражение'].includes(k))&&!b.podium){
  const alpha=g.globalAlpha;g.globalAlpha=alpha*.72;scenery(g,b,t,W,H);g.globalAlpha=alpha
 }
 g.restore()
}
// Keyframes describe desired camera positions. Interpolate one continuous
// track instead of restarting size and position independently at each shot.
function editorialTarget(shot,W,H,image,focus){
 const b=shot.b,fit=image?Math.min(W*.68/image.width,H*.56/image.height):0
 const zoom=b.route?1:b.macro?2.16:b.push?1.12:b.pull?.91:1
 const dw=image?.width*fit*zoom||0,dh=image?.height*fit*zoom||0
 if(b.route)return frameRect(b.route.to,W,H,dw,dh)
 const fx=b.macro?(focus?.x??.5):.5,fy=b.macro?(focus?.y??.57):.5
 const px=b.still||b.center?0:(b.pan?b.camX*W*.075:b.parallax?W*.024:0)
 const py=b.still||b.center?0:b.vertical?b.camY*H*.045:0
 if(b.flight){
  const cy={rise:.305,drop:.605,hover:.455,jump:.605}[b.flight]
  return {x:(W-dw)/2,y:H*cy-dh/2,dw,dh}
 }
 const dx=b.shift==='влево'?-.095:b.shift==='вправо'?.095:0
 const dy=b.shift==='вверх'?-.065:b.shift==='вниз'?.065:0
 return {x:W*(.5+dx)-px-dw*fx,y:b.podium?H*.72-dh:H*(.49+dy)-py-dh*fy,dw,dh}
}
function editorialPose(story,index,t,W,H,image,focus){
 const shot=story.stages[index],end=editorialTarget(shot,W,H,image,focus)
 let begin
 if(index>0)begin=editorialTarget(story.stages[index-1],W,H,image,focus)
 else if(shot.b.still&&!shot.b.shift)begin={...end}
 else {
  begin={...end}
  const scale=shot.b.macro?1/2.16:shot.b.push?.9:shot.b.pull?1.1:1
  begin.dw*=scale;begin.dh*=scale
  begin.x=W*.5-begin.dw*.5+(shot.b.pan?shot.b.camX*W*.075:0)
  begin.y=(shot.b.podium?H*.72-begin.dh:H*.49-begin.dh*.5)-(shot.b.vertical?shot.b.camY*H*.045:0)
 }
 const u=clamp((t-shot.start)/(shot.end-shot.start)),mode=shot.b.flight
 if(shot.b.route){
  const start=frameRect(shot.b.route.from,W,H,end.dw,end.dh)
  const mix=(a,b,k)=>({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,dw:a.dw+(b.dw-a.dw)*k,dh:a.dh+(b.dh-a.dh)*k})
  // A later route may start elsewhere. Move there continuously first.
  const lead=index&&Object.keys(start).some(key=>Math.abs(start[key]-begin[key])>.0001) ? .28 : 0
  if(u<lead)return mix(begin,start,ease(u/lead))
  return mix(start,end,ease((u-lead)/(1-lead)))
 }
 let k=ease(u)
 if(mode==='drop'){
  if(!index)begin.y=H*.305-begin.dh/2
  // Constant acceleration, then brake over the final fifth of the fall.
  k=u<.8?u*u/.8:1-(1-u)**2/.2
 }
 const rect={x:0,y:0,dw:0,dh:0}
 for(const key in rect)rect[key]=begin[key]+(end[key]-begin[key])*k
 if(mode==='hover'){
  const envelope=Math.sin(Math.PI*u)**2
  rect.x+=W*.044*envelope*Math.sin(2*Math.PI*u)
  rect.y-=H*.06*envelope
 }else if(mode==='jump'){
  // Bring the item down to the launch point, then a ballistic arc and short rebound.
  const floor=.605*H-rect.dh/2
  if(u<.24)rect.y=begin.y+(floor-begin.y)*ease(u/.24)
  else {
   const rebound=u>.84,phase=clamp(rebound?(u-.84)/.16:(u-.24)/.6)
   rect.y=floor-H*(rebound?.023:.29)*4*phase*(1-phase)
  }
 }
 return rect
}
function editorialFrame(g,story,index,t,W,H,image,focus,film=null){
 const shot=story.stages[index],b=shot.b,p=clamp((t-shot.start)/(shot.end-shot.start)),m=Math.min(W,H)
 const previous=story.stages[index-1]?.b
 // Blend wall, illumination and material without a flash or a foreground cut.
 const span=Math.min(.85,(shot.end-shot.start)*.45)
 const blend=index>0?ease((t-shot.start)/span):1
 const look=story.singleBackdrop?story.stages[0].b:b
 if(!film)editorialBackdrop(g,look,t,story.singleBackdrop?clamp(t/story.stages.at(-1).end):p,W,H)
 if(!film&&previous&&!story.singleBackdrop&&blend<1){g.save();g.globalAlpha=1-blend;editorialBackdrop(g,previous,t,1,W,H);g.restore()}
 const rect=editorialPose(story,index,t,W,H,image,focus)
 if(film&&!story.stages.some(({b})=>b.route||b.flight||b.still||b.macro||b.shift)){
  rect.x+=(rect.dw*(1-film.zoom)/2+film.drift*W)
  rect.y+=(rect.dh*(1-film.zoom)/2+film.lift*H)
  rect.dw*=film.zoom;rect.dh*=film.zoom
 }
 const {x,y,dw,dh}=rect,cx=x+dw*.5
 // The support enters and leaves softly. A rectilinear stone plinth avoids
 // circular decoration and stays attached to the product's lower edge.
 const podiumAlpha=(b.podium?blend:0)+(previous?.podium?1-blend:0)
 if(podiumAlpha>0&&image){
  const py=y+dh,rx=m*.38,depth=m*.038,height=m*.105
  g.save();g.globalAlpha=podiumAlpha
  const tone=g.createLinearGradient(cx-rx,0,cx+rx,0);tone.addColorStop(0,'#39291e');tone.addColorStop(.52,'#ae9983');tone.addColorStop(1,'#5e4836')
  g.fillStyle=tone;g.fillRect(cx-rx,py,rx*2,height)
  g.fillStyle='#d2bd9f';g.beginPath();g.moveTo(cx-rx,py);g.lineTo(cx-rx+depth,py-depth);g.lineTo(cx+rx-depth,py-depth);g.lineTo(cx+rx,py);g.closePath();g.fill()
  g.restore()
 }
 if(image){
  g.drawImage(image,x,y,dw,dh)
 }
 if(b.reveal&&p<.72){
  const off=ease(p/.72)*W*1.25,edge=W*.94-off
  const silk=g.createLinearGradient(edge-W*.7,0,edge,0)
  ;['#b28b68','#e7cdb0','#d3ac8a','#f6e5cb','#bd997f'].forEach((v,i)=>silk.addColorStop(i/4,v))
  g.save();g.globalAlpha=index===0?1:blend
  g.beginPath();g.moveTo(-W,0);g.lineTo(edge,0);g.bezierCurveTo(edge+W*.13,H*.25,edge-W*.16,H*.62,edge,H);g.lineTo(-W,H);g.closePath();g.fillStyle=silk;g.fill();g.restore()
 }
 // Text crossfades independently; never duplicate or redraw the bag logo.
 function write(caption,alpha,design){if(!caption||alpha<=0)return;g.save();g.globalAlpha=alpha;g.fillStyle=(film?story.cinema==='ring':design.brightInk)?'#fff1d5':'#39291f';g.font='600 '+m*.043+'px Georgia, serif';g.textAlign='center';g.fillText(caption,W*.5,story.cinema==='ring'?H*.81:H*.85,W*.88);g.restore()}
 if(previous?.caption&&previous.caption!==b.caption)write(previous.caption,1-blend,previous.design)
 write(b.caption,previous?.caption===b.caption?1:ease((t-shot.start)/.8),b.design)
 return rect
}
