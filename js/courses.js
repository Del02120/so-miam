'use strict';
(()=>{
const seed=`Divers
Boissons|Eau|Jus|Apéritifs
Fruits|Pomelo|Oranges|Kiwis|Pommes
Légumes|Carottes|Pommes de terre|Tomates|Avocats|Salade|Endives
VPO|Cordon bleu|Nuggets|Poulet|Hachis|Saucisses
Bio|Noix|Biscuits Val
DPH
Ménage
Charcuterie|Jambon|Blanc de poulet|Bois de hêtre|Salami|Lardons|Knackis
Produits frais|Carottes râpées|Taboulé|Gnocchis|Raviolis|Tortellini|Croque|Pâte brisée
Yaourts|Beurre|Yaourts AS|Fromage blanc|Yaourt Valentin|Danette|Yaourt Eve|Yaourt Sylvain
Fromages|Fromage râpé|Kiri|VQR|Babybel|Fromages durs|Fromages
Crèmerie|Surimi|Crème|Lait|Œufs
Surgelés|Pommes noisettes|Poissons et crustacés|Poisson préparé|Nuggets|Légumes|Pizza|Steaks|Bun’s|Hachis / Lasagne
Pain|Goûter|Pain de mie|Pain Valentin|Pain céréales|Compotes|Sucre / Canderel
Biscuits|Biscuits|Biscuits AS|Bonbons|BN|Choco|Barres Valentin
Petit déjeuner|Café|Nutella|Céréales enfant|Céréales adulte
Épicerie|Purée|Riz|Semoule|Sauce tomate|Spaghetti|Macaroni|Autres pâtes|Vinaigre / Huile|Béchamel|Herbes|Soupe Valentin|Conserves légumes|Conserves plat`;
const shop=element(document.body,'dialog');shop.id='shop';
shop.innerHTML=`<header><h2>Mes courses</h2><button id="leave">Retour</button></header>
<div class="tools"><label>Courses du <input type="date" id="trip"></label><button id="saveCart" class="green">Enregistrer</button></div>
<p role="status" id="statusCart"></p>
<div id="work"><div class="tools"><button id="filter"></button><button id="manage">Organiser</button><button id="newCat">＋ Rayon</button></div>
<div class="tools"><select id="format" aria-label="Format d’impression"><option>À acheter</option><option>Liste vierge</option><option>Liste complète</option></select><button id="printCart">Imprimer</button></div>
<div id="aisles"></div></div>`;
element(document.head,'style',`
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
async function load(date){
 ready=false;lock(true);$('work').hidden=true;message('Chargement…');$('trip').value=date;
 try{
 [cats,products]=await Promise.all(['categories','products'].map(t=>get(t,'order=display_order.asc')));
 if(!cats.length&&!products.length){init();modified=true}
 const found=await get('shopping_lists','shopping_date=eq.'+date+'&status=eq.preparation&order=created_at.desc&limit=1');
 list=found[0]||{id:uuid(),shopping_date:date,user_id:owner()};
 const lines=found.length?await get('shopping_items','list_id=eq.'+list.id):[];
 items=new Map(lines.filter(r=>r.product_id).map(r=>[r.product_id,r]));
 ready=true;editing=selected=false;$('work').hidden=false;draw();
 message(modified?'Catalogue proposé depuis Numbers · Enregistre-le avant de changer de date.':'Coche un article ou indique sa quantité.');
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
 cats.forEach(c=>rows(c).forEach(p=>{let r=items.get(p.id);if(r)lines.push({id:r.id,user_id:owner(),product_id:p.id,list_id:list.id,name:p.name,quantity:r.quantity,unit:p.unit,category_name:c.name,display_order:lines.length})}));
 await put('categories',cats.map(({id,user_id,name,display_order})=>({id,user_id,name,display_order})));
 await put('products',products.map(({id,user_id,category_id,name,unit,usual_quantity,active,display_order})=>({id,user_id,category_id,name,unit,usual_quantity,active,display_order})));
 await put('shopping_lists',[list]);await put('shopping_items',lines);
 modified=false;message('Catalogue et liste enregistrés.');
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
 const name=prompt('Article',p.name)?.trim();if(!name)return;
 const q=Number(prompt('Quantité habituelle',p.usual_quantity)?.replace(',','.'));if(!(q>0&&Number.isFinite(q)))return;
 const unit=prompt('Unité',p.unit)?.trim();if(!unit)return;
 Object.assign(p,{name,usual_quantity:q,unit});change();draw()
}
function draw(){
 const root=$('aisles');root.replaceChildren();count();$('newCat').hidden=!editing;$('manage').textContent=editing?'Terminer':'Organiser';
 for(const c of cats){
 const all=rows(c),shown=all.filter(p=>!selected||qty(p)>0);
 if(selected&&!shown.length)continue;
 const h=element(root,'h3',c.name);
 if(editing){move(h,cats,c,cats);btn(h,'Renommer',()=>rename(c))}
 for(const p of shown){
 const line=element(root,'div');line.className='line';
 if(editing){element(line,'span',p.name);move(line,products,p,all);btn(line,'Modifier',()=>edit(p));
 btn(line,'Pause',()=>{if(qty(p))return alert('Décoche cet article avant de le mettre en pause.');p.active=false;change();draw()});continue}
 const lab=element(line,'label'),cb=element(lab,'input');cb.type='checkbox';cb.checked=qty(p)>0;
 element(lab,'span',p.name+(p.unit==='unité'?'':' · '+p.unit));
 const n=element(line,'input');n.type='number';n.step='any';n.min=0;n.placeholder='0';n.value=qty(p)||'';n.setAttribute('aria-label','Quantité '+p.name);
 cb.onchange=()=>{setQty(p,cb.checked?Number(p.usual_quantity)||1:0);n.value=qty(p)||'';if(selected)draw()};
 n.oninput=()=>{const q=Math.max(0,Number(n.value)||0);setQty(p,q);cb.checked=!!q};
 n.onchange=()=>{n.value=qty(p)||'';if(selected&&!qty(p))draw()};
 }
 if(!selected)btn(root,'＋ Article',()=>{const name=prompt('Nouvel article dans '+c.name)?.trim();if(name){products.push(product(c,name));change();draw()}});
 if(editing)products.filter(p=>!p.active&&p.category_id===c.id).forEach(p=>btn(root,'Réactiver '+p.name,()=>{p.active=true;change();draw()}));
 }
}
$('newCat').onclick=()=>{const name=prompt('Nom du rayon')?.trim();if(name){cats.push(category(name));change();draw()}};
$('manage').onclick=()=>{editing=!editing;selected=false;draw()};
$('filter').onclick=()=>{selected=!selected;editing=false;draw()};
$('trip').onchange=()=>{if(modified||!$('trip').value){$('trip').value=list?.shopping_date||'';if(modified)message('Enregistre avant de changer de date.');return}load($('trip').value)};
$('leave').onclick=()=>{if(!pending&&(!modified||confirm('Quitter sans enregistrer ?'))){modified=false;shop.close()}};
shop.oncancel=e=>{e.preventDefault();$('leave').click()};
$('prepare').onclick=$('shopping').onclick=()=>{shop.showModal();load(next(profile.shopping_day||1))};
$('printCart').onclick=()=>{
 const mode=$('format').selectedIndex;
 if(!mode&&!products.some(p=>p.active&&qty(p)))return message('Coche au moins un article.');
 const w=window.open('','_blank');if(!w)return message('Autorise la fenêtre d’impression dans le navigateur.');
 const d=w.document;d.title='So’Miam '+list.shopping_date;
 element(d.head,'style',`@page{size:A4 portrait;margin:9mm}body{font:10pt Arial;color:black;margin:0}main{columns:3;column-gap:5mm}h2{font-size:14pt}section{break-inside:avoid;margin-bottom:2mm}h3{font-size:10pt;border-bottom:1px solid;margin:0 0 1mm}div{display:flex;gap:1mm;align-items:center;min-height:5mm;break-inside:avoid;overflow-wrap:anywhere}div:before{content:'';border:1px solid;width:3mm;height:3mm;flex:none}b{margin-left:auto;white-space:nowrap} @media screen{body{max-width:800px;margin:30px auto}}`);
 element(d.body,'h2','So’Miam · '+(mode===1?'Liste vierge':list.shopping_date.split('-').reverse().join('/')));
 const main=element(d.body,'main');
 for(const c of cats){const ps=rows(c).filter(p=>mode||qty(p));if(!ps.length&&!mode)continue;
 const box=element(main,'section');element(box,'h3',c.name);
 for(const p of ps){const row=element(box,'div',p.name);element(row,'b',mode===1||!qty(p)?'____':qty(p).toLocaleString('fr-FR')+(p.unit==='unité'?'':' '+p.unit))}
 if(!ps.length)element(box,'div','________________');
 }
 for(let i=0;i<4;i++)element(main,'div','________________');
 w.focus();w.print();
};
})();
