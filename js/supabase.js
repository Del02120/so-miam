'use strict';
// Accès aux données et session en mémoire
const $=id=>document.getElementById(id);
let auth=null,profile={};
async function request(url,method='GET',body){
 const headers={apikey,'Content-Type':'application/json'};
 if(auth)headers.Authorization='Bearer '+auth.access_token;
 if(method==='POST'&&(url.startsWith(path)||url.startsWith(familyPath)))headers.Prefer='resolution=merge-duplicates,return=representation';
 const response=await fetch(base+url,{method,headers,body:JSON.stringify(body),cache:'no-store',redirect:'error'});
 if(!response.ok)throw Error(String(response.status));
 return response.status===204?null:response.json();
}
