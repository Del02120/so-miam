'use strict';
window.dimanche=(()=>{
const el=element,slots=['matin','midi','soir'],titles=['Petit déjeuner','Déjeuner','Dîner'];
const add=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll("'",'’');
const fr=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
const debut=anchor=>anchor==='2027-01-04'?'2026-12-21':anchor;
function rang(anchor,d,n){return ((Math.floor(days(anchor,d)/7)%n)+n)%n}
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
 const day=new Date(d).getUTCDay()||7,week=1+rang(anchor,d,tables.familial.c.weeks_count);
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
 if(d<debut(anchor))warnings.push('Rotation familiale à partir du '+fr(debut(anchor)));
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
  row.needs??=[];
row.needs.push({
 raw,
 count:f.count,
 recipe:f.recipe,
 combo:!!combo,
 optional:f.text.startsWith('?')
});
 if(!f.recipe&&['yaourts','yaourt eve','activia','compotes','fruits'].includes(id)){
 const pieces=Number(raw.match(/^(\d+)\s+(?!g\b|ml\b|kg\b)/i)?.[1]||1)*f.count;
 row.quantity=(row.quantity||0)+pieces;
 row.pieces=true;
 if(id==='activia'&&norm(name)!==id){
 const flavour=name.replace(/^activia\s*/i,'');
 row.details.set(flavour,(row.details.get(flavour)||0)+pieces)
 }
 map.set(id,row);continue
 }
 if(!f.recipe&&id===norm('Émincés de poulet')&&/paprika|curry/.test(norm(raw))){
 row.boxes??=new Map();
 const flavour=norm(raw).includes('curry')?'Curry':'Paprika';
 row.boxes.set(flavour,(row.boxes.get(flavour)||0)+f.count);
 map.set(id,row);continue
 }
 const label=(combo?'Pour '+raw:raw)+(f.text.startsWith('?')?' (facultatif)':'');
 if(!f.recipe&&norm(raw)===id&&!f.text.startsWith('?'))row.portions=(row.portions||0)+f.count;
 else row.details.set(label,(row.details.get(label)||0)+(f.recipe?1:f.count));
 map.set(id,row)
 }
 }
 for(const row of map.values())if(row.boxes){
 row.quantity=0;
 for(const [flavour,n] of row.boxes){
 const q=Math.ceil(n/2);row.quantity+=q;
 row.details.set(flavour+' · '+q+(q===1?' boîte':' boîtes'),1)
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
el(document.head,'style',`
#dimanche{width:min(94vw,640px);overflow:auto}
#dimanche .sem,#dimanche .raccourcis{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px 0}
#dimanche .sem{padding:10px;background:#e6eed7;border-radius:18px;text-align:center}
#dimanche .sem button{min-width:42px}
#dimanche .sem small{display:block;font-size:15px;margin-top:3px}
#dimanche .raccourcis button{flex:1}
#dimanche details{margin:8px 0;padding:10px 12px}
#dimanche summary{font-size:16px}
#dimanche .cases{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#dimanche .cases label{display:flex;align-items:center;gap:8px;background:white;padding:10px;border-radius:13px;font-size:16px;margin:0;cursor:pointer;overflow-wrap:anywhere}
#dimanche .cases label:has(:checked){background:#e6eed7}
#dimanche .cases input{width:21px;height:21px;flex:none;accent-color:#30583c}
#dimanche h3{margin:12px 0 6px}
#dimanche .choixMenu{background:#fce5dc;border-radius:16px;padding:8px}
#dimanche button:disabled{opacity:.6}
#dimanche [hidden]{display:none}
@media(max-width:440px){#dimanche button{font-size:15px;padding:8px}#dimanche .cases label{font-size:14px;padding:8px}#dimanche .sem{font-size:15px}}
`);
const monday=d=>add(d,-((new Date(d).getUTCDay()+6)%7));
function choice(t){
 const s=t.trim().replace(/^\?/,'');
 const key=norm(s);
 for(const [re,label] of [[/^eminces de poulet.*paprika/,'Poulet paprika'],[/^eminces de poulet.*curry/,'Poulet curry'],[/^(1 petite )?endive/,'Endive'],[/^ratatouille/,'Ratatouille'],[/^fondue de poireaux/,'Fondue de poireaux'],[/^(\d+ )?(œuf|oeuf)s?$/,'Œufs']])if(re.test(key))return label;
 return s
}
function picked(meals,selected){
 const out=meals.map(m=>({...m,food:m.food.filter(f=>!f.text.includes('|'))}));
 const groups=new Map();
 meals.forEach((m,index)=>m.food.forEach(f=>{
 if(!f.text.includes('|'))return;
 const choices=new Map(f.text.split('|').map(t=>[norm(choice(t)),t.trim()]).filter(([key])=>selected.has(key)));
 if(!choices.size)return;
 const ids=[...choices.keys()].sort(),key=JSON.stringify(ids);
 if(!groups.has(key))groups.set(key,{ids,entries:[]});
 groups.get(key).entries.push({index,f,choices})
 }));
 for(const {ids,entries} of groups.values()){
 for(let i=0;i<Math.max(ids.length,entries.length);i++){
 const {index,f,choices}=entries[i%entries.length];
 out[index].food.push({...f,text:choices.get(ids[i%ids.length])})
 }
 }
 return out
}
function open(get,date,merge){
 const dlg=el(document.body,'dialog');dlg.id='dimanche';dlg.setAttribute('aria-label','Préparer mes courses');
 dlg.onclose=()=>dlg.remove();
 const head=el(dlg,'header');el(head,'h2','Préparer mes courses');
 const button=(p,t,fn)=>{const b=el(p,'button',t);b.onclick=fn;return b};
 button(head,'Retour',()=>dlg.close());
 const bar=el(dlg,'div');bar.className='sem';
 const prev=button(bar,'‹',()=>shift(-7));prev.setAttribute('aria-label','Semaine précédente');
 const center=el(bar,'div'),weekName=el(center,'strong'),period=el(center,'small');
 button(bar,'›',()=>shift(7)).setAttribute('aria-label','Semaine suivante');
 const dates=el(dlg,'details'),summary=el(dates,'summary');
 function field(title,date,index){
 const box=el(dates,'div');box.className='dates';el(box,'span',title);
 const input=el(box,'input');input.type='date';input.value=date;input.setAttribute('aria-label',title);
 if(index==null)return input;
 const s=el(box,'select');s.setAttribute('aria-label',title+' · repas');titles.forEach((t,i)=>s.add(new Option(t,i)));s.selectedIndex=index;return [input,s];
 }
 const trip=field('Jour des courses',date),[a,x]=field('Premier repas à prévoir',monday(date),1),[b,y]=field('Dernier repas à prévoir',add(monday(date),7),0);
 const tools=el(dlg,'div');tools.className='raccourcis';
 const pres=button(tools,'Présences',()=>visit('presence'));
 const menus=button(tools,'Mes menus',()=>{links.hidden=!links.hidden});
 if(window.tableau)button(dlg,'Tableau familial',()=>window.tableau.open(trip.value,()=>refresh()));
 const links=el(dlg,'div');links.className='raccourcis choixMenu';links.hidden=true;
 button(links,'Menu familial',()=>visit('family'));button(links,'Mon menu personnel',()=>visit('personal'));
 const notice=el(dlg,'p');notice.setAttribute('role','status');
 const body=el(dlg,'div'),go=button(dlg,'Préparer ma liste',async()=>{
 if(!meals){await refresh();return}
 if(!trip.value){dates.open=true;trip.focus();return}
 const rows=group(picked(meals,selected));
 if(!rows.length){notice.textContent='Aucun produit trouvé. Vérifie les présences.';return}
 dlg.close();await merge(trip.value,rows)
 });go.className='green';
 let anchor,meals,revision=0,initial=true;
 const memory=new Map();let selected=new Set();
 function visit(kind){
 links.hidden=true;
 const target=monday(a.value);
 if(kind==='personal')window.ouvrirPersoCourses(target,refresh);
 else window.ouvrirFamilleCourses(target,kind==='presence',refresh)
 }
 function shift(n){
 if(!trip.value||!a.value||!b.value){dates.open=true;return}
 for(const input of [trip,a,b])input.value=add(input.value,n);
 refresh()
 }
 function compact(){summary.textContent=trip.value?'Courses du '+fr(trip.value)+' · Modifier les dates':'Choisir la date des courses'}
 function preview(){
 const options=new Map();
 for(const m of meals)for(const f of m.food)if(f.text.includes('|')){
 for(const part of f.text.split('|')){const label=choice(part);options.set(norm(label),label)}
 }
 const key=a.value+'-'+b.value;
 selected=memory.get(key)||new Set();memory.set(key,selected);
 notice.textContent=options.size?'Coche tes envies une seule fois pour toute la période.':'Tes menus sont prêts.';
 if(!options.size)return;
 const grid=el(body,'div');grid.className='cases';
 for(const [id,label] of options){
 const l=el(grid,'label'),cb=el(l,'input');cb.type='checkbox';cb.checked=selected.has(id);el(l,'span',label);
 cb.onchange=()=>{if(cb.checked)selected.add(id);else selected.delete(id)}
 }
 el(body,'small','Les options non cochées ne seront pas ajoutées. Tes menus restent inchangés.')
 }
 async function refresh(){
 const ticket=++revision;
 meals=null;body.replaceChildren();links.hidden=true;compact();
 go.disabled=pres.disabled=menus.disabled=true;
 if(!a.value||!b.value||days(a.value,b.value)*3+y.selectedIndex-x.selectedIndex<0||days(a.value,b.value)>30){
 notice.textContent='Vérifie la période et l’ordre des repas (31 jours maximum).';dates.open=true;return
 }
 notice.textContent='Lecture des menus…';
 try{
 if(!anchor){
 const cycles=await get('menu_cycles','menu_type=eq.familial&active=eq.true');
 if(ticket!==revision)return;
 anchor=cycles.find(c=>c.menu_type==='familial')?.start_date;
 if(!anchor)throw Error('Vérifie le menu familial.');
 if(initial&&a.value<debut(anchor)){
 const delta=days(a.value,debut(anchor));
 a.value=debut(anchor);b.value=add(a.value,7);trip.value=add(date,delta);compact()
 }
 initial=false
 }
 const start=monday(a.value),offset=Math.floor(days(anchor,start)/7);
 weekName.textContent=start<debut(anchor)?'Avant le cycle familial':offset<0?(start==='2026-12-21'?'Semaine de Noël':'Semaine du Nouvel An'):'Semaine '+(offset%4+1)+' sur 4';
 period.textContent=fr(start)+' – '+fr(add(start,6));
 prev.disabled=start<=debut(anchor);
 pres.disabled=start<debut(anchor);menus.disabled=false;
 const data=await plan(get,a.value,b.value,x.selectedIndex,y.selectedIndex);
 if(ticket!==revision||!dlg.open)return;
 meals=data;preview();go.textContent='Préparer ma liste';go.disabled=false
 }catch(e){if(ticket===revision){notice.textContent='Lecture impossible. '+e.message;go.textContent='Réessayer';go.disabled=false}}
 }
 trip.onchange=()=>{initial=false;compact()};
 for(const t of [a,b,x,y])t.onchange=()=>{initial=false;refresh()};
 dlg.showModal();return refresh()
}
return {open,norm}
})();
