/* (c) 2026 nepko, ARC Alpha. Tous droits réservés.
   Protection contre la copie : dissuasive (un navigateur recoit toujours le
   code pour afficher la page). Le proprietaire connecte par Steam n'est pas
   bloque. La selection de texte reste permise (matricules, liens). */
(function(){
  var MSG="Ce site est la propriété de nepko (ARC Alpha). Vous ne pouvez pas copier ce site, son code ou ses contenus sans l'accord du propriétaire.";
  function proprio(){try{return typeof isOwner==="function"&&isOwner();}catch(e){return false;}}
  var dernier=0;
  function avertir(){
    var n=Date.now(); if(n-dernier<1500)return; dernier=n;
    try{ if(typeof toast==="function"){toast("Copie interdite : ce site appartient à nepko. Aucune reproduction sans son accord.","error");return;} }catch(e){}
  }
  function editable(t){return t&&t.closest&&t.closest("input,textarea,select,[contenteditable=''],[contenteditable='true']");}
  document.addEventListener("contextmenu",function(e){ if(proprio()||editable(e.target))return; e.preventDefault(); avertir(); });
  document.addEventListener("keydown",function(e){
    if(proprio())return;
    var c=e.code||"", ctl=e.ctrlKey||e.metaKey;
    var bloque=e.key==="F12"
      ||(ctl&&!e.shiftKey&&!e.altKey&&(c==="KeyU"||c==="KeyS"))
      ||(ctl&&e.shiftKey&&(c==="KeyI"||c==="KeyJ"||c==="KeyC"))
      ||(e.metaKey&&e.altKey&&(c==="KeyI"||c==="KeyJ"||c==="KeyC"||c==="KeyU"));
    if(!bloque)return;
    e.preventDefault(); e.stopPropagation(); avertir();
  },true);
  document.addEventListener("dragstart",function(e){ if(!proprio()&&e.target&&e.target.tagName==="IMG")e.preventDefault(); });
  try{
    console.log("%cSTOP","color:#ff3b5c;font:700 46px sans-serif");
    console.log("%c"+MSG+"\nToute reproduction, totale ou partielle, sans consentement est illicite (Code de la propriété intellectuelle, art. L122-4).","color:#e9eef7;font:600 14px sans-serif;line-height:1.5");
  }catch(e){}
})();
