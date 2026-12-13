const $=s=>document.querySelector(s),main=$('main');
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(Boolean));return e};
const btn=(t,f)=>el('button',{textContent:t,onclick:f});
let db;
const tx=(mode,fn)=>new Promise((ok,no)=>{const t=db.transaction('books',mode),r=fn(t.objectStore('books'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)});
const save=b=>{Core.slots.sync(b);return tx('readwrite',s=>s.put(b))};
const IMG=/\.(png|jpe?g|webp|mp3|ogg|wav|m4a)$/i,MIME={mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
let urls=[];const url=b=>{const u=URL.createObjectURL(b);urls.push(u);return u};
const clear=()=>{ttsStop();speechSynthesis?.cancel();urls.forEach(URL.revokeObjectURL);urls=[];main.replaceChildren()};

async function add(src,assets={},extra={}){
 const p=Core.parse(src);
 if(p.errors.length)throw Error(p.errors.join('\n'));
 const miss=[p.meta.COVER,...Object.values(p.nodes).flatMap(n=>n.blocks.filter(b=>['img','music','sound'].includes(b.t)).map(b=>b.name))].filter(x=>x&&x!=='0'&&!assets[x]);
 const id=p.meta.TITLE+'|'+(p.meta.AUTHOR||''),old=await tx('readonly',s=>s.get(id));
 await save({id,src,assets,bookcase:p.meta.BOOKCASE||'',shelf:p.meta.SHELF||'',marks:[],note:'',...old&&{state:old.state,marks:old.marks,note:old.note,slots:old.slots,cur:old.cur,bookcase:old.bookcase,shelf:old.shelf,assets:{...old.assets,...assets}},...extra,src});
 return[...p.warnings,...miss.map(x=>'Missing image: '+x)];
}
async function importFiles(list){
 const log=[];
 const loose=Object.fromEntries([...list].filter(f=>IMG.test(f.name)).map(f=>[f.name,f]));
 for(const f of list){try{
  if(/\.txt$/i.test(f.name))log.push(...await add(await f.text(),loose),'Imported '+f.name);
  else if(/\.json$/i.test(f.name)){const{src,assets,images={},...x}=JSON.parse(await f.text()),a={...loose};for(const n in images)a[n]=await(await fetch(images[n])).blob();log.push(...await add(src,a,x),'Imported '+f.name)}
  else if(/\.zip$/i.test(f.name)){
   const z=await Core.unzip(f);if(z['settings.json'])localStorage.chars=JSON.stringify({...chars(),...JSON.parse(await z['settings.json'].text())});
   const books=Object.keys(z).filter(n=>/(^|\/)book\.txt$/i.test(n));
   if(!books.length)throw Error('No book.txt in ZIP');
   for(const path of books){try{
    const root=path.slice(0,-8),assets={};
    for(const n in z)if(n.startsWith(root)&&IMG.test(n)){const name=n.split('/').pop();assets[name]=new Blob([z[n]],{type:MIME[name.split('.').pop().toLowerCase()]})}
    const x=z[root+'data.json']?JSON.parse(await z[root+'data.json'].text()):{};
    log.push(...await add(await z[path].text(),assets,x),'Imported '+path);
   }catch(e){log.push(path+' FAILED:\n'+e.message)}}
  }else if(!IMG.test(f.name))log.push('Unsupported file: '+f.name);
 }catch(e){log.push(f.name+' FAILED:\n'+e.message)}}
 await library();if(log.length)main.prepend(el('pre',{textContent:log.join('\n')}));
}
const data=(b,full)=>{const{assets,id,...x}=b;if(!full)for(const k of['state','marks','note','slots','cur'])delete x[k];return JSON.stringify(x)};
function download(name,blob){el('a',{href:URL.createObjectURL(blob),download:name}).click()}
const safe=s=>s.replace(/[\\/:*?"<>|]/g,'_');
async function exportZip(books,full){
 const files=books.flatMap((b,i)=>{const d=`Books/Book_${i+1}/`;return[[d+'book.txt',b.src],[d+'data.json',data(b,full)],...Object.entries(b.assets).map(([n,a])=>[d+'Images/'+n,a])]});
 if(full)files.push(['settings.json',JSON.stringify(chars())]);
 download(books.length>1?'library.zip':safe(Core.parse(books[0].src).meta.TITLE)+'.zip',await Core.zip(files));
}

async function library(){
 clear();const books=await tx('readonly',s=>s.getAll());
 const input=el('input',{type:'file',multiple:true,accept:'.txt,.json,.zip,.mp3,.ogg,.wav,.m4a,.png,.jpg,.jpeg,.webp',onchange:()=>importFiles(input.files)});
 main.append(el('div',{className:'bar'},el('label',{},'Імпорт ',input),btn('P2P',()=>share(books)),btn('Озвучення',ttsPage),btn('Створити / AI',()=>studio()),btn('Додати приклади',async()=>{for(const s of SAMPLES)await add(s);library()}),books.length&&btn('Резервна копія',()=>exportZip(books,true)),btn('Копіювати шаблон',()=>navigator.clipboard.writeText(SAMPLES[1]).then(()=>alert('Copied'),()=>alert('Copy blocked; open samples folder')))));
 if(!books.length)main.append(el('p',{textContent:'Бібліотека порожня. Імпортуйте книгу або додайте приклади.'}));
 const q=el('input',{type:'search',placeholder:'Пошук: назва, автор, жанр',value:view.q,oninput:()=>{view.q=q.value;show()}});
 const pick=(key,opts)=>{const x=el('select',{ariaLabel:key,onchange:()=>{view[key]=x.value;show()}},...opts.map(([value,textContent])=>el('option',{value,textContent})));x.value=view[key];return x};
 const box=el('div');
 main.append(el('div',{className:'bar'},q,pick('type',[['','Усі типи'],['STANDARD','Звичайні'],['INTERACTIVE','Інтерактивні'],['LIVE_STORY','Живі історії']]),pick('sort',[['TITLE','За назвою'],['AUTHOR','За автором'],['GENRE','За жанром']])),box);
 function show(){
 box.replaceChildren();
 const groups={},m=b=>Core.parse(b.src).meta;
 const list=books.filter(b=>{const x=m(b);return(!view.type||x.TYPE===view.type)&&[x.TITLE,x.AUTHOR,x.GENRE].join(' ').toLowerCase().includes(view.q.toLowerCase())}).sort((a,b)=>(m(a)[view.sort]||'').localeCompare(m(b)[view.sort]||'','uk'));
 for(const b of list)((groups[b.bookcase||'Окремі книги']??={})[b.shelf||'']??=[]).push(b);
 for(const[caseName,shelves]of Object.entries(groups)){
  const sec=el('section',{},el('h2',{textContent:caseName}));box.append(sec);
  for(const[sh,list]of Object.entries(shelves)){
   if(sh)sec.append(el('h3',{textContent:sh}));
   sec.append(el('div',{className:'shelf'},...list.map(b=>{
    const{meta}=Core.parse(b.src),hue=[...b.id].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
    const cover=b.assets[meta.COVER]?el('img',{src:url(b.assets[meta.COVER]),alt:meta.TITLE}):el('span',{textContent:meta.TITLE});
    return el('article',{},el('button',{className:'cover',style:`background:hsl(${hue} 40% 28%)`,onclick:()=>read(b)},cover),
     el('small',{textContent:[meta.TITLE,meta.AUTHOR,meta.GENRE,b.state&&'є прогрес'].filter(Boolean).join(', ')}),meta.DESCRIPTION&&el('small',{textContent:meta.DESCRIPTION}),
     el('div',{},btn('Перемістити',()=>{const c=prompt('Bookcase (empty = standalone)',b.bookcase);if(c===null)return;b.bookcase=c;b.shelf=c?prompt('Shelf',b.shelf)||'':'';save(b).then(library)}),btn('Редагувати',()=>studio(b.src)),btn('ZIP',()=>exportZip([b])),btn('JSON',async()=>{const images={};for(const n in b.assets)images[n]=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(b.assets[n])});download(safe(meta.TITLE)+'.json',new Blob([JSON.stringify({...JSON.parse(data(b)),images})]))}),btn('Видалити',()=>confirm('Видалити цю книгу?')&&tx('readwrite',s=>s.delete(b.id)).then(library))))
   })));
  }
 }
 }
 show();
}

const{effects,allowed}=Core;
const view={q:'',type:'',sort:'TITLE'};
// 30 профілів: назва, темп, висота
const PROFILES='Природний,1,1;Спокійний,.85,.95;Енергійний,1.25,1.1;Серйозний,.95,.8;Доброзичливий,1,1.15;Казковий,.85,1.25;Драматичний,.8,.85;Урочистий,.8,.9;Веселий,1.15,1.3;Сумний,.75,.85;Таємничий,.7,.75;Шепітний,.8,1.05;Дитячий,1.1,1.6;Юний,1.1,1.35;Дорослий,1,.9;Старечий,.75,.7;Мудрий,.8,.8;Суворий,1,.65;Ніжний,.9,1.3;Рішучий,1.1,.9;Тривожний,1.3,1.2;Ледачий,.65,.9;Швидкий,1.5,1;Повільний,.6,1;Велетень,.8,.4;Ельф,1,1.5;Гном,1.1,.6;Робот,.95,.5;Фея,1.2,1.8;Диктор,1.05,.95'.split(';').map(x=>x.split(','));
const chars=()=>{try{return JSON.parse(localStorage.chars||'{}')}catch{return{}}};
function read(b){
 const p=Core.parse(b.src),ends=p.order.filter(i=>p.nodes[i].kind==='ENDING');
 const fresh=()=>{const s={node:p.start,vars:{...p.vars},items:[...p.items],found:b.state?.found||[],y:0};effects(p.nodes[s.node],s);Core.quests(p,s);return s};
 if(!p.nodes[b.state?.node])b.state=fresh();
 Core.slots.ensure(b);
 let st=b.state;
 const use=i=>{Core.slots.load(b,i);save(b);read(b)};
 function slotPanel(){
  const file=el('input',{type:'file',accept:'.json',onchange:async()=>{try{Core.slots.add(b,JSON.parse(await file.files[0].text()),p);await save(b);draw()}catch(e){alert(e.message)}}});
  return el('details',{id:'slots'},el('summary',{textContent:'Слоти проходжень ('+b.slots.length+')'}),btn('Нове проходження',()=>{Core.slots.add(b,{name:'Проходження '+(b.slots.length+1),state:{...fresh(),found:[],log:[]}},p);use(b.slots.length-1)}),el('label',{},'Імпорт слота ',file),
  ...b.slots.map((s,i)=>el('div',{className:'bar'},el('span',{textContent:(i===b.cur?'▶ ':'')+s.name+', '+new Date(s.time).toLocaleString()}),btn('Завантажити',()=>use(i)),btn('Перезаписати',()=>{if(confirm('Перезаписати поточним станом?')){s.state=structuredClone(b.state);s.time=Date.now();save(b);draw()}}),btn('Назва',()=>{const n=prompt('Назва слота',s.name);if(n){s.name=n;save(b);draw()}}),btn('Копія',()=>{Core.slots.add(b,{name:s.name+' (копія)',state:s.state},p);save(b);draw()}),btn('Експорт',()=>download(safe(s.name)+'.slot.json',new Blob([JSON.stringify(s)]))),b.slots.length>1&&btn('Стерти',()=>{if(confirm('Видалити слот?')){Core.slots.remove(b,i);save(b);read(b)}}))));
 }

 const go=(id,label='Далі')=>{(st.log??=[]).push(p.nodes[st.node].title+': '+label);st.node=id;st.y=0;effects(p.nodes[id],st);Core.quests(p,st);if(p.nodes[id].kind==='ENDING'&&!st.found.includes(id))st.found.push(id);save(b);draw()};
 function speak(){
  if(!window.speechSynthesis)return alert('Speech is not supported in this browser');
  speechSynthesis.cancel();
  if((localStorage.engine||'browser')!=='browser')return ttsSpeak(p,st.node,b.id);
  for(const x of p.nodes[st.node].blocks)if(x.text)utter(x.who||'NARRATOR',x.text);
 }
 function utter(who,text){
  const c=chars()[who]||{},v=speechSynthesis.getVoices(),code={ukrainian:'uk',english:'en'}[(p.meta.LANGUAGE||'').toLowerCase()]||(/[іїєґ]/i.test(text)?'uk':'');
  const local=v.filter(o=>o.lang.startsWith(code)),pool=local.length?local:v,h=[...who].reduce((a,c)=>a+c.charCodeAt(0),0);
  const u=new SpeechSynthesisUtterance(text),[,rate,pitch]=PROFILES[c.profile??h%12];
  u.voice=v.find(o=>o.name===c.voice)||pool[h%pool.length]||null;u.lang=u.voice?.lang||code;
  u.rate=(c.rate??+rate)*(+localStorage.rate||1);u.pitch=c.pitch??+pitch;speechSynthesis.speak(u);
 }
 function voices(){
  const all=window.speechSynthesis?.getVoices()||[];
  const who=[...new Set(Object.values(p.nodes).flatMap(n=>n.blocks.filter(x=>x.text).map(x=>x.who||'NARRATOR')))];
  const range=(value,min,max,onchange)=>el('input',{type:'range',min,max,step:.05,value,onchange});
  return el('details',{id:'voices'},el('summary',{textContent:'Персонажі та голоси'}),
   !all.length&&el('p',{textContent:'Браузер не повідомив про жодний голос. Перевірте налаштування озвучення пристрою.'}),
   el('label',{},'Загальний темп ',range(localStorage.rate||1,.5,2,e=>localStorage.rate=e.target.value)),
   ...who.map(w=>{
    const c=chars()[w]||{},set=o=>{const a=chars();a[w]={...a[w],...o};localStorage.chars=JSON.stringify(a)};
    const select=(value,opts,f)=>{const x=el('select',{onchange:()=>f(x.value)},...opts.map(([value,textContent])=>el('option',{value,textContent})));x.value=value;return x};
    const name=el('input',{value:c.name||w,onchange:()=>set({name:name.value})});
    return el('fieldset',{},el('legend',{textContent:w}),el('label',{},"Ім'я ",name),
     select(c.voice||'',[['','Голос: автоматично'],...all.map(v=>[v.name,v.name+' ('+v.lang+')'])],v=>set({voice:v})),
     select(c.profile??0,PROFILES.map((x,i)=>[i,x[0]]),i=>{set({profile:+i,rate:undefined,pitch:undefined});draw();$('#voices').open=true}),
     el('label',{},'Темп ',range(c.rate??PROFILES[c.profile??0][1],.5,2,e=>set({rate:+e.target.value}))),
     el('label',{},'Висота ',range(c.pitch??PROFILES[c.profile??0][2],0,2,e=>set({pitch:+e.target.value}))),
     btn('Прослухати',()=>{if(!window.speechSynthesis)return;speechSynthesis.cancel();utter(w,'Привіт! Так звучить мій голос.')}));
   }));
 }
 function draw(){
  clear();const n=p.nodes[st.node];
  const art=el('div',{className:'page'},el('h2',{textContent:n.title}));
  for(const x of n.blocks){
   if(x.t==='p')art.append(el('p',{textContent:x.text}));
   else if(x.t==='say')art.append(el('p',{className:'say'},el('b',{textContent:(chars()[x.who]?.name||x.who)+': '}),x.text));
   else if(x.t==='music'||x.t==='sound')art.append(b.assets[x.name]?el('audio',{src:url(b.assets[x.name]),controls:true,autoplay:true,loop:x.t==='music',onerror:e=>e.target.replaceWith('Браузер не відтворює '+x.name)}):el('p',{className:'missing',textContent:'Аудіо відсутнє: '+x.name}));
   else if(x.t==='img')art.append(b.assets[x.name]?el('img',{src:url(b.assets[x.name]),alt:x.name}):el('p',{className:'missing',textContent:'Image unavailable: '+x.name}));
   else art.append(el('div',{className:'choices'},...x.opts.map(o=>Object.assign(btn(o.text,()=>go(o.goto,o.text)),{disabled:!allowed(o.cond,Core.effective(p,st))}))));
  }
  if(n.goto&&!n.blocks.some(x=>x.opts))art.append(btn('Далі',()=>go(n.goto)));
  if(n.kind==='ENDING')art.append(el('p',{textContent:(n.id.startsWith('SECRET')?'Секретну кінцівку':'Кінцівку')+` знайдено: ${st.found.length} з ${ends.length}.`}));
  const jump=el('select',{ariaLabel:'Chapters',onchange:()=>go(jump.value)},...p.order.filter(i=>p.nodes[i].kind==='CHAPTER').map(i=>el('option',{value:i,textContent:p.nodes[i].title,selected:i===st.node})));
  const note=el('textarea',{value:b.note,placeholder:'Ваші нотатки',oninput:()=>{b.note=note.value;save(b)}});
  main.append(el('div',{className:'bar'},btn('Бібліотека',()=>{save(b);library()}),jump.length&&jump,btn('Зберегти тут',()=>{Core.slots.add(b,{name:n.title,state:st},p);save(b);draw()}),btn('Карта',()=>confirm('Карта показує спойлери. Відкрити?')&&storyMap(p,()=>read(b))),btn('Слухати',speak),btn('Пауза',()=>{speechSynthesis.pause();ttsAudio?.pause()}),btn('Далі слухати',()=>{speechSynthesis.resume();ttsAudio?.play()}),btn('Стоп',()=>{speechSynthesis.cancel();ttsStop()}),btn('Спочатку',()=>{b.state=fresh();save(b);read(b)})),art);
  if(p.meta.TYPE==='LIVE_STORY')main.append(el('aside',{textContent:Object.entries(Core.effective(p,st).vars).map(([k,v])=>`${k}: ${v}`).join(' | ')+'\nІнвентар: '+(st.items.join(', ')||'порожньо')}));
  main.append(slotPanel(),...extraPanels(p,st,b,()=>{save(b);draw()}),note,voices(),el('details',{},el('summary',{textContent:'Історія проходження'}),...(st.log||[]).map(t=>el('div',{textContent:t}))));
  scrollTo(0,st.y);
 }
 onscroll=()=>{if(main.querySelector('.page')){st.y=scrollY;clearTimeout(st.t);st.t=setTimeout(()=>save(b),400)}};
 // timer id is harmless in saved state
 draw();
}

const theme=t=>{document.documentElement.dataset.theme=localStorage.theme=t};
theme(localStorage.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
$('#theme').onclick=()=>theme(localStorage.theme==='dark'?'light':'dark');
const size=d=>{localStorage.size=Math.min(30,Math.max(14,(+localStorage.size||18)+d));document.documentElement.style.setProperty('--size',localStorage.size+'px')};
size(0);$('#smaller').onclick=()=>size(-2);$('#bigger').onclick=()=>size(2);
const req=indexedDB.open('stories',1);
req.onupgradeneeded=()=>req.result.createObjectStore('books',{keyPath:'id'});
req.onsuccess=()=>{db=req.result;library()};
req.onerror=()=>main.textContent='Storage is unavailable (private mode?).';
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
