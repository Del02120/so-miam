'use strict';
(()=>{
const days=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const slots=['matin','midi','soir'],titles=['Petit déjeuner','Déjeuner','Dîner'];
const panel=element(document.body,'dialog');panel.id='privateMenu';
panel.innerHTML=`<header><div><small>Mes menus · Privé</small><h2>Mon menu personnel</h2></div><button id="leaveMenu">Retour</button></header>
<p id="infoMenu" role="status"></p><div id="bodyMenu"></div>`;
element(document.head,'style',`
#myMenus{cursor:pointer}#privateMenu{width:min(96vw,880px);max-height:92dvh;padding:18px}
#privateMenu h2{margin:5px 0}#privateMenu .actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:12px 0}
#privateMenu button{font-size:15px}#privateMenu button:disabled{opacity:.5}
#privateMenu details{margin:9px 0;background:white;border-radius:16px;padding:12px}
#privateMenu summary{font-weight:bold;cursor:pointer;padding:7px}
#privateMenu .meal{border-top:1px solid #ddd6c9;padding:12px 0;line-height:1.55;overflow-wrap:anywhere}
#privateMenu .meal b{display:block;color:#42623a}
#privateMenu textarea{width:100%;font:16px system-ui;min-height:170px;margin:8px 0;padding:10px;border:1px solid #aba;border-radius:10px}
#privateMenu select{max-width:100%;margin:4px 0;background:#fce8dd}
#privateMenu label{display:flex;align-items:center;gap:9px;padding:5px 0}
#privateMenu input[type=checkbox]{width:21px;height:21px;flex:none}
#privateMenu{width:min(97vw,1140px);padding:clamp(12px,2.2vw,30px);color:#203e2a;background:#fffaf1}
#privateMenu>header{display:grid;grid-template-columns:1fr auto 1fr}
#privateMenu>header>div{grid-column:2;text-align:center}
#privateMenu h2{font-size:clamp(23px,3vw,34px);letter-spacing:-.7px}
#privateMenu #leaveMenu{justify-self:end}
#infoMenu:empty{display:none}
#privateMenu .weekNav{display:flex;align-items:center;text-align:center;justify-content:space-between;max-width:620px;margin:16px auto 10px;background:#dce5c8;border-radius:28px}
#privateMenu .weekNav button{background:transparent;font:32px/1 system-ui;padding:4px;width:50px;flex:none}
#privateMenu .menuActions{justify-content:center;gap:10px;margin-bottom:20px}
#privateMenu .menuActions button:last-child{background:#ffcfb5}
#privateMenu details{border:1px solid #ecdfcd;background:#fffefb;box-shadow:0 3px 9px #60411e08}
#privateMenu summary{font-size:19px}
#privateMenu .threeMeals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px}
#privateMenu .plate{display:flex;flex-direction:column;padding:14px;border-radius:16px;background:#fff1ca;overflow-wrap:anywhere;line-height:1.45}
#privateMenu .plate:nth-child(2){background:#e8efd9}
#privateMenu .plate:nth-child(3){background:#fce4dd}
#privateMenu .mealTitle{display:flex;align-items:center;justify-content:space-between;font-size:19px}
#privateMenu .mealTitle button{background:transparent;width:44px;padding:8px;display:grid;place-items:center}
#privateMenu ul{margin:2px 0 12px;padding-left:20px}
#privateMenu li{margin:4px 0}
#privateMenu li::marker{color:#738955}
#privateMenu li.optional{list-style:none;font-size:.92em;font-style:italic;margin-left:-18px}
#privateMenu li select{width:100%;background:#ffffffcf;font-size:16px;padding:8px}
#privateMenu li small{display:block;color:#46573f}
#privateMenu .restore{margin-top:auto;align-self:start;padding:9px 12px;font-size:14px}
@media(max-width:740px){
#privateMenu .threeMeals{grid-template-columns:1fr}
#privateMenu>header{display:flex}#privateMenu>header>div{text-align:left}
#privateMenu .menuActions{display:grid;grid-template-columns:1fr 1fr}
#privateMenu .menuActions button{height:100%;padding:8px}
#privateMenu .weekNav{font-size:15px}
#privateMenu .weekNav button{width:42px}
#privateMenu details{padding:7px}
}
`);
const root=$('bodyMenu'),info=$('infoMenu');
let subpage=false;
let start,cycle,baseMeals,exceptions,locked=false,draft=false,opened=0;
function date(d,n=0){let a=new Date(d+'T12:00:00');a.setDate(a.getDate()+n);return [a.getFullYear(),String(a.getMonth()+1).padStart(2,'0'),String(a.getDate()).padStart(2,'0')].join('-')}
function monday(){const t=new Date(),d=new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,10);return date(d,1-t.getDay())}
const french=d=>d.split('-').reverse().join('/');
const dayOf=i=>date(start,Math.floor(i/3));
const parts=t=>t.split('\n').map(s=>s.trim()).filter(Boolean);
const textOf=r=>(r.ingredients||[]).map(x=>x.text).join('\n')||r.meal_name||'';
function values(text){const lines=parts(text);return {meal_name:lines.join(' · '),ingredients:lines.map(text=>({text}))}}
let personalProfile=null,personalPresence=[];

function presenceMessage(i){
 const slot=slots[i%3];
 if(!personalProfile||slot==='matin')return '';

 const entry=personalPresence.find(
  r=>r.meal_date===dayOf(i)&&r.meal_type===slot
 );

 const usual=personalProfile.usual_presence?.[
  (Math.floor(i/3)+1)+'_'+slot
 ];

 const status=entry?.status||
  (usual==='present'?'menu_personnel':usual);

 if(!status||status==='menu_personnel'||status==='variable')return '';
 if(status==='present')return 'Repas familial';
 if(status==='absent')return 'Aucun repas prévu · Absente';

 return (typeof states!=='undefined'&&states[status])||
  'Repas à l’extérieur';
}

function effective(i){
 if(receptionAt(i)?.personal||presenceMessage(i))return '';

 return exceptions[i]&&exceptions[i].notes!=='inherit'
  ?textOf(exceptions[i])
  :textOf(baseMeals[i]);
}
function button(parent,text,action,green=false){const b=element(parent,'button',text);if(green)b.className='green';b.onclick=action;return b}
function group(parent){const g=element(parent,'div');g.className='actions';return g}
async function run(fn){
 if(locked)return;locked=true;root.inert=true;info.textContent='Un instant…';
 try{await fn()}catch(e){info.textContent=e.message==='401'?'Session expirée. Reconnecte-toi.':'Opération non confirmée. '+e.message;panel.scrollTop=0}
 finally{locked=false;root.inert=false}
}
const uid=()=>auth.user.id,api='/rest/v1/somiam_menu_';
const read=(t,q)=>request(api+t+'?user_id=eq.'+uid()+'&'+q);
async function write(t,key,rows){
 const r=await fetch(base+api+t+'?on_conflict='+key,{method:'POST',headers:{apikey,Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify(rows)});
 if(!r.ok)throw Error(String(r.status));return r.json()
}
function template(id,i,text){return {user_id:uid(),cycle_id:id,week_number:1,day_number:1+Math.floor(i/3),meal_type:slots[i%3],...values(text)}}
const saveTemplates=rows=>write('templates','cycle_id,week_number,day_number,meal_type',rows);
let invites={};
const receptionAt=i=>invites[dayOf(i)+'-'+slots[i%3]];
async function weekly(target){
 const range='meal_date=gte.'+target+
  '&meal_date=lte.'+date(target,6);

 const [upcoming,rows,people,presence]=await Promise.all([
  window.receptions.week(target,date(target,6)),
  read('exceptions','menu_type=eq.personnel&'+range),
  request('/rest/v1/somiam_profiles?user_id=eq.'+uid()+'&active=eq.true&personal_menu=eq.true'),
  request('/rest/v1/somiam_presence?user_id=eq.'+uid()+'&'+range)
 ]);

 if(people.length>1)throw Error(
  'Plusieurs profils avec menu personnel : à vérifier.'
 );

 personalProfile=people[0]||null;

 personalPresence=presence.filter(
  r=>r.profile_id===personalProfile?.id
 );

 const ex={};
 for(const r of rows){
  for(let i=0;i<21;i++){
   if(date(target,Math.floor(i/3))===r.meal_date&&
    slots[i%3]===r.meal_type)ex[i]=r;
  }
 }

 invites=upcoming;
 exceptions=ex;
 start=target;
 draw();
}
async function load(){
 subpage=false;
 root.replaceChildren();draft=false;
 const found=await read('cycles','menu_type=eq.personnel&active=eq.true&weeks_count=eq.1');
 if(found.length>1)throw Error('Plusieurs semaines types personnelles existent déjà.');
 cycle=found[0];
 if(!cycle)return importer();
 const rows=await read('templates','cycle_id=eq.'+cycle.id+'&week_number=eq.1');
 baseMeals=[];for(const r of rows)baseMeals[(r.day_number-1)*3+slots.indexOf(r.meal_type)]=r;
 if(rows.length!==21)throw Error('Semaine incomplète. Aucun repas remplacé.');
 await weekly(start)
}
function importer(){
 info.textContent='Choisis ton fichier privé sur cet appareil.';
 const file=element(root,'input');file.type='file';file.accept='.json';
 const preview=element(root,'div');
 file.onchange=()=>run(async()=>{
 preview.replaceChildren();const obj=JSON.parse(await file.files[0].text());const meals=obj.repas;
 if(obj.version!==1||!Array.isArray(meals)||meals.length!==21||!meals.every(t=>typeof t==='string'&&t.trim()&&t.length<4000))throw Error('Fichier de 21 repas attendu.');
 info.textContent='21 repas reconnus. Vérifie ton compte avant de confirmer.';
 element(preview,'p','Compte connecté · '+auth.user.email);
 button(preview,'Importer mes 21 repas',()=>run(async()=>{
 if((await read('cycles','menu_type=eq.personnel&active=eq.true&weeks_count=eq.1')).length)return load();
 const id=crypto.randomUUID(),row={id,user_id:uid(),menu_type:'personnel',name:'Ma semaine type',weeks_count:1,start_date:start,active:false};
 await write('cycles','id',[row]);await saveTemplates(meals.map((t,i)=>template(id,i,t)));await write('cycles','id',[{...row,active:true}]);
 await load();panel.scrollTop=0;
 }),true);
 meals.forEach((t,i)=>{element(preview,'b',days[Math.floor(i/3)]+' · '+titles[i%3]);element(preview,'p',parts(t).join(' · '))})
 })
}
async function saveWeek(changes){
 const payload=changes.map(([i,text])=>({user_id:uid(),menu_type:'personnel',meal_date:dayOf(i),meal_type:slots[i%3],notes:text===null?'inherit':null,...values(text??'')}));
 await write('exceptions','user_id,meal_date,meal_type,menu_type',payload);
 changes.forEach(([i],j)=>exceptions[i]=payload[j]);draft=false;draw();info.textContent='Semaine enregistrée · '+french(start);
}
function edit(i){
 subpage=true;
 draft=false;root.replaceChildren();panel.scrollTop=0;
 info.textContent=days[Math.floor(i/3)]+' '+french(dayOf(i))+' · '+titles[i%3];
 const scope=element(root,'select');scope.add(new Option('Cette semaine uniquement','once'));scope.add(new Option('Ma semaine type','all'));
 const area=element(root,'textarea');area.value=effective(i);
 area.oninput=()=>{draft=true};
 scope.onchange=()=>area.value=scope.value==='all'?textOf(baseMeals[i]):effective(i);
 element(root,'p','Un produit par ligne. Sépare les alternatives avec | et commence une ligne facultative par ?. Les exceptions déjà enregistrées restent prioritaires.');
 const bar=group(root);
 button(bar,'Enregistrer',()=>run(async()=>{
 if(!area.value.trim())throw Error('Indique un repas ou une mention comme « Repas familial ».');
 if(scope.value==='once')return saveWeek([[i,area.value]]);
 const r=template(cycle.id,i,area.value);await saveTemplates([r]);baseMeals[i]=r;draft=false;draw();info.textContent='Semaine type mise à jour.';
 }),true);
 button(bar,'Annuler',draw)
}
function choices(){
 subpage=true;
 root.replaceChildren();panel.scrollTop=0;draft=false;
 info.textContent='Choix pour la semaine du '+french(start)+'. Les autres semaines restent inchangées.';
 const changed=new Map();
 for(let i=0;i<21;i++){
 const lines=parts(effective(i));let box;
 lines.forEach((line,j)=>{
 if(!line.includes('|'))return;
 if(!box){box=element(root,'div');box.className='meal';element(box,'b',days[Math.floor(i/3)]+' · '+titles[i%3])}
 const select=element(box,'select');select.add(new Option('Choisir…',''));line.split('|').forEach(t=>select.add(new Option(pretty(t),t.trim())));
 select.onchange=()=>{draft=true;lines[j]=select.value||line;changed.set(i,lines.join('\n'))}
 })
 }
 if(!root.children.length)element(root,'p','Tous les choix sont faits. Pour en changer, reviens au repas et rétablis la semaine type.');
 const bar=group(root);button(bar,'Valider mes choix',()=>run(()=>changed.size?saveWeek([...changed]):draw()),true);button(bar,'Annuler',draw)
}
function review(){
 subpage=true;draft=false;
 root.replaceChildren();panel.scrollTop=0;
 info.textContent='À vérifier dans tes placards · semaine du '+french(start)+'. Les coches sont temporaires.';
 button(root,'Retour au menu',draw);
 const all=new Map();
 for(let i=0;i<21;i++)for(const t of parts(effective(i)))all.set(t,(all.get(t)||0)+1);
 for(const [t,n] of all){
 const label=element(root,'label');element(label,'input').type='checkbox';
 element(label,'span',(t.startsWith('?')?'Facultatif · ':'')+t.replace(/^\?/,'').replaceAll('|',' ou ')+(n>1?' · '+n+' repas':''))
 }
}
// Présentation uniquement. Les textes enregistrés conservent leurs détails.
function pretty(raw){
 const s=raw.trim().replace(/\s*\((?:format|portion|pot|bo[iî]te|lot|marque)\b[^)]*\)/giu,'')
 .replace(/activia?\s+cerise/gi,'Yaourt à la cerise').replace(/activia?\s+pruneaux/gi,'Yaourt aux pruneaux')
 .replace(/caprice des dieux/gi,'Fromage à pâte molle')
 .replace(/\s*(?:Cassegrain|Intermarché|Pâturages|St Éloi|Monique Ranou|Pierre Martinet|Maître Prunille)(?=\s|$)/gi,'')
 .replace(/\s+/g,' ').trim();
 return (s||raw).replace(/\p{L}/u,c=>c.toLocaleUpperCase('fr-FR'));
}
function stamp(offset,year=false){
 return new Date(date(start,offset)+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:year?'numeric':undefined});
}
function weekTitle(){
 const end=date(start,6);
 const left=start.slice(0,7)===end.slice(0,7)?Number(start.slice(-2)):stamp(0,start.slice(0,4)!==end.slice(0,4));
 return 'Semaine du '+left+' au '+stamp(6,true);
}
function draw(){
 subpage=false;draft=false;root.replaceChildren();panel.scrollTop=0;info.textContent='';
 const bar=element(root,'div');bar.className='weekNav';
 const move=n=>run(()=>weekly(date(start,n)));
 button(bar,'‹',()=>move(-7)).setAttribute('aria-label','Semaine précédente');
 element(bar,'strong',weekTitle());
 button(bar,'›',()=>move(7)).setAttribute('aria-label','Semaine suivante');
 const commands=group(root);commands.className+=' menuActions';
 button(commands,'Mes choix du dimanche',choices,true);
 button(commands,'Produits à vérifier',review);
 days.forEach((day,j)=>{
 const box=element(root,'details');box.open=j===opened;
 const sum=element(box,'summary',day+' '+stamp(j));sum.onclick=()=>opened=j;
 const grid=element(box,'div');grid.className='threeMeals';
 titles.forEach((title,k)=>{
 const i=j*3+k,v=element(grid,'div');v.className='plate';
 const special=exceptions[i]&&exceptions[i].notes!=='inherit';
 const heading=element(v,'div');heading.className='mealTitle';
 element(heading,'strong',title);
 if(receptionAt(i)?.personal){element(v,'p',(receptionAt(i).plan?'Repas familial · ':'Je reçois · ')+receptionAt(i).lines.join(' · '));return}
 const message=presenceMessage(i);

if(message){
 element(v,'p',message);
 return;
}

const pen=button(heading,'',()=>{opened=j;edit(i)});
 pen.setAttribute('aria-label','Modifier · '+day+' · '+title);
 pen.title='Modifier le repas';
 pen.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 21l5-1L22 6l-4-4L4 16zM15 5l4 4"/></svg>';
 const list=element(v,'ul');
 const lines=parts(effective(i));
 lines.forEach((line,n)=>{
 const optional=line.startsWith('?'),options=line.replace(/^\?/,'').split('|').map(t=>t.trim());
 const row=element(list,'li');
 if(options.length===1)row.textContent=pretty(options[0]);
 else{
 const select=element(row,'select');
 select.setAttribute('aria-label',day+' · '+title+' · '+options.map(pretty).join(' ou '));
 select.add(new Option('Au choix…',''));
 options.forEach(t=>select.add(new Option(pretty(t),t)));
 select.title=options.map(pretty).join(' ou ');
 select.onchange=()=>{
 if(!select.value)return;
 const copy=lines.slice();copy[n]=(optional?'?':'')+select.value;opened=j;
 select.value='';run(()=>saveWeek([[i,copy.join('\n')]]));
 };
 element(row,'small',options.map(pretty).join(' ou '));
 }
 if(optional){row.className='optional';element(row,'em',' · facultatif')}
 });
 if(special)button(v,'↶ Rétablir le repas type',()=>{
 if(confirm('Remplacer ce repas par celui de la semaine type ?')){opened=j;run(()=>saveWeek([[i,null]]))}
 }).className='restore';
 });
 });
}
window.ouvrirPersoCourses=(target,done)=>{
 start=target;opened=0;panel.addEventListener('close',done,{once:true});panel.showModal();run(load)
};
$('myMenus').onclick=()=>{start=monday();opened=0;panel.showModal();run(load)};
$('leaveMenu').onclick=()=>{
 if(locked)return;
 if(subpage){
   if(draft&&!confirm('Revenir au menu sans enregistrer tes modifications ?'))return;
   draw();
   return;
 }
 panel.close();
};
panel.oncancel=e=>{e.preventDefault();$('leaveMenu').click()};
})();
