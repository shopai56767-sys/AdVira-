// Named locations take priority over product defaults. Keywords in quotes
// are removed by scenario() before matching.
const sets=[
 ['boutique','Бутик',/бутик|витрин|boutique|showroom|шоурум/,3,/сумк|туфл|кроссов|обув|одежд|аксессуар|плать|куртк|sneaker|handbag/],
 ['arches','Арки',/арки|арочн|аркад|колоннад|арками|arches/,3,/керамик|декор/],
 ['aurora','Северное сияние',/северн\S* сияни|полярн\S* сияни|aurora/,1,/сноуборд|лыжи/],
 ['city','Ночной город',/город|мегаполис|небоскр[её]б|неон|city|skyline|neon/,8,/энергет|спорт|гейм|gaming|energy drink/],
 ['sea','Море',/мор[яюе]|морск|океан|пляж|побереж|океан|ocean|beach|\bsea\b/,1,/напит|сок|лимонад|газиров|soda|drink|свежест/],
 ['forest','Лес',/(?:^|\s)лес(?:[ауыо]|н\S*|ом)?(?=[\s.,!]|$)|природ|деревь|сосн|forest|woods/,2,/эко|органич|натуральн|травян|organic/],
 ['peaks','Горы',/(?:^|\s)гор(?:[ыаух]|н\S*|ами|ах|ой)?(?=[\s.,!]|$)|альп|вершин|mountain/,1,/ледян|зимн|холодн|морозн/],
 ['desert','Пустыня',/пустын|дюн|бархан|desert|dunes?/,3,/сахара|sahara/],
 ['stone','Чёрный камень',/ч[её]рн\S* кам|обсидиан|сланец|black stone/,4,/obsidian/],
 ['space','Космос',/космо|галакти|планет|зв[её]здн|space|galaxy/,8,/технол|футур|смартфон|future/],
 ['studio','Фотостудия',/студи|подиум|studio|podium/,3,/крем|космет|уход|сыворот|cream|beauty/],
 ['silk','Шёлк',/ш[её]лк|атласн|бархат|ткан[ьи]|silk|velvet/,0,/парфюм|дух[иат]|аромат|флакон|perfume|люкс|роскош|ювелир|luxury/]
]
function background(s,a,b,issues){
 const gradient=s.match(/(?:градиент|gradient)\s+(#[0-9a-f]{6})\s*(?:→|,|в|to)?\s*(#[0-9a-f]{6})/i)
 if(gradient&&(!s.includes('[фон: ')||s.includes('[фон: градиент'))){
  b.set='gradient';b.stops=gradient.slice(1);b.fixed=true;b.plain=false;b.marker=null;b.sunset=false;return
 }
 const plain=!s.includes("[фон: ")&&/однотон|чистый фон|без света|solid/.test(s)
 const reset=!s.includes("[фон: ")&&/абстракт|без декораций|abstract/.test(s)
 const auto=/автофон|авто фон|автоматический фон/.test(s)
 const dusk=/закат|рассвет|sunset|sunrise/.test(s)
 const override=s.match(/\[фон: ([^\]]+)\]/g)?.at(-1)
 const place=sets.find(x=>x[2].test(override?.slice(6,-1)||s))
 b.marker=override?place?.[1]:null
 const clue=auto?sets.find(x=>x[4].test(s))||sets.find(x=>x[4].test(a.subject||"")):null
 const shade=s.match(/(?:^|[\s,])([а-яёa-z]+)\s+(?:фон[аеу]?|background)(?=$|[\s,.:])/i)?.[1]
 const after=s.match(/(?:фон[аеу]?|background)\s*[:—-]?\s+([^,.]{1,45})/)?.[1]||''
 const findColor=v=>colors.findIndex(r=>r.test(v))
 let color=findColor(shade||'')
 if(color<0)color=findColor(after)
 if(color<0)color=findColor(s.replace(/(?:золот\S*|gold\w*|син\S*|розов\S*|бел\S*)\s+(?:искр|свет|луч|лепест|вспыш|ореол|снег)\S*/g,''))
 const tone=color>=0&&(color!==9||/фон|background/.test(s))
 if(plain||reset||place||tone||dusk||auto){
  const chosen=plain||reset?null:place||(tone?null:clue)
  if(chosen&&!/волн|wave|луч|beam|ореол|halo/.test(s))b.light=chosen[0]==='silk'?1:0
  b.set=chosen?.[0]||''
  b.fixed=!auto&&Boolean(plain||reset||place||tone||dusk)
  b.color=tone&&(!override||findColor(s.replace(/\[фон:[^\]]+\]/g,''))>=0)?color:dusk?5:chosen?.[3]??a.color
  b.plain=plain;b.sunset=dusk

 }

}
const colors=[/бордо|бордов|burgundy/,/син[ияею]|голуб|blue/,/зел[её]н|green/,/беж|песоч|beige/,/ч[её]рн|black/,/розов|pink/,/бел[аыоу]|white/,/красн|red\b/,/фиолет|purple/,/золот|gold/]
const kinds=[/дух[иат]|аромат|парфюм|флакон|perfume/,/крем|cream/,/банк[ауие]|напит|энергетик|energy drink|сок|soda|drink|лимонад/]
const names=['Духи','Крем','Напиток','Текстовая заставка']
const fx=[['Снег',/сне[гж]|snow/],['Искры',/искр|бл[её]ст|частиц|spark|glitter/],['Лепестки',/лепест|petal/],['Дождь',/дожд|rain/],['Пузыри',/пузыр|bubble/],['Конфетти',/конфетти|confetti/]]
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
// Camera coordinates persist across shots independently of product placement.
function cameraCommands(input,a,b,labels){
 const directions={
  'слева направо':['camX',-1,1],'справа налево':['camX',1,-1],
  'снизу вверх':['camY',1,-1],'сверху вниз':['camY',-1,1],
  'вправо':['camX',null,1],'влево':['camX',null,-1],
  'вверх':['camY',null,-1],'вниз':['camY',null,1],
  'поднимается':['camY',null,-1],'опускается':['camY',null,1]
 }
 const locked=/без движения камеры|неподвижная камера|камера неподвижна|статичная камера/.test(input)
 return input.replace(/(?:без движения камеры|неподвижная камера|камера неподвижна|статичная камера)/g,' ').replace(/(?:камера|камеры|camera)(?:\s*[:—-]\s*|\s+)(?:(?:плавно|медленно|быстро|движется|едет|скользит|летит|перемещается|проезжает|идёт|идет)\s+)*(слева направо|справа налево|снизу вверх|сверху вниз|вправо|влево|вверх|вниз|поднимается|опускается|в центр|по центру|приближается|отдаляется|впер[её]д|назад)/g,(match,dir)=>{
  if(locked)return ' '
  const move=directions[dir]
  if(move){
   const [key,from,to]=move
   if(from!==null)a[key]=from
   b[key]=to
  }else if(dir.includes('центр'))b.camX=b.camY=b.camZ=0
  else b.camZ=/назад|отдал/.test(dir)?-.18:.18
  labels.push('Камера '+dir)
  return ' '
 })
}
function cameraView(a,b,k,W,H){
 const mix=key=>a[key]+(b[key]-a[key])*k
 const m=Math.min(W,H)
 const x=m*.095*mix('camX'),y=m*.082*mix('camY'),zoom=1+mix('camZ')
 // Overscan keeps the edges covered even at maximum travel.
 return {x,y,zoom,back:1+Math.max(Math.abs(x)/W,Math.abs(y)/H)*.76+Math.max(0,zoom-1)*.35}
}
// Share character ranges between the timeline, prompt editor and renderer.
function maskQuotes(text){
 return text.replace(/[«"“]([^»"”]*)[»"”]/g,q=>'_'.repeat(q.length))
}
function promptBlocks(raw){
 const split=/(\d+)\s*[-–—]\s*(\d+)\s*(?:секунд[ыау]?|сек|с|s)?\s*[:.]?|(?:через|на|с)\s+(\d+)\s*[-йо]*\s*(?:секунд[ыеу]?|сек|с(?=\s|[:,.]|$))\s*[:,]?|(?:^|(?<=[\s.,!?:;]))(?:а\s+)?(?:затем|потом|далее|после этого|в конце|в финале|then\b|finally\b)(?=[\s.,:;]|$)|[;\n|]+/gi
 const blocks=[]
 let block={from:0,body:0,start:null,end:null}
 function finish(to){
  const text=raw.slice(block.body,to).replace(/^[\s.,:]+|[\s.,:]+$/g,'')
  if(text||block.start!=null)blocks.push({...block,to,text})
 }
 for(const m of maskQuotes(raw).matchAll(split)){
  finish(m.index)
  const n=m[1]||m[3]
  block={from:m.index,body:m.index+m[0].length,start:n?+n:null,end:m[2]?+m[2]:null}
 }
 finish(raw.length)
 if(!blocks.length)blocks.push({from:0,body:0,to:raw.length,text:'',start:0,end:null})
 if(blocks[0].start>0)blocks.unshift({from:0,body:0,to:0,text:'',start:0,end:null})
 return blocks
}
function editCommand(raw,block,key,value){
 const part=raw.slice(block.body,block.to)
 const tags=[...maskQuotes(part).matchAll(new RegExp('\\['+key+'\\s*:\\s*[^\\]]+\\]','gi'))]
 const tag='['+key+': '+value+']'
 const match=tags.at(-1)
 const at=block.body+(match?match.index:part.replace(/[\s.,:!?]+$/,'').length)
 const end=at+(match?match[0].length:0)
 const insert=(at&&!/\s/.test(raw[at-1])?' ':'')+tag
 return {at,end,insert:insert+(end<raw.length&&!/[\s.,;:!?]/.test(raw[end])?' ':'')}
}
function scenario(raw,n,photoMode,brand,caption,enable3d=false,multi=false){
 const quotes=[],issues=[],blocks=promptBlocks(raw)
 for(const block of blocks)block.s=block.text.replace(/[«"“]([^»"”]*)[»"”]/g,(_,s)=>' @'+(quotes.push(s)-1)+' ').toLowerCase()
 if(blocks[0].start==null)blocks[0].start=0
 let stages=[],state={camX:0,camY:0,camZ:0,color:4,kind:3,light:0,gold:false,brand,caption,zoom:1,three:enable3d,yaw:0,tilt:multi?0:9,angle:0,x:0,y:0,alpha:1,effects:[],plain:false,set:"",fixed:false,sunset:false}
 for(let i=0;i<blocks.length;i++){
  const block=blocks[i],start=block.start??stages.at(-1)?.end??0
  // Exclude negated instructions before matching individual commands.
  const excluded=[]
  const rawShot=block.s.replace(/(без\s+\S+)\s+и\s+(?=искр|снега|дыма|дождя|луны|поворота|вспышки)/g,'$1 без ').replace(/(?:без|убери|убрать|не добавляй|no|without)\s+(?:(?:золот|ч[её]рн|ночн|полной)\S*\s+)?(?:пустын|дюн|бархан|город|моря|лес[ау]|ш[её]лк|гор(?!од)|камня|студи|космос|дым|лун|снег|дожд|искр|лепест|пузыр|конфетти|вспыш|поворот|вращ|приближ|отдал|наклон|макро|парени|взл[её]т[а]? крыш|smoke|moon|spark|snow|rain|flash|spin|desert)[а-яёa-z]*/g,m=>{excluded.push(m);return ' '})
  let j=i+1
  while(j<blocks.length&&blocks[j].start==null)j++
  let end=block.end??(start+((blocks[j]?.start??n)-start)/(j-i))
  if(start>=n||end<=start||start<(stages.at(-1)?.end??0)-.001){issues.push('Проверь время сцены '+(i+1));continue}
  if(end>n){issues.push('Сцена обрезана до '+n+' с');end=n}
  const a={...state},b={...state},labels=[]
  const tags=[...rawShot.matchAll(/\[камера\s*:\s*([^\]]+)\]/g)]
  let s
  if(tags.length){
   const rest=rawShot.replace(/\[камера\s*:\s*[^\]]+\]/g,' ')
   s=cameraCommands(rest,{...a},{...b},[])
   const cmd='камера '+tags.at(-1)[1].trim()
   if(cameraCommands(cmd,a,b,labels).trim())issues.push('Проверь движение камеры')
  }else s=cameraCommands(rawShot,a,b,labels)
  const viewPattern=/(?:вид (?:сзади|спереди|слева|справа)|левый бок|правый бок|задняя сторона|передняя сторона|front view|rear view|back view|left view|right view)/g
  const angle=s.match(viewPattern)?.at(-1)
  if(multi&&angle){
   const target=/сзади|задняя|rear|back/.test(angle)?180:/лев|left/.test(angle)?270:/прав|right/.test(angle)?90:0
   b.yaw=target+360*Math.round((a.yaw-target)/360)
   if(i===0)a.yaw=b.yaw
   s=s.replace(viewPattern,'сторона')
   labels.push(angle)
  }
  b.gleam=/блик|glint/.test(s)&&!/без блик|без эффект/.test(s)
  b.bokeh=/боке|bokeh/.test(s)&&!/без боке|без эффект/.test(s)
  b.wipe=/светов\S* шторк|light wipe/.test(s)&&!/без эффект|без светов\S* шторк/.test(s)
  b.catalog=multi&&/обзор 360|обзор товара/.test(s)
  if(b.catalog){labels.push('Обзор 360°');b.yaw=a.yaw+360}
  b.ramp=/плавн\S* разгон|speed ramp/.test(s)
  if(b.gleam)labels.push('Блик')
  if(b.bokeh)labels.push('Боке')
  if(b.wipe)labels.push('Световая шторка')
  if(b.ramp)labels.push('Плавный разгон')
  const decor=s.replace(/\[фон\s*:\s*/g,'[фон: ')
  s=decor.replace(/\[фон: [^\]]+\]/g,' ')
  const kind=kinds.findIndex(r=>r.test(s))
  if(kind>=0&&!photoMode)b.kind=kind
  if(/золот|gold/.test(s))b.gold=true
  if(/сереб|silver/.test(s))b.gold=false
  if(/волн|wave|луч|beam|ореол|halo/.test(s)){
   b.light=/волн|wave/.test(s)?1:/луч|beam/.test(s)?2:0;b.plain=false
  }
  if(kind>=0)b.subject=s
  background(decor,a,b,issues)
  b.design=design(decor,a,b,issues)
  b.plain=b.design.flat
  if(b.design!==a.design)b.light=/волн|wave/.test(decor)?1:b.design.beam?2:0
  s=decor
  b.macro=/макро|macro/.test(s)?(/крыш|cap/.test(s)?'cap':'label'):''
  b.smoke=/дым|smoke/.test(s)&&!/без дым|без эффект|no smoke/.test(s)
  b.moon=b.set==='desert'&&/лун|moon/.test(s)&&!/без лун|no moon/.test(s)
  b.lift=/взл[её]т крыш|крыш\S* взлет|cap lift/.test(s)
  b.noir=b.kind===0&&b.three&&!photoMode&&/т[её]мн\S* янтар|dark amber/.test(s)||Boolean(a.noir&&b.kind===0)
  if(b.macro&&photoMode)labels.push('Макро')
  else if(b.macro)labels.push(b.macro==='cap'?'Макро крышки':'Макро этикетки')
  if(b.smoke)labels.push('Дым')
  if(b.moon)labels.push('Луна')
  if(b.lift)labels.push('Взлёт крышки')
  const denied=excluded.join(' ')
  b.effects=b.effects.filter(name=>!fx.some(([id,r])=>id===name&&r.test(denied)))
  if(denied&&sets.some(([id,,r])=>id===b.set&&r.test(denied)))b.set=''
  let effects=fx.filter(([,r])=>r.test(s)&&!r.test(denied))
  if(effects.length)b.effects=effects.map(([k])=>k)
  if(/без эффект|без частиц|убрать эффект/.test(s))b.effects=[]
  s=s.replace(/\[фон: [^\]]+\]/g,' ').replace(/((?:свет|луч|подсвет|освещ|прожектор)\S*\s+)(слева|справа|сверху|снизу)/g,'$1')
  const still=/статик|статич|неподвиж|без движ|static/.test(s)
  const orbit=/обл[её]т|камера вокруг|орбит|orbit/.test(s)
  if(/3\s*[dд]|объ[её]мн|наклон|сбоку|спереди|tilt/.test(s)||orbit)b.three=true
  if(/2\s*[dд]|без 3[dд]/.test(s))b.three=false
  if(multi)b.three=true
  if(b.three){
   labels.push(multi?'4 ракурса':photoMode?'3D-карточка':'3D')
   const pitch=s.match(/(?:наклон\S*|tilt)\s*(?:на\s*)?(-?\d+)/)
   if(pitch||/наклон|tilt/.test(s)){
    b.tilt=Math.max(-75,Math.min(75,Number(pitch?.[1]??28)));labels.push('Наклон '+b.tilt+'°')
   }
   if(/сбоку/.test(s)){b.yaw=90;labels.push('Сбоку')}
   if(/спереди|фронтально/.test(s)){b.yaw=Math.round(a.yaw/360)*360;b.tilt=0;labels.push('Спереди')}
  }
  let spin=!still&&!/без вращ|не вращ/.test(s)&&(orbit||/вращ|крут|поворот|поворач|spin|rotat/.test(s))
  if(spin){
   let deg=Number(s.replace(/(?:наклон\S*|tilt)\s*(?:на\s*)?-?\d+\s*(?:°|град|deg)?/g,'').match(/(\d+)\s*(?:°|град|deg)/)?.[1]||360)*(/против час|counterclock/.test(s)?-1:1)
   if(b.three)b.yaw+=orbit?-deg:deg
   else b.angle+=deg
   labels.push((orbit?'Облёт ':'Поворот ')+deg+'°')
  }
  let float=!still&&/парит|парение|покач|левит|float/.test(s)
  if(float)labels.push('Парение')
  if(!still){
   if(/приближ|наезд|крупн|увелич|zoom in/.test(s)){b.zoom=1.16;labels.push('Приближение')}
   if(/отдал|удаля|отъезд|уменьш|zoom out/.test(s)){b.zoom=.71;labels.push('Отдаление')}
   if(/слева|справа|сверху|снизу/.test(s)){
    a.x=/слева/.test(s)?-1:/справа/.test(s)?1:0;a.y=/сверху/.test(s)?-1:/снизу/.test(s)?1:0
    b.x=b.y=0;labels.push('Въезд '+s.match(/слева|справа|сверху|снизу/)[0])
   }
   if(/влево|вправо|вверх|вниз|по центру|в центр|поднимается|опускается/.test(s)){
    b.x=/влево/.test(s)?-.18:/вправо/.test(s)?.18:0
    b.y=/вверх|поднимается/.test(s)?-.15:/вниз|опускается/.test(s)?.15:0
    labels.push('Сдвиг')
   }
  }else labels.push('Статика')
  if(/исчез|растворя|fade out/.test(s)){b.alpha=0;labels.push('Исчезновение')}
  if(/появ|прояв|fade in/.test(s)&&!/(текст|надпись|слова).*появ|появ.*(текст|надпись|слова|@)/.test(s)){a.alpha=0;b.alpha=1;labels.push('Появление')}
  for(let m of s.matchAll(/(бренд|название|заголовок|brand|title|текст|подпись|надпись|слоган|text)?\s*[:—-]?\s*@(\d+)/g)){
   let key=/бренд|название|заголовок|brand|title/.test(m[1])?'brand':'caption'
   b[key]=quotes[+m[2]]
  }
  if(/без текста|без надпис|убери текст|no text/.test(s))b.brand=b.caption=''
  if(/без бренда/.test(s))b.brand=''
  if(/без подписи/.test(s))b.caption=''
  let speed=/быстр|fast/.test(rawShot)?2:/медлен|slow/.test(rawShot)?.65:1
  if(speed!==1)labels.push(speed>1?'Быстро':'Медленно')
  let type=/печат|по букв|typing/.test(s),flash=/вспыш|flash/.test(s)
  if(type)labels.push('Печать')
  if(flash)labels.push('Вспышка')
  for(let clause of s.split(/[,!.?]+|\s+и\s+/).map(x=>x.trim()).filter(Boolean)){
   if(![surfaceWords,...pigments.map(x=>x[0]),/премиал|минимал|фон|\[фон:/,...sets.flatMap(x=>[x[2],x[4]]),/закат|рассвет|sunset|sunrise|абстракт|автофон/,/макро|macro|дым|smoke|лун|moon|крыш|cap lift|янтар|amber/,/обзор|боке|блик|шторк|разгон|градиент|gradient|сторона|сумк|обув|одежд|аксессуар|кроссов|плать|туфл|часы|кольцо|куртк|футболк|рюкзак|браслет|очки/,...colors,...kinds,...fx.map(x=>x[1]),/@|[23]\s*[dд]|объ[её]мн|наклон|обл[её]т|камера вокруг|орбит|orbit|спереди|сбоку|фронтально|tilt|статик|неподвиж|без |появ|исчез|раствор|волн|луч|ореол|вверх|вниз|влево|вправо|центр|слева|справа|сверху|снизу|поднимается|опускается|парит|левит|покач|вращ|поворот|крут|поворач|приближ|отдал|наезд|отъезд|увелич|уменьш|крупн|печат|вспыш|однотон|zoom|spin|float|wave|halo|beam|fade|flash|typing|static/].some(r=>r.test(clause)))issues.push(clause)
  }
  if(b.three&&!photoMode&&b.kind===3){issues.push('Для 3D укажи духи, крем, напиток или добавь фото');b.three=false;labels.splice(labels.indexOf('3D'),1)}
  let title=[photoMode?'Фото':names[b.kind],...b.design.layers,b.sunset?'Закатный свет':'',b.plain?'Однотонный':b.design.gradient?'Градиент':b.design.beam?'Лучи':b.design.soft?'Мягкий свет':'Студийный свет',...labels,...b.effects,b.brand,b.caption].filter(Boolean).join(' · ')
  stages.push({block,start,end,a,b,still,float,speed,type,flash,title});state=b
 }
 if(!stages.length)return {...scenario('',n,photoMode,brand,caption,enable3d,multi),issues}
 if(stages.at(-1).end<n-.01)issues.push('Последняя сцена продолжится до '+n+' с')
 return {stages,issues}
}
const surfaceWords=/мрамор|оникс|стекл|матов|зеркал|полиров|глян|отражен|хром|металл|бетон|сатин|вельвет|травертин|латун|рифл|рельеф|ламел|панел|колонн|портал|кольц[оа]|контров|свет|освещ|тени|тень|окн[ао]|прожектор|marble|glass|mirror|chrome|satin|rim light|spotlight/
const pigments=[
 [/изумруд|emerald/,'#07594a'],[/графит|graphite/,'#343840'],[/ч[её]рн|угольн|black/,'#111116'],[/жемчуж|перламутр|pearl/,'#e1dbd4'],[/молочн|слонов|айвори|ivory/,'#f3e7d0'],[/шампан|champagne/,'#e2bf91'],[/медн|copper/,'#c07650'],[/шоколад|кофейн|коричнев|brown/,'#5d3528'],[/бирюз|teal/,'#128d91'],[/лаванд|lavender/,'#b1a1d9'],[/сапфир|индиго|navy/,'#152759'],[/янтарн|amber/,'#dc893a'],[/оранжев|orange/,'#ff7935'],[/серебр|silver/,'#cbd4df'],[/сер[аыоу]|gray|grey/,'#747883'],[/голуб/,'#77caff'],[/т[её]пл|warm/,'#ffca88'],[/холодн|cold/,'#b6ddff'],
 ...colors.map((r,i)=>[r,['#690e29','#105bc2','#167849','#e9d8bd','#000000','#ff9abd','#ffffff','#cc1726','#7733ad','#e6b849'][i]])]
