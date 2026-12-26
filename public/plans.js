const membership=(()=>{
 const names=['Пробный','Start','Pro','Max'],desc=['','2D · один снимок · до 15 с · Full HD','2D и 3D · 4 ракурса · до 30 с · Full HD','Все функции Pro и экспорт 4K / 60 FPS на совместимых устройствах']
 const tokens=new WeakMap(),date=n=>new Date(n).toLocaleDateString('ru-RU')
 let state,choice=1,pin='',page=0,urls=[],busy=false,text='',project=''
 const say=s=>$('feedback').textContent=s
 function open(show){$('plans').hidden=!show;$('account').setAttribute('aria-expanded',String(show))}
 function problem(e){say(e.message);$('feedback').scrollIntoView({block:'center'})}
 async function call(path,data={}){
  const res=await fetch('/api/'+path,{method:'POST',headers:{'X-AdVira':'1'},body:data instanceof FormData?data:JSON.stringify(data)})
  if(res.ok&&path==='check')return res.blob()
  if(res.status===401)$('enterSite').hidden=false
  const body=await res.json().catch(()=>({error:'Войди в аккаунт и обнови страницу.'}))
  if(!res.ok||body.error)throw Error(body.error||'Проверь подключение')
  return body
 }
 function button(label,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label
  b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){problem(e)}finally{b.disabled=false}}
  return b
 }
 function show(s){
  state=s
  const pending=s.last?.status==='pending'
  if(s.tier||pending)choice=pending?s.last.tier:s.tier
  $('adminToggle').hidden=false
  $('enterSite').hidden=true
  $('exitUser').hidden=false
  $('exitUser').textContent='Выйти · '+s.user
  $('balance').textContent=(s.tier?names[s.tier]+' до '+date(s.expires):'Осталось пробных фото · '+s.remaining+' из 3')+(pending?' · На проверке':'')
  $('tiers').replaceChildren()
  for(let i=1;i<=3;i++){
   const b=button('',()=>{choice=i;show(state)})
   b.className='plan';b.setAttribute('aria-pressed',String(i===choice))
   b.innerHTML='<span>'+names[i]+'<span>'+s.prices[i]+' TMT</span></span><small>'+desc[i]+'</small>'
   b.disabled=!!((s.tier||pending)&&i!==choice)
   $('tiers').append(b)
  }
  $('sum').textContent=s.prices[choice]
  $('payment').hidden=pending
  $('planStatus').textContent=pending?'Заявка '+names[choice]+' на проверке. Не плати повторно.':s.last?.status==='rejected'?'Заявка отклонена. Проверь данные и отправь верный чек.':s.tier?'Активен '+names[s.tier]+' до '+date(s.expires)+'. Продление добавит 30 дней.':'Все платные тарифы без лимита загрузок.'
  $('sendCheck').textContent='Отправить чек · '+names[choice]
 }
 async function refresh(){show(await call('status'));say('')}
 $('account').onclick=()=>{open($('plans').hidden);refresh().catch(problem)}
 $('refresh').onclick=()=>refresh().catch(problem)
 $('copyNum').onclick=async()=>{try{await navigator.clipboard.writeText('+99363874224');$('copyNum').textContent='Номер скопирован'}catch{say('Номер для копирования +99363874224')}}
 $('payment').onsubmit=async ev=>{
  ev.preventDefault()
  const form=new FormData(ev.target),file=$('proof').files[0],url=URL.createObjectURL(file)
  form.set('tier',choice);$('sendCheck').disabled=true
  try{
   const img=new Image();img.src=url;await img.decode()
   const c=document.createElement('canvas'),k=Math.min(1,1700/Math.max(img.width,img.height))
   c.width=Math.ceil(k*img.width);c.height=Math.ceil(k*img.height)
   const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height)
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.86))
   if(!blob)throw Error('Выбери JPG или PNG')
   form.set('receipt',blob,'receipt.jpg')
   show(await call('submit',form));ev.target.reset();say('Заявка отправлена на проверку.')
  }catch(e){problem(e)}finally{URL.revokeObjectURL(url);$('sendCheck').disabled=false}
 }
 function clear(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('requests').replaceChildren()}
 function logout(){pin='';page=0;clear();$('adminArea').hidden=true;$('login').hidden=false;$('pin').value=''}
 $('logout').onclick=logout
 $('adminToggle').onclick=()=>{logout();$('moderation').hidden=!$('moderation').hidden}
 async function list(){
  const session=pin,rows=await call('list',{pin,page})
  if(!pin||pin!==session)return
  clear();$('login').hidden=true;$('adminArea').hidden=false
  $('prevPage').disabled=!page;$('nextPage').disabled=rows.length<21
  if(!rows.length)$('requests').textContent='Заявок пока нет.'
  for(const row of rows.slice(0,20)){
   const a=document.createElement('article'),id=row.id
   const info=document.createElement('p')
   info.textContent=row.name+' · '+row.phone+' · '+names[row.tier]+' · '+row.amount+' TMT · '+new Date(row.created).toLocaleString('ru-RU')+' · '+({pending:'На проверке',accepted:'Одобрено до '+date(row.expires),rejected:'Отклонено'})[row.status]
   a.append(info);$('requests').append(a)
   if(row.status!=='pending')continue
   const view=button('Посмотреть чек',async()=>{
    const blob=await call('check',{id,pin})
    if(pin!==session)return
    const img=new Image();img.alt='Подтверждение оплаты';img.src=URL.createObjectURL(blob);urls.push(img.src);view.replaceWith(img)
   })
   a.append(view)
   for(const [decision,label] of [['accepted','Принять'],['rejected','Отклонить']]){
    const action=button(label,async()=>{
     if(!confirm(label+' заявку '+row.name+' на '+row.amount+' TMT? Чек будет удалён.'))return
     await call('decide',{pin,id,decision});await list();await refresh()
    })
    if(decision==='accepted')action.className='accent'
    a.append(action)
   }
  }
 }
 $('login').onsubmit=async ev=>{ev.preventDefault();pin=$('pin').value;$('pin').value='';try{await list();say('')}catch(e){logout();problem(e)}}
 $('reloadList').onclick=()=>list().catch(problem)
 $('prevPage').onclick=()=>{page--;list().catch(problem)}
 $('nextPage').onclick=()=>{page++;list().catch(problem)}
 window.addEventListener('pagehide',logout)
 window.addEventListener('focus',()=>{if(state?.last?.status==='pending')refresh().catch(()=>{})})
 $('enterSite').onsubmit=async e=>{
  e.preventDefault()
  try{show(await call(e.submitter?.value||'login',{user:$('uname').value,password:$('upass').value}));$('upass').value='';say('');open(false)}catch(e){problem(e)}
 }
 $('exitUser').onclick=async()=>{try{await call('logout');location.reload()}catch(e){problem(e)}}
 refresh().catch(()=>{$('balance').textContent='Проверить подписку';say('Войди или зарегистрируйся для трёх пробных фото.')})
 async function gate(path,data){
  try{show(await call(path,data));say('');return true}
  catch(e){open(true);problem(e);return false}
 }
 return {
  async photo(img){const token=crypto.randomUUID();tokens.set(img,token);return gate('photo',{token})},
  async side(){try{await refresh();if(state.tier>=2)return true;open(true);throw Error('Для четырёх ракурсов нужен Pro или Max.')}catch(e){problem(e);return false}},
  async export(){
   if(busy)return false
   busy=true;$('record').disabled=$('editor').disabled=true
   try{
    if(!byPhoto&&(text!==$('prompt').value||!project)){text=$('prompt').value;project=crypto.randomUUID()}
    return await gate('export',{token:byPhoto?tokens.get(photo):project,quality:+$('quality').value,length:+$('length').value,three:story.stages.some(x=>x.b.three),multi})
   }finally{busy=false;$('record').disabled=$('editor').disabled=false}
  }
 }
})()
