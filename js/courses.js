'use strict';
(()=>{
const seed=`Divers
Boissons|Eau|Jus|Apéritifs
Fruits|Pomelo|Oranges|Kiwis|Pommes
Légumes|Carottes|Pommes de terre|Tomates|Avocats|Salade|Endives|Concombre|Tomates cerises|Champignons
VPO|Cordon bleu|Nuggets|Poulet|Émincés de poulet|Saucisses|Dinde|Viande hachée
Bio|Noix
DPH
Ménage
Charcuterie|Jambon|Blanc de poulet|Bois de hêtre|Salami|Lardons|Knackis
Produits frais|Carottes râpées|Taboulé|Gnocchis|Raviolis|Tortellini|Croque|Pâte brisée|Flammekueche
Yaourts|Beurre|Activia|Fromage blanc|Yaourts|Yaourt Eve
Fromages|Fromage râpé|Kiri|VQR|Babybel|Fromages durs|Fromages mous|Mozzarella
Crèmerie|Surimi|Crème|Lait|Œufs
Surgelés|Pommes noisettes|Poissons et crustacés|Poisson préparé|Poissons panés|Légumes|Pizza|Feuilletés jambon-fromage|Snacks Intermarché|Steaks|Bun’s|Hachis / Lasagne
Pain|Goûter|Pain de mie|Pain céréales|Compotes|Sucre / Canderel|Pains à hamburger
Biscuits|Biscuits|Biscuits AS|Bonbons|BN|Chocolat
Petit déjeuner|Café|Nutella|Céréales enfant|Céréales adulte
Épicerie|Purée|Riz|Semoule|Sauce tomate|Spaghetti|Macaroni|Autres pâtes|Vinaigre / Huile|Béchamel|Herbes|Soupe Valentin|Conserves légumes|Conserves plat|Thon|Galettes pour wraps`;
const shop=element(document.body,'dialog');shop.id='shop';
shop.innerHTML=`<header><h2>Mes courses</h2><button id="leave">Retour</button></header>
<div class="tools"><label>Courses du <input type="date" id="trip"></label><button id="saveCart" class="green">Enregistrer</button></div>
<p role="status" id="statusCart"></p>
<div id="work"><div class="tools"><button id="filter"></button><button id="manage">Organiser</button><button id="newCat">＋ Rayon</button></div>
<div class="tools"><select id="format" aria-label="Format d’impression"><option>À acheter</option><option>Liste vierge</option><option>Liste complète</option></select><label>Taille du texte <select id="printSize"><option>Confort · 14 pt</option><option>Grand texte · 16 pt</option><option>Compact · 10 pt</option></select></label><button id="printCart">Imprimer</button></div>
<button id="emptyCart" style="color:#913c2b" hidden>Vider cette liste</button><div id="aisles"></div></div>`;
element(document.head,'style',`
#shop .line.sort{flex-wrap:wrap}#shop .line.sort span{min-width:120px}
#shop textarea{width:100%;font:16px system-ui;color:inherit;padding:10px;border:1px solid #d5dacb;border-radius:12px}
#shop .positionCart{padding:14px;background:#fce5dc;border-radius:14px}
#shop .positionCart select{display:block;width:100%;max-width:100%;margin:6px 0}
#shop .positionCart button{margin-right:8px}
#prepare,#shopping{cursor:pointer}#shop{width:min(94vw,800px);max-height:92dvh;padding:16px}
#shop .tools,#shop .line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0}
#shop .tools{justify-content:space-between}#shop button,#shop select{font-size:15px;padding:9px}
#shop .line{flex-wrap:nowrap;border-bottom:1px solid #edece2;padding:4px 0}
#shop .line label,#shop .line span{flex:1;overflow-wrap:anywhere;display:flex;align-items:center;gap:9px}
#shop input[type=checkbox]{width:23px;height:23px;flex:none;accent-color:#406745}
#shop input[type=number]{width:80px;padding:9px}#shop input[type=date]{width:auto;padding:7px}
#shop h3{background:#e2ebce;padding:10px;border-radius:12px;margin:18px 0 4px;overflow-wrap:anywhere}
#shop button[aria-pressed=true]{background:#fadbc8}#shop .line button{padding:7px}
#statusCart{margin:8px 0}#shop button:disabled{opacity:.55}
@media(max-width:480px){#shop{padding:10px}#shop .line{font-size:15px}}
`);
let cats,products,list,items,modified=false,editing=false,selected=false,pending=false,ready=false;
const uuid=()=>crypto.randomUUID(), owner=()=>auth.user.id;
function next(day){let t=new Date();t.setDate(t.getDate()+((day-t.getDay()+7)%7));return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')}
function category(name){return {id:uuid(),user_id:owner(),name,display_order:cats.length}}
function product(c,name){return {id:uuid(),user_id:owner(),name,category_id:c.id,usual_quantity:name==='Yaourt Eve'?8:1,unit:'unité',active:true,display_order:products.length}}
function init(){
 for(const line of seed.split('\n')){
 const [name,...names]=line.split('|'),c=category(name);cats.push(c);
 names.forEach(n=>products.push(product(c,n)));
 }
}
const rows=c=>products.filter(p=>p.category_id===c.id&&p.active);
const qty=p=>Number(items.get(p.id)?.quantity||0);
function change(){modified=true;message('Modifications à enregistrer')}
function message(text){$('statusCart').textContent=text}
function setQty(p,q){
 const r=items.get(p.id)||{id:uuid(),user_id:owner(),list_id:list.id,product_id:p.id};
 r.quantity=q;items.set(p.id,r);change();count();
}
function count(){$('filter').textContent=(selected?'Tout afficher':'À acheter')+' · '+products.filter(p=>p.active&&qty(p)>0).length}
function lock(flag){pending=flag;$('work').inert=flag;$('saveCart').disabled=flag||!ready;$('trip').disabled=flag;$('leave').disabled=flag}
const api='/rest/v1/somiam_';
const get=(table,query)=>request(api+table+'?user_id=eq.'+owner()+'&'+query);
let familyItem=null;
async function load(date){
 familyItem=null;
 suggestions.clear();
 ready=false;lock(true);$('work').hidden=true;message('Chargement…');$('trip').value=date;
 try{
 [cats,products]=await Promise.all(['categories','products'].map(t=>get(t,'order=display_order.asc')));
 if(!cats.length&&!products.length){init();modified=true}
 const found=await get('shopping_lists','shopping_date=eq.'+date+'&status=eq.preparation&order=created_at.desc&limit=1');
 list=found[0]||{id:uuid(),shopping_date:date,user_id:owner()};
 const lines=found.length?await get('shopping_items','list_id=eq.'+list.id):[];
 items=new Map(lines.filter(r=>r.product_id).map(r=>[r.product_id,r]));
 notes.clear();for(const r of lines)restoreLine(r);
 for(const p of products)if(!p.active&&qty(p))p.active=true;
 ready=true;editing=selected=false;$('work').hidden=false;draw();
 message(modified?'Nouveau catalogue · 95 articles. Clique sur Enregistrer.':!apply.hidden?'Ton catalogue actualisé est disponible.':'Coche un article ou indique sa quantité.');
 }catch(e){message('Lecture impossible. Reconnecte-toi puis réessaie.')}
 finally{lock(false)}
}
async function put(table,data){
 if(!data.length)return;
 const r=await fetch(base+api+table+'?on_conflict=id',{method:'POST',headers:{apikey,Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(data)});
 if(!r.ok)throw Error(table+' · '+r.status);
}
$('saveCart').onclick=async()=>{
 lock(true);message('Enregistrement…');
 try{
 cats.forEach((c,i)=>c.display_order=i);products.forEach((p,i)=>p.display_order=i);
 const lines=[];
 cats.forEach(c=>rows(c).forEach(p=>{let r=items.get(p.id);if(r)lines.push({id:r.id,user_id:owner(),product_id:p.id,list_id:list.id,name:storedName(p),quantity:r.quantity,unit:p.unit,category_name:c.name,display_order:lines.length})}));
 await put('categories',cats.map(({id,user_id,name,display_order})=>({id,user_id,name,display_order})));
 await put('products',products.map(({id,user_id,category_id,name,unit,usual_quantity,active,display_order,pack_size,pack_unit,quantity_per_person})=>({id,user_id,category_id,name,unit,usual_quantity,active,display_order,pack_size:pack_size??null,pack_unit:pack_unit??null,quantity_per_person:quantity_per_person??null})));
 await put('shopping_lists',[list]);await put('shopping_items',lines);
 try{localStorage.setItem(lastKey(),list.shopping_date)}catch{}
 modified=false;message('Catalogue et liste enregistrés.');
 if(familyItem){
   const {row,p}=familyItem;
   if(p.active&&qty(p)>0){
     try{await window.tableau.done(row,list.shopping_date);familyItem=null;message('Liste enregistrée · Demande prise en compte.')}
     catch{message('Liste enregistrée. Vérifie la demande dans le tableau familial avant de recommencer.')}
   }else{familyItem=null;message('Liste enregistrée · Article décoché, demande laissée en attente.')}
 }
 }catch(e){message('Sauvegarde incomplète · '+e.message+' · Réessaie avant de fermer.')}
 finally{lock(false)}
};
function btn(box,label,fn){const b=element(box,'button',label);b.onclick=fn;return b}
function move(box,a,obj,sub){
 for(const dir of [-1,1]){
 const other=sub[sub.indexOf(obj)+dir];
 btn(box,dir<0?'↑':'↓',()=>{let i=a.indexOf(obj),j=a.indexOf(other);[a[i],a[j]]=[a[j],a[i]];change();draw()}).disabled=!other;
 }}
function rename(o){const n=prompt('Nom',o.name)?.trim();if(n){o.name=n;change();draw()}}
function edit(p){
 const name=prompt('Article',p.name)?.trim();
 if(!name)return;

 const q=Number(prompt('Quantité habituelle à acheter',p.usual_quantity)?.replace(',','.'));
 if(!(q>0&&Number.isFinite(q)))return;

 const unit=prompt('Unité d’achat : paquet, boîte, unité, kg…',p.unit)?.trim();
 if(!unit)return;

 const raw=prompt('Contenu d’un emballage (laisser vide si aucun conditionnement)',p.pack_size??'');
 if(raw===null)return;

 let pack_size=null;
 let pack_unit=null;
 let quantity_per_person=null;

 if(raw.trim()!==''){
  pack_size=Number(raw.replace(',','.'));

  if(!Number.isFinite(pack_size)||pack_size<=0){
   alert('Indique une quantité supérieure à zéro.');
   return;
  }

  const type=prompt('Unité du contenu : portions, g ou ml',p.pack_unit||'portions');
  if(type===null)return;

  pack_unit=type.trim().toLowerCase();

  if(!['portions','g','ml'].includes(pack_unit)){
   alert('Choisis portions, g ou ml.');
   return;
  }

  const consumption=prompt(
   'Quantité consommée par personne ('+pack_unit+') · laisser vide si variable',
   p.quantity_per_person??''
  );

  if(consumption===null)return;

  if(consumption.trim()!==''){
   quantity_per_person=Number(consumption.replace(',','.'));

   if(!Number.isFinite(quantity_per_person)||quantity_per_person<=0){
    alert('Indique une quantité supérieure à zéro.');
    return;
   }
  }
 }

 Object.assign(p,{
  name,
  usual_quantity:q,
  unit,
  pack_size,
  pack_unit,
  quantity_per_person
 });

 change();
 draw();
}
const key=s=>s.trim().toLocaleLowerCase('fr');
function arrange(p,c,before){
 const others=rows(c).filter(x=>x!==p);
 if(others.some(x=>key(x.name)===key(p.name)))return alert('Cet article existe déjà dans ce rayon.');
 products.splice(products.indexOf(p),1);
 p.category_id=c.id;
 const at=before?products.indexOf(before):others.length?products.indexOf(others.at(-1))+1:products.length;
 products.splice(at,0,p);change()
}
function place(line,p){
 shop.querySelector('.positionCart')?.remove();
 const box=document.createElement('div');box.className='positionCart';line.after(box);
 const dest=element(element(box,'label','Rayon'),'select'),pos=element(element(box,'label','Position'),'select');
 for(const c of cats)dest.add(new Option(c.name,c.id));
 dest.value=p.category_id;
 const target=()=>cats.find(c=>c.id===dest.value);
 function options(){
   pos.replaceChildren();
   const sub=rows(target()).filter(x=>x!==p);
   sub.forEach((x,i)=>pos.add(new Option((i+1)+' · Avant '+x.name,x.id)));
   pos.add(new Option((sub.length+1)+' · En fin de rayon',''));
   const cur=rows(target());pos.value=dest.value===p.category_id?cur[cur.indexOf(p)+1]?.id||'':''
 }
 dest.onchange=options;options();
 btn(box,'Valider',()=>{
   const c=target();arrange(p,c,rows(c).find(x=>x.id===pos.value));draw();
   document.getElementById('cart-'+p.id)?.scrollIntoView({block:'center'})
 }).className='green';
 btn(box,'Annuler',()=>box.remove())
}
const oldSeed="Divers\nBoissons|Eau|Jus|Apéritifs\nFruits|Pomelo|Oranges|Kiwis|Pommes\nLégumes|Carottes|Pommes de terre|Tomates|Avocats|Salade|Endives\nVPO|Cordon bleu|Nuggets|Poulet|Hachis|Saucisses\nBio|Noix|Biscuits Val\nDPH\nMénage\nCharcuterie|Jambon|Blanc de poulet|Bois de hêtre|Salami|Lardons|Knackis\nProduits frais|Carottes râpées|Taboulé|Gnocchis|Raviolis|Tortellini|Croque|Pâte brisée\nYaourts|Beurre|Yaourts AS|Fromage blanc|Yaourt Valentin|Danette|Yaourt Eve|Yaourt Sylvain\nFromages|Fromage râpé|Kiri|VQR|Babybel|Fromages durs|Fromages\nCrèmerie|Surimi|Crème|Lait|Œufs\nSurgelés|Pommes noisettes|Poissons et crustacés|Poisson préparé|Nuggets|Légumes|Pizza|Steaks|Bun’s|Hachis / Lasagne\nPain|Goûter|Pain de mie|Pain Valentin|Pain céréales|Compotes|Sucre / Canderel\nBiscuits|Biscuits|Biscuits AS|Bonbons|BN|Choco|Barres Valentin\nPetit déjeuner|Café|Nutella|Céréales enfant|Céréales adulte\nÉpicerie|Purée|Riz|Semoule|Sauce tomate|Spaghetti|Macaroni|Autres pâtes|Vinaigre / Huile|Béchamel|Herbes|Soupe Valentin|Conserves légumes|Conserves plat";
function upgrade(){
 const backup=products.slice(),used=new Set(),sorted=[];
 const aliases={'Yaourts|Activia':'Yaourts AS','Yaourts|Yaourts':'Yaourt Sylvain','Biscuits|Chocolat':'Choco','Surgelés|Poissons panés':'Nuggets'};
 const original=new Set(oldSeed.split('\n').flatMap(l=>{const [n,...ps]=l.split('|');return ps.map(x=>n+'|'+x)}));
 for(const l of seed.split('\n')){
   const [name,...ps]=l.split('|');
   let c=cats.find(x=>key(x.name)===key(name));
   if(!c){c=category(name);cats.push(c)}
   for(const n of ps){
     const alias=aliases[name+'|'+n];
     const available=backup.filter(p=>!used.has(p));
     let p=available.find(x=>x.category_id===c.id&&key(x.name)===key(n))||
       available.find(x=>x.category_id===c.id&&x.name===alias)||
       available.find(x=>key(x.name)===key(n)&&!original.has((cats.find(y=>y.id===x.category_id)?.name)+'|'+x.name));
     if(!p)p=product(c,n);
     used.add(p);Object.assign(p,{category_id:c.id,name:n,active:true});sorted.push(p)
   }
 }
 for(const p of backup)if(!used.has(p)){
   const cat=cats.find(c=>c.id===p.category_id);
   if(original.has(cat?.name+'|'+p.name)&&!qty(p))p.active=false;
   sorted.push(p)
 }
 products=sorted;change();selected=false;editing=false;draw();shop.scrollTop=0;
 message('Catalogue actualisé · Vérifie puis clique sur Enregistrer. Les articles personnels et les achats en cours sont conservés.')
}
const apply=btn($('work'),'Appliquer mon catalogue · 95 articles',()=>{
 if(confirm('Reprendre les 95 articles et leur ordre ? Les anciennes lignes retirées seront mises en pause sauf si elles sont cochées pour cette date. Rien ne sera enregistré avant Enregistrer.'))upgrade()
});
$('work').prepend(apply);
function extra(c){
 const name=prompt('Nouvel article dans '+c.name)?.trim();if(!name)return;
 if(rows(c).some(p=>key(p.name)===key(name)))return alert('Cet article est déjà dans ce rayon.');
 products.push(product(c,name));change();draw()
}
const notes=new Map();
const sep=' — ';
// Les besoins des menus sont séparés des notes manuscrites dans la ligne sauvegardée.
const marker='\n⟦SoMiam64⟧';
function storedName(p){
 const manual=notes.get(p.id)?.trim()||'',auto=suggestions.get(p.id);
 return p.name+(manual?sep+manual:'')+(auto?marker+JSON.stringify(auto):'')
}
function restoreLine(r){
 let text=r.name||'';
 const pos=text.lastIndexOf(marker);
 if(pos>=0){
  try{
   const help=JSON.parse(text.slice(pos+marker.length));
   if(typeof help==='string'||(help?.pieces>0&&typeof help.text==='string')){suggestions.set(r.product_id,help);text=text.slice(0,pos)}
  }catch{}
 }
 const name=products.find(p=>p.id===r.product_id)?.name;
 const note=text===name?'':name&&text.startsWith(name+sep)?text.slice(name.length+sep.length):text.split(sep).slice(1).join(sep);
 notes.set(r.product_id,note)
}
function noteBox(parent,p){
 const n=element(parent,'textarea');n.rows=['DPH','Ménage'].includes(parent.lastElementChild?.textContent)||p.name==='À prévoir'?5:3;n.placeholder='Note à imprimer · une ligne par produit';
 n.setAttribute('aria-label','Précisions · '+p.name);
 n.value=notes.get(p.id)||'';
 n.oninput=()=>{
   notes.set(p.id,n.value);change();
   if(n.value.trim()&&!qty(p)){
     setQty(p,1);const row=document.getElementById('cart-'+p.id);
     row.querySelector('input[type=checkbox]').checked=true;row.querySelector('input[type=number]').value=1
   }
 }
}

function draw(){
 apply.hidden=!products.some(p=>p.active&&['Yaourts AS','Yaourt Valentin','Biscuits Val','Pain Valentin','Barres Valentin','Yaourt Sylvain'].includes(p.name));

 $('emptyCart').hidden=!editing||!items.size; const root=$('aisles');root.replaceChildren();count();$('newCat').hidden=!editing;$('manage').textContent=editing?'Terminer':'Organiser';
 for(const c of cats){
 const all=rows(c),shown=all.filter(p=>!selected||qty(p)>0);
 if(selected&&!shown.length)continue;
 const h=element(root,'h3',c.name);
 if(editing){move(h,cats,c,cats);btn(h,'Renommer',()=>rename(c))}
 for(const p of shown){
 const line=element(root,'div');line.className='line';line.id='cart-'+p.id;
 if(editing){line.classList.add('sort');element(line,'span',p.name);btn(line,'Déplacer',()=>place(line,p));move(line,products,p,all);btn(line,'Modifier',()=>edit(p));
 btn(line,'Pause',()=>{if(qty(p))return alert('Décoche cet article avant de le mettre en pause.');p.active=false;change();draw()});continue}
 const lab=element(line,'label'),cb=element(lab,'input');cb.type='checkbox';cb.checked=qty(p)>0;
 element(lab,'span',p.name+(p.unit==='unité'?'':' · '+p.unit));
 const n=element(line,'input');n.type='number';n.step='any';n.min=0;n.placeholder='0';n.value=qty(p)||'';n.setAttribute('aria-label','Quantité '+p.name);
 cb.onchange=()=>{setQty(p,cb.checked?suggestions.get(p.id)?.pieces||Number(p.usual_quantity)||1:0);n.value=qty(p)||'';if(selected)draw()};
 n.oninput=()=>{const q=Math.max(0,Number(n.value)||0);setQty(p,q);cb.checked=!!q};
 if(suggestions.has(p.id)){
 line.classList.add('propose');
 const hint=suggestions.get(p.id);
 const text=hint.pieces?[(!hint.removed&&qty(p)!==hint.pieces?'Besoin · '+hint.pieces:''),hint.text].filter(Boolean).join(' · '):'Prévu · '+hint;
 if(text)element(root,'small',text).className='besoin'
 }
 if(['Légumes','Conserves légumes','Conserves plat','Yaourts','Activia'].includes(p.name)||['DPH','Ménage'].includes(c.name)||notes.get(p.id))noteBox(root,p);
 n.onchange=()=>{n.value=qty(p)||'';if(selected&&!qty(p))draw()};
 }
 if(!selected&& !editing && ['DPH','Ménage'].includes(c.name)&&!all.some(p=>p.name==='À prévoir')){
 const field=element(root,'textarea');field.rows=5;field.placeholder='Liste libre · un produit par ligne';field.setAttribute('aria-label',c.name);
 let p;
 field.oninput=()=>{
 if(!p){p=product(c,'À prévoir');products.push(p)}
 notes.set(p.id,field.value);setQty(p,field.value.trim()?1:0)
 };
 
 }
 if(!selected)btn(root,'＋ Article',()=>extra(c));
 if(editing)products.filter(p=>!p.active&&p.category_id===c.id).forEach(p=>btn(root,'Réactiver '+p.name,()=>{p.active=true;change();draw()}));
 }
}
$('newCat').onclick=()=>{const name=prompt('Nom du rayon')?.trim();if(name){cats.push(category(name));change();draw()}};
$('emptyCart').onclick=async()=>{
 if(!ready||pending||!editing||!items.size)return;
 shop.scrollTop=0;
 if(modified)return message('Enregistre tes modifications ou rouvre la liste enregistrée avant de la vider.');
 const user=owner(),id=list.id,date=list.shopping_date,label=date.split('-').reverse().join('/');
 if(!id||list.user_id!==user||date!==$('trip').value)return message('Rouvre la liste pour vérifier sa date.');
 if(!confirm('Vider définitivement la liste du '+label+' ? Toutes les coches, quantités et notes de cette liste seront effacées. Le catalogue et les autres dates seront conservés.'))return;
 lock(true);message('Suppression en cours…');
 try{
 const query='list_id=eq.'+encodeURIComponent(id);
 await request(api+'shopping_items?user_id=eq.'+encodeURIComponent(user)+'&'+query,'DELETE');
 if(owner()!==user||list.id!==id)throw Error();
 const left=await get('shopping_items',query+'&select=id&limit=1');
 if(!Array.isArray(left)||left.length)throw Error();
 familyItem=null;items.clear();notes.clear();suggestions.clear();selected=editing=modified=false;draw();
 message('Liste du '+label+' vidée. Ton catalogue est conservé.');
 }catch(e){ready=false;$('work').hidden=true;message('Suppression non confirmée. Ferme et rouvre Mes courses pour vérifier la liste.')}
 finally{lock(false)}
};
$('manage').onclick=()=>{editing=!editing;selected=false;draw()};
$('filter').onclick=()=>{selected=!selected;editing=false;draw()};
$('trip').onchange=()=>{if(modified||!$('trip').value){$('trip').value=list?.shopping_date||'';if(modified)message('Enregistre avant de changer de date.');return}load($('trip').value)};
$('leave').onclick=()=>{if(!pending&&(!modified||confirm('Quitter sans enregistrer ?'))){modified=false;shop.close()}};
shop.oncancel=e=>{e.preventDefault();$('leave').click()};
const suggestions=new Map();
const lastKey=()=>'somiam-trip-'+owner();
window.ajoutFamilial=async(date,row,rayon,back)=>{
 if(shop.open||pending)return;
 shop.onclose=()=>{shop.onclose=null;back()};
 shop.showModal();await load(date);if(!ready||!shop.open)return;
 const name=row.product_name.trim(),n=key(name);
 let p=products.find(x=>x.active&&key(x.name)===n);
 if(!p&&n==='sucre')p=products.find(x=>x.active&&key(x.name)==='sucre / canderel');
 if(!p){
   const c=cats.find(x=>x.id===rayon)||cats.find(x=>x.name==='Divers')||cats[0];
   if(!c)return message('Crée un rayon avant de continuer.');
   p=product(c,name);products.push(p)
 }
 familyItem={row,p};
 setQty(p,Math.max(qty(p),Number(row.quantity)||1));
 draw();shop.scrollTop=0;
 message(p.name+' · '+cats.find(c=>c.id===p.category_id)?.name+' · Vérifie la quantité puis clique sur Enregistrer pour valider la demande.');
};
$('shopping').onclick=()=>{
 let date=next(profile.shopping_day||1);
 try{const last=localStorage.getItem(lastKey());if(last&&last>=next(new Date().getDay()))date=last}catch{}
 shop.showModal();load(date)
};
 function calculatePack(p,r){
 const pack=Number(p.pack_size);
 const unit=p.pack_unit;
 const perPerson=Number(p.quantity_per_person)||0;

 if(!(pack>0)||!unit||r.boxes||!r.needs?.length)return null;

 let total=0;

 for(const f of r.needs){
  if(f.optional)return null;

  const raw=f.raw.trim();

  const match=raw.match(
   /^(½|\d+(?:[.,]\d+)?)\s+(?:(kg|g|ml|cl|l)(?=\s|$)\s*)?/i
  );

  if(match&&!f.combo){
   let amount=match[1]==='½'?0.5:Number(match[1].replace(',','.'));
   let sourceUnit=match[2]?.toLowerCase()||'portions';

   const rest=raw.slice(match[0].length).trim();

   if(/^(à\s+\d|\/|cubes?\b|pincées?\b|c\.\s)/i.test(rest))return null;

   if(sourceUnit==='kg'){
    amount*=1000;
    sourceUnit='g';
   }

   if(sourceUnit==='l'){
    amount*=1000;
    sourceUnit='ml';
   }

   if(sourceUnit==='cl'){
    amount*=10;
    sourceUnit='ml';
   }

   if(sourceUnit!==unit)return null;

   total+=amount*(f.recipe?1:f.count);

  }else{
   if(f.recipe)return null;

   if(perPerson>0){
    total+=perPerson*f.count;
   }else if(unit==='portions'&&r.pieces){
    total+=f.count;
   }else{
    return null;
   }
  }
 }

 if(!(total>0))return null;

 return {
  total,
  quantity:Math.ceil(total/pack)
 };
}
$('prepare').onclick=()=>window.dimanche.open(get,next(profile.shopping_day||1),async(date,rows)=>{
 shop.showModal();await load(date);if(!ready)return;
 const norm=window.dimanche.norm,paused=[];
 let added=0;
 for(const r of rows){
 const id=norm(r.name);
 let p=products.find(x=>x.active&&norm(x.name)===id);
 if(!p&&products.some(x=>norm(x.name)===id)){paused.push(r.name);continue}
 if(!p){
 const aisle=[[/^fruit/,'Fruits'],[/echalote|courgette/,'Légumes'],[/parmesan|fromage/,'Fromages'],[/chorizo/,'Charcuterie'],[/vin blanc/,'Boissons'],[/farine|levure|bouillon|sel|poivre|paprika|maizena|poulain|lentilles|vermicelles|tartiner/,'Épicerie'],[/^pain/,'Pain']].find(([re])=>re.test(id))?.[1]||'Divers';
 const c=cats.find(x=>x.name===aisle)||cats.find(x=>x.name==='Divers')||cats[0];
 p=product(c,r.name);products.push(p);change()
 }
 const details=[...r.details].map(([t,n])=>n===1?t:n+' × '+t);
 const extra=details.join(' / ');
 const help=[r.dates.size+' repas',r.portions?r.portions+' portion'+(r.portions>1?'s':'')+' hors recettes':'',extra].filter(Boolean).join(' · ');
 // Ancienne liste : reconnaître uniquement un détail généré identique.
 if(extra&&!suggestions.has(p.id)&&notes.get(p.id)===extra)notes.delete(p.id);
 const old=suggestions.get(p.id);

let autoQty=r.quantity||null;
let calculated=false;
let packText='';

const pack=Number(p.pack_size);

if(pack>0&&p.pack_unit==='portions'&&!r.boxes){

 const need=r.pieces
  ?Number(r.quantity||0)
  :r.details.size===0
   ?Number(r.portions||0)
   :0;

 if(need>0){
  autoQty=Math.ceil(need/pack);
  calculated=true;
  packText=need+' portions nécessaires · '+
   pack+' par emballage · '+
   autoQty+' à acheter';
 }
}

if(r.pieces||calculated){
 const auto=typeof old==='string'
  ?Number(p.usual_quantity)||1
  :old?.pieces;

 if(items.has(p.id)&&(
  (old?.removed&&qty(p)===0)||
  (qty(p)>0&&qty(p)===auto&&auto!==autoQty)
 )){
  setQty(p,autoQty);
 }

 suggestions.set(p.id,{
  pieces:autoQty,
  text:[packText,extra].filter(Boolean).join(' · ')
 });

}else{
 suggestions.set(p.id,help);
}

if(!items.has(p.id)){
 setQty(p,autoQty||Number(p.usual_quantity)||1);
 added++;
}
 }
 for(const [id,old] of suggestions){
 if(!old?.pieces||old.removed||rows.some(r=>norm(r.name)===norm(products.find(p=>p.id===id)?.name)))continue;
 const p=products.find(p=>p.id===id);
 if(p&&qty(p)===old.pieces){setQty(p,0);suggestions.set(id,{pieces:old.pieces,text:'Absent des menus',removed:true})}
 }
 draw();shop.scrollTop=0;
 message(added+' article(s) coché(s) en plus. En vert, les suggestions des menus. Vérifie les quantités d’achat et les plats sans fiche puis enregistre.'+(paused.length?' En pause · '+paused.join(', '):''))
});

$('printCart').onclick=()=>{
 const mode=$('format').selectedIndex;
 if(!mode&&!products.some(p=>p.active&&qty(p)))return message('Coche au moins un article.');
 const w=window.open('','_blank');if(!w)return message('Autorise la fenêtre d’impression dans le navigateur.');
 const d=w.document;d.title='So’Miam '+list.shopping_date;
 const [pt,columns,height,check]=[[14,3,7.2,4.6],[16,2,8.5,5],[10,3,5,3]][$('printSize').selectedIndex]||[14,3,7.2,4.6];
 element(d.head,'style',`
 @page{size:A4 portrait;margin:10mm}
 *{box-sizing:border-box}
 body{font:${pt}pt/1.16 Arial,sans-serif;color:#111;margin:0}
 main{columns:${columns};column-gap:5mm;column-rule:.25mm solid #bbb}
 h2{font-size:${pt+4}pt;margin:0 0 4mm}
 section{break-inside:avoid;margin:0 0 2.5mm}
 h3{font-size:${pt+1}pt;line-height:1.15;border-bottom:.45mm solid #222;margin:0 0 1mm;padding-bottom:.6mm;break-after:avoid;overflow-wrap:anywhere}
 div{display:flex;align-items:center;gap:1.4mm;min-height:${height}mm;break-inside:avoid;overflow-wrap:anywhere;padding:.35mm 0}
 div:before{content:'';border:.35mm solid #333;width:${check}mm;height:${check}mm;flex:none;box-sizing:border-box}
 b{margin-left:auto;font-variant-numeric:tabular-nums;max-width:40%;text-align:right}
 div.blank:after{content:'';flex:1;border-bottom:.25mm solid #777;height:${check}mm}
 @media screen{body{width:190mm;margin:10mm auto}}
 `);
 element(d.body,'h2','So’Miam · '+(mode===1?'Liste vierge':list.shopping_date.split('-').reverse().join('/')));
 const main=element(d.body,'main');
 for(const c of cats){const ps=rows(c).filter(p=>mode||qty(p));if(!ps.length&&!mode)continue;
 const box=element(main,'section');element(box,'h3',c.name);
 for(const p of ps){if(mode!==1&&p.name==='À prévoir'&&notes.get(p.id)?.trim()){for(const t of notes.get(p.id).split('\n'))if(t.trim())element(box,'div',t.trim());continue}
 const row=element(box,'div',p.name+(mode!==1&&notes.get(p.id)?.trim()?' · '+notes.get(p.id).trim().split('\n').join(' / '):''));element(row,'b',mode===1||!qty(p)?'____':qty(p).toLocaleString('fr-FR')+(p.unit==='unité'?'':' '+p.unit))}
 if(!ps.length)element(box,'div').className='blank';
 }
 for(let i=0;i<4;i++)element(main,'div').className='blank';
 w.focus();w.print();
};
})();
