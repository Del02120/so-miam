'use strict';
// So’Miam v3. Export, contrôle et restauration sur confirmation.
(() => {
const panel = document.getElementById('prefs');
if (!panel || document.getElementById('somiam-backup')) return;
const section = document.createElement('section');
section.id = 'somiam-backup';
section.style.cssText = 'display:block;width:100%;box-sizing:border-box;padding:18px;border-radius:16px;background:#f3f5ef;text-align:left;overflow-wrap:break-word;border-top:1px solid #d5dacb;margin-top:18px;padding-top:12px';
section.innerHTML = `
    <h3 style="margin:4px 0">Mes sauvegardes</h3>
    <p>Copie des données enregistrées et des choix locaux de cet appareil. Garde ce fichier privé.</p>
    <div style="display:flex;flex-wrap:wrap;gap:10px">
      <button type="button" class="green">Créer ma sauvegarde</button>
      <button type="button">Vérifier un fichier</button>
    </div>
    <input type="file" accept=".json,application/json" hidden>
    <p role="status" style="white-space:pre-line;overflow-wrap:anywhere"></p>
<a hidden style="color:#234832;text-decoration:underline;font-weight:bold">Télécharger ma sauvegarde</a>`;
panel.appendChild(section);
const [create, check] = section.querySelectorAll('button');
const input = section.querySelector('input'), link = section.querySelector('a');
const status = section.querySelector('[role=status]');
const names = ['settings','profiles','menu_cycles','menu_templates','menu_exceptions',
'presence','categories','products','shopping_lists','shopping_items','receptions',
'family_members','family_board','presence_requests','shared_menus'];
const field = name => names.indexOf(name) >= 11 ? 'owner_id' : 'user_id';
const order = {settings:'user_id',receptions:'user_id',
menu_templates:'cycle_id,week_number,day_number,meal_type',
menu_exceptions:'meal_date,meal_type,menu_type'};
let url, generation = 0;
function clearLink() {
if (url) URL.revokeObjectURL(url);
url = null;
link.removeAttribute('href');
link.hidden = true;
}
panel.addEventListener('close', () => {
generation++;
clearLink();
status.textContent = '';
input.value = '';
});
function owner() {
if (!auth?.user?.id || $('home').hidden) throw Error('Reconnecte-toi à ton compte principal.');
return auth.user.id;
}
async function read(name,id) {
const rows = [];
let total;
do {
const q = new URLSearchParams({[field(name)]:'eq.'+id,order:order[name]||'id',
limit:'250',offset:String(rows.length)});
const r = await fetch(base+'/rest/v1/somiam_'+name+'?'+q,{
method:'GET',cache:'no-store',redirect:'error',
headers:{apikey,Authorization:'Bearer '+auth.access_token,Prefer:'count=exact'},
signal:AbortSignal.timeout(30000)
});
if (r.status===401) throw Error('Session expirée. Reconnecte-toi.');
const range = r.headers.get('content-range')?.match(/^(?:(\d+)-(\d+)|\*)\/(\d+)$/);
if (!r.ok || !range) throw Error('Lecture impossible pour '+name+' ('+r.status+').');
const batch = await r.json();
const count = Number(range[3]);
if ((total!==undefined && total!==count) || !Array.isArray(batch) ||
(count && (Number(range[1])!==rows.length || !batch.length ||
Number(range[2])+1!==rows.length+batch.length)) ||
rows.length+batch.length>count) throw Error('Lecture incomplète pour '+name+'. Réessaie.');
total=count;
rows.push(...batch);
} while (rows.length<total);
return rows;
}
async function digest(data) {
const bytes = new TextEncoder().encode(JSON.stringify(data));
const hash = await crypto.subtle.digest('SHA-256',bytes);
return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
async function verify(file,id) {
const d = file?.sauvegarde, t = d?.tables;
if (d?.application!=='SoMiam' || d.version!==1 || !t ||
!Number.isFinite(Date.parse(d.date)) || !d.local ||
!Object.hasOwn(d.local,'alimentsVacances') || !Object.hasOwn(d.local,'dateCourses'))
throw Error('Format de sauvegarde So’Miam non reconnu.');
if (await digest(d)!==file.sha256) throw Error('Le fichier a été modifié ou endommagé.');
if (d.compte!==id) throw Error('Cette copie appartient à un autre compte.');
for (const n of names) {
if (!Array.isArray(t[n]) || t[n].some(row=>row?.[field(n)]!==id))
throw Error('Rubrique absente ou incorrecte · '+n);
}
if (t.settings.length!==1) throw Error('Réglages du compte introuvables.');
const book=t.receptions[0]?.content;
return new Date(d.date).toLocaleString('fr-FR')+'\n'+
[t.profiles.length+' profils', (book?.recipes?.length||0)+' recettes',
(book?.groups?.length||0)+' groupes d’invités', (book?.events?.length||0)+' invitations',
t.products.length+' articles du catalogue',t.shopping_lists.length+' listes de courses'].join(' · ');
}
async function run(action) {
const tag=++generation;
start.disabled=create.disabled=check.disabled=true;
clearLink();
try {
const id=owner();
const result=await action(id);
if (tag!==generation || owner()!==id) return;
result();
} catch (e) {
if (tag===generation) status.textContent='Opération interrompue. '+(e instanceof SyntaxError ?
'Fichier ou données illisibles.' : e.message);
} finally { if(tag===generation) start.disabled=create.disabled=check.disabled=false; }
}
create.onclick=()=>run(async id=>{
const tables={};
for (let i=0;i<names.length;i++) {
if (!panel.open || owner()!==id) throw Error('Opération annulée.');
status.textContent='Préparation de la copie… '+(i+1)+' sur '+names.length;
tables[names[i]]=await read(names[i],id);
}
const local={alimentsVacances:JSON.parse(localStorage.getItem('somiam.foods.1.'+id)||'null'),
dateCourses:localStorage.getItem('somiam-trip-'+id)};
const date=new Date().toISOString();
const sauvegarde={application:'SoMiam',version:1,date,compte:id,tables,local};
const json=JSON.stringify({sauvegarde,sha256:await digest(sauvegarde)});
const summary=await verify(JSON.parse(json),id);
return ()=>{
url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
link.href=url;
link.download='SoMiam-'+date.replace(/[:.]/g,'-')+'.json';
link.hidden=false;
status.textContent='Copie prête à télécharger · '+summary+'\nClique sur le lien ci-dessous pour la conserver.';
};
});
check.onclick=()=>{input.value='';input.click()};
input.onchange=()=>{
const file=input.files[0];
if (!file || start.disabled) return;
run(async id=>{
status.textContent='Vérification locale…';
const summary=await verify(JSON.parse(await file.text()),id);
return ()=>{status.textContent='Fichier vérifié · '+summary+'\nAucune donnée modifiée.'};
});
};
const box=document.createElement('div');
box.style.cssText='display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:16px';
box.innerHTML=`
    <button type="button" style="background:#f9e3da;color:#422d21">Restaurer une sauvegarde</button>
    <input type="file" accept=".json,application/json" hidden>
    <div hidden>
      <h3>Aperçu de la restauration</h3>
      <p></p>
      <table style="width:100%;font-size:.92em;text-align:left"><thead><tr><th>Contenu</th><th>Actuel</th><th>Fichier</th></tr></thead><tbody></tbody></table>
      <p>Les données du fichier remplaceront celles de So’Miam, y compris les présences et les menus partagés. Les profils absents du fichier seront conservés. Une présence peut revenir à son ancien état même si la demande correspondante reste acceptée. Le tableau familial, les accès et les demandes de présence resteront inchangés. Si les réceptions sont absentes du fichier, les réceptions actuelles seront conservées.</p>
      <p>Ferme So’Miam sur tes autres appareils. Utilise uniquement tes propres fichiers. Les deux choix locaux seront appliqués sur cet appareil après la restauration en ligne.</p>
      <a style="color:#234832;text-decoration:underline;font-weight:bold">1. Télécharger la copie de sécurité</a>
      <p>2. Sélectionne à nouveau cette copie de sécurité pour vérifier son téléchargement.</p>
      <input type="file" accept=".json,application/json" style="width:100%;box-sizing:border-box">
      <button type="button" disabled style="width:100%;margin-top:12px;background:#823e25;color:white">3. Confirmer la restauration</button>
      <button type="button" style="width:100%;margin-top:8px">Annuler</button>
    </div>
   <p role="status" style="white-space:pre-line;overflow-wrap:anywhere"></p>`;
section.append(box);
const [start,apply,cancel]=box.querySelectorAll('button'), [source,safety]=box.querySelectorAll('input');
const preview=box.querySelector('div'), download=box.querySelector('a'), note=box.querySelector('[role=status]');
const labels={profiles:'Profils',menu_cycles:'Cycles',menu_templates:'Repas types',menu_exceptions:'Exceptions',presence:'Présences',categories:'Rayons',products:'Articles',shopping_lists:'Listes',shopping_items:'Lignes de courses',shared_menus:'Menus partagés'};
let plan=null, serial=0, busy=false, safetyUrl=null;
function reset(){
++serial;plan=null;source.value=safety.value='';preview.hidden=true;
if(safetyUrl) URL.revokeObjectURL(safetyUrl);
safetyUrl=null;download.removeAttribute('href');apply.disabled=true;
create.disabled=check.disabled=start.disabled=cancel.disabled=safety.disabled=false;
note.textContent='';
}
panel.addEventListener('close',()=>{if(!busy) reset()});
panel.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
cancel.onclick=reset;
start.onclick=()=>{reset();source.click()};
function localCopy(id){
return {alimentsVacances:JSON.parse(localStorage.getItem('somiam.foods.1.'+id)||'null'),dateCourses:localStorage.getItem('somiam-trip-'+id)};
}
function showCounts(old,t){
const body=box.querySelector('tbody');body.replaceChildren();
function line(title,x,y){
const tr=body.insertRow();
for(const v of [title,x,y])tr.insertCell().textContent=v;
}
for(const [k,v] of Object.entries(labels))line(v,old[k].length,t[k].length);
for(const [k,v] of Object.entries({recipes:'Recettes',groups:'Groupes',events:'Invitations'})){
const count=a=>a.receptions[0]?.content?.[k]?.length||0;
line(v,count(old),t.receptions.length?count(t):'Conservé');
}
}
source.onchange=async()=>{
const f=source.files[0];if(!f)return;
const seq=++serial;
clearLink();status.textContent='';start.disabled=create.disabled=check.disabled=true;
try{
const id=owner(), file=JSON.parse(await f.text());
const summary=await verify(file,id), target=file.sauvegarde;
if(target.tables.receptions.length>1 || (target.local.dateCourses!==null && typeof target.local.dateCourses!=='string'))throw Error('Format incompatible.');
const tables={};
for(const n of names){
if(seq!==serial||!panel.open)return;
if(owner()!==id)throw Error('Compte modifié.');
note.textContent='Lecture des données actuelles… '+(names.indexOf(n)+1)+' / 15';
tables[n]=await read(n,id);
}
const date=new Date().toISOString();
const before={application:'SoMiam',version:1,date,compte:id,tables,local:localCopy(id)};
const hash=await digest(before), backup={sauvegarde:before,sha256:hash};
await verify(backup,id);
if(seq!==serial||!panel.open)return;
if(owner()!==id)throw Error('Compte modifié.');
showCounts(tables,target.tables);
preview.querySelector('p').textContent='Fichier du '+summary.split('\n')[0]+'. Les nombres indiquent le contenu de chaque copie.';
safetyUrl=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
download.href=safetyUrl;download.download='SoMiam-securite-'+date.replace(/[:.]/g,'-')+'.json';
plan={id,before,target,hash};preview.hidden=false;note.textContent='';
}catch(e){if(seq===serial){reset();note.textContent='Aperçu impossible. '+e.message}}
};
safety.onchange=async()=>{
const p=plan,f=safety.files[0];apply.disabled=true;
if(!p||!f)return;
try{
const copy=JSON.parse(await f.text());await verify(copy,owner());
if(copy.sha256!==p.hash)throw Error();
if(plan===p){apply.disabled=false;note.textContent='Copie de sécurité vérifiée. Aucune modification effectuée.'}
}catch{if(plan===p)note.textContent='Sélectionne la copie de sécurité tout juste téléchargée.'}
};
apply.onclick=async()=>{
const p=plan;
if(!p||busy||apply.disabled)return;
if(!window.confirm('Remplacer tes données So’Miam par celles du '+new Date(p.target.date).toLocaleString('fr-FR')+' ? Les changements plus récents dans les rubriques remplacées seront perdus.'))return;
busy=true;apply.disabled=cancel.disabled=safety.disabled=true;
const closeButton=document.getElementById('close');if(closeButton)closeButton.disabled=true;
let sent=false,done=false;
try{
if(owner()!==p.id||JSON.stringify(localCopy(p.id))!==JSON.stringify(p.before.local))throw Error('Le compte ou les choix locaux ont changé. Recommence.');
note.textContent='Restauration en cours. Garde cette fenêtre ouverte.';
sent=true;
const r=await fetch(base+'/rest/v1/rpc/somiam_restaurer_v1',{
method:'POST',redirect:'error',headers:{apikey,Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json'},
body:JSON.stringify({source_doc:p.target,avant_doc:p.before,confirmation:'RESTAURER'})
});
const result=await r.json();
if(!r.ok && result.code && r.status<500){
sent=false;throw Error(result.code==='P0001'?result.message:'Restauration refusée ('+result.code+').');
}
if(!r.ok||result.ok!==true)throw Error();
done=true;
if(owner()!==p.id)throw Error();
const local=p.target.local;
for(const [key,value] of [['somiam.foods.1.'+p.id,local.alimentsVacances===null?null:JSON.stringify(local.alimentsVacances)],['somiam-trip-'+p.id,local.dateCourses]]){
if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
}
window.alert('Restauration terminée. So’Miam va se recharger.');location.reload();
}catch(e){
reset();
note.textContent=done?'Données en ligne restaurées. Vérifie les deux choix locaux après actualisation.':
sent?'Résultat incertain. Actualise So’Miam et vérifie tes données avant de recommencer.':
'Aucune restauration effectuée. '+e.message;
}finally{busy=false;if(closeButton)closeButton.disabled=false}
};
})();
