'use strict';
window.livre=(()=>{
const el=element,fr=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const full=(r,v)=>r.name+(v.name?' · '+v.name:'');
function scale(line,f){
 return line.replace(/^(\d+(?:[.,]\d+)?)(?:[–-](\d+(?:[.,]\d+)?))?/,(_,a,b)=>{
   const q=x=>fr(Number(x.replace(',','.'))*f);
   return q(a)+(b?' à '+q(b):'')
 })
}
function ingredients(v,n,alt){
 let items=v.foods.slice();
 if(alt&&v.option==='vin')items=items.filter(x=>!x.includes('Vin blanc sec')).map(x=>x.replace(/^850 ml /,'950 ml '));
 if(alt&&v.option==='farine')items=items.filter(x=>x!=='20 g Farine').map(x=>x==='60 g Maïzena'?'80 g Maïzena':x);
 return items.map(x=>scale(x,n/v.base).replace(/^([2-9]|[1-9]\d+) cube /,'$1 cubes '))
}
const step=(s,alt)=>s.replaceAll('{vin}',alt?'':'Ajoute le vin blanc et laisse réduire environ 1 min.').replaceAll('{farine}',alt?'la Maïzena':'la Maïzena, la farine');
const today=()=>new Date().toLocaleDateString('sv-SE');
function uses(db,id,j){
 const out=[];
 for(const a of db.events)for(const [k,m] of Object.entries(a.meals)){
   if(Object.values(m.refs||{}).some(x=>x?.id===id&&x.j===j)){
     const names=db.groups.filter(g=>m.guests[g.id]>0).map(g=>g.name);
     out.push({k,names,count:m.recipeCount,ids:Object.keys(m.guests).filter(x=>m.guests[x]>0)})
   }
 }
 return out.sort((a,b)=>b.k.localeCompare(a.k))
}
function selector(p,db,m,key,input,k,onChange,count){
 if(!db.recipes?.length)return;
 const s=el(p,'select'),hint=el(p,'small'),preview=el(p,'details');
 preview.style.marginTop='8px';
 s.setAttribute('aria-label','Mes recettes · '+key);
 s.style.cssText='width:100%;max-width:100%;margin-top:5px';
 s.add(new Option('Mes recettes ou saisie libre',''));
 const choices=[];
 for(const r of db.recipes)r.versions.forEach((v,j)=>{
   const id=String(choices.length);choices.push({r,v,j});
   s.add(new Option(full(r,v),id));
   if(m.refs?.[key]?.id===r.id&&m.refs[key].j===j)s.value=id
 });
 function info(){
   hint.textContent='';preview.replaceChildren();preview.hidden=!s.value;if(!s.value)return;
   const choice=choices[Number(s.value)],size=count();
   el(preview,'summary','Ingrédients pour '+size+' pers.');
   if(size>0)for(const line of ingredients(choice.v,size,false))el(preview,'p',line.replace(/^# /,''));
   const {r,j}=choices[Number(s.value)],last=uses(db,r.id,j).find(x=>x.k.slice(0,10)<today()&&x.k!==k&&x.ids.some(id=>m.guests[id]>0));
   if(last)hint.textContent='Déjà servi le '+last.k.slice(0,10).split('-').reverse().join('/')+' · '+last.names.join(', ');
 }
 info();
 const unlink=()=>{if(m.refs)delete m.refs[key];s.value='';info()};
 input.addEventListener('input',unlink);input.refreshRecipe=info;
 s.onchange=()=>{
   onChange();
   if(!s.value){unlink();input.value=m[key]='';return}
   const {r,v,j}=choices[Number(s.value)];
   (m.refs??={})[key]={id:r.id,j};m.recipeCount=count();
   input.value=m[key]=full(r,v);info()
 }
}
const d=el(document.body,'dialog');d.id='book';
const header=el(d,'header'),title=el(header,'h2'),msg=el(d,'p'),area=el(d,'div');
msg.setAttribute('role','status');
el(document.head,'style',`
#book{width:min(94vw,850px);max-height:92dvh;background:#fffbf3;color:#193926;padding:clamp(12px,3vw,26px);border:0;border-radius:22px;overflow-wrap:anywhere;line-height:1.5}
#book h2,#book h3,#book p{margin:8px 0}
#book header{gap:10px}#book h2{font-size:23px}
#book button,#openBook,article button[data-book]{cursor:pointer}
#book button,#openBook{font-size:16px;background:white;border:1px solid #d5dacb;width:auto;margin:0;padding:10px 14px;display:inline-block}
#book button.active,#openBook{background:#284f36;color:white}
#book button:disabled{opacity:.55}
#book .bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0}
#book input,#book select,#book textarea{display:block;width:100%;max-width:100%;min-width:0;padding:10px;border:1px solid #d5dacb;border-radius:12px;background:white;font:16px system-ui;color:inherit}
#book .bar select,#book .bar input{width:auto;flex:1;min-width:110px}
#book label{display:block;margin:10px 0}
#book .shelf{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:10px}
#book .tile{display:flex;align-items:center;text-align:left;gap:12px}
#book img{width:84px;height:84px;object-fit:cover;border-radius:14px}
#book .paper{padding:14px 18px;background:white;border-radius:16px;margin:12px 0}
#book .paper:first-of-type{background:#e6eed7}
#book .tips{background:#fce5dc;border-radius:16px;padding:14px}
#book li{margin:8px 0}#book ul,#book ol{padding-left:22px}
#book small{color:#466346}#book [role=status]{color:#8e3829}
#book .heart{color:#9e394c;font-size:23px;padding:5px 13px}
`);
let data,rev,busy=false,back,query='',fav=false,category='',device='',dirty=false;
function button(p,t,f,cls=''){const b=el(p,'button',t);b.onclick=f;b.className=cls;return b}
function div(p,c='bar'){const x=el(p,'div');x.className=c;return x}
const nav=button(header,'Fermer',()=>{if(!busy&&(!dirty||confirm('Quitter sans enregistrer ?')))back()});
d.oncancel=ev=>{ev.preventDefault();nav.click()};
function screen(t,fn){dirty=false;back=fn||(()=>d.close());nav.textContent=fn?'Retour':'Fermer';title.textContent=t;msg.textContent='';area.replaceChildren();d.scrollTop=0}
async function run(fn){
 if(busy)return;busy=true;area.inert=true;msg.textContent='Chargement…';
 try{await fn();if(msg.textContent==='Chargement…')msg.textContent=''}
 catch(err){msg.textContent=err.message;d.scrollTop=0}
 finally{busy=false;area.inert=false}
}
async function write(recipes){
 const next={...data,recipes};
 rev=await window.receptions.writeBook(next,rev);data=next
}
const imgOk=x=>typeof x==='string'&&x.length<180000&&/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(x);
function photo(p,r){
 const src=['risotto','gateau'].includes(r.photo)?'images/'+r.photo+'.png':imgOk(r.photo)?r.photo:null;
 if(src){const i=el(p,'img');i.alt='';i.src=src}
}
function valid(r){
 const strings=x=>Array.isArray(x)&&x.every(s=>typeof s==='string');
 return r&&typeof r.name==='string'&&r.name.trim()&&[r.category,r.device,r.notes,r.photo].every(x=>x==null||typeof x==='string')&&Array.isArray(r.versions)&&r.versions.length&&r.versions.every(v=>v&&Number.isSafeInteger(v.base)&&v.base>0&&typeof v.name==='string'&&strings(v.foods)&&v.foods.length&&strings(v.steps)&&v.steps.length&&strings(v.tips)&&typeof v.time==='string')
}
function reset(){query=category=device='';fav=false}
function listing(){
 screen('Mes recettes');
 const top=div(area);button(top,'＋ Nouvelle recette',()=>editor(), 'active');
 const file=el(area,'input');file.type='file';file.accept='.json';file.style.display='none';
 button(top,'Importer des recettes',()=>file.click());
 file.onchange=()=>run(async()=>{
   const f=file.files[0];file.value='';if(!f)return;
   let a;try{a=JSON.parse(await f.text())}catch{throw Error('Choisis un fichier de recettes JSON.')}
   if(!Array.isArray(a))a=[a];
   if(!a.length||!a.every(valid))throw Error('Format de recette non reconnu.');
   const list=data.recipes.slice();
   for(const r of a){
     if(list.some(x=>x.id===r.id||norm(x.name)===norm(r.name)))continue;
     r.id=['risotto','gateau'].includes(r.id)?r.id:crypto.randomUUID();list.push(r)
   }
   const extra=list.slice(data.recipes.length);
   if(!extra.length)throw Error('Ces recettes sont déjà présentes.');
   if(!confirm('Importer sur ce compte ?\n'+extra.map(r=>r.name).join('\n'))){msg.textContent='';return}
   await write(list);reset();listing();msg.textContent='Import terminé.'
 });
 if(!data.recipes.length){el(area,'p','Pour commencer, importe Mes-recettes.json ou crée ta première fiche.');return}
 const bar=div(area),q=el(bar,'input');q.type='search';q.placeholder='Nom, aliment…';q.value=query;
 const heart=button(bar,'♥ Favoris',()=>{fav=!fav;render()});
 const filters=div(area);
 function filter(key,t,val,f){
   const s=el(filters,'select');s.add(new Option(t,''));s.setAttribute('aria-label',t);
   for(const x of new Set(data.recipes.map(r=>r[key]).filter(Boolean)))s.add(new Option(x,x));
   s.value=val;s.onchange=()=>{f(s.value);render()}
 }
 filter('category','Toutes les catégories',category,x=>category=x);filter('device','Tous les appareils',device,x=>device=x);
 const shelf=div(area,'shelf');
 function render(){
   shelf.replaceChildren();heart.className=fav?'active':'';
   for(const r of data.recipes){
     if((fav&&!r.fav)||(category&&category!==r.category)||(device&&device!==r.device)||!norm([r.name,...r.versions.flatMap(v=>[v.name,...v.foods])].join(' ')).includes(norm(query)))continue;
     const tile=button(shelf,'',()=>detail(r),'tile');photo(tile,r);
     const txt=el(tile,'div');el(txt,'strong',(r.fav?'♥ ':'')+r.name);el(txt,'p',r.versions.map(v=>v.name).join(' · '));el(txt,'small',[r.category,r.device].filter(Boolean).join(' · '))
   }
   if(!shelf.children.length)el(shelf,'p','Aucune recette pour cette recherche.')
 }
 q.oninput=()=>{query=q.value;render()};render()
}
function detail(r,j=0,n=r.versions[j].base,alt=false){
 screen(r.name,listing);
 const v=r.versions[j],hero=div(area);photo(hero,r);
 const meta=el(hero,'div');el(meta,'strong',[r.category,r.device].filter(Boolean).join(' · '));el(meta,'p',v.time);
 const heart=button(hero,r.fav?'♥':'♡',()=>run(async()=>{
   const updated={...r,fav:!r.fav};await write(data.recipes.map(x=>x.id===r.id?updated:x));detail(updated,j,n,alt)
 }),'heart');heart.setAttribute('aria-label',r.fav?'Retirer des favoris':'Ajouter aux favoris');
 if(r.versions.length>1){
   const b=div(area);r.versions.forEach((x,i)=>button(b,x.name,()=>detail(r,i,n,alt&&v.option===x.option),i===j?'active':''))
 }
 const controls=div(area);
 button(controls,'−',()=>detail(r,j,n-1,alt)).disabled=n===1;el(controls,'strong',n+(n===1?' personne':' personnes'));button(controls,'+',()=>detail(r,j,n+1,alt));
 if(v.option)button(controls,v.option==='vin'?(alt?'Sans vin blanc ✓':'Sans vin blanc'):(alt?'Maïzena seule ✓':'Maïzena seule'),()=>detail(r,j,n,!alt),alt?'active':'');
 if(n!==v.base)el(area,'small','Quantités adaptées. Les temps et le matériel restent ceux de la recette pour '+v.base+' personnes.');
 const foods=div(area,'paper');el(foods,'h3','Ingrédients');
 for(const line of ingredients(v,n,alt))el(foods,line.startsWith('# ')?'h4':'p',line.replace(/^# /,''));
 const prep=div(area,'paper');el(prep,'h3','Préparation');const ol=el(prep,'ol');
 for(const s of v.steps){const li=el(ol,'li'),[a,...b]=step(s,alt).split(' — ');el(li,'strong',a);if(b.length)el(li,'p',b.join(' — '))}
 if(v.tips.length){const tips=div(area,'tips');el(tips,'h3','Astuces');const ul=el(tips,'ul');v.tips.forEach(t=>el(ul,'li',t))}
 if(r.notes){el(area,'h3','Mes notes');el(area,'p',r.notes).style.whiteSpace='pre-wrap'}
 const h=el(area,'details');el(h,'summary','Mes invitations');
 const entries=uses(data,r.id,j);if(!entries.length)el(h,'p','Aucune invitation liée à cette version.');
 for(const x of entries)el(h,'p',x.k.slice(0,10).split('-').reverse().join('/')+' · '+x.k.slice(11)+' · '+x.names.join(', '));
 const b=div(area);button(b,'Modifier la fiche et mes notes',()=>editor(r,j),'active');
 button(b,'Supprimer la fiche',()=>run(async()=>{
   if(confirm('Supprimer « '+r.name+' » et toutes ses variantes ? Les menus enregistrés garderont leurs libellés.')){await write(data.recipes.filter(x=>x.id!==r.id));reset();listing()}
 }))
}
function editor(r,j=0){
 screen(r?'Modifier la fiche':'Nouvelle recette',()=>r?detail(r,j):listing());
 const item=r?structuredClone(r):{id:crypto.randomUUID(),versions:[{base:6,name:'',foods:[],steps:[],tips:[],time:''}]},v=item.versions[j];
 function field(name,value,rows=0){
   const t=el(el(area,'label',name),rows?'textarea':'input');if(rows)t.rows=rows;t.value=value||'';t.oninput=()=>dirty=true;return t
 }
 const name=field('Titre',item.name),cat=field('Catégorie',item.category),device=field('Appareil',item.device),notes=field('Mes notes',item.notes,3);
 const file=field('Petite photo · JPEG, PNG ou WebP, 125 Ko maximum');file.type='file';file.accept='image/jpeg,image/webp,image/png';
 if(item.versions.length>1)el(area,'h3','Variante · '+v.name);
 const base=field('Nombre de personnes de référence',v.base);base.type='number';base.min=1;
 const time=field('Temps de préparation et de cuisson',v.time);
 el(area,'small','Une ligne par ingrédient, étape ou astuce. Commence chaque quantité par un nombre, par exemple 150 g Chocolat noir.');
 const foods=field('Ingrédients',v.foods.join('\n'),9),steps=field('Préparation',v.steps.join('\n'),10),tips=field('Astuces',v.tips.join('\n'),5);
 const lines=t=>t.value.split('\n').map(s=>s.trim()).filter(Boolean);
 if(v.option)el(area,'small','Conserve le repère entre accolades pour la substitution automatique.');
 button(area,'Enregistrer',()=>run(async()=>{
   Object.assign(item,{name:name.value.trim(),category:cat.value.trim(),device:device.value.trim(),notes:notes.value.trim()});
   Object.assign(v,{base:Number(base.value),time:time.value.trim(),foods:lines(foods),steps:lines(steps),tips:lines(tips)});
   if(!valid(item))throw Error('Vérifie le titre, le nombre de personnes, les ingrédients et la préparation.');
   const f=file.files[0];if(f){
     if(f.size>125000)throw Error('Choisis une photo de 125 Ko maximum.');
     const src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('Photo illisible'));reader.readAsDataURL(f)});
     if(!imgOk(src))throw Error('Format de photo non reconnu.');item.photo=src
   }
   await write(r?data.recipes.map(x=>x.id===item.id?item:x):[...data.recipes,item]);reset();detail(item,j)
 }),'active')
}
function open(id){
 d.showModal();reset();screen('Mes recettes');
 run(async()=>{
   const state=await window.receptions.read();data=state.db;rev=state.version;data.recipes??=[];
   const r=data.recipes.find(x=>x.id===id);
   if(r)detail(r,id==='risotto'&&r.versions.length>1?1:0);else listing()
 })
}
$('openBook').onclick=()=>open();
document.querySelectorAll('[data-book]').forEach(x=>x.onclick=()=>open(x.dataset.book));
return {selector,ingredients,step}
})();
