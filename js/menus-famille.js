'use strict';
(()=>{
const days=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const el=element, uid=()=>auth.user.id, prefix='/rest/v1/somiam_';
const dlg=el(document.body,'dialog');dlg.id='familyMeals';
const head=el(dlg,'header'),title=el(head,'h2','Mes menus'),msg=el(dlg,'p'),area=el(dlg,'div');
msg.setAttribute('role','status');
const personal=$('myMenus').onclick;
let monday,cycle,profiles,templates,overrides,presences,offset,rules,loading=false,inside=false,openedDay=0;
function btn(p,t,f){const b=el(p,'button',t);b.onclick=f;return b}
function row(p){const a=el(p,'div');a.className='fmrow';return a}
function back(){if(loading)return;if(retourCourses){dlg.close();return}if(inside){inside=false;draw()}else dlg.close()}
btn(head,'Retour',back);dlg.oncancel=e=>{e.preventDefault();back()};
const weeklyButton=btn($('panel'),'Présences de la semaine',()=>{if(!busy&&!dirty)openFamily(true);else $('notice').textContent='Enregistre tes profils avant de continuer.'});
$('panel').insertBefore(weeklyButton,$('people'));
el(document.head,'style',`
#familyMeals{width:min(94vw,960px);max-height:92dvh;background:#fffbf3}
#familyMeals h2{margin:0}#familyMeals button{font-size:15px}
#familyMeals .fmrow{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;margin:12px auto}
#familyMeals .fmrow button:first-child{background:#dce7ca}
#familyMeals summary{font-weight:bold;cursor:pointer;padding:12px}
#familyMeals details{background:white;border-radius:20px;margin:10px 0;padding:10px}
#familyMeals .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#familyMeals .fmcard{padding:14px;background:#e6eed7;border-radius:16px;overflow-wrap:anywhere;line-height:1.55}
#familyMeals .fmcard:last-child{background:#fce5dc}
#familyMeals ul{padding-left:22px}#familyMeals h3{margin:0}
#familyMeals textarea{box-sizing:border-box;padding:12px;border:1px solid #bec7aa;border-radius:14px;width:100%;font:16px system-ui;min-height:145px}
#familyMeals label{display:flex;align-items:center;justify-content:space-between;margin:9px 0;gap:8px}
#familyMeals select{width:auto;max-width:65%}
#familyMeals .vchips,#familyMeals .vgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px}
#familyMeals .vgrid>div,#familyMeals .vchips label{background:white;border-radius:16px;padding:12px}
#familyMeals .vgrid>div>div{display:flex;align-items:center}
#familyMeals .vgrid label,#familyMeals .vchips label{justify-content:flex-start;flex:1;cursor:pointer}
#familyMeals .vgrid button{padding:9px;background:#f8f6ec}
#familyMeals input[type=checkbox]{width:21px;height:21px;flex:none;accent-color:#284f36}
#familyMeals .vsummary{background:#e6eed7;border-radius:14px;padding:14px;margin:12px 0;font-weight:600;overflow-wrap:anywhere}
#familyMeals .vgrid span{overflow-wrap:anywhere}
#familyMeals button.green{background:#284f36;color:white}
#familyMeals button:disabled{opacity:.55}
@media(max-width:670px){#familyMeals .pair{grid-template-columns:1fr}#familyMeals{padding:10px}}
`);
const iso=t=>[t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-');
function plus(d,n){let t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return iso(t)}
const label=d=>d.split('-').reverse().join('/');
const slot=i=>i%2?'soir':'midi',when=i=>plus(monday,Math.floor(i/2));
// Les fêtes précèdent la rotation ordinaire sans déplacer la semaine 1.
function debut(){return cycle.start_date==='2027-01-04'?'2026-12-21':cycle.start_date}
function fetes(){return monday>=debut()&&monday<cycle.start_date}
function week(d,anchor){return ((Math.round((Date.parse(d)-Date.parse(anchor))/604800000)%4)+4)%4}
const read=(table,q)=>request(prefix+table+'?user_id=eq.'+uid()+'&'+q);
async function put(table,key,data){
 const res=await fetch(base+prefix+table+'?on_conflict='+key,{method:'POST',headers:{apikey,Authorization:'Bearer '+auth.access_token,Prefer:'resolution=merge-duplicates,return=representation','Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!res.ok)throw Error(String(res.status));return res.json()
}
async function run(fn){
 if(loading)return;loading=true;area.inert=true;msg.textContent='Chargement…';
 try{await fn()}catch(err){msg.textContent='Opération non confirmée · '+err.message;dlg.scrollTop=0}
 finally{area.inert=false;loading=false}
}
function clear(t){area.replaceChildren();dlg.scrollTop=0;msg.textContent=t}
$('myMenus').onclick=()=>{
 if(!personal)return;
 inside=false;title.textContent='Mes menus';clear('Choisis le planning à consulter.');
 const bar=row(area);btn(bar,'Mon menu personnel',()=>{dlg.close();personal()});btn(bar,'Menu familial',()=>openFamily(false));dlg.showModal()
};
const cycles=()=>read('menu_cycles','menu_type=eq.familial&active=eq.true');
let retourCourses=false;
window.ouvrirFamilleCourses=(target,showPresence,done)=>{
 retourCourses=showPresence;openedDay=0;
 dlg.addEventListener('close',()=>{retourCourses=false;done()},{once:true});
 openFamily(showPresence,target)
};
function openFamily(showPresence,target){
 if(!dlg.open)dlg.showModal();inside=false;title.textContent='Menu familial';area.replaceChildren();
 run(async()=>{
 const found=await cycles();if(!found.length)return importer();
 if(found.length!==1||found[0].weeks_count!==4)throw Error('Cycle à vérifier.');
 cycle=found[0];
 const now=new Date(),date=target||plus(iso(now),1-now.getDay());
 const start=date<debut()?debut():date;
 await load(start);if(showPresence)presence()
 })
}
function makeRow(c,i,ingredients){
 return {user_id:uid(),cycle_id:c.id,week_number:1+Math.floor(i/14),day_number:1+Math.floor(i%14/2),meal_type:slot(i),ingredients,meal_name:ingredients.map(a=>a.text).join(' · ')}
}
const saveRows=data=>put('menu_templates','cycle_id,week_number,day_number,meal_type',data);
function importer(){
 clear('Import privé sur le compte '+auth.user.email+'. Choisis le fichier familial JSON.');
 const file=el(area,'input'),preview=el(area,'div');file.type='file';file.accept='.json';
 file.onchange=()=>run(async()=>{
 preview.replaceChildren();const obj=JSON.parse(await file.files[0].text());
 if(obj.meals?.length!==56||!obj.meals.every(m=>Array.isArray(m)&&m.length&&m.every(a=>typeof a.text==='string'))||!obj.rules||new Date(obj.start+'T12:00:00').getDay()!==1)throw Error('Fichier familial invalide.');
 msg.textContent='4 semaines · 56 repas · À partir du '+label(obj.start);
 btn(preview,'Importer les 56 repas',()=>run(async()=>{
 if((await cycles()).length)throw Error('Un cycle est déjà présent. Rouvre le menu.');
 const c={id:crypto.randomUUID(),user_id:uid(),start_date:obj.start,weeks_count:4,menu_type:'familial',active:false,name:'Menu familial'};
 await put('menu_cycles','id',[c]);
 const rows=obj.meals.map((m,i)=>({...makeRow(c,i,m),notes:JSON.stringify(obj.rules)}));
 await saveRows(rows);
 await put('menu_cycles','id',[{...c,active:true}]);cycle=c;await load(c.start_date)
 })).className='green';
 obj.meals.forEach((m,i)=>el(preview,'p',label(plus(obj.start,Math.floor(i/2)))+' · '+slot(i)+' · '+m.map(a=>a.text).join(', ')));
 })
}
let invites={};
async function load(target){
 const upcoming=await window.receptions.week(target,plus(target,6));
 const n=week(target,cycle.start_date),range='meal_date=gte.'+target+'&meal_date=lte.'+plus(target,6);
 const [p,t,e,a]=await Promise.all([read('profiles','active=eq.true&order=display_order.asc'),read('menu_templates','cycle_id=eq.'+cycle.id+'&week_number=eq.'+(n+1)),read('menu_exceptions','menu_type=eq.familial&'+range),read('presence',range)]);
 if(t.length!==14)throw Error('Semaine incomplète.');
 rules=JSON.parse(t.find(v=>v.notes)?.notes||'{}');
 invites=upcoming;profiles=p;templates=t;overrides=e;presences=a;monday=target;offset=n;draw()
}
const match=(v,i)=>v.meal_date===when(i)&&v.meal_type===slot(i);
// Maison indique le lieu. Le profil détermine le repas habituel.
function usual(p,i){
 const location=p.usual_presence?.[(Math.floor(i/2)+1)+'_'+slot(i)]||'variable';
 return p.personal_menu && location==='present' ? 'menu_personnel' : location;
}
// Un choix explicite pour une date reste prioritaire.
const mealLabel=k=>k==='present'?'Repas familial':states[k];
const specific=(p,i)=>presences.find(v=>v.profile_id===p.id&&match(v,i));
const status=(p,i)=>specific(p,i)?.status||usual(p,i);
const norm=s=>String(s).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const same=(p,s)=>norm(p.name)===norm(s);
function presence(){
 inside=true;title.textContent='Présences';clear('Du '+label(monday)+' au '+label(plus(monday,6))+' · Chaque choix est enregistré pour ce repas uniquement.');
 if(!profiles.length)el(area,'p','Enregistre d’abord tes profils dans Ma famille.');
 for(let j=0;j<7;j++){
 const box=el(area,'details');box.open=j===openedDay;el(box,'summary',days[j]+' · '+label(plus(monday,j)));
 for(const i of [2*j,2*j+1]){
 el(box,'b',i%2?'Dîner':'Déjeuner');
 for(const p of profiles){
 const line=el(box,'label',p.name),s=el(line,'select');
 s.add(new Option('Habituel · '+mealLabel(usual(p,i)),''));
 for(const [k,v] of Object.entries(states))s.add(new Option(mealLabel(k),k));
 const current=()=>specific(p,i)?.status||'';s.value=current();
 s.onchange=()=>run(async()=>{
 const old=specific(p,i);
 try{
 if(!s.value&&old){
 await request(prefix+'presence?id=eq.'+old.id+'&user_id=eq.'+uid(),'DELETE');presences=presences.filter(r=>r!==old)
 }else if(s.value){
 const [record]=await put('presence','profile_id,meal_date,meal_type',[{user_id:uid(),profile_id:p.id,meal_date:when(i),meal_type:slot(i),status:s.value}]);
 presences=presences.filter(r=>r!==old);presences.push(record)
 }
 openedDay=j;msg.textContent='Présences enregistrées · '+label(when(i));
 }finally{s.value=current()}
 })
 }
 }
 }
 btn(area,retourCourses?'Retour aux courses':'Retour au menu',back);
}
function getMeal(i){
 const type=templates.find(t=>t.day_number===1+Math.floor(i/2)&&t.meal_type===slot(i));
 const ex=overrides.find(e=>match(e,i));return {type,ex,meal:ex||type}
}
function editMeal(i){
 inside=true;openedDay=Math.floor(i/2);clear(label(when(i))+' · '+slot(i)+' · Un aliment par ligne. Les desserts sont ajoutés à part.');
 const {type,meal}=getMeal(i),mode=el(area,'select'),input=el(area,'textarea');
 mode.add(new Option('Cette semaine','once'));if(!fetes())mode.add(new Option('Semaine type','all'));
 const source=()=>mode.value==='all'?type:meal;
 const reset=()=>input.value=source().ingredients.map(a=>a.text).join('\n');reset();mode.onchange=reset;
 const bar=row(area);
 btn(bar,'Enregistrer',()=>run(async()=>{
 const items=input.value.split('\n').map(s=>s.trim()).filter(Boolean).map(text=>source().ingredients.find(a=>a.text===text)||{text});
 if(!items.length)throw Error('Ajoute un plat.');
 if(mode.value==='all')await saveRows([{...makeRow(cycle,offset*14+i,items),notes:type.notes}]);
 else await put('menu_exceptions','user_id,meal_date,meal_type,menu_type',[{user_id:uid(),menu_type:'familial',meal_date:when(i),meal_type:slot(i),meal_name:items.map(a=>a.text).join(' · '),ingredients:items}]);
 await load(monday)
 }),true);btn(bar,'Annuler',back)
}
function describe(i,meal){
 const present=profiles.filter(p=>status(p,i)==='present'),unknown=profiles.filter(p=>status(p,i)==='variable');
 const names=ps=>ps.map(p=>p.name).join(', ');
 const solo=profiles.filter(p=>status(p,i)==='menu_personnel');
 const personalNote=solo.length?'Menu personnel · '+names(solo):'';
 if(!present.length)return {
   lines:[],who:personalNote||'Aucun repas familial confirmé',
   pending:unknown.length?'À préciser · '+names(unknown):'',
   note:solo.length?'Aucun repas familial à préparer pour le moment.':''
 };
 const lines=[],snack=meal.ingredients.some(a=>a.heading);
 for(const a of meal.ingredients){
 if(a.for&&present.length){const eaters=present.filter(p=>a.for.some(n=>same(p,n)));if(eaters.length)lines.push(a.text+' · '+names(eaters))}
 else lines.push(a.text)
 }
 if(snack){
 const todo=present.filter(p=>!meal.ingredients.some(a=>a.for?.some(n=>same(p,n))));
 if(todo.length)lines.push('Garniture à préciser · '+names(todo))
 }
 const val=present.filter(p=>same(p,rules.soup));
 if(i%2&&val.length)lines.push('Soupe · '+names(val));
 const group=new Map();
 for(const p of present){
 const dessert=rules.unknown?.some(n=>same(p,n))?'Dessert à préciser':i%2?(same(p,rules.special)?'Yaourt individuel':rules.common?.some(n=>same(p,n))?'Yaourt commun':'Yaourt'):same(p,rules.compote)?'Compote Materne sans sucres':'Fruit';
 if(!group.has(dessert))group.set(dessert,[]);group.get(dessert).push(p)
 }
 for(const [d,ps] of group)lines.push(d+' · '+names(ps));
 return {lines,who:'Repas familial · '+names(present),note:personalNote,pending:unknown.length?'À préciser · '+names(unknown):''}
}
// Vacances : seules les présences du midi sont ajoutées.
function holidays(){
 inside=true;title.textContent='Vacances';
 clear('Choisis les personnes qui déjeunent à la maison. Recommence pour celles qui ont d’autres dates.');
 const chosen=[],people=el(area,'div');people.className='vchips';
 for(const p of profiles){
   const line=el(people,'label'),c=el(line,'input');c.type='checkbox';
   el(line,'span',p.name+(p.personal_menu?' · menu perso':''));
   chosen.push({p,c});
 }
 const dates=row(area);
 function calendar(t,value){
   const d=el(el(dates,'label',t),'input');d.type='date';d.min=debut();d.value=value;return d
 }
 const from=calendar('Du',monday),to=calendar('Au',plus(monday,6));
 const weekends=el(el(area,'label','Inclure les samedis et dimanches'),'input');weekends.type='checkbox';weekends.checked=true;
 el(area,'p','Les présences déjà précisées pour une date sont conservées. Pour annuler un choix, ouvre Présences et sélectionne Habituel.');
 btn(row(area),'Prévoir les déjeuners',()=>run(async()=>{
   const guests=chosen.filter(x=>x.c.checked).map(x=>x.p);
   if(!guests.length)throw Error('Choisis au moins une personne.');
   const a=from.value,b=to.value;
   if(!a||!b||a<debut()||b<a)throw Error('Vérifie les dates à partir du '+label(debut())+'.');
   if(b>plus(a,365))throw Error('Sélectionne une période d’un an maximum.');
   const rows=[];
   for(let d=a;d<=b;d=plus(d,1)){
     const day=new Date(d+'T12:00:00').getDay();
     if(!weekends.checked&&(day===0||day===6))continue;
     for(const p of guests)rows.push({user_id:uid(),profile_id:p.id,meal_date:d,meal_type:'midi',status:p.personal_menu?'menu_personnel':'present'});
   }
   if(!rows.length)throw Error('Aucun déjeuner sélectionné.');
   if(!confirm(guests.map(p=>p.name).join(', ')+' · du '+label(a)+' au '+label(b)+' inclus'+(weekends.checked?'':' hors week-end')+' — Confirmer les déjeuners à la maison ?')){msg.textContent='Aucun changement.';return}
   const r=await fetch(base+prefix+'presence?on_conflict=profile_id,meal_date,meal_type',{method:'POST',headers:{apikey,Authorization:'Bearer '+auth.access_token,Prefer:'resolution=ignore-duplicates,return=representation','Content-Type':'application/json'},body:JSON.stringify(rows)});
   if(!r.ok)throw Error(String(r.status));
   const added=(await r.json()).length,first=rows[0].meal_date;
   openedDay=(new Date(first+'T12:00:00').getDay()+6)%7;
   await load(plus(first,-openedDay));
   msg.textContent+=' · '+added+' présence(s) ajoutée(s) · '+(rows.length-added)+' déjà définie(s). Ouvre un déjeuner pour le composer.';
 })).className='green';
}
const initialFoods={
 'Protéines':['Steak haché','Poulet','Poisson','Saucisses','Escalope','Œufs','Thon'],
 'Féculents':['Pâtes','Riz','Pommes noisette','Pommes de terre','Semoule','Lentilles','Gnocchis'],
 'Légumes':['Haricots verts','Petits pois','Carottes','Courgettes','Ratatouille','Salade','Tomates cerises','Concombre'],
 'Plats complets':['Lasagnes','Couscous tout prêt','Quiche aux lardons','Pizza','Raviolis à la tomate','Lentilles saucisses']
};
function composeLunch(i){
 inside=true;openedDay=i/2;title.textContent='Composer le déjeuner';
 const {meal,ex}=getMeal(i),info=describe(i,meal);
 clear(days[i/2]+' '+label(when(i))+' · '+info.who);
 el(area,'p','Prévu · '+meal.ingredients.map(a=>a.text).join(' · '));
 if(!info.lines.length)el(area,'p','Le plat restera en réserve tant qu’aucun repas familial n’est confirmé.');
 const key='somiam.foods.1.'+uid();
 let foods=JSON.parse(JSON.stringify(initialFoods));
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved)foods=saved}catch{}
 const selected=new Set(meal.ingredients.filter(a=>a.composed).map(a=>a.text));
 const summary=el(area,'div');summary.className='vsummary';
 const grid=el(area,'div');grid.className='vgrid';
 const note=el(area,'p','Les modifications de la liste d’aliments restent sur ce navigateur. Le déjeuner enregistré est synchronisé.');
 const buttons=row(area);
 const save=btn(buttons,'Enregistrer ce déjeuner',()=>run(async()=>{
   if(!selected.size)throw Error('Choisis un aliment.');
   if(ex&&!confirm('Remplacer le déjeuner personnalisé du '+label(when(i))+' ?')){msg.textContent='Déjeuner conservé.';return}
   const ingredients=Array.from(selected,text=>({text,composed:true}));
   await put('menu_exceptions','user_id,meal_date,meal_type,menu_type',[{user_id:uid(),menu_type:'familial',meal_date:when(i),meal_type:'midi',meal_name:[...selected].join(' · '),ingredients}]);
   await load(monday);
 }));save.className='green';
 btn(buttons,'Annuler',back);
 function preview(){
   summary.textContent=selected.size?[...selected].join(' · '):'Coche les aliments ou un plat complet. Les desserts sont automatiques.';
   save.disabled=!selected.size
 }
 function persist(){try{localStorage.setItem(key,JSON.stringify(foods))}catch{note.textContent='Liste temporaire · stockage local indisponible.'}}
 function render(){
   grid.replaceChildren();
   for(const [name,list] of Object.entries(foods)){
     const card=el(grid,'div');el(card,'h3',name);
     for(const food of list){
       const line=el(card,'div'),l=el(line,'label'),c=el(l,'input');c.type='checkbox';c.checked=selected.has(food);el(l,'span',food);
       c.onchange=()=>{if(c.checked)selected.add(food);else selected.delete(food);preview()};
       btn(line,'×',()=>{if(confirm('Retirer « '+food+' » de la liste sur cet appareil ?')){list.splice(list.indexOf(food),1);selected.delete(food);persist();render()}}).setAttribute('aria-label','Retirer '+food)
     }
     btn(card,'＋ Ajouter',()=>{
       const food=prompt('Ajouter dans '+name)?.trim();if(!food)return;
       const existing=Object.values(foods).flat().find(v=>norm(v)===norm(food));
       if(!existing){list.push(food);persist()}
       selected.add(existing||food);render()
     })
   }
   for(const food of selected)if(!Object.values(foods).flat().includes(food))btn(grid,food+' ×',()=>{selected.delete(food);render()});
   preview()
 }
 render()
}
 
function weeklyOverview(){
 inside=true;
 title.textContent='Vue semaine';
 clear('');

 const bar=row(area);

 btn(bar,'‹',()=>run(async()=>{
  await load(plus(monday,-7));
  weeklyOverview();
 })).disabled=monday<=debut();

 el(bar,'strong',label(monday)+' – '+label(plus(monday,6)));

 btn(bar,'›',()=>run(async()=>{
  await load(plus(monday,7));
  weeklyOverview();
 }));

 for(let j=0;j<7;j++){
  const card=el(area,'div');

  card.style.cssText='background:white;border-radius:15px;padding:12px 15px;margin:9px 0;';

  const date=new Date(plus(monday,j)+'T12:00:00');

  const heading=el(card,'h3',
   days[j]+' '+date.toLocaleDateString('fr-FR',{
    day:'numeric',
    month:'long'
   })
  );

  heading.style.cssText='color:#395939;font-size:16px;margin:0 0 8px;';

  for(const i of [j*2,j*2+1]){
   const event=invites[when(i)+'-'+slot(i)];

      const event=invites[when(i)+'-'+slot(i)];

   const diners=profiles.filter(
    p=>status(p,i)==='present'
   );

   let dishes=[];

   if(event?.plan){
    dishes=event.dishes.map(d=>d.name);
   }else if(event){
    dishes=event.lines;
   }else if(diners.length){
    dishes=getMeal(i).meal.ingredients
     .filter(a=>!a.for||diners.some(
      p=>a.for.some(n=>same(p,n))
     ))
     .map(a=>a.text);
   }

   const line=el(card,'p');
   line.style.cssText='margin:5px 0;line-height:1.5;';

   el(line,'strong',i%2?'Soir : ':'Midi : ');

   el(line,'span',
    dishes.filter(Boolean).join(' · ')||'Aucun plat prévu'
   );
  }
 }
}
function draw(){
 inside=false;title.textContent='Menu familial';clear(fetes()?(monday==='2026-12-21'?'Semaine de Noël':'Semaine du Nouvel An')+' · Les modifications de repas restent limitées à cette semaine.':'Semaine '+(offset+1)+' sur 4');
 const bar=row(area);btn(bar,'‹',()=>run(()=>load(plus(monday,-7)))).disabled=monday<=debut();
 el(bar,'strong',label(monday)+' – '+label(plus(monday,6)));btn(bar,'›',()=>run(()=>load(plus(monday,7))));
 btn(bar,'Vue semaine',()=>run(async()=>{
 await load(monday);
 weeklyOverview();
}));
btn(bar,'Présences',presence);
btn(bar,'Vacances',holidays);
 if(window.tableau)btn(bar,'Partager la semaine',()=>window.tableau.publish(Array.from({length:14},(_,i)=>{
   const meal_date=when(i),meal_type=slot(i),event=invites[meal_date+'-'+meal_type];
   const diners=profiles.filter(p=>status(p,i)==='present');
   const dishes=event?.plan?(event.count?event.dishes.filter(d=>!d.missing).map(d=>d.name):[]):
     event?event.lines:diners.length?getMeal(i).meal.ingredients.filter(a=>!a.for||diners.some(p=>a.for.some(n=>same(p,n)))).map(a=>a.text):[];
   return {meal_date,meal_type,meal_name:dishes.filter(Boolean).join(' · ')||'Aucun plat annoncé'}
 })));
 if(!profiles.some(p=>p.personal_menu))el(area,'p','Aucun profil actif avec menu personnel enregistré. Vérifie Ma famille puis Enregistrer les profils.');
 for(let j=0;j<7;j++){
 const day=el(area,'details');day.open=j===openedDay;el(day,'summary',days[j]+' · '+label(plus(monday,j))).onclick=()=>openedDay=j;
 const pair=el(day,'div');pair.className='pair';
 for(const i of [j*2,j*2+1]){
 const card=el(pair,'div');card.className='fmcard';const {meal,ex}=getMeal(i),data=describe(i,meal);
 const h=row(card);el(h,'h3',i%2?'Dîner':'Déjeuner');const reception=invites[when(i)+'-'+slot(i)];
 const k=when(i)+'-'+slot(i);
 const pick=()=>run(()=>window.repasRecettes.picker({k,area,people:profiles,rows:presences,btn,run,back,reload:()=>load(monday),show(){
   inside=true;openedDay=j;title.textContent='Mes recettes';clear(days[j]+' '+label(when(i))+' · '+(i%2?'Dîner':'Déjeuner'))
 }}));
 if(reception?.plan){
   el(card,'strong','Repas familial · '+reception.count+' à table');
   el(card,'p',reception.who||'Vérifie les présences.');
   const personal=profiles.filter(p=>p.personal_menu&&!reception.ids.includes(p.id)&&status(p,i)==='menu_personnel');
   if(personal.length)el(card,'p','Menu personnel · '+personal.map(p=>p.name).join(', '));
   for(const x of reception.dishes){
     if(!reception.count||x.missing)el(card,'p',x.name);
     window.repasRecettes.recipeInfo(card,x,reception.count)
   }
   btn(card,'Mes recettes',pick);
   btn(card,'Rétablir le repas précédent',()=>{
     if(confirm('Retrouver le menu et les présences sans ce choix de recette ?'))run(async()=>{
       await window.repasRecettes.remove(k,reception.plan);openedDay=j;await load(monday)
     })
   });
   continue
 }
 if(reception){
   el(card,'strong','Je reçois · '+reception.count+' à table');
   el(card,'p',reception.who);
   const ul=el(card,'ul');reception.lines.forEach(t=>el(ul,'li',t));
   el(card,'small','Modifiable dans Je reçois');continue
 }
 btn(h,data.lines.length?'✎ Modifier':'Voir le plat prévu',()=>editMeal(i));
 el(card,'b',data.who);
 for(const person of profiles){
 if(person.personal_menu && specific(person,i)?.status==='present'){
 el(card,'p',person.name+' · Repas familial choisi pour cette date.');
 btn(card,'Reprendre mon menu personnel',()=>{
 if(!confirm('Revenir au menu personnel pour ce repas uniquement ?'))return;
 openedDay=j;run(async()=>{
 await put('presence','profile_id,meal_date,meal_type',[{user_id:uid(),profile_id:person.id,meal_date:when(i),meal_type:slot(i),status:'menu_personnel'}]);
 await load(monday);
 });
 });
 }
 }
 if(data.note)el(card,'p',data.note);if(data.pending)el(card,'p',data.pending);
 if(data.lines.length){const ul=el(card,'ul');data.lines.forEach(s=>el(ul,'li',s));}
 btn(card,'Mes recettes',pick);
 if(i%2===0)btn(card,'Composer le déjeuner',()=>composeLunch(i));
 if(ex)btn(card,'Rétablir le repas type',()=>{if(confirm('Rétablir le repas habituel ?'))run(async()=>{
 await request(prefix+'menu_exceptions?id=eq.'+ex.id+'&user_id=eq.'+uid()+'&menu_type=eq.familial','DELETE');openedDay=j;await load(monday)
 })})
 }
 }
}
})();
