const $=id=>document.getElementById(id), c=$('screen'),ctx=c.getContext('2d')
const bg=document.createElement('canvas'),bc=bg.getContext('2d')
const [w,b,v,d,e,f]=weights.map(x=>Float32Array.from(x)),h=new Float32Array(24),pre=new Float32Array(24)
let editorialPhoto=null,lastPrompt=null,photo=null,byPhoto=false,playing=true,rec=false,time=0,last=0,scene,download,buffer
const palettes=[
 ['Бордо',[42,5,21],[239,113,91]],['Индиго',[6,16,49],[89,170,255]],['Хвоя',[2,34,32],[114,210,151]],['Песок',[84,44,28],[255,213,147]],['Графит',[4,5,10],[146,150,168]],['Роза',[61,11,45],[251,141,203]]]
palettes.push(['Белый',[165,165,171],[255,255,255]],['Красный',[69,2,6],[255,48,36]],['Фиолетовый',[30,8,56],[186,102,255]],['Золото',[71,39,7],[255,210,90]])
let story,chosen=0,multi=false,ratioScale=1
const sides=['Спереди','Справа','Сзади','Слева'],photos=[null,null,null,null]
const ready=()=>photos.every(Boolean)
function hasProduct(){return byPhoto&&(multi?ready():!!photo)}
function seek(t){
 halt()
 time=t;playing=false;$('play').textContent='▶';draw()
}
function emptyScene(){
 return !$('prompt').value.trim()&&!$('title').value.trim()&&!$('cta').value.trim()&&!hasProduct()
}
function showFocus(){
 const img=editorialPhoto?.image||photo,map=$('focusMap')
 $('focusPanel').hidden=!img||!story.stages.some(s=>s.b.macro)
 if($('focusPanel').hidden)return
 const scale=Math.min(600/img.width,440/img.height)
 map.width=Math.max(1,Math.round(img.width*scale))
 map.height=Math.max(1,Math.round(img.height*scale))
 map.style.width=map.width/2+'px'
 const g=map.getContext('2d')
 g.drawImage(img,0,0,map.width,map.height)
 g.translate(map.width*Number($('focusX').value)/100,map.height*Number($('focusY').value)/100)
 g.beginPath();g.moveTo(-18,0);g.lineTo(18,0);g.moveTo(0,-18);g.lineTo(0,18)
 g.lineWidth=7;g.strokeStyle='#301520';g.stroke()
 g.lineWidth=3;g.strokeStyle='#fff';g.stroke()
}
$('focusMap').onclick=ev=>{
 if(rec||!story.editorial||!photo)return
 const rect=ev.currentTarget.getBoundingClientRect()
 $('focusX').value=Math.round(100*clamp((ev.clientX-rect.left)/rect.width))
 $('focusY').value=Math.round(100*clamp((ev.clientY-rect.top)/rect.height))
 showFocus()
 const index=story.stages.findIndex(s=>s.b.macro)
 if(index>=0){selectShot(index);seek(story.stages[index].end-.001)}
 $('save').hidden=$('share').hidden=true
}
function parse(){
 halt()
 const raw=$('prompt').value,force=byPhoto&&!multi&&$('continuous').checked,settings=editorialSettings(raw,force)
 if(raw!==lastPrompt){
  lastPrompt=raw
  if(settings){
   if(settings.seconds)$('length').value=String(settings.seconds)
   if(settings.ratio)$('ratio').value=settings.ratio
   if(settings.quality)$('quality').value=settings.quality
   if(settings.photo&&!byPhoto){
    byPhoto=true;multi=false;$('upload').hidden=false;$('views').hidden=$('angleTools').hidden=true
    for(const id of ['txt','img','four'])$(id).classList.toggle('on',id==='img')
   }
   size()
  }
 }
 $('continuousLabel').hidden=!byPhoto||multi
 story=editorialPlan(raw,Number($('length').value),byPhoto,multi,$('title').value,$('cta').value,byPhoto&&!multi&&$('continuous').checked)||scenario(raw,Number($('length').value),byPhoto,$('title').value,$('cta').value,$('depth').checked,multi)
 $('editorialControls').hidden=!story.editorial
 if(story.editorial){
  if($('oneBackdrop').checked)story.singleBackdrop=true
  $('depth').checked=false
  if(photo&&!editorialPhoto)editorialPhoto=prepareEditorialPhoto(photo)
  showFocus()
  $('editorialInfo').textContent=editorialPhoto?.kind==='original'?'Фон фото сложный: исходник оставлен целиком. Для смены фона загрузи PNG с прозрачным фоном.':'2D — без поворота и деформации. Макро показывает реальные пиксели; выбери логотип касанием или ползунками.'
 }
 story.cinema=typeof cinemaStyle==='function'?cinemaStyle($('cinema').value,raw):''
 if(typeof planEffects==='function'){
  if($('cinema').value==='auto'&&story.cinema==='glass'&&(story.stages.length>1||/\[fx:|без эффект|без спецэффект|без оскол|фон|убери оскол/i.test(raw)||!planEffects(raw).includes('Осколки')))story.cinema=''
  for(const shot of story.stages){
   shot.fxList=planEffects(shot.block.text,story.cinema==='glass')
   if(shot.fxList.length)shot.title+=' · '+shot.fxList.join(' + ')
  }
 }
 story.autoTurn=story.cinema&&!/без (?:3d[- ]?)?(?:вращ|поворот)|не вращ|не поворач|неподвиж|статич/i.test(raw)&&!story.stages.some(({a,b})=>a.yaw!==b.yaw||b.yaw||b.catalog)
 story.travel=story.stages.some(({a,b})=>a.camX||a.camY||b.camX||b.camY)
 describeTrack()
 $('shots').replaceChildren()
 if(emptyScene())story.issues=[]
 for(const shot of emptyScene()?[]:story.stages){
  let btn=document.createElement('button')
  btn.textContent=+shot.start.toFixed(1)+'–'+(+shot.end.toFixed(1))+' с  ·  '+shot.title
  btn.onclick=()=>{
   selectShot(story.stages.indexOf(shot))
   $('prompt').setSelectionRange(shot.block.body,shot.block.to)
   seek(shot.start+(shot.end-shot.start)*.52)
  }
  $('shots').append(btn)
 }
 $('issues').textContent=story.issues.length?'Проверь команды и время — '+story.issues.join(', '):''
 const missing=photos.filter(x=>!x).length
 $('count').textContent='Загружено '+(4-missing)+' из 4'
 $('shapeHint').textContent=$('shape').value==='box'?'Для коробок. Снимай каждую грань прямо, без полей. Верх и низ однотонные.':'Для любых товаров. Добавь «обзор 360°» или укажи нужную сторону. Форма товара не достраивается.'
 $('status').textContent=multi&&missing?'Добавь фото — '+sides.filter((_,i)=>!photos[i]).join(', '):byPhoto&&!multi&&!photo?'Добавь фото товара.':''
 $('save').hidden=$('share').hidden=true
 $('seek').max=$('length').value
 selectShot(chosen)
}
$('seek').oninput=()=>{
 seek(+$('seek').value)
 selectShot(story.stages.findLastIndex(x=>time>=x.start))
}
function particles(kind,t,W,H){
 ctx.save()
 for(let i=1;i<=55;i++){
  const a=i*13.371,r=1.5+i%5,u=(i*.618+t*(.1+.018*(i%4)))%1
  let x=Math.sin(a)*W*.48+Math.sin(t*2+a)*12,y=(u-.5)*(H+40)
  ctx.save()
  ctx.globalAlpha=Math.min(1,Math.sin(u*Math.PI)*4)*.85
  ctx.fillStyle='#fff9ef';ctx.strokeStyle='#fffe'
  if(kind==='Снег'){
   ctx.beginPath();ctx.arc(x,y,r*.68,0,7);ctx.fill()
  }else if(kind==='Дождь'){
   ctx.translate(x,((u*4)%1-.5)*H);ctx.rotate(.2);ctx.fillRect(0,0,1.3,17+r)
  }else if(kind==='Искры'){
   ctx.translate(x,-y);ctx.rotate(t+i);ctx.fillStyle='#ffe3a2'
   ctx.shadowBlur=8;ctx.shadowColor='#ffd980'
   ctx.fillRect(-r,-.8,2*r,1.6);ctx.fillRect(-.8,-r,1.6,2*r)
  }else if(kind==='Пузыри'){
   ctx.beginPath();ctx.arc(x,-y,r*3,0,7);ctx.stroke()
   ctx.beginPath();ctx.arc(x-r,-y-r,r*.55,0,7);ctx.fill()
  }else{
   ctx.translate(x,y);ctx.rotate(t*2+i)
   if(kind==='Конфетти'){ctx.fillStyle=['#ffbe44','#ff657d','#54defa','#fff'][i%4];ctx.fillRect(-3,-6,6,12)}
   else{ctx.fillStyle=i%2?'#ffcedb':'#f998ab';ctx.beginPath();ctx.ellipse(0,0,r*.95,r*2.1,0,0,7);ctx.fill()}
  }
  ctx.restore()
 }
 ctx.restore()
}
function size(q=1){
 ratioScale=q
 let r=$('ratio').value
 c.width=(r==='16:9'?960:540)*q;c.height=(r==='9:16'?960:540)*q
 ctx.setTransform(q,0,0,q,0,0);ctx.imageSmoothingQuality='high'
 bg.width=Math.round(c.width/q/9);bg.height=Math.round(c.height/q/9)
 buffer=bc.createImageData(bg.width,bg.height)
 c.style.aspectRatio=c.width+'/'+c.height
}
function neural(t){
 const a=Math.sin(t),q=Math.cos(t),[,lo,hi]=palettes[scene.color],pixels=buffer.data
 for(let j=0;j<24;j++)pre[j]=b[j]+w[7*j+2]*a+w[7*j+3]*q+w[7*j+4+scene.light]
 let offset=0
 for(let y=0;y<bg.height;y++)for(let x=0;x<bg.width;x++){
  const X=2*x/bg.width-1,Y=2*y/bg.height-1
  for(let j=0;j<24;j++)h[j]=Math.tanh(pre[j]+w[j*7]*X+w[j*7+1]*Y)
  let z=f[0]
  for(let j=0;j<16;j++){
   let l=d[j];for(let i=0;i<24;i++)l+=h[i]*v[j*24+i]
   z+=e[j]*Math.tanh(l)
  }
  for(let k=0;k<3;k++)pixels[offset++]=lo[k]+(hi[k]-lo[k])*z
  pixels[offset++]=255
 }
 bc.putImageData(buffer,0,0)
 ctx.drawImage(bg,0,0,c.width/ratioScale,c.height/ratioScale)
}
function box(x,y,W,H,r,fill){
 ctx.beginPath();ctx.roundRect(x,y,W,H,r);ctx.fillStyle=fill;ctx.fill()
}
function label(s,y,n,color,max){
 ctx.fillStyle=color;ctx.textAlign='center';ctx.font=n+'px Georgia, serif';ctx.fillText(s,0,y,max)
}
function product(t){
 let k=scene.kind,metal=scene.gold?['#795124','#ffe593','#956223','#fffbd6','#a26a2c']:['#60636c','#fff','#acacac','#fff','#62626b']
 function grad(width,colors){
  let g=ctx.createLinearGradient(-width/2,0,width/2,0)
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g
 }
 let W=[224,274,157][k],H=[238,127,290][k],y=[-67,-22,-137][k]
 ctx.save();ctx.translate(0,k===0?-25:0)
 box(-W/2,y,W,H,k===2?24:31,grad(W,k===2?metal:['#5c3223','#ffdfb4','#fff4d9','#c18b60','#5f321d']))
 if(k===0){
 box(-104,y+9,208,H-25,24,grad(W,['#4f250b','#a55c19','#f9b548','#8c390b','#38150a']))
 box(-37,-100,74,34,6,grad(74,metal))
 box(-67,-171,134,74,9,grad(134,['#0f090c','#493b36','#191113','#09090a']))
 box(-64,-105,128,6,2,grad(128,metal))
 }else if(k===1)box(-137,-82,274,62,12,grad(274,metal))
 else {box(-70,-146,140,12,6,grad(140,metal));box(-70,149,140,9,5,grad(140,metal))}
 box(-W*.39,y+H*.23,W*.78,H*.49,3,k===2?'#311622':'#fff3d9')
 label(scene.brand,y+H*.49,25,k===2?'#fff':'#362216',W*.69)
 
 ctx.beginPath();ctx.roundRect(-W/2,y,W,H,26);ctx.clip()
 let x=W*Math.sin(t)*.65,g=ctx.createLinearGradient(x-40,0,x+40,0)
 g.addColorStop(0,'#fff0');g.addColorStop(.5,'#fff4');g.addColorStop(1,'#fff0')
 ctx.fillStyle=g;ctx.fillRect(-W/2,y,W,H);ctx.restore()
}
function draw(){
 const shots=story.stages
 let index=0
 while(index+1<shots.length&&time>=shots[index+1].start)index++
 const {a,b,still,float,speed,type,flash,start,end}=shots[index]
 const p=clamp((time-start)/(end-start)),k=b.ramp?p*p*p*(10+p*(-15+6*p)):ease(p**(1/speed)),mix=key=>a[key]+(b[key]-a[key])*k
 let t=still?0:time*speed*1.05,W=c.width/ratioScale,H=c.height/ratioScale
 scene=b
 if(emptyScene()){
  $('clock').textContent='0 с';$('seek').value=0
  ctx.fillStyle='#242126';ctx.fillRect(0,0,W,H)
  labelPreview()
  function labelPreview(){
   ctx.save();ctx.translate(W/2,H/2)
   label('Предпросмотр',-10,32,'#fff6e8',W*.86)
   label('Введи описание или добавь фото',36,22,'#d0c3bc',W*.86)
   ctx.restore()
  }
  return
 }
 $('seek').value=time;$('clock').textContent=time.toFixed(1)+' с'
 Array.from($('shots').children).forEach((btn,i)=>btn.classList.toggle('on',i===index))
 const u=clamp(time/Number($('length').value)),mode=story.cinema
 const film=mode?cinemaSet(ctx,mode,u,W,H):null
 if(story.editorial){
  editorialFrame(ctx,story,index,time,W,H,editorialPhoto?.image||photo,{x:+$('focusX').value/100,y:+$('focusY').value/100},film)
  if(film)cinemaSet(ctx,mode,u,W,H,true)
  if(shots[index].fxList?.length)shotEffects(ctx,shots[index].fxList,p,W,H)
  return
 }
 const cam=cameraView(a,b,k,W,H)
 // Keep lateral overscan fixed across the timeline to avoid zoom pulsing.
 if(story.travel)cam.back=1.074+(cam.zoom-1)*.35*(cam.zoom>1)
 if(!film){
 ctx.save()
 ctx.translate(W/2-cam.x*.36,H/2-cam.y*.36)
 ctx.scale(cam.back,cam.back)
 ctx.translate(-W/2,-H/2)
 scenery(ctx,b,t,W,H)
 if(!b.plain&&!b.design.gradient){
  ctx.save();ctx.globalCompositeOperation='luminosity';ctx.globalAlpha=.13;neural(t);ctx.restore()
 }
 ctx.restore()
 }
 ctx.save();ctx.translate(W/2,H/2)
 if(!film&&!b.plain&&!b.design.gradient&&b.design.brightInk){
 const shade=ctx.createLinearGradient(0,-H/2,0,H/2)
 shade.addColorStop(0,'#1c071969');shade.addColorStop(.5,'#0000');shade.addColorStop(1,'#150308a1')
 ctx.fillStyle=shade;ctx.fillRect(-W/2,-H/2,W,H)
 }
 ctx.save();ctx.translate(-cam.x*.74,-cam.y*.74)
 if(b.bokeh)lens(ctx,t,W,H)
 if(b.smoke)mist(ctx,t,Math.min(W,H))
 for(let effect of b.effects)particles(effect,t,W,H)
 ctx.restore()
 const factor=Math.min(W/540,H/760),ink=(film?mode==='ring':b.design.brightInk)?'#fff7e2':'#201523'
 ctx.save()
 ctx.globalAlpha=mix('alpha')
 ctx.translate(W*mix('x')-cam.x,H*mix('y')-cam.y+(float?Math.sin(2*Math.PI*k)*26:0))
 ctx.rotate(mix('angle')*Math.PI/180)
 let scale=factor*mix('zoom')*cam.zoom
 const close=b.macro&&b.three&&!byPhoto&&b.kind===0
 if(film&&!still&&!close){
  ctx.translate(film.drift*W,film.lift*H)
  scale*=film.zoom
 }
 if(close){
  scale*=b.macro==='cap'?3.4-.55*k:2.9
  ctx.translate(b.macro==='cap'?0:(.5-k)*W*.33,scale*(b.macro==='cap'?135:-46))
  if(b.macro==='label')ctx.rotate(-.27)
 }
 ctx.scale(scale,scale)
 if(multi&&ready()){
  if(b.macro){const z=1.48+.22*k;ctx.scale(z,z)}
  const step=p*4,phase=step%1
  const turn=story.autoTurn&&!still?film.turn:b.catalog?a.yaw+90*(Math.floor(step)+ease((phase-.16)/.68)):mix('yaw')
  drawViews(ctx,photos,turn,mix('tilt'),$('shape').value==='box',b.gleam,k)
 }else if(b.three&&((hasProduct())||(!byPhoto&&b.kind<3))){
  const yaw=story.autoTurn&&!still?(byPhoto?film.sway*26:film.turn):mix('yaw')
  render3D(ctx,b,yaw,close?b.macro==='cap'?-24:0:mix('tilt'),byPhoto?photo:null,t,b.lift?Math.sin(Math.PI*k):0,cam.x/scale,cam.y/scale,cam.zoom)
 }else if(hasProduct()){
  let s=Math.min(405/photo.width,405/photo.height)
  if(b.macro){const z=1.5+.32*k;ctx.scale(z,z);ctx.translate(0,(k-.5)*photo.height*s*.18)}
  ctx.drawImage(photo,-photo.width*s/2,-photo.height*s/2,photo.width*s,photo.height*s)
 }else if(!byPhoto&&scene.kind<3)product(t)
 else label(b.brand,10,75,ink,470)
 ctx.restore()
 if(film){ctx.save();ctx.translate(-W/2,-H/2);cinemaSet(ctx,mode,u,W,H,true);ctx.restore()}
 if(shots[index].fxList?.length){ctx.save();ctx.translate(-W/2,-H/2);ctx.globalAlpha=1;shotEffects(ctx,shots[index].fxList,p,W,H);ctx.restore()}
 ctx.shadowColor=ink==='#201523'?'#fffb':'#000a';ctx.shadowBlur=6
 if(!close&&!b.noir&&((hasProduct())||(!byPhoto&&scene.kind<3)))label(b.brand,mode==='ring'?-H*.29:-H*.355,48*factor,ink,W*.82)
 let progress=type?clamp(k*1.45):1
 let words=Array.from(b.caption)
 ctx.globalAlpha=b.caption===a.caption||type?1:ease(p*5)
 label(words.slice(0,Math.ceil(words.length*progress)).join(''),mode==='ring'?H*.305:H*.39,34*factor,ink,W*.88)
 if(b.gleam&&!multi){ctx.save();ctx.globalAlpha=.24;lightSweep(ctx,k,W,H);ctx.restore()}
 if(b.wipe)lightSweep(ctx,p,W,H)
 if(flash){ctx.globalAlpha=.88*Math.exp(-((p-.18)**2)/.003);ctx.fillStyle='white';ctx.fillRect(-W/2,-H/2,W,H)}
 ctx.restore()
}
let engine,cache,monitor,variant=0,previewToken=0
function score(){
 return musicSpec($('music').value,story,$('prompt').value+' '+$('title').value,Number($('length').value),variant)
}
function describeTrack(){
 const s=score()
 $('musicInfo').textContent=s?soundStyles[s.style][0]+' · вариант '+(variant+1)+' · '+s.duration+' с · без вокала':'Видео без звука'
 $('listen').disabled=$('remix').disabled=$('volume').disabled=!s
}
function halt(){
 previewToken++
 if(monitor){monitor.source.onended=null;monitor.source.stop();monitor.source.disconnect();monitor.gain.disconnect();monitor=null}
 $('listen').textContent='▶ Слушать'
}
async function prepareTrack(s){
 if(!engine||engine.state==='closed')engine=new (window.AudioContext||window.webkitAudioContext)()
 await engine.resume()
 const id=JSON.stringify(s)
 if(cache?.id!==id){
  const rate=32000,pcm=compose(s,rate),audio=engine.createBuffer(2,pcm[0].length,rate)
  pcm.forEach((v,i)=>audio.getChannelData(i).set(v))
  cache={id,audio}
 }
 return cache.audio
}
function player(audio,target){
 const source=engine.createBufferSource(),gain=engine.createGain()
 gain.gain.value=+$('volume').value/100
 source.buffer=audio;source.connect(gain);gain.connect(target)
 return {source,gain,start:engine.currentTime}
}
async function listen(){
 halt()
 const token=previewToken,s=score()
 if(!s||rec)return
 try{
  const audio=await prepareTrack(s)
  if(token!==previewToken||rec)return
  monitor=player(audio,engine.destination)
  monitor.source.onended=()=>{if(token===previewToken){halt();seek(0)}}
  playing=true;time=0;$('play').textContent='Ⅱ';$('listen').textContent='■ Остановить'
  monitor.source.start();draw()
 }catch{halt();$('status').textContent='Звук недоступен. Проверь настройки браузера.'}
}
$('listen').onclick=()=>monitor?seek(0):listen()
$('remix').onclick=()=>{variant++;describeTrack();$('save').hidden=$('share').hidden=true;listen()}
$('music').onchange=()=>{variant=0;describeTrack()}
$('volume').oninput=()=>{
 $('level').textContent=$('volume').value+'%'
 if(monitor)monitor.gain.gain.setTargetAtTime(+$('volume').value/100,engine.currentTime,.015)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&monitor)seek(time)})

