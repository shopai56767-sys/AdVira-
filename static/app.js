const $ = id => document.getElementById(id);
const form = $('settings'), movie = $('movie'), track = $('track'), still = $('still');
const sample = '/static/sample.mp4', demo = '/static/bag.jpg';
let upload = null, output = null, inputUrl = null, timer, revision = 0, working = false;
const clock = value => '0:' + String(Math.floor(value || 0)).padStart(2,'0');
function describe(){
  let data = new FormData(form);
  for(const key of ['prompt','motion','effect']) data.set(key, $(key).value);
  return data;
}
function updatePlan(){
  const current = ++revision;
  clearTimeout(timer);
  timer = setTimeout(async ()=>{
    try{
      let res = await fetch('/api/plan',{method:'POST',body:describe()});
      if(!res.ok) throw Error();
      let choice = await res.json();
      if(current===revision) $('plan').textContent=(choice.effect==="dust" && !["PRO","BUSINESS"].includes(member.tier))?choice.label.replace("Искры","Блик · искры с PRO"):choice.label;
    } catch(e){ if(current===revision) $('plan').textContent='Проверьте подключение к серверу'; }
  },160);
}
function display(path, title){
  movie.pause();
  $("sound").hidden=true;movie.muted=true;
  movie.hidden = !path;
  still.hidden = !!path;
  if(path){
    movie.src = path;
    $('download').href = path;
  }else{
    movie.removeAttribute('src');
    movie.load();
    still.src = inputUrl || demo;
    still.style.aspectRatio = form.elements.ratio.value.replace(':',' / ');
    still.style.width = 'auto';
    still.style.height = 'auto';
    const [w,h] = form.elements.ratio.value.split(':').map(Number);
    still.style.width = Math.min($('stage').clientWidth*.91,$('stage').clientHeight*.90*w/h)+'px';
  }
  if(output && output!==path){URL.revokeObjectURL(output);output=null;}
  $('status').textContent=title;
  $('download').hidden=!path;
  for(const id of ['toggle','track','full']) $(id).disabled=!path;
  track.value = 0;
  $('position').textContent=clock(0);
  $('total').textContent=clock(form.elements.seconds.value);
}
function changed(){
  $('error').textContent='';
  display(null,'Исходное фото');
  updatePlan();
}
form.oninput = e=>{if(e.target.id!=='file') changed();};
$('pick').onclick = ()=>$('file').click();
$('file').onchange = e=>{choose(e.target.files[0]);e.target.value='';};
$('pick').ondragover = e=>{e.preventDefault();$('pick').classList.add('drag');};
$('pick').ondragleave = ()=>$('pick').classList.remove('drag');
$('pick').ondrop = e=>{
  e.preventDefault();$('pick').classList.remove('drag');
  if(!working) choose(e.dataTransfer.files[0]);
};
async function choose(file){
  if(!file || working) return;
  if(file.size>12*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)){
    $('error').textContent='Выберите JPG, PNG или WebP до 12 МБ.';return;
  }
  const url = URL.createObjectURL(file), img = new Image();
  img.src=url;
  try{
    await img.decode();
    if(img.naturalWidth*img.naturalHeight>20000000 || Math.min(img.naturalWidth,img.naturalHeight)<48) throw Error();
  }catch(e){
    URL.revokeObjectURL(url);$('error').textContent='Нужно читаемое фото от 48 пикселей по каждой стороне до 20 Мп.';return;
  }
  if(working){URL.revokeObjectURL(url);return;}
  if(inputUrl) URL.revokeObjectURL(inputUrl);
  inputUrl=url;upload=file;
  $('thumb').src=url;$('filename').textContent=file.name;
  changed();
}
$('reset').onclick=()=>{
  HTMLFormElement.prototype.reset.call(form);
  if(inputUrl) URL.revokeObjectURL(inputUrl);
  inputUrl=null;upload=null;$('thumb').src=demo;
  $('filename').textContent='Загрузить фото';$('error').textContent='';
  display(sample,'Пример видео');updatePlan();
};
const play=()=>{if(movie.paused) movie.play().catch(()=>{$('error').textContent='Откройте скачанный MP4 в видеоплеере.';});else movie.pause();};
$('toggle').onclick=movie.onclick=play;
movie.onplay=movie.onpause=()=>{
  $('toggle').querySelector('use').setAttribute('href',movie.paused?'#play':'#pause');
  $('toggle').setAttribute('aria-label',movie.paused?'Воспроизвести':'Пауза');
};
movie.onloadedmetadata=()=>{track.max=movie.duration;$('total').textContent=clock(movie.duration);};
movie.ontimeupdate=()=>{track.value=movie.currentTime;$('position').textContent=clock(movie.currentTime);};
track.oninput=()=>{movie.currentTime=Number(track.value);};
$('full').onclick=async()=>{
  try{
    movie.controls=true;
    if(movie.requestFullscreen) await movie.requestFullscreen();
    else if(movie.webkitEnterFullscreen) movie.webkitEnterFullscreen();
    else throw Error();
  }catch{movie.controls=false;window.open(movie.src,'_blank','noopener');}
};
document.onfullscreenchange=()=>{movie.controls=!!document.fullscreenElement;};
movie.addEventListener('webkitendfullscreen',()=>movie.controls=false);
$('guide').onclick=()=>document.querySelector('dialog').showModal();
$('close').onclick=()=>document.querySelector('dialog').close();
form.onsubmit=async e=>{
  e.preventDefault();
  if(working) return;
  if(!await permitted())return;
  if(working)return;
  const data=describe();
  working=true;movie.pause();
  $('error').textContent='';$('busy').hidden=false;
  $('create').querySelector('span').textContent='Создаём видео…';
  for(const el of form.elements) el.disabled=true;
  try{
    const photo=upload || await (await fetch(demo)).blob();
    data.set('photo',photo,'product');
    const response=await fetch('/api/video',{method:'POST',body:data});
    if(!response.ok){
      const msg=await response.json();
      throw Error(typeof msg.detail==='string'?msg.detail:'Проверьте параметры видео.');
    }
    const url=URL.createObjectURL(await response.blob());
    display(url,'Готовое видео');output=url;
    if(window.innerWidth<=850) $('stage').parentElement.scrollIntoView({behavior:'smooth',block:'center'});
    if(data.get("music") && data.get("music")!=="off"){
      $("sound").hidden=false;$("sound").textContent="Звук";
    }
    play();
  }catch(err){
    $('error').textContent=err instanceof TypeError?'Нет связи с сервером. Подождите минуту и повторите попытку.':err.message;
  }finally{
    working=false;$('busy').hidden=true;
    $('create').querySelector('span').textContent='Создать видео';
    for(const el of form.elements) el.disabled=false;
    refreshUser();
  }
};
