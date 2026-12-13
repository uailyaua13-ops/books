function storyMap(p,back){
 clear();const{edges,level,unreachable}=Core.graph(p),pos={},row={},last=Math.max(...Object.values(level))+1;
 for(const id of p.order){const l=level[id]??last;row[l]??=0;pos[id]=[row[l]++*170+10,l*100+10]}
 const W=Math.max(...Object.values(row))*170+10,H=(Math.max(...Object.keys(row))+1)*100;
 const svg=(tag,a,...kids)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in a)e.setAttribute(k,a[k]);e.append(...kids);return e};
 const info=el('pre',{textContent:'Торкніться сцени. Пунктир: недосяжна, жовта: кінцівка, фіолетова: секретна.'});
 const boxes={},map=svg('svg',{viewBox:`0 0 ${W} ${H}`,width:W});
 for(const e of edges){const[x,y]=pos[e.from],[u,v]=pos[e.to];map.append(svg('line',{x1:x+75,y1:y+44,x2:u+75,y2:v,stroke:e.cond?'#c0712f':'#888','stroke-width':2}),svg('circle',{cx:u+75,cy:v,r:4,fill:'#888'}))}
 for(const id of p.order){const n=p.nodes[id],[x,y]=pos[id];
  const g=boxes[id]=svg('g',{style:'cursor:pointer'},svg('rect',{x,y,width:150,height:44,rx:6,stroke:'#333','stroke-dasharray':unreachable.includes(id)?'5':'0',fill:n.kind!=='ENDING'?'#dfe8e2':id.startsWith('SECRET')?'#cdb8e8':'#f0d58c'}),svg('text',{x:x+75,y:y+27,'text-anchor':'middle',fill:'#111','font-size':13},id.slice(0,18)));
  g.onclick=()=>info.textContent=id+'\n'+edges.filter(e=>e.from===id).map(e=>'→ '+e.to+(e.text?': '+e.text:'')+(e.cond?' [умова '+Object.values(e.cond).join(' ')+']':'')).join('\n');
  map.append(g)}
 let z=1;const zoom=f=>map.setAttribute('width',W*(z*=f));
 const q=el('input',{type:'search',placeholder:'Знайти сцену',oninput:()=>{const id=p.order.find(i=>q.value&&i.toLowerCase().includes(q.value.toLowerCase()));if(id){boxes[id].scrollIntoView({block:'center',inline:'center'});boxes[id].onclick()}}});
 main.append(el('div',{className:'bar'},btn('Назад',back),btn('+',()=>zoom(1.3)),btn('−',()=>zoom(1/1.3)),q),info,el('div',{style:'overflow:auto;max-height:70vh'},map));
}
const SPEC=`Plain text only, each marker on its own line. Header: TITLE: x / TYPE: STANDARD|INTERACTIVE|LIVE_STORY / COVER: 0. Then [STATS] "name: number" lines [END_STATS]. Scenes: [SCENE: START] text [CHOICE] [OPTION: A] text [CONDITION: has Skill | lacks Skill | stat >= 2] [GOTO: ID] [END_CHOICE] [END_SCENE]. Inside scenes: [ITEM: +Skill], [ITEM: -Skill], [SET: Trust.Name += 1], [GOTO: ID]. Endings: [ENDING: ID] text [END_ENDING]. STANDARD uses [CHAPTER: 1] text [END_CHAPTER]. Every GOTO target must exist. Every choice needs at least one option without a condition.`;
let aiKey='';
function studio(src=''){
 clear();
 const text=el('textarea',{value:src,rows:18,placeholder:'Текст книги з маркерами'});
 const out=el('pre',{textContent:'Напишіть книгу, оберіть шаблон або згенеруйте.'});
 const check=()=>{const p=Core.parse(text.value);out.textContent=p.errors.concat(p.warnings).join('\n')||'Помилок немає';return!p.errors.length};
 const tpl=el('select',{onchange:()=>{if(!text.value||confirm('Замінити текст?'))text.value=SAMPLES[tpl.value]||''}},el('option',{value:'',textContent:'Шаблон…'}),...SAMPLES.map((s,i)=>el('option',{value:i,textContent:Core.parse(s).meta.TITLE})));
 const file=el('input',{type:'file',accept:'.txt',onchange:async()=>text.value=await file.files[0].text()});
 const field=(label,props)=>{const i=el('input',props);return[i,el('label',{},label+' ',i)]};
 const[url_,l1]=field('Endpoint',{value:localStorage.aiUrl||'',placeholder:'https://…/v1',onchange:()=>localStorage.aiUrl=url_.value});
 const[model,l2]=field('Модель',{value:localStorage.aiModel||'',onchange:()=>localStorage.aiModel=model.value});
 const[key,l3]=field('API-ключ (не зберігається)',{type:'password',value:aiKey,oninput:()=>aiKey=key.value});
 const[on,l4]=field('AI увімкнено',{type:'checkbox',checked:localStorage.aiOn==='1',onchange:()=>localStorage.aiOn=on.checked?'1':''});
 const idea=el('textarea',{placeholder:'Назва, жанр, світ, герої, ідея, обсяг, тип книги, гілки, RPG-механіки, стиль'});
 const call=async(path,body)=>{
  if(!on.checked||!url_.value)throw Error('AI не підключено. Шаблони та ручне редагування працюють без нього.');
  const r=await fetch(url_.value.replace(/\/$/,'')+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...aiKey&&{Authorization:'Bearer '+aiKey}},body:body&&JSON.stringify(body)});
  if(!r.ok)throw Error('API: '+r.status+(r.status===429?' (вичерпано ліміт)':''));return r.json()};
 const run=async f=>{out.textContent='Зачекайте…';try{await f()}catch(e){out.textContent=e.message}};
 main.append(btn('Бібліотека',library),el('details',{},el('summary',{textContent:'AI-генератор'}),l4,l1,l2,l3,
  btn('Перевірити зʼєднання',()=>run(async()=>{await call('/models');out.textContent='Зʼєднання працює'})),idea,
  btn('Згенерувати',()=>run(async()=>{const r=await call('/chat/completions',{model:model.value,messages:[{role:'system',content:'Write a coherent book in the language of the request. '+SPEC},{role:'user',content:idea.value}]});if(text.value&&!confirm('Замінити текст?'))return;text.value=r.choices[0].message.content.replace(/^```.*$/gm,'').trim();check()}))),
  el('div',{className:'bar'},tpl,el('label',{},'Свій шаблон ',file)),text,
  el('div',{className:'bar'},btn('Перевірити',check),btn('Зберегти в бібліотеку',()=>check()&&add(text.value).then(library))),out);
}
