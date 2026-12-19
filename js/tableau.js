'use strict';
(()=>{
const el=element,uid=()=>auth.user.id,root='/rest/v1/somiam_',board='family_board',presence='presence_requests',shared='shared_menus';
const day=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const plus=(s,n)=>{let d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return day(d)};
const label=s=>new Date(s+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
const get=(table,id,query)=>request(root+table+'?owner_id=eq.'+id+'&'+query);
const recent=()=>'order=created_at.desc&or=(processed.eq.false,shopping_date.gte.'+day()+',and(refused.eq.true,created_at.gte.'+plus(day(),-7)+'))';
async function write(table,body,filter='',merge=false){
 const r=await fetch(base+root+table+filter,{method:filter&&!merge?'PATCH':'POST',headers:{apikey,Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json',Prefer:(merge?'resolution=merge-duplicates,':'')+'return=representation'},body:JSON.stringify(body),redirect:'error'});
 if(!r.ok)throw Error(r.status===409?'Cette demande existe déjà.':'Action non confirmée. Actualise le tableau pour vérifier.');
 const rows=await r.json();
 if(rows.length!==(Array.isArray(body)?body.length:1))throw Error('Le tableau a changé. Actualise-le.');
}
const patch=(t,r,b)=>write(t,b,'?owner_id=eq.'+uid()+'&id=eq.'+r.id+'&'+(t===board?'processed=eq.false':'decision=eq.pending'));
 async function deleteProcessed(t,r){
 const filter='?owner_id=eq.'+uid()+'&id=eq.'+r.id+'&'+
 (t===board?'processed=eq.true':'decision=in.(accepted,refused)');
 const response=await fetch(base+root+t+filter,{
  method:'DELETE',
  headers:{
   apikey,
   Authorization:'Bearer '+auth.access_token,
   Prefer:'return=representation'
  },
  redirect:'error'
 });
 if(!response.ok)throw Error('Suppression impossible.');
 const rows=await response.json();
 if(rows.length!==1)throw Error('Demande non supprimée. Actualise le tableau.');
}
const person=el(document.body,'div');person.id='memberBoard';person.hidden=true;
const box=(p,c='')=>{let b=el(p,'div');b.className=c;return b};
const btn=(p,t,f,c='')=>{const b=el(p,'button',t);b.type='button';b.onclick=f;b.className=c;return b};
function field(p,t,type){let l=el(p,'label',t),i=el(l,'input');i.type=type;return i}
function select(p,t,opts){let l=el(p,'label',t),s=el(l,'select');for(const [v,k] of opts)el(s,'option',k).value=v;return s}
function popup(t,onclose){
 const d=el(document.body,'dialog');d.className='tb';const h=box(d,'tbline');el(h,'h2',t);btn(h,'Retour',()=>d.close());
 d.onclose=()=>{d.remove();onclose?.()};d.showModal();return d
}
function action(p,t,fn,c='green'){
 const b=btn(p,t,async()=>{
  if(b.disabled)return;
  b.disabled=true;err.textContent='';
  try{await fn()}catch(e){err.textContent=e.message||'Réessaie dans un instant.'}finally{b.disabled=false}
 },c);
 const err=el(p,'small');err.setAttribute('role','alert');return b
}
el(document.head,'style',`
#board{cursor:pointer}#boardCount:not(:empty){display:inline-block;background:#993e35;color:white;border-radius:22px;padding:2px 9px}
.tb{width:min(94vw,730px);margin:auto;line-height:1.45;overflow-wrap:anywhere}
dialog.tb{max-height:92dvh;padding:20px}
.tb .tbline{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.tb h2,.tb h3,.tb p{margin:6px 0 10px}
.tb .block,.tb .entry{border-radius:18px;background:white;padding:15px;margin:12px 0}
.tb .sage{background:#e5eed6}.tb .peach{background:#fce5dc}
.tb .entry{border:1px solid #e6e5d8;margin:9px 0;padding:12px}
.tb label{display:block;margin:7px 0;flex:1;min-width:130px}
.tb input,.tb select{display:block;font:inherit;width:100%;border:1px solid #b9c9b3;border-radius:12px;padding:10px;background:white;color:inherit}
.tb button{font-size:16px;padding:10px 14px;border:1px solid #d5dece}
.tb button:disabled{opacity:.6}.tb small:empty{display:none}.tb [role=alert]{color:#8e3424;display:block}
.tb .pill{font-size:15px;background:#edf2df;padding:5px 10px;border-radius:18px}
.tb summary{cursor:pointer;padding:9px 0;font-weight:650}
#memberBoard{padding:10px 0 35px}#memberBoard img{width:128px}
`);
function item(p,r,people){
 const card=box(p,'entry'),line=box(card,'tbline');
 let a=people?.find(x=>x.member_id===(r.member_id||r.author_id));
 if(!people&&r.product_name){try{a=JSON.parse(r.notes)}catch{}}
 const who=el(line,'strong'),dot=el(who,'span','● ');
 dot.style.color=/^#[0-9a-f]{6}$/i.test(a?.color)?a.color:'#769563';
 el(who,'span',typeof a?.name==='string'?a.name:'Famille');
 const state=r.product_name?(!r.processed?'En attente':r.refused?'Non retenu':'Pris en compte · '+label(r.shopping_date)):({pending:'En attente',accepted:'Acceptée',refused:'Refusée'})[r.decision];
 el(line,'span',state).className='pill';
 el(card,'div',r.product_name?(r.product_name+(r.quantity>1?' × '+r.quantity:'')):label(r.meal_date)+' · '+r.meal_type+' · '+(r.requested_status==='present'?'À la maison':'Absent(e)'));
 return card
}
let revision=0;
function count(n){$('boardCount').textContent=n?String(n):''}
async function badge(){
 const v=++revision;
 try{
 const [a,b]=await Promise.all([get(board,uid(),'select=id&processed=eq.false'),get(presence,uid(),'select=id&decision=eq.pending')]);
 if(v===revision)count(a.length+b.length)
 }catch{if(v===revision)$('boardCount').textContent='?'}
}
async function done(r,date){await patch(board,r,{processed:true,shopping_date:date,refused:false});badge()}
function open(date,after){
 const d=popup('Tableau familial',after),area=box(d);
 const top=box(d,'tbline');btn(top,'Actualiser',()=>refresh());
 const trip=field(top,'Courses du','date');trip.value=date||plus(day(),((Number(profile.shopping_day||1)-new Date().getDay()+7)%7));
 d.insertBefore(top,area);
 let turn=0;
 async function refresh(){
  const v=++turn;area.replaceChildren();el(area,'p','Chargement…');
  try{
   const [people,products,requests,cats]=await Promise.all([get('family_members',uid(),'active=eq.true'),get(board,uid(),recent()),get(presence,uid(),'order=created_at.desc&or=(decision.eq.pending,meal_date.gte.'+day()+')'),request(root+'categories?user_id=eq.'+uid()+'&order=display_order.asc')]);
   if(v!==turn||!d.open)return;
   area.replaceChildren();++revision;
   const pending=products.filter(r=>!r.processed),changes=requests.filter(r=>r.decision==='pending');
   count(pending.length+changes.length);
   el(area,'p',people.length?'Comptes reliés · '+people.map(m=>m.name).join(', '):'Aucun compte familial relié pour le moment.');
   const cart=box(area,'block sage');el(cart,'h3','Courses à valider · '+pending.length);
   if(!pending.length)el(cart,'div','Aucune demande en attente.');
   for(const r of pending){
    const c=item(cart,r,people);
    const aisle=select(c,'Rayon pour un nouvel article',cats.map(x=>[x.id,x.name]));
    const suggested=/shamp|savon|douche|dentif|déodo|brosse|coton|rasoir/i.test(r.product_name)?'DPH':/lessive|éponge|vaisselle/i.test(r.product_name)?'Ménage':'Divers';
    aisle.value=(cats.find(x=>x.name===suggested)||cats[0])?.id||'';
    const bar=box(c,'tbline');
    action(bar,'Ajouter à ma liste',async()=>{
      if(!trip.value)throw Error('Choisis la date des courses.');
      await window.ajoutFamilial(trip.value,r,aisle.value,refresh)
    });
    action(bar,'Refuser',async()=>{if(confirm('Refuser cette demande ?')){await patch(board,r,{processed:true,refused:true});await refresh()}},'');
   }
   const pres=box(area,'block peach');el(pres,'h3','Présences à valider · '+changes.length);
   if(!changes.length)el(pres,'div','Aucun changement demandé.');
   for(const r of changes){
    const c=item(pres,r,people),bar=box(c,'tbline');
    for(const ok of [true,false])action(bar,ok?'Accepter':'Refuser',async()=>{
     if(!confirm(ok?'Mettre à jour la présence pour ce repas uniquement ?':'Refuser sans modifier le planning ?'))return;
     await patch(presence,r,{decision:ok?'accepted':'refused'});await refresh();
     if(ok)el(area,'p','Présence validée. Si les plats changent, partage à nouveau la semaine.')
    },ok?'green':'')
   }
   const history=el(area,'details');el(history,'summary','Demandes traitées');
  for(const r of [...products.filter(x=>x.processed),...requests.filter(x=>x.decision!=='pending')]){
 const c=item(history,r,people);
 const bar=box(c,'tbline');
 bar.style.justifyContent='flex-end';
 action(bar,'🗑️ Supprimer',async()=>{
  if(!confirm('Supprimer définitivement cette demande de l’historique ?'))return;
  await deleteProcessed(r.product_name?board:presence,r);
  c.remove();
 },'');
}
  }catch{if(v===turn){area.replaceChildren();el(area,'p','Lecture impossible. Actualise le tableau dans un instant.')}}
 }
 return refresh()
}
function menus(p,rows){
 const b=box(p,'block');el(b,'h2','Au menu');
 const dates=[...new Set(rows.map(r=>r.meal_date))].sort();
 if(!dates.length){el(b,'p','Aucun menu partagé pour le moment.');return}
 let i=dates.findIndex(t=>t>=day());if(i<0)i=0;
 const a=box(b);
 function show(){
  a.replaceChildren();const t=dates[i],bar=box(a,'tbline');
  btn(bar,'‹',()=>{i--;show()}).disabled=!i;el(bar,'strong',label(t));btn(bar,'›',()=>{i++;show()}).disabled=i===dates.length-1;
  function showDay(node,date){for(const r of rows.filter(x=>x.meal_date===date)){el(node,'b',r.meal_type==='midi'?'Midi':'Soir');el(node,'p',r.meal_name)}}
  showDay(a,t);
  const w=el(a,'details');el(w,'summary','Voir la semaine');const start=plus(t,-((new Date(t+'T12:00:00').getDay()+6)%7));
  for(const date of dates.filter(v=>v>=start&&v<=plus(start,6))){el(w,'h3',label(date));showDay(w,date)}
 }
 show()
}
async function enter(){
 $('home').hidden=true;$('login').hidden=true;person.hidden=false;person.className='tb';person.replaceChildren();
 const h=box(person,'tbline');el(h,'img').src='images/logo.png';btn(h,'Me déconnecter',()=>$('exit').click());
 const body=box(person);el(body,'p','Ouverture du tableau…');
 try{
  const members=await request(root+'family_members?member_id=eq.'+uid()+'&active=eq.true');
  if(members.length!==1){body.replaceChildren();el(body,'p','Compte à relier au tableau familial.');btn(body,'Actualiser',enter);return}
  const m=members[0],id=m.owner_id;
  const [products,requests,meals]=await Promise.all([get(board,id,recent()),get(presence,id,'member_id=eq.'+uid()+'&meal_date=gte.'+day()+'&order=meal_date.asc'),get(shared,id,'select=meal_date,meal_type,meal_name&meal_date=gte.'+plus(day(),-6)+'&order=meal_date.asc,meal_type.asc')]);
  body.replaceChildren();const head=box(body,'tbline');el(head,'h1','Bonjour '+m.name+' ♡');btn(head,'Actualiser',enter);
  const cart=box(body,'block sage');el(cart,'h2','Il manque…');
  const bar=box(cart,'tbline'),input=field(bar,'Produit','text');input.placeholder='Shampoing, sucre, cahier…';input.maxLength=100;
  const add=action(bar,'＋ Ajouter',async()=>{
   const name=input.value.trim();if(!name)throw Error('Indique un produit.');
   if(products.some(r=>!r.processed&&r.author_id===uid()&&r.product_name.toLowerCase()===name.toLowerCase()))throw Error('Déjà demandé.');
   await write(board,{owner_id:id,product_name:name,quantity:1,notes:JSON.stringify({name:m.name,color:m.color})});await enter()
  });
  input.onkeydown=e=>{if(e.key==='Enter')add.click()};
  el(cart,'small','Les demandes de courses sont visibles par toute la famille reliée.');
  for(const r of products){
 const card=item(cart,r);

 if(!r.processed&&r.author_id===uid()){

  const buttons=box(card,'tbline');
  buttons.style.justifyContent='flex-end';

  action(buttons,'✏️ Modifier',async()=>{
   const value=prompt('Modifier le produit',r.product_name);

   if(value===null)return;

   const name=value.trim();

   if(!name||name.length>100)
    throw Error('Indique un nom de produit valide.');

   if(name===r.product_name)return;

   if(products.some(x=>
    x.id!==r.id&&!x.processed&&
    x.author_id===uid()&&
    x.product_name.toLowerCase()===name.toLowerCase()
   ))throw Error('Ce produit est déjà demandé.');

   const response=await fetch(
    base+'/rest/v1/rpc/somiam_modifier_produit',
    {
     method:'POST',
     headers:{
      apikey,
      Authorization:'Bearer '+auth.access_token,
      'Content-Type':'application/json'
     },
     body:JSON.stringify({
      p_id:String(r.id),
      p_name:name
     })
    }
   );

   if(!response.ok||await response.json()!==true)
    throw Error('Modification impossible. Actualise le tableau.');

   await enter();
  },'');

  action(buttons,'🗑️ Supprimer',async()=>{

   if(!confirm('Supprimer cette demande de produit ?'))return;

   const filter='?owner_id=eq.'+encodeURIComponent(id)+
    '&id=eq.'+encodeURIComponent(r.id)+
    '&author_id=eq.'+encodeURIComponent(uid())+
    '&processed=eq.false';

   const response=await fetch(base+root+board+filter,{
    method:'DELETE',
    headers:{
     apikey,
     Authorization:'Bearer '+auth.access_token,
     Prefer:'return=representation'
    }
   });

   if(!response.ok)
    throw Error('Suppression impossible.');

   const rows=await response.json();

   if(rows.length!==1)
    throw Error('Demande non supprimée. Actualise le tableau.');

   await enter();
  },'');

 }
}
  menus(body,meals);
  const panel=box(body,'block peach');el(panel,'h2','Mes présences');
  el(panel,'p','Le planning change après validation uniquement.');
  for(const r of requests)item(panel,r,[m]);
  if(!m.profile_id){el(panel,'p','Profil à relier pour demander un changement.');return}
  const form=el(panel,'details');el(form,'summary','Demander un changement');
  const date=field(form,'Date','date');date.min=date.value=day();
  const meal=select(form,'Repas',[['midi','Déjeuner'],['soir','Dîner']]);
  const status=select(form,'Je serai…',[['present','À la maison'],['absent','Absent(e)']]);
  action(form,'Envoyer ma demande',async()=>{
   if(!date.value||date.value<day())throw Error('Vérifie la date.');
   await write(presence,{owner_id:id,profile_id:m.profile_id,meal_date:date.value,meal_type:meal.value,requested_status:status.value});await enter()
  })
 }catch{body.replaceChildren();el(body,'p','Tableau indisponible pour le moment.');btn(body,'Réessayer',enter)}
}
function publish(rows){
 const d=popup('Partager la semaine');
 el(d,'p','Seuls les plats ci-dessous seront visibles par les membres reliés. Vérifie les libellés avant de partager. Après une modification, partage à nouveau la semaine.');
 for(const r of rows){el(d,'b',label(r.meal_date)+' · '+r.meal_type);el(d,'p',r.meal_name)}
 const save=action(d,'Partager ces plats',async()=>{
  const existing=await get(shared,uid(),'select=id,meal_date,meal_type&meal_date=gte.'+rows[0].meal_date+'&meal_date=lte.'+rows[13].meal_date);
  const data=rows.map(r=>({...r,owner_id:uid(),id:existing.find(x=>x.meal_date===r.meal_date&&x.meal_type===r.meal_type)?.id||crypto.randomUUID()}));
  await write(shared,data,'?on_conflict=id',true);save.hidden=true;el(d,'strong','Semaine partagée.')
 })
}
$('board').onclick=()=>open();
window.tableau={enter,open,badge,done,publish};
})();
