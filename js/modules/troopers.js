/* ============================================================
   EFFECTIF ARC TROOPERS
   ------------------------------------------------------------
   Deuxieme effectif de l'onglet Gestion. Il n'a pas de table en
   base : il est lu en direct dans le Google Sheet
   « Comportement ARC Troopers » (lecture publique par lien).
   Modifier le doc met donc le site a jour, sans rien publier.

   Lecture par JSONP (balise script) : la reponse JSON de Google
   ne permet pas fetch() depuis un autre domaine, le JSONP si.
   ============================================================ */

const TROOPERS_SHEET_ID="18D-d_aqrDANxvwn7_RLJGsK3stRA5scUFXrOkh-deII";
const TROOPERS_GID="375145572";
const TROOPERS_DOC_URL=`https://docs.google.com/spreadsheets/d/${TROOPERS_SHEET_ID}/edit#gid=${TROOPERS_GID}`;

let _troopers=null;        // liste lue dans le doc
let _troopersAt=0;         // heure de la derniere lecture
let _troopersErr="";       // message d'erreur de la derniere lecture
let _troopersLoading=false;
let troopersSearchQ="";
let troopersFilterReg="";

/* Une cellule vide du doc vaut « /// » : on la traite comme rien. */
function troopersVal(c){
  if(!c)return "";
  const v=(c.f!==undefined&&c.f!==null)?c.f:c.v;
  const s=(v===null||v===undefined)?"":String(v).trim();
  return /^\/+$/.test(s)?"":s;
}

function troopersParse(table){
  const out=[];
  let reg="";
  (table.rows||[]).forEach(r=>{
    const c=r.c||[];
    const r0=troopersVal(c[0]);
    if(r0)reg=r0;                                   // cellule de regiment fusionnee
    const ident=troopersVal(c[1]);
    if(!ident)return;                               // place vide
    const sp=ident.indexOf(" ");
    const mat=sp>0?ident.slice(0,sp):ident;
    const nom=sp>0?ident.slice(sp+1).trim():"";
    out.push({
      regiment:reg,
      ident:ident,
      matricule:mat,
      nom:nom,
      discipline:troopersVal(c[2]),
      comportement:troopersVal(c[3]),
      missions:troopersVal(c[4]),
      medaille:!!(c[5]&&c[5].v===true),
      arrivee:troopersVal(c[6]),
      discord:troopersVal(c[7])
    });
  });
  return out;
}

function troopersLoad(force){
  if(_troopersLoading)return;
  if(!force&&_troopers&&Date.now()-_troopersAt<60000)return;
  _troopersLoading=true;_troopersErr="";
  const cb="__arcTroopersCb"+Date.now();
  const s=document.createElement("script");
  let fini=false;
  const finir=()=>{fini=true;_troopersLoading=false;try{delete window[cb];}catch(e){window[cb]=undefined;}s.remove();renderTroopers();};
  window[cb]=function(res){
    try{
      if(res&&res.status==="ok"&&res.table){_troopers=troopersParse(res.table);_troopersAt=Date.now();}
      else _troopersErr="Le doc a répondu, mais sans données lisibles.";
    }catch(e){_troopersErr="Lecture du doc impossible.";}
    finir();
  };
  s.onerror=()=>{if(!fini){_troopersErr="Doc injoignable. Vérifie qu'il est partagé « Tous les utilisateurs disposant du lien ».";finir();}};
  setTimeout(()=>{if(!fini){_troopersErr="Le doc met trop de temps à répondre.";finir();}},15000);
  s.src=`https://docs.google.com/spreadsheets/d/${TROOPERS_SHEET_ID}/gviz/tq?gid=${TROOPERS_GID}`
    +`&tqx=${encodeURIComponent("out:json;responseHandler:"+cb)}&_=${Date.now()}`;
  document.head.appendChild(s);
  renderTroopers();
}

