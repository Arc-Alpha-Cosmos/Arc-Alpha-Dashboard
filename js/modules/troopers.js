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

function renderTroopers(){
  const tbody=document.getElementById("troopersBody");if(!tbody)return;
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
    tbody.innerHTML=`<tr><td colspan="9"><div class="empty"><p>${esc(_troopersErr)}</p></div></td></tr>`;
    if(countEl)countEl.textContent="";
    if(band)band.innerHTML="";
    return;
  }
  if(!_troopers){
    tbody.innerHTML=`<tr><td colspan="9"><div class="empty"><p>Chargement de l'effectif…</p></div></td></tr>`;
    return;
  }

  /* regiments, dans l'ordre du doc */
  const regs=[];_troopers.forEach(t=>{if(t.regiment&&regs.indexOf(t.regiment)===-1)regs.push(t.regiment);});
  if(sel){
    const cur=troopersFilterReg;
    sel.innerHTML=`<option value="">Tous les régiments</option>`+regs.map(r=>`<option value="${esc(r)}"${r===cur?" selected":""}>${esc(r)}</option>`).join("");
  }
  if(band){
    band.innerHTML=regs.map(r=>{
      const n=_troopers.filter(t=>t.regiment===r).length;
      const col=REGIMENT_COLORS[r]||"var(--ac)";
      return `<span class="plc p-open" title="${esc(r)} : ${n} trooper${n>1?"s":""}">`
        +`<span class="grade-pill" style="color:${col}">${esc(r)}</span><b>${n}</b></span>`;
    }).join("")
      +`<span class="plc p-open"><b>${_troopers.filter(t=>t.medaille).length}</b><i>médaille${_troopers.filter(t=>t.medaille).length>1?"s":""} Arc Trooper</i></span>`;
  }

  const q=troopersSearchQ.trim().toLowerCase();
  const list=_troopers.filter(t=>(!troopersFilterReg||t.regiment===troopersFilterReg)
    &&(!q||[t.matricule,t.nom,t.regiment,t.discord,t.discipline,t.comportement].some(v=>String(v||"").toLowerCase().includes(q))));
  if(countEl)countEl.textContent=list.length+" trooper"+(list.length>1?"s":"");
  const clearBtn=document.getElementById("troopersSearchClear");
  if(clearBtn)clearBtn.style.display=q?"":"none";

  if(!list.length){
    tbody.innerHTML=`<tr><td colspan="9"><div class="empty"><p>${q||troopersFilterReg?"Aucun trooper ne correspond à ces critères":"Aucun trooper dans le doc"}</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML=list.map(t=>{
    const col=REGIMENT_COLORS[t.regiment]||"#00e5ff";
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
      <td><span class="tr-discord">${esc(t.discord||"-")}</span></td>
    </tr>`;
  }).join("");
  lucideRefresh();
}

function troopersRefresh(){troopersLoad(true);}
