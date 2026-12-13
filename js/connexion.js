'use strict';
// Connexion et déconnexion
$('signin').onsubmit=async e=>{
 e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;$('msg').textContent='Connexion en cours…';
 try{
 auth=null;
 auth=await request('/auth/v1/token?grant_type=password','POST',{email:$('mail').value.trim(),password:$('pass').value});
 const rows=await request(path+'?select=first_name,shopping_day&user_id=eq.'+auth.user.id);
 profile=rows[0]||{};render();$('login').hidden=true;$('home').hidden=false;$('msg').textContent='';
 if(!rows.length)$('edit').click();
 }catch(err){
 $('msg').textContent=auth?'Connexion réussie, mais lecture des réglages impossible. Vérifie les droits de la table.':err.message==='400'?'Vérifie ton adresse e-mail et ton mot de passe.':'Connexion impossible. Vérifie le réseau et la configuration Supabase.';
 auth=null;
 }finally{button.disabled=false;$('pass').value=''}
};
$('exit').onclick=()=>location.reload();
