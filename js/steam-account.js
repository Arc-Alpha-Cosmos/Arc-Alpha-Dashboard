/* ARC ALPHA - Connexion Steam pour les comptes du site (ajout).
   Independant du mode proprietaire (owner.js), qui n'est pas modifie.
   Le serveur (fonction edge steam-connect) verifie Steam, puis renvoie les
   empreintes du compte relie ; on les range dans localStorage comme apres une
   connexion normale, et Auth.restore() ouvre la session. */
const STEAM_ACC_FN = SUPA_URL + "/functions/v1/steam-connect";

async function steamLogin(){
  try{
    const ret = location.origin + location.pathname + "?steam_return=1";
    const r = await fetch(STEAM_ACC_FN + "?action=authurl&return=" + encodeURIComponent(ret),
      { headers:{ apikey:SUPA_KEY, Authorization:"Bearer " + SUPA_KEY } });
    const j = await r.json();
    if(j && j.ok && j.url){ location.href = j.url; return; }
    try{ toast((j && j.error) || "Service Steam indisponible", "error"); }catch(e){}
  }catch(e){ try{ toast("Service Steam indisponible", "error"); }catch(_){} }
}

async function steamAccountReturn(){
  const qs = location.search.replace(/^\?/, "");
  if(!/(^|&)steam_return=1(&|$)/.test(qs) || !/openid\.mode/.test(qs)) return false;
  const params = {};
  new URLSearchParams(location.search).forEach((v,k)=>{ if(k !== "steam_return") params[k] = v; });
  let j = null;
  try{
    const r = await fetch(STEAM_ACC_FN + "?action=verify", { method:"POST",
      headers:{ apikey:SUPA_KEY, Authorization:"Bearer " + SUPA_KEY, "Content-Type":"application/json" },
      body: JSON.stringify({ params }) });
    j = await r.json();
  }catch(e){}
  try{ history.replaceState(null, "", location.pathname + location.hash); }catch(e){}
  if(j && j.ok && j.user_hash && j.pass_hash){
    try{ localStorage.setItem("arcSession", JSON.stringify({ userHash:j.user_hash, passHash:j.pass_hash })); }catch(e){}
    let okr = false;
    try{ okr = await Auth.restore(); }catch(e){}
    if(okr){
      try{ closeModal("loginModal"); }catch(e){}
      try{ updateNavUI(); applyPermissionsUI(); renderNav(); renderDashboard(); }catch(e){}
      try{ toast("Bienvenue " + ((typeof session!=="undefined" && session) ? session.user : "") + " !", "success"); }catch(e){}
    }else{
      try{ toast("Connexion Steam : compte introuvable", "error"); }catch(e){}
    }
    return true;
  }
  if(j && j.error){ try{ toast(j.error, "error"); }catch(e){} }
  return false;
}

window.addEventListener("DOMContentLoaded", function(){
  setTimeout(function(){ try{ steamAccountReturn(); }catch(e){} }, 400);
});
