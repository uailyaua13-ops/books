function extraPanels(p,st,b,redraw){
 const{CHARACTER,ITEM_DEF,QUEST}=p.defs,e=Core.effective(p,st);st.eq??={};
 const panel=(title,rows)=>rows.length&&el('details',{id:title},el('summary',{textContent:title}),...rows);
 const gear=st.items.filter(i=>ITEM_DEF[i]).map(i=>{const d=ITEM_DEF[i],on=d.slot&&st.eq[d.slot]===i;return el('div',{},(d.name||i)+(d.category?' ['+d.category+']':'')+': '+(d.description||'')+(d.bonus?' ('+d.bonus+')':''),d.slot&&btn(on?'Зняти':'Екіпірувати ('+d.slot+')',()=>{on?delete st.eq[d.slot]:st.eq[d.slot]=i;redraw()}),d.use&&btn('Використати',()=>{Core.effects({fx:[{item:i,add:false},{v:d.use.split(' ')[0],op:'+=',n:+d.use.split(' ')[1]}]},st);Core.quests(p,st);redraw()}))});
 const quest=Object.values(QUEST).filter(q=>st.q?.[q.id]&&(!q.hidden||st.q[q.id]==='done')).map(q=>el('p',{textContent:({active:'Активний',done:'Виконаний',failed:'Провалений'})[st.q[q.id]]+(q.optional?' (додатковий)':'')+': '+(q.title||q.id)+'. '+(q.description||'')+(q.goal?' Ціль: '+q.goal:'')}));
 const people=Object.values(CHARACTER).filter(c=>!c.when||Core.allowed(c.when,e)).map(c=>el('div',{},el('h3',{textContent:c.name||c.id}),b.assets[c.portrait]&&el('img',{src:url(b.assets[c.portrait]),alt:'',width:96}),...Object.entries(c).filter(([k])=>!['id','name','portrait','when'].includes(k)).map(([k,v])=>el('div',{textContent:k+': '+v})),...Object.entries(e.vars).filter(([k])=>k.endsWith('.'+c.id)).map(([k,v])=>el('div',{textContent:k.split('.')[0]+': '+v}))));
 const file=el('input',{type:'file',accept:'.json',onchange:async()=>{try{const x=JSON.parse(await file.files[0].text());if(x.type!=='speechSynthesis'||!x.characters)throw 0;localStorage.chars=JSON.stringify({...chars(),...x.characters});redraw()}catch{alert('Це не голосовий пакет')}}});
 const pack=[el('p',{textContent:'Налаштування браузерних голосів, не нейронні голоси.'}),btn('Експорт пакета',()=>download('voices.json',new Blob([JSON.stringify({type:'speechSynthesis',name:p.meta.TITLE,language:p.meta.LANGUAGE||'',description:'',characters:chars()})]))),el('label',{},'Імпорт ',file)];
 return[panel('Спорядження',gear),panel('Квести',quest),panel('Персонажі',people),panel('Голосовий пакет',pack)].filter(Boolean);
}
const hash=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].join();
function share(books){
 clear();
 const status=el('p'),code=el('textarea',{placeholder:'Код запрошення або відповіді'}),list=el('div');
 let pc;
 const peer=()=>{pc?.close();pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});pc.onconnectionstatechange=()=>{if(['failed','disconnected'].includes(pc.connectionState))status.textContent='Зʼєднання перервано. Почніть спочатку.'}};
 const emit=async()=>{await pc.setLocalDescription();await new Promise(ok=>{if(pc.iceGatheringState==='complete')ok();pc.onicegatheringstatechange=()=>pc.iceGatheringState==='complete'&&ok();setTimeout(ok,4000)});code.value=btoa(JSON.stringify(pc.localDescription))};
 const boxes=books.map(b=>el('input',{type:'checkbox'}));
 const offer=async()=>{
  const chosen=books.filter((b,i)=>boxes[i].checked);if(!chosen.length)return status.textContent='Виберіть книги';
  peer();const ch=pc.createDataChannel('books');
  ch.onopen=()=>ch.send(JSON.stringify({list:chosen.map(b=>Core.parse(b.src).meta.TITLE)}));
  ch.onmessage=async e=>{for(const i of JSON.parse(e.data).want){const b=chosen[i];if(!b)continue;
   const z=await Core.zip([['book.txt',b.src],['data.json',data(b)],...Object.entries(b.assets).map(([n,a])=>['Images/'+n,a])]);
   ch.send(JSON.stringify({size:z.size,hash:await hash(z)}));
   for(let o=0;o<z.size;o+=16000){while(ch.bufferedAmount>1e6)await new Promise(r=>setTimeout(r,50));ch.send(await z.slice(o,o+16000).arrayBuffer());status.textContent='Надсилання '+Math.min(100,Math.round((o+16000)/z.size*100))+'%'}}};
  await emit();status.textContent='Передайте код отримувачу, потім вставте його відповідь і натисніть «Прийняти відповідь».';
 };
 const join=async()=>{
  try{peer();let meta,parts=[],got=0;const files=[];let total=0;
  pc.ondatachannel=({channel:ch})=>{ch.binaryType='arraybuffer';ch.onmessage=async e=>{
   if(typeof e.data!=='string'){parts.push(e.data);got+=e.data.byteLength;status.textContent='Отримано '+Math.round(got/meta.size*100)+'%';
    if(got>=meta.size){const z=new Blob(parts);if(await hash(z)!==meta.hash)return status.textContent='Файл пошкоджено';files.push(new File([z],'p2p.zip'));parts=[];got=0;if(files.length===total){await importFiles(files)}}return}
   const m=JSON.parse(e.data);
   if(m.list){const c=m.list.map(()=>el('input',{type:'checkbox',checked:true}));list.replaceChildren(...m.list.map((t,i)=>el('label',{},c[i],' '+t)),btn('Завантажити вибрані',()=>{const want=c.flatMap((x,i)=>x.checked?[i]:[]);total=want.length;ch.send(JSON.stringify({want}))}))}else meta=m;
  }};
  await pc.setRemoteDescription(JSON.parse(atob(code.value.trim())));await emit();status.textContent='Надішліть цей код-відповідь власнику книг.';
  }catch{status.textContent='Неправильний код'}
 };
 main.append(btn('Бібліотека',()=>{pc?.close();library()}),el('h2',{textContent:'Поділитися'}),...books.map((b,i)=>el('label',{},boxes[i],' '+Core.parse(b.src).meta.TITLE)),btn('Створити запрошення',offer),btn('Прийняти відповідь',async()=>{try{await pc.setRemoteDescription(JSON.parse(atob(code.value.trim())))}catch{status.textContent='Неправильний код'}}),el('h2',{textContent:'Отримати'}),btn('Підключитися за кодом',join),code,status,list);
}
