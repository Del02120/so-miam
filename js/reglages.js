'use strict';
// Prénom et jour des courses
for(const [i,n] of ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'].entries())$('day').add(new Option(n,i+1));
$('edit').onclick=()=>{$('first').value=profile.first_name||'';$('day').value=profile.shopping_day||1;$('result').textContent='';$('prefs').showModal()};
$('close').onclick=()=>$('prefs').close();
$('settings').onsubmit=async e=>{
 e.preventDefault();let first_name=$('first').value.trim();if(!first_name)return;
 let b=e.target.querySelector('button');b.disabled=true;$('result').textContent='Enregistrement…';
 try{
 const rows=await request(path+'?on_conflict=user_id&select=first_name,shopping_day','POST',{user_id:auth.user.id,first_name,shopping_day:Number($('day').value)});
 profile=rows[0];render();$('result').textContent='Réglages enregistrés dans So’Miam.';
 }catch(err){$('result').textContent=err.message==='401'?'Session expirée. Reconnecte-toi.':'Enregistrement non confirmé. Vérifie ta connexion.'}
 finally{b.disabled=false}
};
