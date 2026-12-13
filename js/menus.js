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
`);
const root=$('bodyMenu'),info=$('infoMenu');
let start,cycle,baseMeals,exceptions,locked=false,draft=false,opened=0;
function date(d,n=0){let a=new Date(d+'T12:00:00');a.setDate(a.getDate()+n);return [a.getFullYear(),String(a.getMonth()+1).padStart(2,'0'),String(a.getDate()).padStart(2,'0')].join('-')}
function monday(){const t=new Date(),d=new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,10);return date(d,1-t.getDay())}
const french=d=>d.split('-').reverse().join('/');
const dayOf=i=>date(start,Math.floor(i/3));
const parts=t=>t.split('\n').map(s=>s.trim()).filter(Boolean);
const textOf=r=>(r.ingredients||[]).map(x=>x.text).join('\n')||r.meal_name||'';
function values(text){const lines=parts(text);return {meal_name:lines.join(' · '),ingredients:lines.map(text=>({text}))}}
function effective(i){return exceptions[i]&&exceptions[i].notes!=='inherit'?textOf(exceptions[i]):textOf(baseMeals[i])}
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
async function weekly(target){
 const rows=await read('exceptions','menu_type=eq.personnel&meal_date=gte.'+target+'&meal_date=lte.'+date(target,6));
 const ex={};for(const r of rows){for(let i=0;i<21;i++)if(date(target,Math.floor(i/3))===r.meal_date&&slots[i%3]===r.meal_type)ex[i]=r}
 exceptions=ex;start=target;draw();
}
async function load(){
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
 draft=true;root.replaceChildren();panel.scrollTop=0;
 info.textContent=days[Math.floor(i/3)]+' '+french(dayOf(i))+' · '+titles[i%3];
 const scope=element(root,'select');scope.add(new Option('Cette semaine uniquement','once'));scope.add(new Option('Ma semaine type','all'));
 const area=element(root,'textarea');area.value=effective(i);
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
 root.replaceChildren();panel.scrollTop=0;draft=true;
 info.textContent='Choix pour la semaine du '+french(start)+'. Les autres semaines restent inchangées.';
 const changed=new Map();
 for(let i=0;i<21;i++){
 const lines=parts(effective(i));let box;
 lines.forEach((line,j)=>{
 if(!line.includes('|'))return;
 if(!box){box=element(root,'div');box.className='meal';element(box,'b',days[Math.floor(i/3)]+' · '+titles[i%3])}
 const select=element(box,'select');select.add(new Option('Choisir…',''));line.split('|').forEach(t=>select.add(new Option(t.trim(),t.trim())));
 select.onchange=()=>{lines[j]=select.value||line;changed.set(i,lines.join('\n'))}
 })
 }
 if(!root.children.length)element(root,'p','Tous les choix sont faits. Pour en changer, reviens au repas et rétablis la semaine type.');
 const bar=group(root);button(bar,'Valider mes choix',()=>run(()=>changed.size?saveWeek([...changed]):draw()),true);button(bar,'Annuler',draw)
}
function review(){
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
function draw(){
 draft=false;root.replaceChildren();info.textContent='Du '+french(start)+' au '+french(date(start,6));
 const bar=group(root);
 for(const [n,label] of [[-7,'← Semaine'],[7,'Semaine →']])button(bar,label,()=>run(()=>weekly(date(start,n))));
 button(bar,'Mes choix du dimanche',choices,true);button(bar,'Produits à vérifier',review);
 days.forEach((day,j)=>{
 const box=element(root,'details');box.open=j===opened;const sum=element(box,'summary',day+' · '+french(date(start,j)).slice(0,5));sum.onclick=()=>opened=j;
 titles.forEach((title,k)=>{
 const i=j*3+k,v=element(box,'div');v.className='meal';
 const special=exceptions[i]&&exceptions[i].notes!=='inherit';
 element(v,'b',title+(special?' · cette semaine':''));
 element(v,'div',parts(effective(i)).map(t=>t.replace(/^\?/,'Facultatif · ').replaceAll('|',' ou ')).join(' · '));
 button(v,'Modifier',()=>{opened=j;edit(i)});
 if(special)button(v,'Rétablir le repas type',()=>{if(confirm('Remplacer ce repas par celui de la semaine type ?'))run(()=>saveWeek([[i,null]]))});
 })
 })
}
$('myMenus').onclick=()=>{start=monday();opened=0;panel.showModal();run(load)};
$('leaveMenu').onclick=()=>{if(!locked&&(!draft||confirm('Quitter sans enregistrer ?')))panel.close()};
panel.oncancel=e=>{e.preventDefault();$('leaveMenu').click()};
})();