function design(input,a,b,issues){
 const tag=[...input.matchAll(/\[фон\s*:\s*([^\]]+)\]/g)].at(-1)?.[1]
 const text=(tag||input.split(/(?:^|\s)фон[аеу]?\s*[:—-]\s*/).at(-1)).trim()
 const explicit=!!tag||/(?:^|\s)фон[аеу]?(?:\s|:|$)|background/.test(input)
 const hasMaterial=surfaceWords.test(text)
 const hits=sets.filter(x=>x[2].test(text)).map(x=>x[0])
 if(!hits.length&&b.set&&/автофон/.test(text))hits.push(b.set)
 const words=text.match(/#[a-f0-9]{6}|[а-яёa-z]+/gi)||[]
 const tones=[]
 words.forEach((v,i)=>{
  const rgb=v[0]==='#'?v:pigments.find(([r])=>r.test(v))?.[1]
  if(rgb)tones.push({rgb,accent:/свет|луч|подсвет|контров|неон|блик|искр|light/.test(words.slice(i+1,i+3).join(' '))&&!/фон|мрамор|ш[её]лк|стекл/.test(words[i+1]||'')})
 })
 if(!explicit&&!hasMaterial&&!tones.some(c=>!c.accent)&&!hits.some(x=>sets.find(z=>z[0]===x)[2].test(text))&&!/закат|рассвет|градиент|автофон|однотон|абстракт|луч|ореол|волн/.test(text)&&a.design)return a.design
 if(explicit&&!hits.length&&!tones.length&&!hasMaterial&&!/закат|рассвет|абстракт|однотон|минимал|премиал/.test(text))issues.push('Фон частично распознан. Уточни цвет, материал или свет')
 const base=tones.find(x=>!x.accent)?.rgb
 const dark=/т[её]мн|ночн|dark/.test(text)
 const bright=/светл|воздушн|bright/.test(text)
 const rgb=base||(dark?'#191922':bright?'#eadfd0':b.sunset?'#a34f44':hits.includes('forest')?'#143b32':hits.includes('sea')?'#154962':hits.includes('desert')?'#ad7051':hits.includes('silk')?'#651c34':hits.some(k=>['arches','studio','boutique'].includes(k))?'#c9b29a':hits.includes('peaks')?'#536785':hits.includes('stone')?'#161619':'#272330')
 const light=tones.find(x=>x.accent)?.rgb||tones.find(x=>x.rgb!==rgb)?.rgb||(b.sunset?'#ffae64':/неон|город|космо|сияние/.test(text)?'#829cff':'#ffdfb4')
 let seed=17
 for(const c of text)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
 const layers=[]
 function add(name,on){if(on)layers.push(name)}
 add('Мрамор',/мрамор|оникс|marble|травертин/.test(text)||hits.includes('stone'))
 add('Шёлк',/сатин|вельвет|satin/.test(text)||hits.includes('silk'))
 add('Стекло',/стекл|рифл|glass|ламел/.test(text)||hits.includes('boutique'))
 add('Металл',/металл|хром|латун|chrome/.test(text))
 add('Арки',/портал|колонн|панел/.test(text)||hits.includes('arches'))
 add('Окно',/окн[ао]|тени от|жалюзи/.test(text))
 add('Кольцо',/кольц[оа]|ореол|halo/.test(text))
 add('Подиум',/подиум|пьедестал|podium/.test(text))
 add('Отражение',/зеркал|отражен|глян|полиров|mirror|мокр/.test(text))
 const brightInk=parseInt(rgb.slice(1,3),16)*.3+parseInt(rgb.slice(3,5),16)*.6+parseInt(rgb.slice(5),16)*.1<153
 return {rgb,light,brightInk,seed,hits,layers,side:/справа|right/.test(text)?.83:/слева|left/.test(text)?.17:/центр|сверху/.test(text)?.5:.2+.6*(seed%101)/100,
 soft:/мягк|рассеян|soft/.test(text),beam:/луч|прожектор|направлен|beam|spotlight/.test(text),neon:/неон|neon/.test(text),flat:/однотон|solid|без света/.test(text),gradient:/градиент|gradient/.test(text),still:/статич|неподвиж/.test(text)}
}
