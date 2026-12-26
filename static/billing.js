let member={tier:'GUEST'},authMode='create',picked='START';
const tiers={
 START:[100,10,'720p · Базовые эффекты, блик'],
 PRO:[250,30,'1080p · Блик, искры, генерация фона'],
 BUSINESS:[500,80,'1080p · Все эффекты, фон, музыкальные миксы']
};
const panel=$('accountPanel'),note=$('note');
async function api(route,body){
 const r=await fetch('/api/'+route,body?{method:'POST',body}:{cache:'no-store'});
 const v=await r.json();
 if(!r.ok)throw Error(typeof v.detail==='string'?v.detail:'Проверьте введённые данные.');
 return v;
}
function updateMember(m){
 member=m;
 const guest=m.tier==='GUEST',paid=!guest&&m.tier!=='TRIAL',canPay=!guest&&m.state!=='pending'&&(!paid||!m.left);
 const pro=m.left>0&&['PRO','BUSINESS'].includes(m.tier),business=pro&&m.tier==='BUSINESS';
 $('account').textContent=guest?'Аккаунт':paid?m.tier:'Мой аккаунт';
 $('remaining').textContent=guest?'3 пробных ролика':!m.left?'Лимит исчерпан':(paid?m.tier:'Пробные')+' · осталось '+m.left+' из '+m.maximum;
 if(!working){
  $('scenery').disabled=!pro;$('music').disabled=$('combo').disabled=!business;
  $('effect').querySelector('[value="dust"]').disabled=!pro;
  if(!pro){$('scenery').value='none';if($('effect').value==='dust')$('effect').value='auto'}
  if(!business){$('music').value='off';$('combo').checked=false}
 }
 $('welcome').hidden=!guest;$('profile').hidden=guest;
 $('accountTitle').textContent=guest?(authMode==='create'?'Регистрация':'Вход'):'Мой аккаунт';
 $('payment').hidden=!canPay;
 $('packages').replaceChildren();
 for(const [name,[price,n,features]] of Object.entries(tiers)){
  const el=document.createElement('button');el.type='button';el.className='choicePlan'+(name===picked&&canPay?' selected':'');
  el.innerHTML='<div class="row"><strong>'+name+'</strong><b>'+price+' TMT</b></div><small>'+n+' видео · '+features+'</small>';
  el.onclick=()=>{picked=name;updateMember(member);if(guest)$('loginPhone').focus();else if(canPay)$('amount').scrollIntoView({block:'center',behavior:'smooth'})};
  $('packages').append(el);
 }
 if(guest)return;
 $('userPhone').textContent=m.phone;
 $('balance').textContent=$('remaining').textContent+(paid&&m.expires?' · '+(m.expires*1000>Date.now()?'до ':'срок истёк ')+new Date(m.expires*1000).toLocaleDateString('ru-RU'):'');
 $('payStatus').hidden=!m.state;
 $('payStatus').textContent=m.state==='pending'?'Заявка '+m.choice+' на проверке. Повторно платить не нужно.':m.state==='rejected'?'Заявка отклонена. Проверьте данные и отправьте корректный чек.':m.state==='approved'?'Заявка одобрена. '+(canPay?'Можно продлить подписку.':'Подписка активирована.'):'';
 $('amount').textContent=picked+' · '+tiers[picked][0]+' TMT за 30 дней';
 $('destination').textContent=m.payment;
 if(!$('payment').elements.sender.value)$('payment').elements.sender.value=m.phone;
}
async function refreshUser(){
 try{updateMember(await api('me'));return true}
 catch(e){$('error').textContent='Не удалось обновить баланс. '+e.message;return false}
}
async function openAccount(){
 note.textContent='';if(!panel.open)panel.showModal();
 await refreshUser();
}
async function permitted(){
 if(!await refreshUser())return false;
 if(!member.left){await openAccount();return false}
 return true;
}
$('quota').onclick=$('account').onclick=openAccount;
$('exitPanel').onclick=()=>panel.close();
$('mode').onclick=()=>{
 authMode=authMode==='login'?'create':'login';
 $('submitAuth').textContent=authMode==='login'?'Войти':'Зарегистрироваться';
 $('mode').textContent=authMode==='login'?'Создать аккаунт':'Уже есть аккаунт? Войти';
 $('loginPassword').autocomplete=authMode==='login'?'current-password':'new-password';
 note.textContent='';updateMember(member);
};
$('authForm').onsubmit=async e=>{
 e.preventDefault();$('submitAuth').disabled=true;note.textContent='';
 try{
  const m=await api('account',new URLSearchParams({phone:$('loginPhone').value,pin:$('loginPassword').value,action:authMode}));
  $('loginPassword').value='';updateMember(m);if(m.left)panel.close();
 }catch(e){note.textContent=e.message}
 finally{$('submitAuth').disabled=false}
};
$('payment').onsubmit=async e=>{
 e.preventDefault();$('sendCheck').disabled=true;note.textContent='';
 try{
  const data=new FormData($('payment'));data.set('choice',picked);
  if(data.get('receipt').size>8*1024*1024)throw Error('Размер чека до 8 МБ.');
  const m=await api('payment',data);$('payment').reset();updateMember(m);panel.scrollTop=0;
 }catch(e){note.textContent=e.message;note.scrollIntoView({block:'center'})}
 finally{$('sendCheck').disabled=false}
};
$('logout').onclick=async()=>{try{await api('logout',new URLSearchParams());location.reload()}catch(e){note.textContent=e.message}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(member.payment);$('copy').textContent='Скопировано';setTimeout(()=>$('copy').textContent='Копировать',2000)}catch{note.textContent='Скопируйте номер вручную.'}};
$('sound').onclick=()=>{movie.muted=!movie.muted;$('sound').textContent=movie.muted?'Звук':'Выкл.';if(movie.paused)play()};
updateMember(member);refreshUser();
setInterval(()=>{if(member.state==='pending'&&!working&&!document.hidden)refreshUser()},20000);
