'use strict';
// Session propre à So’Miam. Seul le client Supabase gère les jetons.
(()=>{
 const key='somiam-auth-v3', form=$('signin'), submit=form.querySelector('button');
 const msg=t=>$('msg').textContent=t;
 let client,store,leaving=false;
 function connect(target){
   store=target;
   if(!window.supabase)throw Error('sdk');
   client=window.supabase.createClient(base,apikey,{auth:{
     storageKey:key+(target===localStorage?'-saved':'-tab'),storage:target,
     persistSession:true,autoRefreshToken:true,detectSessionInUrl:false
   }});
   client.auth.onAuthStateChange((event,session)=>{
     if(leaving)return;
     if(auth && (event==='SIGNED_OUT'||(session&&auth.user.id!==session.user.id))){
       leaving=true;location.reload();return;
     }
     if(auth&&session)auth=session;
   });
 }
 async function home(session){
   auth=session;
   const rows=await request(path+'?select=first_name,shopping_day&user_id=eq.'+auth.user.id);
   if(!rows.length){await window.tableau.enter();return}
   profile=rows[0];render();
   $('login').hidden=true;$('home').hidden=false;msg('');
   window.tableau?.badge();
 }
 function problem(e){
   if(e.message==='sdk')msg('Module de connexion indisponible. Recharge la page avec une connexion Internet.');
   else if(auth)msg('Réglages indisponibles. Recharge la page pour réessayer.');
   else if(e.code==='invalid_credentials')msg('Vérifie ton adresse e-mail et ton mot de passe.');
   else msg('Connexion indisponible. Vérifie le réseau et recharge la page.');
 }
 async function resume(){
   submit.disabled=true;
   try{
     const saved=localStorage.getItem(key+'-saved');
     const tab=sessionStorage.getItem(key+'-tab');
     if(!saved&&!tab)return;
     form.hidden=true;msg('Ouverture de So’Miam…');
     $('remember').checked=!!saved;
     connect(saved?localStorage:sessionStorage);
     const {data,error}=await client.auth.getSession();
     if(error)throw error;
     if(data.session)await home(data.session);
     else{msg('Session terminée. Reconnecte-toi.');form.hidden=false}
   }catch(e){problem(e);form.hidden=false}
   finally{submit.disabled=false}
 }
 form.onsubmit=async e=>{
   e.preventDefault();submit.disabled=true;msg('Connexion en cours…');
   try{
     const target=$('remember').checked?localStorage:sessionStorage;
     if(client&&store!==target){client.auth.stopAutoRefresh();client=null}
     if(!client)connect(target);
     const {data,error}=await client.auth.signInWithPassword({email:$('mail').value.trim(),password:$('pass').value});
     if(error)throw error;
     await home(data.session);
   }catch(err){problem(err)}
   finally{submit.disabled=false;$('pass').value=''}
 };
 $('exit').onclick=async()=>{
   leaving=true;auth=null;$('memberBoard').hidden=true;$('home').hidden=true;$('login').hidden=false;form.hidden=true;msg('Déconnexion…');
   try{await client.auth.signOut({scope:'local'})}
   finally{
     store.removeItem(key+(store===localStorage?'-saved':'-tab'));
     sessionStorage.removeItem(key+'-tab');
     location.reload();
   }
 };
 resume();
})();
