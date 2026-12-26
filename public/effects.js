// A zipper and a lightning bolt share the same Russian noun. Inspect each
// occurrence independently so a single scene can contain both.
function maskZippers(text){
 if(!text.includes('молни'))return text
 return text.replace(/(?<![а-яё])молни(?:ями|ях|ям|ей|ю|я|и|й|е)(?![а-яё])/gu,(word,i)=>{
  const left=text.slice(Math.max(0,i-80),i).split(/[.,;:!?\n]/).pop()
  const right=text.slice(i+word.length,i+word.length+65).split(/[.,;:!?\n]/)[0]
  const before=left.match(/[а-яё]+/g)||[],after=right.match(/[а-яё]+/g)||[]
  const last=before.at(-1)||'',next=after[0]||''
  const near=before.slice(-4).join(' ')
  const sky=/(?:^| )(?:на фоне|вспышк[а-яё]*|эффект[а-яё]*|удар[а-яё]*|разряд[а-яё]*|добав[а-яё]*)(?: [а-яё]+){0,2}$/.test(near)&&last!=='на'
  const garment=/^(?:сум[коч]|куртк|рюкзак|плать|карман|кошел|ботин|ботил|сапог|одежд|кроссов|пуховик|джинс|чехл|чемодан|клатч|кофт|худи|толстовк|жилет|обув|брюк|юбк|ветровк)/
  if(sky||/^(?:вспыш|разряд|удар|эффект|спецэффект|грозов|электрич|неонов|шаровая|сверк|сверка|вспых|небесн|добав|фон[еау])/.test(last)||
     /^(?:сверк[а-яё]*|вспых[а-яё]*|бь[её]т|удар[а-яё]*|вокруг|над|позади|за)$/.test(next)||/^в (?:небе|облак)/.test(after.join(' ')))return word
  const hardware=/(?:^| )(?:заст[её]ж|бегун|зубц|зубч|шов|швы|фурнитур|расст[её]г|заст[её]г|откро|закро|вдоль|металлич|боков|потайн|двусторонн|латунн)/.test(near)||
    /^(?:заст[её]г|расст[её]г|открыва|закрыва)/.test([next,after[1]].join(' ').replace(/^плавно /,''))
  const detail=/(?:^| )(?:макро|крупн[а-яё]* план|приближ|фокус|наезд|детал)/.test(near)
  const attached=garment.test(next)||(next==='на'&&after.slice(1,4).some(w=>garment.test(w)))||
    (before.slice(-5).some(w=>garment.test(w))&&/(?:^| )(?:с|со|на)(?: |$)/.test(near)&&/^(?:молнией|молниями|молнии|молниях)$/.test(word))||
    (last==='на'&&word==='молнии')
  const separate=/^(?:и|затем|потом|далее|плюс)$/.test(last)
  return attached||(!separate&&(hardware||detail))?'_'.repeat(word.length):word
 })
}
// Read only the current shot. Keep explicit cinema presets independent.
function planEffects(text,glassPreset=false){
 const clean=maskZippers(maskQuotes(text).toLowerCase())
 const s=clean.match(/\[fx:\s*([^\]]*)\]/i)?.[1]??clean
 if(/без (?:всех |любых )?(?:спец)?эффект|никаких (?:спец)?эффект/.test(s))return []
 const types=[
 ['Осколки',/оскол|разл[её]т кристалл|shards/],
 ['Ударная волна',/ударн[а-яё]+ волн|shockwave/],
 ['Световой луч',/светов[а-яё]+ луч|лазерн[а-яё]+ луч|луч света|light beam/],
 ['Звёздная пыль',/зв[её]здн[а-яё]+ пыл|золот[а-яё]+ пыл|stardust/],
 ['Электрический разряд',/молни[яиюей]|электрическ[а-яё]+ разряд|lightning/]
 ]
 const out=[]
 for(const [name,re] of types){
  if(glassPreset&&name==='Осколки')continue
  if(!s.split(/[,.!;\n]/).some(part=>re.test(part)&&!/(?:без |никаких |убери |не добавляй |не надо |отключи |no |without )[^,;]*$/.test(part.slice(0,part.search(re)))))continue
  out.push(name)
 }
 return out
}
function shotEffects(g,list,p,W,H){
 if(!list?.length||p<=0||p>=1)return
 const m=Math.min(W,H),fade=Math.min(1,p*14,(1-p)*6),tau=Math.PI*2
 g.save()
 if(list.includes('Осколки')){
  // Local burst, without the cinema background or automatic camera move.
  cinemaSet(g,'glass',.155+p*.805,W,H,true)
 }
 if(list.includes('Ударная волна')){
  const r=(1-(1-p)**3)*m*.83
  g.save();g.translate(W*.5,H*.64);g.scale(1,.43)
  g.globalAlpha=fade*(1-p)**2
  for(let i=0;i<3;i++){
   g.beginPath();g.arc(0,0,r*(1-i*.095),0,tau)
   g.strokeStyle=['#fffde4','#ffe6b59c','#fffadd58'][i]
   g.lineWidth=m*(.004+i*.009);g.stroke()
  }
  g.restore()
 }
 if(list.includes('Световой луч')){
  const x=W*(-.52+2.04*p),d=m*.26
  g.save();g.globalAlpha=.74*fade;g.globalCompositeOperation='screen'
  g.transform(1,0,-.24,1,.12*H,0)
  const strip=g.createLinearGradient(x-d,0,x+d,0)
  ;['#ffe7ae00','#ffdda53b','#fffdeaac','#ffedc439','#ffe7ae00'].forEach((c,i)=>strip.addColorStop([0,.45,.5,.55,1][i],c))
  g.fillStyle=strip;g.fillRect(x-d,0,2*d,H);g.restore()
 }
 if(list.includes('Звёздная пыль')){
  g.save()
  for(let i=1;i<=76;i++){
   const depth=.2+(i*37%77)/97,angle=tau*p+i*1.63
   const x=W*((i*.61803)%1+.056*Math.sin(angle)),y=H*((i*.371+1-p*.47*depth)%1)
   const r=m*.005*depth*(.8+.34*Math.sin(angle*3))
   g.globalAlpha=fade*depth*Math.sin(angle*2)**2
   g.fillStyle=i%3?'#ffda87':'#fff6d9'
   g.beginPath();g.arc(x,y,r,0,tau);g.fill()
   if(i%5===0){g.fillRect(x-4*r,y-r*.28,r*8,r*.56);g.fillRect(x-r*.28,y-4*r,r*.56,8*r)}
  }
  g.restore()
 }
 if(list.includes('Электрический разряд')){
  g.save();g.globalAlpha=fade*Math.sin(p*Math.PI)**.5;g.lineJoin='round'
  for(const side of [-1,1]){
   g.beginPath()
   for(let i=0;i<=36;i++){
    const t=i/36,a=1.04*(2*t-1),w=.4+.037*Math.sin(i*7.84+p*13)+.016*Math.cos(19*i-p*9)
    const x=W/2+side*m*w*Math.cos(a),y=H/2+m*w*Math.sin(a)
    if(i)g.lineTo(x,y);else g.moveTo(x,y)
   }
   for(const [width,ink] of [[.027,'#3769ff33'],[.009,'#759bff99'],[.0024,'#f0feff']]){
    g.lineWidth=m*width;g.strokeStyle=ink;g.stroke()
   }
  }
  g.restore()
 }
 g.restore()
}

