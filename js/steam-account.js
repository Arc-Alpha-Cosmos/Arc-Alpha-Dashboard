/* ARC ALPHA - Connexion Steam pour les comptes du site (multi-comptes).
   Independant du mode proprietaire (owner.js), qui n'est pas modifie.
   Un meme Steam peut etre relie a plusieurs comptes : apres la validation
   Steam, le serveur renvoie la liste des comptes relies. S'il y en a
   plusieurs, on propose lequel ouvrir, et un bouton "Changer de compte"
   (dans la fenetre Mon compte) permet de basculer a tout moment sans refaire
   la connexion Steam. La connexion identifiant / mot de passe reste intacte. */
const STEAM_ACC_FN = SUPA_URL + "/functions/v1/steam-connect";
const STEAM_ACC_KEY = "arcSteamAccounts";

function steamSaveAccounts(list){ try{ localStorage.setItem(STEAM_ACC_KEY, JSON.stringify(list || [])); }catch(e){} }
function steamGetAccounts(){ try{ return JSON.parse(localStorage.getItem(STEAM_ACC_KEY) || "[]"); }catch(e){ return []; } }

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

// ouvre la session avec les empreintes d'un compte (comme une connexion normale)
async function steamApplyAccount(acc){
  if(!acc || !acc.user_hash || !acc.pass_hash){ try{ toast("Compte invalide", "error"); }catch(e){} return false; }
  try{ localStorage.setItem("arcSession", JSON.stringify({ userHash:acc.user_hash, passHash:acc.pass_hash })); }catch(e){}
  let okr = false;
  try{ okr = await Auth.restore(); }catch(e){}
  if(okr){
    try{ closeModal("loginModal"); }catch(e){}
    try{ closeModal("accountModal"); }catch(e){}
    try{ updateNavUI(); applyPermissionsUI(); renderNav(); renderDashboard(); }catch(e){}
    try{ steamInjectSwitchBtn(); }catch(e){}
    try{ toast("Bienvenue " + ((typeof session !== "undefined" && session) ? session.user : "") + " !", "success"); }catch(e){}
    return true;
  }
  try{ toast("Connexion : compte introuvable", "error"); }catch(e){}
  return false;
}

function steamCloseChooser(){ const el = document.getElementById("steamChooser"); if(el) el.remove(); }

function steamShowChooser(list, opts){
  opts = opts || {};
  steamCloseChooser();
  const bg = document.createElement("div");
  bg.id = "steamChooser";
  bg.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(3,8,12,.82);display:flex;align-items:center;justify-content:center;padding:16px";
  const box = document.createElement("div");
  box.style.cssText = "width:100%;max-width:360px;background:#0b141c;border:1px solid rgba(120,200,220,.3);border-radius:12px;padding:1.1rem;font-family:var(--fm,sans-serif);color:#cfe8ef;box-shadow:0 10px 40px rgba(0,0,0,.5)";
  box.innerHTML = "<div style='font-size:.95rem;letter-spacing:.05em;margin-bottom:.9rem;text-align:center'>Choisis ton compte</div>";
  list.forEach(function(acc){
    const b = document.createElement("button");
    b.type = "button";
    b.style.cssText = "width:100%;display:flex;align-items:center;justify-content:space-between;gap:.6rem;padding:.72rem .9rem;margin-bottom:.55rem;background:#111b26;border:1px solid rgba(120,200,220,.3);color:#e6f4f8;border-radius:8px;cursor:pointer;font-family:inherit;font-size:.85rem;transition:border-color .2s";
    b.onmouseover = function(){ b.style.borderColor = "var(--ac,#48c7e0)"; };
    b.onmouseout = function(){ b.style.borderColor = "rgba(120,200,220,.3)"; };
    const role = (acc.role && acc.role !== "member") ? acc.role : "";
    b.innerHTML = "<span>" + (acc.display || "Compte") + "</span><span style='opacity:.6;font-size:.72rem;text-transform:uppercase'>" + role + "</span>";
    b.onclick = function(){ steamCloseChooser(); steamApplyAccount(acc); };
    box.appendChild(b);
  });
  if(opts.cancel){
    const c = document.createElement("button");
    c.type = "button";
    c.textContent = "Annuler";
    c.style.cssText = "width:100%;margin-top:.3rem;padding:.55rem;background:transparent;border:1px solid rgba(255,255,255,.15);color:#90a4ad;border-radius:8px;cursor:pointer;font-family:inherit;font-size:.78rem";
    c.onclick = steamCloseChooser;
    box.appendChild(c);
  }
  bg.appendChild(box);
  bg.addEventListener("click", function(e){ if(e.target === bg && opts.cancel) steamCloseChooser(); });
  document.body.appendChild(bg);
}

// bascule entre les comptes relies au meme Steam (sans refaire la connexion Steam)
function steamSwitchAccount(){
  const list = steamGetAccounts();
  if(list.length > 1){ steamShowChooser(list, { cancel:true }); }
  else { try{ toast("Un seul compte lié à ce Steam", "info"); }catch(e){} }
}

// ajoute le bouton "Changer de compte" dans la fenetre Mon compte si besoin
function steamInjectSwitchBtn(){
  const list = steamGetAccounts();
  const foot = document.querySelector("#accountModal .modal-f");
  if(!foot) return;
  let btn = document.getElementById("steamSwitchBtn");
  if(list.length > 1){
    if(!btn){
      btn = document.createElement("button");
      btn.id = "steamSwitchBtn";
      btn.className = "btn btn-ghost";
      btn.textContent = "Changer de compte";
      btn.onclick = function(){ try{ closeModal("accountModal"); }catch(e){} steamSwitchAccount(); };
      foot.insertBefore(btn, foot.firstChild);
    }
  } else if(btn){ btn.remove(); }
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
  if(j && j.ok){
    const list = (Array.isArray(j.accounts) && j.accounts.length)
      ? j.accounts
      : (j.user_hash && j.pass_hash ? [{ user_hash:j.user_hash, pass_hash:j.pass_hash, display:j.display, role:j.role }] : []);
    steamSaveAccounts(list);
    if(list.length === 0){ try{ toast("Ce Steam n'est relié à aucun compte", "error"); }catch(e){} return true; }
    if(list.length === 1){ await steamApplyAccount(list[0]); }
    else { steamShowChooser(list, { cancel:false }); }
    return true;
  }
  if(j && j.error){ try{ toast(j.error, "error"); }catch(e){} }
  return false;
}

window.addEventListener("DOMContentLoaded", function(){
  setTimeout(function(){ try{ steamAccountReturn(); }catch(e){} }, 400);
  setTimeout(function(){ try{ steamInjectSwitchBtn(); }catch(e){} }, 1200);
});
