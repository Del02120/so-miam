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
function back(){if(loading)return;if(inside){inside=false;draw()}else dlg.close()}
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
@media(max-width:670px){#familyMeals .pair{grid-template-columns:1fr}#familyMeals{padding:10px}}
`);
const iso=t=>[t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-');
function plus(d,n){let t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return iso(t)}
const label=d=>d.split('-').reverse().join('/');
const slot=i=>i%2?'soir':'midi',when=i=>plus(monday,Math.floor(i/2));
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
function openFamily(showPresence){
 if(!dlg.open)dlg.showModal();inside=false;title.textContent='Menu familial · V4';area.replaceChildren();
 run(async()=>{
 const found=await cycles();if(!found.length)return importer();
 if(found.length!==1||found[0].weeks_count!==4)throw Error('Cycle à vérifier.');
 cycle=found[0];
 const now=new Date(),date=plus(iso(now),1-now.getDay());
 const start=date<cycle.start_date?cycle.start_date:date;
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
async function load(target){
 const n=week(target,cycle.start_date),range='meal_date=gte.'+target+'&meal_date=lte.'+plus(target,6);
 const [p,t,e,a]=await Promise.all([read('profiles','active=eq.true&order=display_order.asc'),read('menu_templates','cycle_id=eq.'+cycle.id+'&week_number=eq.'+(n+1)),read('menu_exceptions','menu_type=eq.familial&'+range),read('presence',range)]);
 if(t.length!==14)throw Error('Semaine incomplète.');
 rules=JSON.parse(t.find(v=>v.notes)?.notes||'{}');
 profiles=p;templates=t;overrides=e;presences=a;monday=target;offset=n;draw()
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
 inside=true;clear('Du '+label(monday)+' au '+label(plus(monday,6))+' · Chaque choix est enregistré pour ce repas uniquement.');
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
 btn(area,'Retour au menu',back);
}
function getMeal(i){
 const type=templates.find(t=>t.day_number===1+Math.floor(i/2)&&t.meal_type===slot(i));
 const ex=overrides.find(e=>match(e,i));return {type,ex,meal:ex||type}
}
function editMeal(i){
 inside=true;openedDay=Math.floor(i/2);clear(label(when(i))+' · '+slot(i)+' · Un aliment par ligne. Les desserts sont ajoutés à part.');
 const {type,meal}=getMeal(i),mode=el(area,'select'),input=el(area,'textarea');
 mode.add(new Option('Cette semaine','once'));mode.add(new Option('Semaine type','all'));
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
function draw(){
 inside=false;title.textContent='Menu familial · V4';clear('Semaine '+(offset+1)+' sur 4');
 const bar=row(area);btn(bar,'‹',()=>run(()=>load(plus(monday,-7)))).disabled=monday<=cycle.start_date;
 el(bar,'strong',label(monday)+' – '+label(plus(monday,6)));btn(bar,'›',()=>run(()=>load(plus(monday,7))));
 btn(bar,'Présences',presence);
 if(!profiles.some(p=>p.personal_menu))el(area,'p','Aucun profil actif avec menu personnel enregistré. Vérifie Ma famille puis Enregistrer les profils.');
 for(let j=0;j<7;j++){
 const day=el(area,'details');day.open=j===openedDay;el(day,'summary',days[j]+' · '+label(plus(monday,j))).onclick=()=>openedDay=j;
 const pair=el(day,'div');pair.className='pair';
 for(const i of [j*2,j*2+1]){
 const card=el(pair,'div');card.className='fmcard';const {meal,ex}=getMeal(i),data=describe(i,meal);
 const h=row(card);el(h,'h3',i%2?'Dîner':'Déjeuner');btn(h,data.lines.length?'✎ Modifier':'Voir le plat prévu',()=>editMeal(i));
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
 if(ex)btn(card,'Rétablir le repas type',()=>{if(confirm('Rétablir le repas habituel ?'))run(async()=>{
 await request(prefix+'menu_exceptions?id=eq.'+ex.id+'&user_id=eq.'+uid()+'&menu_type=eq.familial','DELETE');openedDay=j;await load(monday)
 })})
 }
 }
}
})();