const quickNames=['Осколки','Ударная волна','Световой луч','Звёздная пыль','Электрический разряд']
function quickEdit(raw,block,key){
 const part=raw.slice(block.body,block.to),mark=/\[fx:\s*[^\]]*\]/i.exec(maskQuotes(part))
 const base=mark?part.slice(0,mark.index).trimEnd()+part.slice(mark.index+mark[0].length):part
 const selected=new Set(planEffects(part))
 if(selected.has(key))selected.delete(key);else selected.add(key)
 const natural=planEffects(base)
 const reset=key==='Авто'||(selected.size===natural.length&&natural.every(n=>selected.has(n)))
 const at=base.trimEnd().length
 const next=reset?base:base.slice(0,at)+(at?' ':'')+'[FX: '+([...selected].join(', ')||'нет')+']'+base.slice(at)
 return raw.slice(0,block.body)+next+raw.slice(block.to)
}
function quickPanel(shot,index){
 $('fxHeading').textContent='Спецэффекты · сцена '+(index+1)
 const panel=$('fxButtons')
 panel.replaceChildren()
 const manual=/\[fx:/i.test(maskQuotes(shot.block.text))
 $('fxNote').textContent=manual?'«Авто» вернёт эффекты из описания сцены.':'Выбери сцену в тексте. Нажми на эффект, чтобы добавить или убрать его.'
 for(const name of [...quickNames,'Авто']){
  const b=document.createElement('button')
  b.type='button';b.textContent=name
  b.setAttribute('aria-pressed',String(name==='Авто'?!manual:shot.fxList?.includes(name)))
  b.disabled=name==='Авто'&&!manual
  if(name==='Осколки'&&$('cinema').value==='glass'){
   b.disabled=true;b.setAttribute('aria-pressed','true')
   $('fxNote').textContent='Осколки включены для всего ролика. Для отдельных сцен выбери «По промпту» в меню «Киносцена».'
  }
  b.onclick=()=>{
   const f=$('prompt')
   if(!shot.block.to&&shot.end<Number($('length').value)){$('fxNote').textContent='Сначала опиши начало ролика.';return}
   const value=quickEdit(f.value,shot.block,name)
   if(value.length>f.maxLength){$('fxNote').textContent='Сократи описание сцены.';return}
   f.value=value
   parse();selectShot(index)
   const current=story.stages[chosen]
   seek(current.start+(current.end-current.start)*.43)
  }
  panel.append(b)
 }
}