function troopersTone(v){
  const s=String(v||"").toLowerCase();
  if(!s)return "";
  if(/conforme|^bon/.test(s))return "ok";
  if(/surveiller|moyen/.test(s))return "warn";
  return "bad";
}
function troopersEtat(v){
  if(!v)return '<span class="c-dm">-</span>';
  return `<span class="tr-etat tr-${troopersTone(v)}"><span class="d"></span>${esc(v)}</span>`;
}

function troopersCols(){return troopersCanEdit()?10:9;}
/* Texte place dans un onclick='...' : echappe pour JS puis pour HTML. */
function troopersJs(s){return esc(String(s||"").replace(/\\/g,"\\\\").replace(/'/g,"\\'"));}

function renderTroopers(){
  const tbody=document.getElementById("troopersBody");if(!tbody)return;
  const canEd=troopersCanEdit();
  document.querySelectorAll(".tr-edit-only").forEach(el=>{el.style.display=canEd?"":"none";});
  if(canEd&&!_troopersOpts&&!_troopersOptsLoading&&!_troopersOptsFail)troopersLoadOpts();
  if(!_troopers&&!_troopersLoading&&!_troopersErr){troopersLoad();return;}

  const countEl=document.getElementById("troopersCount");
  const band=document.getElementById("troopersBand");
  const sel=document.getElementById("troopersFReg");
  const info=document.getElementById("troopersInfo");

  if(info){
    info.textContent=_troopersLoading?"Lecture du doc…"
      :(_troopersAt?"Lu à "+new Date(_troopersAt).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):"");
  }
  if(_troopersErr&&!_troopers){
    tbody.innerHTML=`<tr><td colspan="${troopersCols()}"><div class="empty"><p>${esc(_troopersErr)}</p></div></td></tr>`;
    if(countEl)countEl.textContent="";
    if(band)band.innerHTML="";
    return;
  }
  if(!_troopers){
    tbody.innerHTML=`<tr><td colspan="${troopersCols()}"><div class="empty"><p>Chargement de l'effectif…</p></div></td></tr>`;
    return;
  }

  /* regiments, dans l'ordre du doc */
  const regs=[];_troopers.forEach(t=>{if(t.regiment&&regs.indexOf(t.regiment)===-1)regs.push(t.regiment);});
  /* une unite encore vide n'a aucune ligne lue : on la prend dans les listes du doc */
  if(_troopersOpts)(_troopersOpts.regiments||[]).forEach(r=>{if(regs.indexOf(r.name)===-1)regs.push(r.name);});
  if(sel){
    const cur=troopersFilterReg;
    sel.innerHTML=`<option value="">Tous les régiments</option>`+regs.map(r=>`<option value="${esc(r)}"${r===cur?" selected":""}>${esc(r)}</option>`).join("");
  }
  if(band){
    band.innerHTML=regs.map(r=>{
      const n=_troopers.filter(t=>t.regiment===r).length;
      const col=troopersRegColor(r);
      return `<span class="plc p-open" title="${esc(r)} : ${n} trooper${n>1?"s":""}">`
        +`<span class="grade-pill" style="color:${col}">${esc(r)}</span><b>${n}</b></span>`;
    }).join("")
      +`<span class="plc p-open"><b>${_troopers.filter(t=>t.medaille).length}</b><i>médaille${_troopers.filter(t=>t.medaille).length>1?"s":""} Arc Trooper</i></span>`;
  }

  const q=troopersSearchQ.trim().toLowerCase();
  const edit=troopersCanEdit();
  const list=_troopers.filter(t=>(!troopersFilterReg||t.regiment===troopersFilterReg)
    &&(!q||[t.matricule,t.nom,t.regiment,t.discord,t.discipline,t.comportement].some(v=>String(v||"").toLowerCase().includes(q))));
  if(countEl)countEl.textContent=list.length+" trooper"+(list.length>1?"s":"");
  const clearBtn=document.getElementById("troopersSearchClear");
  if(clearBtn)clearBtn.style.display=q?"":"none";

  if(!list.length){
    tbody.innerHTML=`<tr><td colspan="${troopersCols()}"><div class="empty"><p>${q||troopersFilterReg?"Aucun trooper ne correspond à ces critères":"Aucun trooper dans le doc"}</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML=list.map(t=>{
    const col=troopersRegColor(t.regiment);
    const court=String(t.matricule).replace(/[^0-9]/g,"").slice(0,4).slice(-2)||"?";
    const mis=parseInt(t.missions,10);
    return `<tr>
      <td><span class="grade-pill" style="color:${col}">${esc(t.regiment||"-")}</span></td>
      <td><div style="display:flex;align-items:center;gap:.6rem">
        <span class="grade-avatar" style="--gc:${col}">${esc(court)}</span>
        <span class="mat">${esc(t.matricule)}</span></div></td>
      <td class="nm">${esc(t.nom||"-")}</td>
      <td>${troopersEtat(t.discipline)}</td>
      <td>${troopersEtat(t.comportement)}</td>
      <td><span class="mono-dm"${mis>0?' style="color:var(--ac)"':''}>${esc(t.missions||"-")}</span></td>
      <td>${t.medaille?'<span class="tr-medaille" title="Médaille Arc Trooper">★ Oui</span>':'<span class="c-dm">-</span>'}</td>
      <td><span class="mono-dm">${esc(t.arrivee||"-")}</span></td>
      <td><span class="tr-discord">${esc(t.discord||"-")}</span></td>${edit?`<td class="tr-act"><button class="sbtn" onclick="troopersOpenForm('${troopersJs(t.ident)}')" title="Modifier" aria-label="Modifier ${esc(t.ident)}"><i data-lucide="pencil"></i></button><button class="sbtn tr-del" onclick="occupe(this,()=>troopersDelete('${troopersJs(t.ident)}'))" title="Retirer" aria-label="Retirer ${esc(t.ident)}"><i data-lucide="trash-2"></i></button></td>`:""}
    </tr>`;
  }).join("");
  lucideRefresh();
}

function troopersRefresh(){troopersLoad(true);_troopersOpts=null;_troopersOptsFail=false;if(troopersCanEdit())troopersLoadOpts();}

/* ============================================================
   MODIFICATION DEPUIS LE SITE
   ------------------------------------------------------------
   Le site n'ecrit pas lui-meme dans le doc : il envoie la demande
   a un petit script Google (Apps Script) lie au doc. Ce script
   verifie le compte du membre aupres de la base du site, puis fait
   la modification. Seuls Major et plus, l'Amirauté et les admins
   sont acceptes.
   ============================================================ */
const TROOPERS_API_URL="https://script.google.com/macros/s/AKfycbyLk-5lOAnRDYT2coaML4zglzLf5KY78eo7bhtW6fyXahjhiX0PHBrz3dIorXhnFLU5aA/exec";
let _troopersOpts=null;      // listes du doc (etats, unites)
let _troopersOptsLoading=false;
let _troopersOptsFail=false;  // evite de relancer sans fin si le script ne repond pas
let _troopersEditIdent="";   // trooper en cours de modification ("" = ajout)

function troopersCanEdit(){
  try{return typeof canEdit==="function"&&canEdit("roster")&&!!(Auth.proof&&Auth.proof());}
  catch(e){return false;}
}

async function troopersApi(body){
  const pr=Auth.proof&&Auth.proof();
  if(body.op!=="options"&&!pr)throw new Error("Connecte-toi avec ton compte du site pour modifier l'effectif.");
  const res=await fetch(TROOPERS_API_URL,{method:"POST",body:JSON.stringify({...body,uh:pr&&pr.uh,ph:pr&&pr.ph})});
  let d=null;try{d=await res.json();}catch(e){}
  if(!d)throw new Error("Le script du doc ne répond pas correctement.");
  if(!d.ok)throw new Error(d.error||"Modification refusée.");
  if(d.options)_troopersOpts=d.options;
  return d;
}

let _troopersOptsPromise=null;
function troopersLoadOpts(){
  if(_troopersOpts)return Promise.resolve(_troopersOpts);
  if(_troopersOptsPromise)return _troopersOptsPromise;
  _troopersOptsLoading=true;
  _troopersOptsPromise=(async()=>{
    try{
      const res=await fetch(TROOPERS_API_URL);
      const d=await res.json();
      if(d&&d.ok)_troopersOpts=d.options;
    }catch(e){console.warn("troopers options",e);}
    _troopersOptsFail=!_troopersOpts;
    _troopersOptsLoading=false;
    _troopersOptsPromise=null;
    renderTroopers();
    return _troopersOpts;
  })();
  return _troopersOptsPromise;
}

function troopersRegColor(name){
  const u=_troopersOpts&&(_troopersOpts.regiments||[]).find(r=>r.name===name);
  return REGIMENT_COLORS[name]||(u&&u.color&&u.color!=="#ffffff"?u.color:"")||"#00e5ff";
}

/* Options d'une liste deroulante ; la valeur actuelle reste choisie
   meme si elle n'est plus dans la liste du doc. */
function troopersOptHtml(list,cur,vide){
  const l=(list||[]).slice();
  if(cur&&l.indexOf(cur)===-1)l.unshift(cur);
  return `<option value="">${esc(vide||"-")}</option>`+l.map(v=>`<option value="${esc(v)}"${v===cur?" selected":""}>${esc(v)}</option>`).join("");
}
function troopersDateIso(s){
  const m=String(s||"").match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if(!m)return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:"";
  let y=+m[3];if(y<100)y+=2000;
  return `${y}-${String(m[2]).padStart(2,"0")}-${String(m[1]).padStart(2,"0")}`;
}

async function troopersOpenForm(ident){
  if(!troopersCanEdit())return;
  _troopersOptsFail=false;
  await troopersLoadOpts();
  if(!_troopersOpts){toast("Impossible de lire les listes du doc. Réessaie dans un instant.","error");return;}
  const t=ident?(_troopers||[]).find(x=>x.ident===ident):null;
  if(ident&&!t){toast("Trooper introuvable : actualise la liste.","error");return;}
  _troopersEditIdent=t?t.ident:"";
  const o=_troopersOpts;
  const regs=(o.regiments||[]).map(r=>r.name);
  const curReg=t?t.regiment:(troopersFilterReg||regs[0]||"");
  document.getElementById("trFormTitle").textContent=t?"Modifier "+t.ident:"Ajouter un trooper";
  document.getElementById("trFormSave").textContent=t?"Enregistrer":"Ajouter";
  document.getElementById("trReg").innerHTML=regs.map(r=>`<option value="${esc(r)}"${r===curReg?" selected":""}>${esc(r)}</option>`).join("");
  document.getElementById("trMat").value=t?t.matricule:"";
  document.getElementById("trNom").value=t?t.nom:"";
  document.getElementById("trDisc").innerHTML=troopersOptHtml(o.discipline,t&&t.discipline,"Non renseigné");
  document.getElementById("trComp").innerHTML=troopersOptHtml(o.comportement,t&&t.comportement,"Non renseigné");
  document.getElementById("trMis").innerHTML=troopersOptHtml(o.missions,t&&t.missions,"Non renseigné");
  document.getElementById("trMed").checked=!!(t&&t.medaille);
  document.getElementById("trArr").value=t?troopersDateIso(t.arrivee):new Date().toISOString().slice(0,10);
  document.getElementById("trDiscord").value=t?t.discord:"";
  document.getElementById("troopersModal").classList.add("show");
  setTimeout(()=>{try{document.getElementById("trMat").focus();}catch(e){}},60);
  lucideRefresh();
}

async function troopersSave(){
  const v=id=>document.getElementById(id).value.trim();
  const body={
    regiment:v("trReg"),matricule:v("trMat").replace(/\s+/g,""),nom:v("trNom"),
    discipline:v("trDisc"),comportement:v("trComp"),missions:v("trMis"),
    medaille:document.getElementById("trMed").checked,arrivee:v("trArr"),discord:v("trDiscord")
  };
  if(!body.matricule){toast("Le matricule est obligatoire.","error");return;}
  if(!body.regiment){toast("Choisis une unité.","error");return;}
  const edit=!!_troopersEditIdent;
  try{
    await troopersApi(edit?{op:"update",ident:_troopersEditIdent,...body}:{op:"add",...body});
    closeModal("troopersModal");
    toast(edit?"Trooper modifié dans le doc":"Trooper ajouté au doc","success");
    troopersLoad(true);
  }catch(e){toast(e.message,"error");}
}

async function troopersDelete(ident){
  if(!troopersCanEdit())return;
  const ok=await uiConfirm({danger:true,title:"Retirer ce trooper ?",
    message:`${ident} sera retiré du doc (sa ligne est vidée, la place reste dans l'unité).`,okText:"Retirer"});
  if(!ok)return;
  try{
    await troopersApi({op:"delete",ident});
    toast("Trooper retiré du doc","success");
    troopersLoad(true);
  }catch(e){toast(e.message,"error");}
}

/* ---------- unites ---------- */
async function troopersOpenUnits(){
  if(!troopersCanEdit())return;
  document.getElementById("troopersUnitsModal").classList.add("show");
  troopersRenderUnits();
  await troopersLoadOpts();
  troopersRenderUnits();
}
function troopersRenderUnits(){
  const box=document.getElementById("trUnitsList");if(!box)return;
  if(!_troopersOpts){box.innerHTML=`<p class="mono-dm">${_troopersOptsLoading?"Lecture du doc…":"Listes du doc indisponibles."}</p>`;return;}
  const l=_troopersOpts.regiments||[];
  box.innerHTML=l.length?l.map(r=>{
    const col=troopersRegColor(r.name);
    return `<div class="tr-unit">
      <span class="grade-pill" style="color:${col}">${esc(r.name)}</span>
      <span class="mono-dm">${r.used} / ${r.places} place${r.places>1?"s":""} occupée${r.used>1?"s":""}</span>
      <button class="sbtn tr-del" onclick="occupe(this,()=>troopersDeleteUnit('${esc(r.name)}'))" title="Supprimer l'unité ${esc(r.name)}"><i data-lucide="trash-2"></i>Supprimer</button>
    </div>`;
  }).join(""):`<p class="mono-dm">Aucune unité dans le doc.</p>`;
  lucideRefresh();
}
async function troopersAddUnit(){
  const name=document.getElementById("trUName").value.trim();
  const places=parseInt(document.getElementById("trUPlaces").value,10)||3;
  const color=document.getElementById("trUColor").value;
  if(!/^\d+[a-z]{2}$/i.test(name)){toast("Nom invalide : mets le numéro du régiment, par exemple 332nd ou 91st.","error");return;}
  try{
    await troopersApi({op:"addUnit",name,places,color});
    document.getElementById("trUName").value="";
    toast(`Unité ${name} ajoutée au doc`,"success");
    troopersRenderUnits();troopersLoad(true);
  }catch(e){toast(e.message,"error");}
}
async function troopersDeleteUnit(name){
  const u=_troopersOpts&&(_troopersOpts.regiments||[]).find(r=>r.name===name);
  const n=u?u.used:0;
  const ok=await uiConfirm({danger:true,title:`Supprimer l'unité ${name} ?`,
    message:n?`Ses ${n} trooper${n>1?"s":""} seront retiré${n>1?"s":""} du doc avec elle. Cette action ne peut pas être annulée depuis le site.`
             :"L'unité est vide. Ses lignes seront supprimées du doc.",okText:"Supprimer"});
  if(!ok)return;
  try{
    await troopersApi({op:"deleteUnit",name});
    if(troopersFilterReg===name)troopersFilterReg="";
    toast(`Unité ${name} supprimée`,"success");
    troopersRenderUnits();troopersLoad(true);
  }catch(e){toast(e.message,"error");}
}
