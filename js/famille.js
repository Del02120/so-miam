'use strict';
// Profils et présences habituelles
const days=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const states={variable:'À préciser',present:'Maison',absent:'Absent',cantine:'Cantine',exterieur:'Extérieur',menu_personnel:'Menu perso'};
let members=[],dirty=false,busy=false;
function draft(name,index){
 const usual_presence={};
 days.forEach((_,i)=>{
 for(const meal of ['midi','soir']){
 let val='variable';
 usual_presence[(i+1)+'_'+meal]=val;
 }});
 return {id:crypto.randomUUID(),user_id:auth.user.id,name,color:['#aac395','#afc6da','#edae9b','#beaede','#f3bcc9'][index]||'#bcd3ad',avatar:'',preferences:{},usual_presence,personal_menu:false,active:true,display_order:index};
}
function element(parent,tag,text=''){
 const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;
}
function changed(){dirty=true;$('notice').textContent='Modifications à enregistrer.'}
function card(m){
 const box=element($('people'),'details'),summary=element(box,'summary');
 function update(){summary.textContent=(m.avatar||'●')+'  '+(m.name||'Nouveau profil')+(m.active?'':' · En pause');summary.style.borderLeft='6px solid '+m.color}
 update();
 function field(title,obj,key,type='text'){
 const label=element(box,'label',title),input=element(label,'input');input.type=type;
 if(type==='checkbox'){label.className='check';input.checked=obj[key]}else{input.value=obj[key]||'';input.maxLength=key==='avatar'?10:200}
 input.oninput=()=>{obj[key]=type==='checkbox'?input.checked:input.value;changed();update()};
 }
 field('Prénom',m,'name');field('Couleur',m,'color','color');field('Emoji facultatif',m,'avatar');
 field('Profil actif',m,'active','checkbox');field('Menu personnel habituel',m,'personal_menu','checkbox');
 field('Aime',m.preferences,'likes');field('À éviter',m.preferences,'avoid');field('Portions habituelles',m.preferences,'portions');
 element(box,'h3','Présences habituelles');
 const grid=element(box,'div');grid.className='week';for(const t of ['','Midi','Soir'])element(grid,'b',t);
 days.forEach((day,i)=>{element(grid,'small',day);for(const meal of ['midi','soir']){
 const k=(i+1)+'_'+meal,s=element(grid,'select');s.setAttribute('aria-label',day+' '+meal);
 for(const [v,t] of Object.entries(states))s.add(new Option(t,v));
 s.value=m.usual_presence[k]||'variable';s.onchange=()=>{m.usual_presence[k]=s.value;changed()};
 }});
 return box;
}
function lock(flag){busy=flag;for(const id of ['plus','saveAll','back'])$(id).disabled=flag;$('people').inert=flag}
$('family').onclick=async()=>{
 $('people').replaceChildren();$('panel').showModal();$('notice').textContent='Chargement…';lock(true);dirty=false;
 try{
 members=await request(familyPath+'?user_id=eq.'+auth.user.id+'&order=display_order.asc');
 if(!members.length){
 members=[draft(profile.first_name||'',0)];
 $("notice").textContent='Ajoute tes profils puis enregistre la famille.';
 }else $('notice').textContent='';
 members.forEach(card);lock(false);
 }catch(e){$('notice').textContent='Lecture impossible. Reconnecte-toi puis réessaie.';lock(false);$('plus').disabled=$('saveAll').disabled=true}
};
$('plus').onclick=()=>{const m=draft('',members.length);members.push(m);const box=card(m);box.open=true;box.querySelector('input').focus();changed()};
$('back').onclick=()=>{if(!busy&&(!dirty||confirm('Quitter sans enregistrer les modifications ?')))$('panel').close()};
$('panel').oncancel=e=>{e.preventDefault();$('back').click()};
$('saveAll').onclick=async()=>{
 const rows=members.map((m,i)=>({id:m.id,user_id:auth.user.id,name:m.name.trim(),color:m.color,avatar:m.avatar,preferences:m.preferences,usual_presence:m.usual_presence,personal_menu:m.personal_menu,active:m.active,display_order:i}));
 if(rows.some(m=>!m.name)){$('notice').textContent='Complète chaque prénom.';return}
 lock(true);$('notice').textContent='Enregistrement…';
 try{
 const saved=await request(familyPath+'?on_conflict=id&select=id','POST',rows);
 if(saved.length!==rows.length)throw Error();
 dirty=false;$('notice').textContent='Profils enregistrés dans So’Miam.';
 }catch(e){$('notice').textContent=e.message==='401'?'Session expirée. Reconnecte-toi.':'Enregistrement non confirmé. Réessaie avant de fermer.'}
 finally{lock(false)}
};
