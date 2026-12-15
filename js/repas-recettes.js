'use strict';
(()=>{
 const api=window.receptions,original=api.week,el=element;
 function attendance(p,rows,k){
   const date=k.slice(0,10),slot=k.slice(11),day=new Date(date+'T12:00:00').getDay()||7;
   const ex=rows.find(x=>x.profile_id===p.id&&x.meal_date===date&&x.meal_type===slot);
   if(ex)return ex.status;
   const state=p.usual_presence?.[day+'_'+slot]||'variable';
   return p.personal_menu&&state==='present'?'menu_personnel':state
 }
 function family(people,rows,k,manual){
   return people.filter(p=>manual[p.id]??(attendance(p,rows,k)==='present'))
 }
 function resolve(recipes,ref){
   const r=recipes.find(x=>x.id===ref.id),v=r?.versions[ref.j];
   if(!v)return {...ref,missing:true};
   return {...ref,name:r.name+(v.name?' · '+v.name:''),v}
 }
 function summary(plan,recipes,people,rows,k){
   const ps=family(people,rows,k,plan.manual);
   const dishes=plan.dishes.map(x=>resolve(recipes,x));
   return {plan,personal:ps.some(p=>p.personal_menu),who:ps.map(p=>p.name).join(', '),count:ps.length,
    lines:dishes.map(x=>x.name),dishes,ids:ps.map(x=>x.id)}
 }
 api.week=async(a,b)=>{
   const {db}=await api.read(),out={};
   const plans=Object.entries(db.familyPlans||{}).filter(([k])=>k.slice(0,10)>=a&&k.slice(0,10)<=b);
   const events=db.events.filter(x=>x.a<=b&&x.b>=a);
   if(!plans.length&&!events.length)return out;
   const read=(table,q)=>request('/rest/v1/somiam_'+table+'?user_id=eq.'+auth.user.id+'&'+q);
   const [people,rows]=await Promise.all([read('profiles','active=eq.true&order=display_order.asc'),read('presence','meal_date=gte.'+a+'&meal_date=lte.'+b)]);
   for(const [k,plan] of plans)out[k]=summary(plan,db.recipes||[],people,rows,k);
   if(events.length)Object.assign(out,await original(a,b,{db,people,rows}));
   return out
 };
 function recipeInfo(p,x,n){
   if(x.missing){el(p,'p','Fiche indisponible · choisis une autre recette.');return}
   if(!n)return;
   const box=el(p,'details');el(box,'summary',x.name+' · '+n+' pers.');
   if(x.alt)el(box,'small',x.v.option==='vin'?'Sans vin blanc':'Maïzena seule');
   el(box,'h4','Ingrédients');
   const ul=el(box,'ul');
   for(const t of window.livre.ingredients(x.v,n,x.alt))el(ul,'li',t.replace(/^# /,''));
   el(box,'h4','Préparation');
   const ol=el(box,'ol');for(const s of x.v.steps)el(ol,'li',window.livre.step(s,x.alt));
   if(n!==x.v.base)el(box,'small','Temps et matériel indiqués pour '+x.v.base+' personnes.')
 }
 async function picker(ctx){
   const {k,people,rows,area,show,btn,run,reload,back}=ctx;
   const {db,version}=await api.read();
   if(db.events.some(e=>e.meals[k]))throw Error('Une invitation existe déjà. Rouvre le menu familial.');
   const recipes=db.recipes||[],old=db.familyPlans?.[k];
   show();
   if(!recipes.length){el(area,'p','Ajoute d’abord une fiche dans Mes recettes.');return}
   el(area,'h3','Qui partage ce repas ?');
   el(area,'p','Coche ton prénom pour partager le repas. Sinon, tu gardes ton menu personnel. Les changements valent pour ce repas uniquement.');
   const manual={...old?.manual},grid=el(area,'div');grid.className='vchips';
   const total=el(area,'h3');
   for(const p of people){
     const l=el(grid,'label'),cb=el(l,'input');cb.type='checkbox';
     const auto=attendance(p,rows,k)==='present';cb.checked=manual[p.id]??auto;
     el(l,'span',p.name+(p.personal_menu?' · menu perso':''));
     cb.onchange=()=>{if(cb.checked===auto)delete manual[p.id];else manual[p.id]=cb.checked;update()}
   }
   const choices=recipes.flatMap(r=>r.versions.map((v,j)=>({id:r.id,j,name:r.name+(v.name?' · '+v.name:''),v})));
   const controls=['Recette','Deuxième recette (facultatif)'].map((name,i)=>{
     const l=el(area,'label',name),s=el(l,'select');s.add(new Option(i?'Aucune':'Choisir…',''));
     const ref=old?.dishes[i];
     for(const [index,x] of choices.entries()){
       s.add(new Option(x.name,String(index)));
       if(x.id===ref?.id&&x.j===ref.j)s.value=String(index)
     }
     const line=el(area,'div'),wrap=el(line,'label'),text=el(wrap,'span'),cb=el(wrap,'input');cb.type='checkbox';cb.checked=!!ref?.alt;
     const current=()=>s.value===''?null:choices[+s.value];
     function display(){const option=current()?.v.option;line.hidden=!option;text.textContent=option==='vin'?'Sans vin blanc':'Maïzena seule'}
     display();s.onchange=()=>{cb.checked=false;display();update()};cb.onchange=update;
     return ()=>{const x=current();return x?{id:x.id,j:x.j,name:x.name,alt:!!x.v.option&&cb.checked}:null}
   });
   const preview=el(area,'div'),bar=el(area,'div');bar.className='fmrow';
   const save=btn(bar,'Enregistrer ce repas',()=>run(async()=>{
     const dishes=controls.map(f=>f()).filter(Boolean);
     if(!dishes.length||!family(people,rows,k,manual).length)return;
     const familyPlans={...db.familyPlans,[k]:{manual,dishes}};
     await api.writeBook({...db,familyPlans},version);await reload()
   }));save.className='green';btn(bar,'Annuler',back);
   function update(){
     const n=family(people,rows,k,manual).length;total.textContent=n+' à table';
     const [a,b]=controls.map(f=>f());preview.replaceChildren();
     const dup=a&&b&&a.id===b.id&&a.j===b.j;
     save.disabled=!n||!a||!!dup;
     if(dup)el(preview,'p','Cette recette est déjà sélectionnée.');
     else for(const x of [a,b])if(x)recipeInfo(preview,resolve(recipes,x),n)
   }
   update()
 }
 async function remove(k,plan){
   const {db,version}=await api.read();
   if(JSON.stringify(db.familyPlans?.[k])!==JSON.stringify(plan))throw Error('Ce repas a changé. Rouvre le menu familial.');
   delete db.familyPlans[k];await api.writeBook(db,version)
 }
 window.repasRecettes={picker,remove,recipeInfo}
})();
