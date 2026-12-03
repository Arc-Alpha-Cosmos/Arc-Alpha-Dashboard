/* (c) 2026 nepko, ARC Alpha. Tous droits réservés. Copie et réutilisation interdites sans l'accord du propriétaire. */
/* ARC ALPHA - Mode proprietaire (owner), verifie cote serveur par Steam.
   Le droit ne vient jamais d'un mot de passe ni d'une colonne role : il vient
   d'une connexion Steam controlee par l'Edge Function steam-owner, qui ne
   reconnait qu'un seul SteamID (secret serveur OWNER_STEAMID). Pouvoir
   exclusif : verrouiller le site pour tout le monde, admins compris. Cote
   client on ne fait qu'allumer l'interface ; l'ecriture reelle du verrou est
   faite par le serveur avec la cle service_role. */
const OWNER_FN=SUPA_URL+"/functions/v1/super-action";
const OWNER={active:false,token:null};
function isOwner(){ return OWNER.active===true; }

async function ownerFetch(action,rawBody){
  try{
    const r=await fetch(OWNER_FN+"?action="+encodeURIComponent(action),{
      method:rawBody===undefined?"GET":"POST",
      headers:{apikey:SUPA_KEY,Authorization:"Bearer "+SUPA_KEY,"Content-Type":"application/json"},
      body:rawBody
    });
    return await r.json();
  }catch(e){ return null; }
}

/* Ecriture en base en mode proprietaire : passe par la fonction serveur, qui
   ecrit avec la cle service_role apres verification du jeton. */
async function ownerWrite(op,table,data,match){
  if(!(typeof OWNER!=="undefined"&&OWNER.active&&OWNER.token))return{done:false};
  const r=await ownerFetch("write",JSON.stringify({token:OWNER.token,table:table,op:op,data:data||{},match:match||{}}));
  if(r&&r.ok===true)return{done:true,ok:true,data:r.data};
  if(r&&r.ok===false)return{done:true,ok:false,data:null};
  return{done:false};
}

async function ownerStartSteam(){
  const r=await ownerFetch("authurl");
  if(r&&r.url){ location.href=r.url; }
  else { try{toast("Service proprietaire indisponible","error");}catch(e){} }
}

/* Retour de Steam (?owner_return=1&openid.*), puis nettoyage de l'URL. */
async function ownerHandleReturn(){
  const qs=location.search.replace(/^\?/,"");
  if(!/(^|&)owner_return=1(&|$)/.test(qs)||!/openid\.mode/.test(qs))return false;
  const r=await ownerFetch("verify",qs);
  try{history.replaceState(null,"",location.pathname+location.hash);}catch(e){}
  if(r&&r.owner&&r.token){
    OWNER.active=true;OWNER.token=r.token;
    if(!Auth.ok()){ try{Auth.grantOwner();}catch(e){} }
    applySiteLock();
    try{renderDashboard();}catch(e){}
    try{updateNavUI();}catch(e){}
    try{applyPermissionsUI();}catch(e){}
    try{renderNav();}catch(e){}
    try{renderContent();}catch(e){}
    try{nav("dashboard");}catch(e){}
    try{toast("Mode proprietaire actif","success");}catch(e){}
    return true;
  }
  if(r&&r.owner===false){ try{toast("Compte Steam non reconnu","error");}catch(e){} }
  return false;
}

/* Au demarrage : traite un retour Steam, sinon declenche la connexion si on
   arrive sur l'ancre discrete #proprietaire (ou #owner). */
async function ownerBoot(){
  if(await ownerHandleReturn())return;
  const h=(location.hash||"").toLowerCase();
  if(h==="#proprietaire"||h==="#owner"){
    try{history.replaceState(null,"",location.pathname);}catch(e){}
    ownerStartSteam();
  }
}

/* Pose ou leve le verrou. L'ecriture passe par le serveur, qui re-verifie le
   jeton avant d'ecrire avec la cle service_role. */
async function ownerSetLock(on){
  if(!isOwner())return;
  let msg="";
  if(on){ msg=prompt("Message affiche pendant le verrouillage :","Site en maintenance.")||""; }
  const r=await ownerFetch(on?"lock":"unlock",JSON.stringify({token:OWNER.token,msg:msg}));
  if(r&&r.ok){
    const rows=await supaGet(T.config,"key=eq.site_lock");
    if(rows&&rows.length){try{state.siteLock=JSON.parse(rows[0].value);}catch(e){}}
    else state.siteLock=on?{on:true,msg:msg}:{on:false};
    applySiteLock();
    try{toast(on?"Site verrouille pour tout le monde":"Site deverrouille","success");}catch(e){}
  }else{
    try{toast("Action refusee par le serveur","error");}catch(e){}
  }
}

/* Dessine (ou retire) l'ecran de verrouillage et le bouton proprietaire. */
function applySiteLock(){
  const lock=state.siteLock&&state.siteLock.on;
  let ov=document.getElementById("siteLockOverlay");
  if(lock&&!isOwner()){
    if(!ov){
      ov=document.createElement("div");ov.id="siteLockOverlay";
      ov.style.cssText="position:fixed;inset:0;z-index:99999;background:#05070b;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;text-align:center;padding:2rem;color:#cfe8ef";
      ov.innerHTML='<div style="font-size:2.2rem;letter-spacing:.3em;color:#ff5b6a">// ACCES SUSPENDU</div><div id="siteLockMsg" style="max-width:40ch;opacity:.85;line-height:1.5"></div><div style="font-size:.75rem;opacity:.5;letter-spacing:.2em">ARC ALPHA</div>';
      document.body.appendChild(ov);
    }
    const mel=ov.querySelector("#siteLockMsg");
    if(mel)mel.textContent=(state.siteLock&&state.siteLock.msg)||"Le site est temporairement ferme.";
  }else if(ov){ ov.remove(); }

  let btn=document.getElementById("ownerLockBtn");
  if(isOwner()){
    if(!btn){
      btn=document.createElement("button");btn.id="ownerLockBtn";
      btn.style.cssText="position:fixed;right:14px;bottom:14px;z-index:100000;background:#0b1018;border:1px solid rgba(120,200,220,.35);color:#cfe8ef;padding:.55rem .8rem;border-radius:10px;cursor:pointer;font:inherit;font-size:.8rem;letter-spacing:.08em;box-shadow:0 6px 20px rgba(0,0,0,.4)";
      document.body.appendChild(btn);
      btn.addEventListener("click",()=>ownerSetLock(!(state.siteLock&&state.siteLock.on)));
    }
    btn.textContent=(state.siteLock&&state.siteLock.on)?"Deverrouiller le site":"Verrouiller le site";
  }else if(btn){ btn.remove(); }
}