function loop(now){
 if(!rec&&playing&&!emptyScene()&&now-last>=50){
 time=monitor?Math.max(0,engine.currentTime-monitor.start):(time+Math.min(100,now-last)/1000)%Number($('length').value)
 last=now;draw()
 }
 requestAnimationFrame(loop)
}
$('editor').oninput=ev=>{
 if($('writer').contains(ev.target))return
 if(ev.target===$('depth')&&$('depth').checked)$('continuous').checked=false
 if(ev.target===$('continuous')&&$('continuous').checked)$('depth').checked=false
 if(ev.target===$('volume')){$('save').hidden=$('share').hidden=true;return}
 parse()
 if(ev.target===$('prompt'))selectCursor()
 time=story.stages[chosen].start;draw()
}
$('ratio').onchange=()=>{size();draw()}
$('length').onchange=()=>{time=0;draw()}
$('play').onclick=()=>{halt();playing=!playing;$('play').textContent=playing?'Ⅱ':'▶'}
for(let id of ['txt','img','four'])$(id).onclick=()=>{
 multi=id==='four';byPhoto=id!=='txt';$('upload').hidden=id!=='img'
 $('views').hidden=$('angleTools').hidden=!multi
 $('depth').parentElement.hidden=multi
 for(const name of ['txt','img','four'])$(name).classList.toggle('on',id===name)
 time=0;parse();draw()
}
for(const [i,name] of sides.entries()){
 const label=document.createElement('label'),input=document.createElement('input'),icon=document.createElement('span')
 input.type='file';input.accept='image/*';input.id='side'+i
 input.setAttribute('aria-label',name)
 icon.textContent='+';label.append(icon,name,input);$('slots').append(label)
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  const url=URL.createObjectURL(file),img=new Image()
  photos[i]=null;icon.textContent='…';label.classList.remove('ready');parse()
  try{
   img.src=url;await img.decode()
   if(input.files[0]!==file)return
   if(typeof membership!=="undefined"&&!await membership.side())return
   if(input.files[0]!==file)return
   const canvas=document.createElement('canvas'),s=Math.min(1,2048/Math.max(img.naturalWidth,img.naturalHeight))
   canvas.width=Math.max(1,Math.round(img.naturalWidth*s));canvas.height=Math.max(1,Math.round(img.naturalHeight*s))
   const g=canvas.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,canvas.width,canvas.height)
   const thumb=new Image();thumb.alt=''
   const tile=document.createElement('canvas');tile.width=tile.height=144
   const r=144/Math.max(canvas.width,canvas.height),w=canvas.width*r,h=canvas.height*r
   tile.getContext('2d').drawImage(canvas,(144-w)/2,(144-h)/2,w,h)
   thumb.src=tile.toDataURL();icon.replaceChildren(thumb)
   label.classList.add('ready');photos[i]=canvas;time=0;parse();draw()
  }catch{if(input.files[0]===file){icon.textContent='+';input.value='';$('status').textContent='Не удалось открыть фото. Попробуй PNG или JPG.'}}
  finally{URL.revokeObjectURL(url)}
 }
}
for(const cmd of ['вид спереди','правый бок','вид сзади','левый бок','обзор 360°','поворот на 360°','блик','плавный разгон']){
 const button=document.createElement('button');button.textContent=cmd
 button.onclick=()=>{
  const field=$('prompt'),block=story.stages[chosen].block
  const at=block.body+field.value.slice(block.body,block.to).replace(/[\\s.,:!?]+$/,'').length
  const text=(block.text?', ':' ')+cmd
  if(field.value.length+text.length>field.maxLength){$('status').textContent='Сократи промпт.';return}
  field.setRangeText(text,at,at,'end')
  parse();time=story.stages[chosen].start;playing=true;$('play').textContent='Ⅱ';draw()
 }
 $('angles').append(button)
}
$('file').onchange=async()=>{
 photo=null;editorialPhoto=null;let file=$('file').files[0]
 if(!file){parse();draw();return}
 let img=new Image(),url=URL.createObjectURL(file)
 try{img.src=url;await img.decode();if(file!==$('file').files[0])return
 let canvas=document.createElement('canvas'),s=Math.min(1,4096/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s));canvas.getContext('2d').imageSmoothingQuality='high';canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 if(typeof membership!=="undefined"&&!await membership.photo(canvas))return
 if(file!==$('file').files[0])return
 photo=canvas;parse();draw()}catch{$('status').textContent='Попробуй фото в JPG.'}finally{URL.revokeObjectURL(url)}
}
$('clearPrompt').onclick=()=>{
 $('prompt').value='';time=0;parse();draw();$('prompt').focus()
}
function publishDownload(file){
 download=file
 if($('save').href)URL.revokeObjectURL($('save').href)
 $('save').href=URL.createObjectURL(download);$('save').download=file.name;$('save').hidden=false
 $('share').hidden=!navigator.canShare?.({files:[download]})
}
let cancelOffline=false
$('cancelRender').onclick=()=>{cancelOffline=true;$('cancelRender').disabled=true}
function lock(on){
 rec=on;$('seek').disabled=on;$('record').disabled=$('editor').disabled=$('play').disabled=on
 $('record').textContent=on?'Запись…':'Создать видео ↓'
}
$('record').onclick=async()=>{
 halt()
 if(multi&&!ready()){parse();return}
 if(emptyScene()){$('status').textContent='Введи описание или добавь фото.';return}
 if(!byPhoto&&story.stages.every(x=>x.b.kind===3&&!x.b.brand&&!x.b.caption)&&story.issues.length){$('status').textContent='Для этого товара добавь фото или укажи текст в кавычках.';return}
 if(byPhoto&&!hasProduct()){$('status').textContent='Сначала выбери фото.';return}
 if(typeof membership!=="undefined"&&!await membership.export())return
 const spec=score()
 let stream,mr,chunks=[],start,failed=false,track,dest,done=false,frames=0,lastDraw=-Infinity,targetFps=30,elapsed=0
 function end(msg){
  if(done)return
  done=true
  if(track){try{track.source.stop()}catch{}track.source.disconnect();track.gain.disconnect()}
  if(dest)dest.stream.getTracks().forEach(x=>x.stop())
  if(stream)stream.getTracks().forEach(x=>x.stop())
  size();draw();lock(false);$('cancelRender').hidden=true;$('cancelRender').disabled=false;$('status').textContent=msg;document.removeEventListener('visibilitychange',hide)
 }
 function hide(){if(document.hidden&&mr.state==='recording'){failed=true;mr.stop()}}
 try{
 const quality=+$('quality').value,uhd=quality===4,hd=quality===2
 targetFps=uhd?60:hd?30:20
 if(uhd){
  lock(true);cancelOffline=false;$('cancelRender').hidden=false;$('cancelRender').disabled=false
  $('save').hidden=$('share').hidden=true
  time=0;size(quality);draw()
  $('status').textContent='Проверяю поддержку покадрового 4K/60…'
  const codecs=await exportCodecs(c.width,c.height,60,!!spec)
  if(codecs){
   const file=await fixedFrameExport(c,Number($('length').value),60,spec,+$('volume').value/100,t=>{time=t;draw()},(i,n)=>{
    $('record').textContent='Кадр '+i+' / '+n;$('status').textContent='Покадровый экспорт 4K/60: '+Math.floor(i/n*100)+'%. Оставь вкладку открытой.'
   },()=>cancelOffline,codecs)
   publishDownload(file)
   return end('Готово · '+(spec?soundStyles[spec.style][0]+' · ':'')+'MP4 · '+c.width+'×'+c.height+' · 60 кадров/с · '+(codecs.vMux==='avc'?'H.264':'VP9')+(codecs.aMux?' / '+codecs.aMux.toUpperCase():'')+' · '+(file.size/1e6).toFixed(1)+' МБ')
  }
  return end('Этот браузер не поддерживает покадровый 4K/60 со выбранным звуком. Выбери Full HD или попробуй новый браузер. Ничего не записано.')
 }
 const formats=spec?(uhd?['video/mp4','video/mp4;codecs=avc1.640034,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:['video/mp4','video/mp4;codecs=avc1.42E028,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm']):['video/mp4','video/webm;codecs=vp8','video/webm']
 let mimeType=formats.find(x=>MediaRecorder.isTypeSupported(x))
 if(!mimeType)throw Error()
 lock(true);time=0;size(quality);draw()
 let audio
 if(spec){
  $('status').textContent='Создаю музыку…'
  audio=await prepareTrack(spec)
  dest=engine.createMediaStreamDestination()
 }
 stream=c.captureStream(targetFps)
 if(spec)stream.addTrack(dest.stream.getAudioTracks()[0])
 mr=new MediaRecorder(stream,{mimeType,audioBitsPerSecond:192000,videoBitsPerSecond:uhd?40000000:hd?16000000:3500000})
 mr.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data)}
 mr.onerror=()=>{failed=true;end('Ошибка записи. Попробуй другой браузер.')}
 mr.onstop=()=>{
 if(failed||!chunks.length)return end('Запись прервана. Оставь вкладку открытой и повтори.')
 let type=(mr.mimeType||mimeType).split(';')[0],name='AdVira-AI-'+Date.now()+'.'+type.split('/')[1]
 publishDownload(new File(chunks,name,{type}))
 end('Готово · '+(spec?soundStyles[spec.style][0]+' · ':'')+type.split('/')[1].toUpperCase()+' · '+c.width+'×'+c.height+' · отрисовано ≈'+Math.round(frames/Math.max(1,elapsed))+' кадр/с · '+(download.size<1000000?Math.ceil(download.size/1000)+' КБ':(download.size/1e6).toFixed(1)+' МБ'))
 }
 function frame(now){
 if(mr.state!=='recording')return
 time=Math.max(0,track?engine.currentTime-track.start:(now-start)/1000)
 let n=Number($('length').value)
 if(time>=n){elapsed=time;mr.stop();return}
 $('record').textContent='Запись · '+Math.ceil(n-time)+' с'
 if(now-lastDraw>=1000/targetFps-2){draw();frames++;lastDraw=now}requestAnimationFrame(frame)
 }
 $('save').hidden=$('share').hidden=true
 $('status').textContent='Оставь вкладку открытой до конца записи.'
 document.addEventListener('visibilitychange',hide)
 if(spec)track=player(audio,dest)
 mr.start();start=performance.now()
 if(track){track.start=engine.currentTime;track.source.start()}
 draw();frames++;requestAnimationFrame(frame)
 }catch{if(mr?.state==='recording'){failed=true;mr.stop()}end(cancelOffline?'Экспорт отменён.':$('quality').value==='4'?'Устройство не смогло записать 4K. Выбери Full HD и повтори.':spec?'Запись со звуком недоступна. Попробуй другой браузер или выбери «Без музыки».':'Запись недоступна. Открой страницу в Safari или Chrome.')}
}
$('share').onclick=async()=>{try{await navigator.share({files:[download]})}catch{}}
function selectShot(i){
 chosen=Math.max(0,Math.min(i,story.stages.length-1))
 const shot=story.stages[chosen]
 if(typeof quickPanel==='function')quickPanel(shot,chosen)
 $('current').textContent='Сцена '+(chosen+1)+' · '+(+shot.start.toFixed(1))+'–'+(+shot.end.toFixed(1))+' с'
}
function selectCursor(){
 const pos=$('prompt').selectionStart
 selectShot(story.stages.findLastIndex(x=>x.block.from<=pos))
}
for(const event of ['click','keyup','select'])$('prompt').addEventListener(event,selectCursor)
function applyCommand(key,value){
 const field=$('prompt'),shot=story.stages[chosen]
 if(!shot.block.to&&shot.end<Number($('length').value)){
  $('status').textContent='Сначала опиши начало ролика.';return
 }
 const {at,end,insert}=editCommand(field.value,shot.block,key,value)
 if(field.value.length+insert.length-(end-at)>field.maxLength){
  $('status').textContent='Сократи промпт, чтобы добавить команду.';return
 }
 field.setRangeText(insert,at,end,'end')
 parse()
 time=story.stages[chosen].start;playing=true;$('play').textContent='Ⅱ';draw()
}
for(const [id,key,values] of [

 ['camera','камера',['слева направо','справа налево','снизу вверх','сверху вниз','вперёд','назад','в центр']]
]){
 for(const value of values){
  const btn=document.createElement('button')
  btn.textContent=value
  btn.onclick=()=>applyCommand(key,value)
  $(id).append(btn)
 }
}
size();parse();draw();requestAnimationFrame(loop)
