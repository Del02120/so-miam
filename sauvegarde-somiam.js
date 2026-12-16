'use strict';
// Export en lecture seule. Aucun envoi de fichier, aucune restauration.
(() => {
  const panel = document.getElementById('prefs');
  if (!panel || document.getElementById('somiam-backup')) return;
  const section = document.createElement('section');
  section.id = 'somiam-backup';
  section.style.cssText = `
  display: block;
  width: 100%;
  box-sizing: border-box;
  border-top: 1px solid #d5dacb;
  margin-top: 20px;
  padding: 18px;
  border-radius: 16px;
  background: #f3f5ef;
  text-align: left;
  overflow-wrap: break-word;
`;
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
    create.disabled=check.disabled=true;
    clearLink();
    try {
      const id=owner();
      const result=await action(id);
      if (tag!==generation || owner()!==id) return;
      result();
    } catch (e) {
      if (tag===generation) status.textContent='Opération interrompue. '+(e instanceof SyntaxError ?
        'Fichier ou données illisibles.' : e.message);
    } finally { create.disabled=check.disabled=false; }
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
    if (!file) return;
    run(async id=>{
      status.textContent='Vérification locale…';
      const summary=await verify(JSON.parse(await file.text()),id);
      return ()=>{status.textContent='Fichier vérifié · '+summary+'\nAucune donnée modifiée.'};
    });
  };
})();
