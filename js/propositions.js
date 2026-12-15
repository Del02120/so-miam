'use strict';
window.dimanche=(()=>{
const el=element,slots=['matin','midi','soir'],titles=['Petit déjeuner','Déjeuner','Dîner'];
const add=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll("'",'’');
const fr=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
async function plan(get,a,b,first,last){
 const range='meal_date=gte.'+a+'&meal_date=lte.'+b;
 const [cycles,profiles,rows,changes,events,{db}]=await Promise.all([
 get('menu_cycles','active=eq.true'),get('profiles','active=eq.true&order=display_order.asc'),
 get('presence',range),get('menu_exceptions',range),window.receptions.week(a,b),window.receptions.read()]);
 const tables={};
 await Promise.all(['personnel','familial'].map(async type=>{
 const cs=cycles.filter(c=>c.menu_type===type);
 if(cs.length!==1)throw Error('Vérifie le menu '+type+' dans Mes menus.');
 const c=cs[0],data=await get('menu_templates','cycle_id=eq.'+c.id);
 tables[type]={c,data};
 }));
 const anchor=tables.familial.c.start_date;
 const result=[];
 for(let d=a;d<=b;d=add(d,1)){
 const day=new Date(d).getUTCDay()||7,week=1+Math.floor(days(anchor,d)/7)%tables.familial.c.weeks_count;
 for(let j=d===a?first:0;j<=(d===b?last:2);j++){
 const slot=slots[j],k=d+'-'+slot,ev=events[k],match=x=>x.meal_date===d&&x.meal_type===slot;
 const ingredients=type=>{
 const r=changes.find(x=>match(x)&&x.menu_type===type&&x.notes!=='inherit')||tables[type].data.find(x=>x.week_number===(type==='familial'?week:1)&&x.day_number===day&&x.meal_type===slot);
 if(!r)throw Error('Menu '+type+' incomplet le '+fr(d));
 return r.ingredients||[];
 };
 const status=p=>{
 const s=p.usual_presence?.[day+'_'+slot]||'variable';
 return rows.find(x=>x.profile_id===p.id&&match(x))?.status||(p.personal_menu&&s==='present'?'menu_personnel':s)
 };
 const people=profiles.filter(p=>status(p)==='present'),food=[],info=[],warnings=[];
 const push=(text,count=1,recipe=false)=>{if(text?.trim()&&!text.startsWith('#')&&count>0)food.push({text:text.trim(),count,recipe})};
 if(!j||(!ev?.personal&&profiles.some(p=>status(p)==='menu_personnel'&&!ev?.ids?.includes(p.id)))){
 info.push('Menu personnel');ingredients('personnel').forEach(x=>push(x.text));
 }
 if(ev){
 info.push((ev.plan?'Recette':'Je reçois')+' · '+ev.count+' à table · '+ev.who+' · '+ev.lines.join(' / '));
 const recipe=(v,alt,name)=>{
 if(!v){warnings.push('Fiche à vérifier · '+name);push(name,ev.count);return}
 if(ev.count)window.livre.ingredients(v,ev.count,alt).forEach(t=>push(t,1,true))
 };
 if(ev.plan)ev.dishes.forEach(x=>recipe(x.v,x.alt,x.name));
 else {
 const m=db.events.find(e=>e.meals[k])?.meals[k];
 if(!m)throw Error('Invitation modifiée. Relance la préparation.');
 for(const field of ['entree','plat','side','dessert']){
 const ref=m.refs?.[field];
 if(ref)recipe(db.recipes?.find(r=>r.id===ref.id)?.versions[ref.j],false,m[field]);
 else push(m[field],ev.count);
 }
 }
 }else if(j){
 const unknown=profiles.filter(p=>status(p)==='variable');
 if(unknown.length)warnings.push('Présences à préciser · '+unknown.map(p=>p.name).join(', '));
 if(d<anchor)warnings.push('Rotation familiale à partir du '+fr(anchor));
 else if(people.length){
 info.push('Famille · '+people.map(p=>p.name).join(', '));
 const rules=JSON.parse(tables.familial.data.find(x=>x.week_number===week&&x.notes)?.notes||'{}');
 const same=(p,n)=>norm(p.name)===norm(n),meal=ingredients('familial');
 for(const x of meal)if(!x.heading)push(x.text,x.for?people.filter(p=>x.for.some(n=>same(p,n))).length:people.length);
 for(const p of people){
 if(j===2&&same(p,rules.soup))push('Soupe Valentin');
 if(rules.unknown?.some(n=>same(p,n)))warnings.push('Dessert à préciser · '+p.name);
 else push(j===1?(same(p,rules.compote)?'Compotes':'Fruits'):(same(p,rules.special)?'Yaourt Eve':'Yaourts'));
 if(meal.some(x=>x.heading)&&!meal.some(x=>x.for?.some(n=>same(p,n))))warnings.push('Garniture à préciser · '+p.name)
 }
 }
 }
 result.push({d,j,info,warnings,food});
 }
 }
 return result
}
const combos={
 'pates carbonara':['Autres pâtes','Lardons','Œufs','Parmesan'],
 'pates bolognaise':['Spaghetti','Viande hachée','Sauce tomate'],
 'hamburgers maison':['Pains à hamburger','Steaks','Fromage à hamburger'],
 'macaronis au fromage':['Macaroni','Fromage râpé'],
 'wraps au poulet':['Galettes pour wraps','Poulet'],
 'poulet a la creme':['Poulet','Crème'],
 'quiche lorraine':['Pâte brisée','Lardons','Œufs','Crème']
};
const aliases=[
 [/^pomelo/,'Pomelo'],[/^pomme[s]? de terre/,'Pommes de terre'],[/^pommes? noisette/,'Pommes noisettes'],[/^pommes?$/,'Pommes'],
 [/^tartine/,'Pain céréales'],[/^flocons/,'Céréales adulte'],[/^activia/,'Activia'],[/^fromage blanc/,'Fromage blanc'],[/^fruit/,'Fruits'],
 [/^biscuit/,'Biscuits AS'],[/^noix de cajou/,'Noix'],[/^eminces de poulet/,'Émincés de poulet'],[/^filets? de poulet/,'Poulet'],
 [/^tranches? de blanc/,'Bois de hêtre'],[/^tomate$/,'Tomates'],[/^avocat/,'Avocats'],[/^(petite )?endive/,'Endives'],[/^sucrine|^crudites/,'Salade'],
 [/^carottes rapees/,'Carottes râpées'],[/^taboule/,'Taboulé'],[/^comte/,'Fromages durs'],[/^caprice/,'Fromages mous'],
 [/^œuf|^oeuf|^omelette/,'Œufs'],[/^pates$/,'Autres pâtes'],[/^tortellini/,'Tortellini'],[/^ravioli/,'Raviolis'],[/^croque/,'Croque'],
 [/^haricots|^epinards|^petits pois|^fondue de poireaux/,'Légumes'],[/^ratatouille/,'Conserves légumes'],[/^couscous tout/,'Conserves plat'],
 [/^poissons? pane|^batonnets de poisson/,'Poissons panés'],[/^poisson$|^crustaces/,'Poissons et crustacés'],[/^steak/,'Steaks'],
 [/^cordons? bleu/,'Cordon bleu'],[/^nuggets/,'Nuggets'],[/^pizzas?$/,'Pizza'],[/^lasagne|^hachis/,'Hachis / Lasagne'],
 [/^lardons/,'Lardons'],[/^huile/,'Vinaigre / Huile'],[/^sucre$/,'Sucre / Canderel'],[/^yaourts?$/,'Yaourts'],[/^chocolat noir/,'Chocolat']
];
function group(meals){
 const map=new Map();
 for(const m of meals)for(const f of m.food){
 const raw=f.text.replace(/^\?/,'').trim(),name=raw.replace(/^(?:½|[\d., ]+(?: à [\d., ]+)?)\s+(?:(?:kg|g|ml|cl|l|cubes?|pincées?|c\. à soupe|c\. à café)\s+)?/i,'').trim()||raw;
 if(norm(name)==='eau chaude'&&f.recipe)continue;
 const combo=!f.recipe&&Object.hasOwn(combos,norm(name))&&combos[norm(name)];
 for(const article of combo||[aliases.find(([re])=>re.test(norm(name)))?.[1]||name]){
 const id=norm(article),row=map.get(id)||{name:article,dates:new Set(),details:new Map()};
 row.dates.add(m.d+'-'+m.j);
 const label=(combo?'Pour '+raw:raw)+(f.text.startsWith('?')?' (facultatif)':'');
 if(!f.recipe&&norm(raw)===id&&!f.text.startsWith('?'))row.portions=(row.portions||0)+f.count;
 else row.details.set(label,(row.details.get(label)||0)+(f.recipe?1:f.count));
 map.set(id,row)
 }
 }
 return [...map.values()]
}
el(document.head,'style',`
#dimanche{width:min(94vw,760px);max-height:91dvh;padding:clamp(14px,3vw,26px);background:#fffbf3;color:#193926}
#dimanche header,#dimanche .dates{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
#dimanche h2,#dimanche p{margin:8px 0}
#dimanche label{display:block;font-weight:600;margin:10px 0}
#dimanche .dates{background:white;border-radius:16px;padding:12px;margin:6px 0}
#dimanche input,#dimanche select{min-width:0;max-width:100%;width:auto;flex:1 1 155px;font-size:16px;padding:10px}
#dimanche .dates span{flex:1 1 170px}
#dimanche details{border-radius:14px;background:white;padding:13px;margin:8px 0}
#dimanche summary{cursor:pointer;font-weight:bold}
#dimanche details p{font-size:15px;overflow-wrap:anywhere}
#dimanche .warn{color:#8f4129}
#dimanche button.green{margin-top:12px;width:100%}
#shop .propose{background:#edf3df;border-radius:10px;padding:6px}
#shop small.besoin{display:block;padding:5px 10px;color:#405939}
`);
function open(get,date,merge){
 const dlg=el(document.body,'dialog');dlg.id='dimanche';dlg.setAttribute('aria-label','Préparer mes courses');
 dlg.onclose=()=>dlg.remove();
 const head=el(dlg,'header');el(head,'h2','Préparer mes courses');const close=el(head,'button','Retour');close.onclick=()=>dlg.close();
 el(dlg,'p','Tu changes de jour de courses ? Les dates des repas restent les mêmes.');
 function field(title,date,index){
 const box=el(dlg,'div');box.className='dates';el(box,'span',title);
 const input=el(box,'input');input.type='date';input.value=date;input.setAttribute('aria-label',title);
 if(index==null)return input;
 const s=el(box,'select');s.setAttribute('aria-label',title+' · repas');titles.forEach((t,i)=>s.add(new Option(t,i)));s.selectedIndex=index;return [input,s];
 }
 const trip=field('Jour des courses',date),[a,x]=field('Premier repas à prévoir',date,1),[b,y]=field('Dernier repas à prévoir',add(date,7),0);
 const notice=el(dlg,'p');notice.setAttribute('role','status');
 const body=el(dlg,'div'),go=el(dlg,'button');go.className='green';
 let meals;
 function reset(){meals=null;body.replaceChildren();go.textContent='Vérifier mes menus';notice.textContent='Les deux repas indiqués sont inclus.'}
 reset();[a,b,x,y].forEach(t=>t.onchange=reset);
 function preview(){
 body.replaceChildren();
 const choices=el(body,'div'),summary=el(body,'div');
 const counts=titles.map((t,i)=>meals.filter(m=>m.j===i).length);
 notice.textContent=counts.map((n,i)=>n+' '+(n>1?['petits déjeuners','déjeuners','dîners']:['petit déjeuner','déjeuner','dîner'])[i]).join(' · ');
 let box;
 for(const m of meals){
 if(!m.j||!box){box=el(summary,'details');el(box,'summary',fr(m.d))}
 el(box,'p',titles[m.j]+' · '+(m.info.join(' + ')||'Aucun repas confirmé')).style.fontWeight='bold';
 for(const w of m.warnings)el(box,'p',w).className='warn';
 const p=el(box,'p'),update=()=>p.textContent=m.food.map(f=>f.text.includes('|')?'À choisir':f.text.replace(/^\?/,'')).join(' · ');
 update();
 for(const f of m.food)if(f.text.includes('|')){
 if(!choices.childElementCount){el(choices,'h3','Mes choix pour la liste');el(choices,'p','Ces choix servent uniquement aux courses. Pour les garder dans tes menus, utilise Mes choix du dimanche.')}
 const label=el(choices,'label',fr(m.d)+' · '+titles[m.j]),s=el(label,'select');s.style.width='100%';
 s.add(new Option('Choisir…',''));const orig=f.text;orig.split('|').forEach(t=>s.add(new Option(t.trim(),t.trim())));
 s.onchange=()=>{f.text=s.value||orig;update()}
 }
 }
 summary.before(el(body,'p','Ouvre un jour pour vérifier les présences et les plats. Les personnes à préciser ne sont pas comptées.'));
 el(body,'p','Ta liste sera complétée en conservant tes choix, même les articles décochés. Vérifie les anciennes lignes si tu changes de période. Les nouveaux produits seront ajoutés au catalogue à l’enregistrement.');
 go.textContent='Préparer ma liste';
 }
 go.onclick=async()=>{
 if(!trip.value||!a.value||!b.value||days(a.value,b.value)*3+y.selectedIndex-x.selectedIndex<0){notice.textContent='Vérifie les dates et l’ordre des repas.';return}
 if(days(a.value,b.value)>30){notice.textContent='Choisis une période de 31 jours maximum.';return}
 const empty=Array.from(body.querySelectorAll('select')).find(s=>!s.value);
 if(empty){empty.focus();notice.textContent='Il reste un choix à faire.';return}
 if(meals){const rows=group(meals);if(!rows.length){notice.textContent='Aucun produit trouvé. Vérifie les présences.';return}dlg.close();await merge(trip.value,rows);return}
 const controls=dlg.querySelectorAll('button,input,select');controls.forEach(t=>t.disabled=true);notice.textContent='Lecture des menus…';
 try{meals=await plan(get,a.value,b.value,x.selectedIndex,y.selectedIndex);preview();dlg.scrollTop=0}
 catch(e){meals=null;notice.textContent='Lecture impossible. '+e.message}
 finally{controls.forEach(t=>t.disabled=false)}
 };
 dlg.showModal()
}
return {open,norm}
})();
