'use strict';
window.receptions=(()=>{
 const e=element,uid=()=>auth.user.id,api='/rest/v1/somiam_receptions', path='/rest/v1/somiam_';
 const day=d=>new Date(d+'T12:00:00'),iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const next=d=>{let t=day(d);t.setDate(t.getDate()+1);return iso(t)};
 const label=k=>day(k.slice(0,10)).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',year:'numeric'})+' · '+(k.endsWith('midi')?'Déjeuner':'Dîner');
 const dishes=m=>[m.entree,m.plat,m.side,m.dessert].filter(Boolean).map(t=>t.charAt(0).toUpperCase()+t.slice(1));
 function members(ps,rows,k,m){
   const date=k.slice(0,10),slot=k.slice(11),n=day(date).getDay()||7;
   return ps.map(p=>{
     const status=rows.find(r=>r.profile_id===p.id&&r.meal_date===date&&r.meal_type===slot)?.status||p.usual_presence?.[n+'_'+slot]||'variable';
     const auto=['present','menu_personnel'].includes(status);
     return {...p,status,auto,yes:m.manual[p.id]??auto}
   })
 }
 function calculate(ps,rows,k,m){
   const family=members(ps,rows,k,m).filter(p=>p.yes);
   const count=family.length+Object.values(m.guests).reduce((a,b)=>a+b,0);
   return {family,count,personal:family.some(p=>p.personal_menu)}
 }
 let db,version,ps,rows,draft,locked=false,changed=false;
 const dlg=e(document.body,'dialog');dlg.id='invitations';
 const top=e(dlg,'header'),title=e(top,'h2'),notice=e(dlg,'p'),body=e(dlg,'div');
 notice.setAttribute('role','status');
 e(document.head,'style',`
 #invitations{width:min(94vw,870px);max-height:92dvh;background:#fffbf3;color:#193926;padding:clamp(12px,3vw,26px);border:0;border-radius:22px;overflow-wrap:anywhere}
 #invitations h2,#invitations h3{margin:6px 0}
 #invitations p{margin:9px 0}
 #invitations .line{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:10px 0}
 #invitations .boxes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:10px}
 #invitations .panel{background:white;border-radius:16px;padding:14px;margin:10px 0}
 #invitations .midi{background:#e6eed7}#invitations .soir{background:#fce5dc}
 #invitations label{display:block;min-width:0;margin:6px 0;font-size:16px}
 #invitations input{display:block;min-width:0;width:100%;margin-top:5px;border:1px solid #d5dacb;background:#fffcf6;font-size:16px}
 #invitations .tick{display:flex;align-items:center;gap:7px;cursor:pointer}
 #invitations input[type=checkbox]{width:21px;height:21px;accent-color:#305737;margin:0;flex:none}
 #invitations button{font-size:15px;background:#fff;border:1px solid #d5dacb}
 #invitations button.primary,#familyMeals .fmrow button.green{background:#284f36;color:white}
 #invitations small{color:#42593d}#invitations summary{cursor:pointer;font-weight:650;padding:9px 0}
 #invitations [role=status]{color:#863c29}
 `);
 function block(p,c='panel'){const b=e(p,'div');b.className=c;return b}
 function button(p,t,f,green=false){const b=e(p,'button',t);b.onclick=f;if(green)b.className='primary';return b}
 function field(p,t,v,f,type='text'){
   const i=e(e(p,'label',t),'input');i.type=type;i.value=v??'';
   i.oninput=()=>{changed=true;f(i.value)};return i
 }
 function tick(p,t,on,f){
   const l=e(p,'label');l.className='tick';const i=e(l,'input');i.type='checkbox';i.checked=on;e(l,'span',t);
   i.onchange=()=>{changed=true;f(i.checked)};return i
 }
 let goBack=null;
 function show(t,back=null){goBack=back;nav.textContent=back?"Retour":"Fermer";title.textContent=t;body.replaceChildren();notice.textContent='';dlg.scrollTop=0}
 function warn(t){notice.textContent=t;dlg.scrollTop=0}
 function leave(){if(locked)return;if(goBack)return goBack();if((!changed||confirm('Quitter sans enregistrer les modifications en cours ?')))dlg.close()}
 const nav=button(top,'Fermer',leave);dlg.oncancel=x=>{x.preventDefault();leave()};
 async function run(fn){
   if(locked)return;locked=true;body.inert=true;notice.textContent='Chargement…';
   try{await fn();if(notice.textContent==='Chargement…')notice.textContent=''}
   catch(err){warn('Opération non confirmée. '+err.message)}
   finally{locked=false;body.inert=false}
 }
 async function read(){
   const [r]=await request(api+'?user_id=eq.'+uid());
   return {db:r?.content||{groups:[],events:[]},version:r?.revision}
 }
 async function save(nextDb,expected=version){
   const revision=crypto.randomUUID();
   const url=api+(expected?'?user_id=eq.'+uid()+'&revision=eq.'+expected:'');
   const res=await fetch(base+url,{method:expected?'PATCH':'POST',headers:{apikey,Authorization:'Bearer '+auth.access_token,Prefer:'return=representation','Content-Type':'application/json'},body:JSON.stringify({user_id:uid(),revision,content:nextDb})});
   if(!res.ok&&res.status!==409)throw Error('Enregistrement impossible ('+res.status+').');
   if(!res.ok||!(await res.json()).length)throw Error('Les données ont changé. Ferme et rouvre la rubrique avant de recommencer.');
   db=nextDb;version=revision;return revision
 }
 const profiles=()=>request(path+'profiles?user_id=eq.'+uid()+'&active=eq.true&order=display_order.asc');
 const presence=(a,b)=>request(path+'presence?user_id=eq.'+uid()+'&meal_date=gte.'+a+'&meal_date=lte.'+b);
 const groupName=id=>db.groups.find(g=>g.id===id)?.name||'Groupe';
 function edit(event){
   const today=iso(new Date());
   draft=event?structuredClone(event):{id:crypto.randomUUID(),a:today,b:today,ids:[],meals:{}};
   changed=false;form()
 }
 $('receive').onclick=()=>{
   dlg.showModal();show('Je reçois');changed=false;
   run(async()=>{({db,version}=await read());edit()})
 };
 function history(p,g){
   const past=db.events.flatMap(v=>Object.entries(v.meals).filter(([k,m])=>m.guests[g.id]>0&&k.slice(0,10)<iso(new Date())).map(([k,m])=>[k,dishes(m).join(' · ')])).sort((a,b)=>b[0].localeCompare(a[0]));
   if(g.past)e(p,'p',g.past);
   for(const [k,d] of past)e(p,'p',label(k)+' — '+d);
   if(!past.length&&!g.past)e(p,'small','Aucun repas passé.')
 }
 function preferences(p,g){
   for(const [key,t] of [['likes','Aiment'],['avoid','À éviter'],['allergy','Allergies et intolérances'],['notes','Remarques']])if(g[key])e(p,key==='allergy'?'strong':'p',t+' · '+g[key]);
   const h=e(p,'details');e(h,'summary','Plats déjà servis');history(h,g)
 }
 function groups(){
   show('Mes invités',form);
   for(const g of db.groups){
     const c=block(body);button(c,g.name+' · '+g.n,()=>groupEdit(g));preferences(c,g)
   }
   button(body,'＋ Ajouter un groupe',()=>groupEdit(),true)
 }
 function groupEdit(old){
   show(old?'Modifier le groupe':'Nouveau groupe',()=>discard(form));
   const g=old?{...old}:{id:crypto.randomUUID(),n:2},before=changed,initial=JSON.stringify(g);
   function discard(dest){if(initial!==JSON.stringify(g)&&!confirm('Quitter la fiche sans enregistrer le groupe ?'))return;changed=before;dest()}
   const box=block(body);
   field(box,'Nom du groupe',g.name,v=>g.name=v.trim());
   field(box,'Nombre habituel de personnes',g.n,v=>g.n=Number(v),'number').min=1;
   for(const [key,t] of [['likes','Aiment particulièrement'],['avoid','N’aiment pas'],['allergy','Allergies et intolérances'],['notes','Remarques'],['past','Anciens repas · dates et plats']])field(box,t,g[key],v=>g[key]=v.trim());
   button(body,'Enregistrer le groupe',()=>run(async()=>{
     if(!g.name||!Number.isSafeInteger(g.n)||g.n<1)return warn('Indique un nom et un nombre entier positif.');
     if(db.groups.some(x=>x.id!==g.id&&x.name.toLowerCase()===g.name.toLowerCase()))return warn('Ce nom existe déjà.');
     await save({...db,groups:old?db.groups.map(x=>x.id===g.id?g:x):[...db.groups,g]});
     changed=before;form()
   }),true);button(body,'Annuler',()=>discard(groups))
 }
 function form(){
   show('Je reçois');
   const dates=block(body,'boxes');
   const a=field(dates,'Arrivée',draft.a,v=>draft.a=v,'date'),b=field(dates,'Départ',draft.b,v=>draft.b=v,'date');
   const line=block(body,'line');e(line,'h3','Invités');button(line,'Gérer mes invités',groups);
   if(!db.groups.length)button(body,'＋ Créer mon premier groupe',()=>groupEdit(),true);
   const choices=block(body,'boxes');
   for(const g of db.groups)tick(choices,g.name+' · '+g.n,draft.ids.includes(g.id),on=>{
     draft.ids=on?[...draft.ids,g.id]:draft.ids.filter(id=>id!==g.id)
   });
   e(body,'h3','Repas concernés');
   const meals=block(body);
   function refresh(){
     meals.replaceChildren();
     if(!draft.a||!draft.b||draft.b<draft.a)return e(meals,'p','Vérifie les dates.');
     if((day(draft.b)-day(draft.a))>366*86400000)return e(meals,'p','Vérifie la durée du séjour.');
     for(let d=draft.a;d;d=d===draft.b?'':next(d)){
       const r=block(meals,'line');e(r,'strong',label(d+'-midi').split(' · ')[0]);
       for(const s of ['midi','soir']){
         const k=d+'-'+s;
         tick(r,s==='midi'?'Déjeuner':'Dîner',!!draft.meals[k],on=>{
           if(on)draft.meals[k]={manual:{},guests:{}};
           else delete draft.meals[k]
         })
       }
     }
   }
   a.onchange=()=>{if(draft.a>draft.b)b.value=draft.b=draft.a;refresh()};b.onchange=refresh;refresh();
   button(body,'Choisir mes repas',()=>run(async()=>{
     const keys=Object.keys(draft.meals).filter(k=>k.slice(0,10)>=draft.a&&k.slice(0,10)<=draft.b);
     if(!draft.ids.length||!draft.a||!draft.b||!keys.length)return warn('Choisis tes dates, au moins un groupe et un repas.');
     for(const k of keys)if(db.events.some(v=>v.id!==draft.id&&v.meals[k]))return warn(label(k)+' est déjà prévu. Ouvre l’invitation existante.');
     [ps,rows]=await Promise.all([profiles(),presence(draft.a,draft.b)]);
     compose(keys.sort())
   }),true);
   if(db.events.length)e(body,'h3','Mes invitations');
   for(const v of [...db.events].sort((a,b)=>b.a.localeCompare(a.a))){
     const c=block(body);e(c,'strong',v.ids.map(groupName).join(' · '));
     for(const [k,m] of Object.entries(v.meals))e(c,'p',label(k)+' — '+dishes(m).join(' · '));
     const bar=block(c,'line');
     button(bar,'Modifier',()=>{if(!changed||confirm('Quitter la saisie en cours ?'))edit(v)});
     button(bar,'Annuler l’invitation',()=>run(async()=>{
       if(!confirm('Supprimer cette invitation et rétablir les menus précédents ?'))return;
       await save({...db,events:db.events.filter(x=>x.id!==v.id)});
       if(draft.id===v.id)edit();else form()
     }))
   }
 }
 function compose(keys){
   show('Mes repas',form);
   for(const id of draft.ids){
     const g=db.groups.find(x=>x.id===id),c=block(body);e(c,'strong',g.name);preferences(c,g)
   }
   for(const k of keys){
     const m=draft.meals[k],c=block(body,'panel '+k.slice(11));e(c,'h3',label(k));
     m.guests=Object.fromEntries(draft.ids.map(id=>[id,m.guests[id]??db.groups.find(g=>g.id===id).n]));
     const total=e(c,'strong'),update=()=>{total.textContent=calculate(ps,rows,k,m).count+' à table';c.querySelectorAll('input').forEach(x=>x.refreshRecipe?.())};
     const counts=block(c,'boxes');
     for(const id of draft.ids)field(counts,groupName(id),m.guests[id],v=>{m.guests[id]=Number(v);update()},'number').min=0;
     e(c,'small','Mets 0 si le groupe est absent à ce repas.');
     e(c,'h3','Famille');const family=block(c,'line');
     for(const p of members(ps,rows,k,m)){
       tick(family,p.name+(p.status==='variable'&&m.manual[p.id]===undefined?' · à préciser':''),p.yes,on=>{
         if(on===p.auto)delete m.manual[p.id];else m.manual[p.id]=on;
         update()
       })
     }
     update();
     const fields=block(c,'boxes');
     for(const [key,t] of [['plat','Plat'],['side','Accompagnement (facultatif)'],['entree','Entrée (facultative)'],['dessert','Dessert ou fruits (facultatif)']]){
       const entry=field(fields,t,m[key],v=>m[key]=v.trim());
       window.livre.selector(entry.parentNode,db,m,key,entry,k,()=>changed=true,()=>calculate(ps,rows,k,m).count)
     }
   }
   button(body,'Enregistrer l’invitation',()=>run(async()=>{
     for(const k of keys){
       const m=draft.meals[k],nums=Object.values(m.guests);
       if(!m.plat||!nums.some(n=>n>0)||nums.some(n=>!Number.isSafeInteger(n)||n<0))return warn(label(k)+' · Prévois un plat et au moins un invité. Vérifie les nombres.');
     }
     const v={...draft,meals:Object.fromEntries(keys.map(k=>[k,draft.meals[k]]))};
     await save({...db,events:[...db.events.filter(x=>x.id!==v.id),v]});
     edit();notice.textContent='Invitation enregistrée · '+v.ids.map(groupName).join(', ');
   }),true)
 }
 async function week(a,b,snapshot){
   const {db:data}=snapshot||await read(),result={};
   const events=data.events.filter(x=>x.a<=b&&x.b>=a);
   if(!events.length)return result;
   const [people,dates]=snapshot?[snapshot.people,snapshot.rows]:await Promise.all([profiles(),presence(a,b)]);
   for(const v of events)for(const [k,m] of Object.entries(v.meals)){
     if(k.slice(0,10)<a||k.slice(0,10)>b)continue;
     const info=calculate(people,dates,k,m);
     const names=[...info.family.map(p=>p.name),...data.groups.filter(g=>m.guests[g.id]>0).map(g=>g.name+' ('+m.guests[g.id]+')')];
     result[k]={...info,who:names.join(', '),lines:dishes(m)}
   }
   return result
 }
 return {week,read,writeBook:(next,token)=>save(next,token||null)}
})();
