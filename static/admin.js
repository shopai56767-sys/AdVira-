const get=id=>document.getElementById(id);
let filter='pending',offset=0,loading=0;
const err=t=>{get('adminError').textContent=t;if(t)window.scrollTo(0,0)};
function signed(ok){get('desk').hidden=!ok;get('login').hidden=ok;if(!ok)get('records').replaceChildren()}
async function api(route,body){
 const r=await fetch('/api/admin/'+route,body?{method:'POST',body}:{cache:'no-store'});
 if(r.status===401)signed(false);
 const d=await r.json();
 if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'Не удалось выполнить запрос.');
 return d;
}
function element(tag,txt,parent,cls){
 const el=document.createElement(tag);if(cls)el.className=cls;
 if(txt)el.textContent=txt;parent.append(el);return el;
}
function card(o){
 const block=element('article','',get('records'));
 const meta=element('div','',block);
 element('h2',o.choice+' · '+o.price+' TMT',meta);
 element('p',o.name,meta);
 element('p','Аккаунт '+o.phone,meta);
 element('p','Отправитель '+o.sender,meta);
 element('p',new Date(o.date*1000).toLocaleString('ru-RU'),meta,'subline');
 if(o.state==='approved')element('p','Срок до '+new Date(o.expires*1000).toLocaleString('ru-RU'),meta);
 if(o.state!=='pending')return;
 const link=element('a','',block);
 link.href='/api/admin/check/'+o.uid+'/'+o.rid;link.target='_blank';link.rel='noopener noreferrer';
 const preview=element('img','',link);preview.alt='Открыть фото чека';preview.loading='lazy';preview.src=link.href;
 const actions=element('div','',meta,'tabtools');
 for(const [decision,label] of [['approved','Принять'],['rejected','Отклонить']]){
   const b=element('button',label,actions,decision==='approved'?'primary':'secondary');
   b.onclick=async()=>{
    if(!confirm(label+' заявку '+o.phone+' на '+o.choice+' за '+o.price+' TMT?'))return;
    for(const el of actions.children)el.disabled=true;
    try{await api('decision',new URLSearchParams({uid:o.uid,rid:o.rid,decision}));await list()}
    catch(e){err(e.message);for(const el of actions.children)el.disabled=false}
   };
 }
}
async function list(initial=false){
 const rev=++loading;err('');
 try{
  const d=await api('requests?state='+filter+'&offset='+offset);
  if(rev!==loading)return;
  signed(true);get('records').replaceChildren();
  if(!d.items.length)element('article','Заявок нет',get('records'));
  d.items.forEach(card);
  get('prev').hidden=offset===0;get('next').hidden=!d.more;
 }catch(e){if(!initial||!e.message.includes('Войдите'))err(e.message)}
}
for(const el of document.querySelectorAll('[data-tab]'))el.onclick=()=>{
 filter=el.dataset.tab;offset=0;
 for(const b of document.querySelectorAll('[data-tab]'))b.classList.toggle('active',el===b);
 list()
};
get('sign').onsubmit=async e=>{e.preventDefault();const b=get('sign').querySelector('button');b.disabled=true;
 try{await api('login',new FormData(get('sign')));get('sign').reset();await list()}
 catch(e){err(e.message)}finally{b.disabled=false}};
get('quit').onclick=async()=>{try{await api('logout',new URLSearchParams());location.reload()}catch(e){err(e.message)}};
get('refresh').onclick=()=>list();
get('prev').onclick=()=>{offset=Math.max(0,offset-30);list()};
get('next').onclick=()=>{offset+=30;list()};
get('password').onsubmit=async e=>{
 e.preventDefault();
 try{await api('password',new FormData(get('password')));get('password').reset();err('Пароль обновлён.')}
 catch(e){err(e.message)}
};
list(true);
