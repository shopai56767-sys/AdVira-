// Local, deterministic writer for the continuous 2D photo renderer.
function writeAd(input,seconds,ratio,variant=0){
 const idea=input.trim().replace(/\s+/g,' ')
 if(!idea)return null
 const s=maskQuotes(idea).toLowerCase()
 const intervals=[...s.matchAll(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)\s*(?:секунд[ыау]?|сек|с|s)\.?\s*/gu)]
 const num=v=>Number(v.replace(',','.'))
 const timed=intervals.length>0&&intervals.every((m,i)=>num(m[1])===(i?num(intervals[i-1][2]):0)&&num(m[2])>num(m[1]))
 const requested=timed?num(intervals.at(-1)[2]):Number(s.match(/(?:^|\D)(\d{1,3})\s*(?:сек|с(?=$|[\s.,])|s\b)/u)?.[1]||seconds)
 const n=Number.isInteger(requested)&&requested>=5&&requested<=30?requested:Number(seconds)
 const format=s.match(/9:16|16:9|1:1/)?.[0]||(/квадратн/.test(s)?'1:1':/горизонтальн\S* (?:формат|ролик|кадр)/.test(s)?'16:9':/вертикальн/.test(s)?'9:16':ratio)
 const objects=[
 [/сум[коч]|клатч|рюкзак/,'Сумка','застёжки и фактуры материала'],
 [/туфл|кед[ыа]|обув|кроссов|ботин/,'Обувь','линии подошвы и швов'],
 [/парфюм|дух[иов]|флакон/,'Парфюм','граней флакона и надписи'],
 [/плать|куртк|футбол|одежд|рубаш/,'Одежда','ткани и швов'],
 [/час[ыо]|браслет|ювелир|кольц[оа]|серьг/,'Аксессуары','отделки и бликов на гранях']]
 const subject=objects.find(o=>o[0].test(s))
 const detail=/логотип|лого(?=$|[\s.,])/.test(s)?'логотипа':/молни/.test(s)?'молнии':/ручк/.test(s)?'ручек':/пряжк/.test(s)?'пряжки':subject?.[2]||'выбранной точки на товаре'
 const warnings=[]
 if(requested!==n)warnings.push("Поддерживается от 5 до 30 секунд. Выбрано "+n+" с.")
 const noText=/без (?:текст|надпис|слов|слоган)|не (?:добавляй|нужен|пиши) (?:текст|надпис)|убер[иь] (?:текст|надпис)/.test(s)
 const caption=noText?'':(idea.match(/(?:текст|надпись|слоган|подпись|напиши)\s*[:—-]?\s*[«"“]([^»"”]+)[»"”]/iu)?.[1]||idea.match(/(?:текст|надпись|слоган|подпись)\s*:\s*([^,.!;]+)/iu)?.[1]?.trim()||'')
 const sport=/спорт|энерги/.test(s),soft=/нежн|воздуш|пастел/.test(s)
 const calm=/статичн\S* камер|неподвижн\S* камер|камер\S* (?:неподвиж|статич|стоит)|без движения камеры|камеру не двигай/.test(s)
 const clean=/однотон|однофон|чистый фон|без декор|сплошно[йм] (?:цвет|фон)/.test(s)
 const noZoom=/без (?:приближ|зум|наезд)|не приближа|не увеличива|без изменения масштаб/.test(s)
 const noMacro=calm||noZoom||/без (?:макро|крупн)|не (?:делай )?макро/.test(s)
 const noPan=calm||/без (?:панорам|движения)|не двигай/.test(s)
 const veto=/без (?:эффект|блик|света|подсвет|тен|вспыш)|убери (?:блик|тен)|никаких эффект/.test(s)
 const style=sport?'Спортивная реклама':soft?'Воздушная предметная съёмка':/распродаж|продающ/.test(s)?'Продающая реклама':/люкс|дорого|преми|элегант|luxury/.test(s)?'Люксовая предметная съёмка':'Предметная съёмка'
 const reject=/(?:без|убери|не добавляй|не надо|никаких)\s+(?:[а-яё]+\s+)?(?:ш[её]лк|мрамор|стекл|подиум|блик|тени|макро|приближ|зум|поворот|вращен|3d|3д)\S*/giu
 const positive=s.replace(/без (?:приближения|макро|зума|эффектов|бликов|текста|музыки|теней|вращения|поворотов|3d|3д)(?=$|[\s,.])/gu,' ').replace(reject,' ').replace(/(?:не в|не)\s*3[dд]/g,' ')
 if(/3[dд]|обл[её]т|вращени|поворот на/.test(positive))warnings.push('Для вращения и 3D используй основное поле описания. Здесь доступна 2D-анимация.')
 function backdrop(part){
  const words=part.match(/#[a-f0-9]{6}|[а-яёa-z]+/g)||[]
  const location=sets.find(x=>x[2].test(part))?.[1]
  const material=clean?(/однотон|однофон|фон/.test(part)?'однотонный':null):/мрамор/.test(part)?'мрамор':/стекл/.test(part)?'стекло':location?.toLowerCase()
  const candidates=words.map((word,i)=>{
   if(!word.startsWith('#')&&!pigments.some(([re])=>re.test(word)))return null
   const around=words.slice(i+1,i+3).join(' ')
   if(/^(?:свет|луч|блик|фурнитур|логотип|сумк|кроссов|туфл|плать|товар|флакон|обув|час[ыо])/.test(around))return null
   const rank=word.startsWith('#')?5:/^(?:фон|ш[её]лк|мрамор|стекл|однотон)/.test(around)?4:/^фон/.test(words[i-1])?3:1
   return {word,rank}
  }).filter(Boolean).sort((a,b)=>b.rank-a.rank)
  const color=candidates[0]?.word.replace(/(син|голуб|бел|ч[её]рн|бежев|молочн|зел[её]н|розов|красн|сер|графитов|фиолетов|шоколадн|изумрудн|бордов)(?:ом|ем|ого|его|ая|ую)$/u,(_,root)=>root+(root==='син'?'ий':root==='голуб'?'ой':'ый'))
  if(!color&&!material&&!/фон/.test(part))return null
  return [material||'студия',color||(sport?'графитовый':soft?'молочный':'бежевый')].join(', ')
 }
 const parts=positive.split(/\s*(?:затем|потом|далее|после этого|в финале|в конце)\s*/).filter(Boolean)
 const backgrounds=parts.map(backdrop).filter(Boolean)
 if(!backgrounds.length)backgrounds.push(clean?'однотонный, бежевый':sport?'студия, графитовый':soft?'студия, молочный':'студия, бежевый')
 const single=clean||/один фон|единый фон|без смены фона/.test(s)||backgrounds.length===1
 const still='Неподвижная камера'
 const center='Товар целиком по центру'
 const dir={влево:'справа налево',вправо:'слева направо',вверх:'снизу вверх',вниз:'сверху вниз'}
 const paths=['влево','вправо','вверх','вниз']
 const slide=d=>(/медлен|плавн|люкс/.test(s)?'Медленное':variant%2?'Мягкое':'Плавное')+' смещение товара '+d
 const sequence=[]
 const flightLabels={rise:'Подъём к верхнему краю кадра',drop:'Падение сверху с ускорением',hover:'Невесомость, плавное парение',jump:'Прыжок по дуге и мягкое приземление'}
 const flightTimes=new Map([[flightLabels.rise,2],[flightLabels.drop,1.5],[flightLabels.hover,2.5],[flightLabels.jump,2]])
 const stationary=/без движения товара|товар неподвиж|сумка неподвиж/.test(s)
 const routes=[]
 const pathText=stationary?positive:frameRoutes(positive,(from,to)=>{
  routes.push('Плавное движение товара [маршрут: '+from+' → '+to+']')
  return ' route'+(routes.length-1)+' '
 })
 const moves=pathText.replace(/(?:без|убери|никаких|не)\s+(?:прыж\S*|прыг\S*|пад\S*|парени\S*|невесом\S*|подпрыг\S*)/gu,' ')

 let camera=false
 for(const m of moves.matchAll(/route\d+|пад(?:ает|ать|ение|ай|а[юе]т|ала)|упад[её]т|падающ[а-яё]*|теря[а-яё]*\s+гравитаци[юи]|невесом[а-яё]*|без гравитации|парит|парени[ея]|зависает|(?:под|при)?прыг[а-яё]*|прыж[а-яё]*|отскок|отскакива[а-яё]*|камер[ауыой]*|(?:сумк|товар|предмет|флакон|обувь|кроссовк|плать|часы)[а-яё]*|в разные стороны|из стороны в сторону|в обе стороны|в разных направлен\S*|справа налево|слева направо|сверху вниз|снизу вверх|влево|вправо|вверх|вниз|налево|направо|по центру|в центр|в исходн\S* положен\S*|макро\S*|крупн\S* план\S*|крупно|прибли[жз]\S*|наезд\S*|отдал\S*|отъезд\S*|параллакс\S*/gu)){
  const w=m[0]
  if(w.startsWith('route')){sequence.push(routes[Number(w.slice(5))]);camera=false;continue}
  const flight=/^(пад|упад)/.test(w)?'drop':/^(теря|невесом|без грав|парит|парени|завис)/.test(w)?'hover':/прыг|прыж|отск/.test(w)?'jump':''
  if(flight){
   if(stationary)continue
   if(flight==='drop'&&sequence.length&&sequence.at(-1)!==flightLabels.drop){
    if(sequence.at(-1)===center)sequence.pop()
    sequence.push(flightLabels.rise)
   }
   sequence.push(flightLabels[flight])
   camera=false
   continue
  }
  if(/^камер/.test(w)){camera=true;continue}
  if(/^(сумк|товар|предмет|флакон|обувь|кроссовк|плать|часы)/.test(w)){camera=false;continue}
  if(/центр|исходн/.test(w)){sequence.push(center);continue}
  if(/макро|крупн|прибли|наезд/.test(w)){
   if(!noMacro&&(/макро|крупн/.test(w)||/лого|пряжк|заст[её]ж|ручк|детал|шв[ау]|фактур/.test(positive)))sequence.push('Плавное приближение до макро '+detail)
   else if(!calm&&!noZoom&&!/макро|крупн/.test(w))sequence.push('Плавное приближение')
   continue
  }
  if(/отдал|отъезд/.test(w)){if(!calm&&!noZoom)sequence.push('Плавное отдаление');continue}
  if(/параллакс/.test(w)){if(!noPan)sequence.push('Лёгкий параллакс');continue}
  const travel=d=>{
   if(camera||/товар неподвиж|сумка неподвиж/.test(s)){if(!noPan)sequence.push('Камера '+dir[d])}
   else if(!/без движения товара|товар неподвиж|сумка неподвиж/.test(s))sequence.push(slide(d))
  }
  if(/сторон|направлен/.test(w)){
   const path=variant%2?[1,2,0,3]:[0,2,1,3]
   path.forEach(i=>travel(paths[i]));sequence.push(center)
  }else travel(paths.find(d=>dir[d]===w)||w.replace(/^на/,'в'))
 }
 const target=n<=6?3:5
 let actions=sequence.filter((x,i)=>!i||x!==sequence[i-1])
 if(!actions.length){
  const travel=variant%2?'Камера справа налево':'Камера слева направо'
  actions=noPan?Array(target).fill(still):noZoom?[center,travel,center]:['Плавное приближение',noMacro||!/лого|детал|фактур/.test(positive)?travel:'Макро '+detail,'Плавное отдаление',travel,center]
  if(target===3)actions=actions.slice(0,2).concat(center)
 }else if(actions.length===1&&!routes.length&&!flightTimes.has(actions[0])){
  const action=actions[0]
  actions=action===center?Array(target).fill(center):target===5&&/макро/.test(action)?['Плавное приближение',action,action+', удержание крупного плана','Плавное отдаление',center]:[center,action,center]
 }
 if(actions.length>12){warnings.push('Слишком много движений. Раздели идею на части.');actions=actions.slice(0,12)}
 const macro=actions.some(a=>/макро/i.test(a))
 const lights=clean||veto?[]:[
  /блик|золот\S* свет/.test(positive)&&'Золотой блик',
  /тени|тень/.test(positive)&&'Мягкие тени',
  /волн/.test(positive)&&'Световая волна',
  /контур|контров/.test(positive)&&'Контурный свет'
 ].filter(Boolean)
 if(!lights.length&&!clean&&!veto&&!sequence.length)lights.push('Контурный свет')
 const airborne=actions.some(a=>flightTimes.has(a))
 const weights=actions.map(a=>airborne?(flightTimes.get(a)||(/макро/.test(a)?3:1)):1)
 const edges=[0]
 for(const weight of weights)edges.push(edges.at(-1)+weight)
 const timeLabel=i=>String(+(edges[i]*n/edges.at(-1)).toFixed(2))
 const lines=actions.map((action,i)=>{
  const j=single?0:Math.round(i*(backgrounds.length-1)/(actions.length-1))
  const last=i===actions.length-1
  const scene=[i===0||!single?'[фон: '+backgrounds[j]+']':'',calm&&action!==still?still:'',action,lights[(i+variant)%lights.length],last&&caption?'Текст «'+caption+'»':''].filter(Boolean)
  return timeLabel(i)+'–'+timeLabel(i+1)+' сек. '+scene.join('. ')+'.'
 })
 const music=/без музык|без звук|без аудио|музык\S* не нужна/.test(s)?'off':sport?'sport':soft?'chill':/продающ|распродаж/.test(s)?'sale':/драм|кино/.test(s)?'drama':'editorial'
 if(timed&&requested===n){
  const timedLines=intervals.map((m,i)=>{
   const body=idea.slice(m.index+m[0].length,intervals[i+1]?.index).trim()
   const header=i===0?backdrop(s.slice(0,m.index)):null
   const tag=header&&!/фон|ш[её]лк|мрамор/iu.test(body)?'[фон: '+header+']. ':''
   return m[1]+'–'+m[2]+' сек. '+tag+body
  })
  const text=(idea.slice(0,intervals[0].index).trim()||style)+'. 2D из фото, одним кадром. '+(noText?'Без текста.':'')+'\n'+timedLines.join('\n')+'\nСохрани оригинальную форму и пропорции.\nФормат '+format+'.'
  return {text,music,macro:/макро/.test(s),single:false,warnings,n,format}
 }
 if(intervals.length)warnings.push('Проверь интервалы. Время распределено автоматически.')
 const brief=idea.replace(/[«»"“”]/g,"’").replace(/(\d)\s*[-–—]\s*(?=\d)/g,'$1…')
 const text='Идея «'+brief+'». '+style+'. 2D из фото, одним кадром. '+(single?'Один фон. ':'')+(caption?'':'Без текста.')+'\n'+
 lines.join('\n')+'\nСохрани оригинальную форму, цвет, логотип и пропорции. Без вращения и деформации.\nФормат '+format+'.'
 return {text,music,macro,single,warnings,n,format}
}
if(typeof document!=='undefined'){
 let count=0,current,lastMusic=null
 const notify=t=>{$('notice').textContent=t}
 function make(next){
  count=next?count+1:0
  current=writeAd($('idea').value,+$('length').value,$('ratio').value,count)
  $('result').hidden=!current
  if(!current){notify('Напиши идею в поле выше.');$('idea').focus();return}
  $('draft').value=current.text
  $('draft').scrollTop=0
  notify('Вариант '+(count+1)+' · '+current.n+' с · '+current.format+'. '+current.warnings.join(' ')+(current.macro?' Точку макро можно выбрать под описанием.':''))
 }
 $('idea').oninput=()=>{$('result').hidden=true;notify('')}
 $('makePath').onclick=()=>{
  const from=$('pathStart').value,to=$('pathEnd').value
  if(from===to){notify('Выбери разные точки начала и конца.');return}
  const base=$('idea').value.replace(/\s*\[маршрут:[^\]]+\]\s*$/iu,'').trim()
  const next=(base?base+' ':'')+'[маршрут: '+from+' → '+to+']'
  if(next.length>400){notify('Сократи идею, чтобы добавить маршрут.');return}
  $('idea').value=next
  make(false)
 }
 $('flightDemo').onclick=()=>{
  $('idea').value='Люксовая сумка плавно движется в разные стороны, затем падает сверху, теряет гравитацию и прыгает. Потом приближение к логотипу. Однотонный бежевый фон, без вращения, 15 секунд.'
  make(false)
 }
 $('compose').onclick=()=>make(false)
 $('variant').onclick=()=>make(true)
 $('copyDraft').onclick=async()=>{
  try{await navigator.clipboard.writeText($('draft').value);notify('Промпт скопирован.')}
  catch{$('draft').focus();$('draft').select();notify('Текст выделен. Выбери «Копировать».')}
 }
 $('applyDraft').onclick=()=>{
  const text=$('draft').value.trim()
  if(!text){notify('Сначала заполни промпт.');return}
  $('prompt').value=text
  $('depth').checked=false;$('continuous').checked=true
  $('oneBackdrop').checked=/один фон|единый фон|без смены фона/i.test(text)
  if($('music').value==='auto'||$('music').value===lastMusic||current.music==='off'){
   $('music').value=current.music
   lastMusic=current.music
  }
  if(/без текста/i.test(maskQuotes(text)))$('cta').value=''
  if(!byPhoto||multi)$('img').click()
  time=0;parse();selectShot(0);draw()
  notify(photo?'Сценарий применён.':'Сценарий применён. Добавь фото товара ниже.')
  $(photo?'prompt':'upload').scrollIntoView({block:'center'})
 }
}
