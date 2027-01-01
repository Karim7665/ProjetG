// ==UserScript==
// @name         GoBy Réparateur - interface iPhone complète
// @description  Redesign neumorphic pour téléphone de tout le réparateur : menu, recherche, en cours, terminés, chantier, fenêtres + page photo (caméra, rafale, envoi groupé)
// @match        *://goby-lh.arnal.fr/*
// @run-at       document-start
// @version      1.7
// @updateURL    https://raw.githubusercontent.com/Karim7665/ProjetG/main/ProjetG.user.js
// @downloadURL  https://raw.githubusercontent.com/Karim7665/ProjetG/main/ProjetG.user.js
// ==/UserScript==

/* =====================================================================================
 *  VOILE DE CHARGEMENT : la page d'origine de GoBy reste cachée tant que l'habillage
 *  n'est pas en place. Le reste du script démarre dès que la page est prête.
 * ===================================================================================== */
(function () {
  "use strict";
  var voile = null;
  function poser() {
    var racine = document.documentElement;
    if (!racine) { // tout début du chargement : on attend la toute première balise
      new MutationObserver(function (m, o) { if (document.documentElement) { o.disconnect(); poser(); } }).observe(document, { childList: true });
      return;
    }
    voile = document.createElement("div");
    voile.id = "goby-voile";
    voile.setAttribute("data-gm", "1");
    voile.style.cssText = "position:fixed;top:-100px;left:0;right:0;bottom:-100px;z-index:2147483646;display:flex;align-items:center;justify-content:center;background:#e4e9f1;transition:opacity .18s";
    var rond = voile.appendChild(document.createElement("div"));
    rond.setAttribute("data-gm", "1");
    rond.style.cssText = "width:76px;height:76px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:9px 9px 20px #c3cad8,-9px -9px 20px #fff";
    var roue = rond.appendChild(document.createElement("div"));
    roue.setAttribute("data-gm", "1");
    roue.style.cssText = "width:34px;height:34px;box-sizing:border-box;border-radius:50%;border:4px solid #cfd6e4;border-top-color:#5b4bd6";
    if (roue.animate) roue.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 800, iterations: Infinity });
    racine.appendChild(voile);
  }
  function lever() {
    var v = voile;
    if (!v) return;
    voile = null;
    v.style.opacity = "0";
    v.style.pointerEvents = "none";
    setTimeout(function () { v.remove(); }, 220);
  }
  function demarrer() {
    try { principal(); }
    finally { setTimeout(lever, 250); } // le temps que les éléments habillés s'affichent
  }

  if (document.readyState === "complete") { demarrer(); return; } // script lancé en retard : rien à cacher
  poser();
  setTimeout(lever, 6000); // sécurité : la page n'est jamais bloquée
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer, { once: true });
  else demarrer();
})();

function principal() {

/* =====================================================================================
 *  PHOTOS GARDÉES SUR LE TÉLÉPHONE : les 400 dernières photos envoyées, par conteneur
 * ===================================================================================== */
var GobyPhotos = (function () {
  "use strict";
  var MAX = 400, COURANT = "goby-conteneur-courant";
  var NUM = /\b([A-Z]{3}[UJZ])\s?(\d{6})(?!\d)/g;

  function cles(texte) {
    var out = [], m;
    NUM.lastIndex = 0;
    while ((m = NUM.exec(String(texte || "").toUpperCase()))) if (out.indexOf(m[1] + m[2]) < 0) out.push(m[1] + m[2]);
    return out;
  }
  // le conteneur affiché sur la page (seulement s'il n'y en a qu'un)
  function surLaPage() {
    var texte = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) if (!n.parentNode.closest("script,style,[data-gm]:not(table),.gp-root")) texte.push(n.nodeValue);
    Array.prototype.forEach.call(document.querySelectorAll("input"), function (i) { texte.push(i.value); });
    var c = cles(texte.join(" "));
    return c.length === 1 ? c[0] : "";
  }
  function affiche() {
    var texte = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var p = n.parentNode;
      if (!p.closest("script,style,option,[data-gm]:not(table),.gp-root") && p.getClientRects().length) texte.push(n.nodeValue);
    }
    var c = cles(texte.join(" ").replace(/\s+/g, " "));
    return c.length === 1 ? c[0] : "";
  }
  function retenir() {
    var c = document.body && surLaPage();
    if (c) try { sessionStorage.setItem(COURANT, c); } catch (e) {}
  }
  function courant(libelle) {
    var c = cles(libelle)[0] || surLaPage();
    if (!c) try { c = sessionStorage.getItem(COURANT); } catch (e) {}
    if (!c) c = cles(window.prompt("Numéro du conteneur pour garder ces photos (ex. ABCU 123456) :", ""))[0];
    return c || "";
  }

  function base() {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open("goby-photos", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("photos", { autoIncrement: true }).createIndex("c", "conteneur"); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }
  function faire(mode, action) {
    return base().then(function (db) {
      return new Promise(function (ok, ko) {
        var t = db.transaction("photos", mode), res = action(t.objectStore("photos"));
        t.oncomplete = function () { db.close(); ok(res && res.result); };
        t.onerror = t.onabort = function () { db.close(); ko(t.error); };
      });
    });
  }
  function ajouter(conteneur, ordre, image) {
    return faire("readwrite", function (st) {
      st.add({ conteneur: conteneur, ordre: ordre, date: new Date().toISOString(), image: image });
      var r = st.getAllKeys();
      r.onsuccess = function () { r.result.slice(0, -MAX).forEach(function (k) { st.delete(k); }); };
    });
  }
  setTimeout(retenir, 300);
  setTimeout(retenir, 1500);
  return {
    courant: courant,
    affiche: affiche,
    ajouter: ajouter,
    cle: function (num) { return cles(num)[0] || ""; },
    compter: function (c) { return faire("readonly", function (st) { return st.index("c").count(c); }); },
    lire: function (c) { return faire("readonly", function (st) { return st.index("c").getAll(c); }); },
    tout: function () { return faire("readonly", function (st) { return st.getAll(); }); }
  };
})();

/* =====================================================================================
 *  PARTIE 1 : page photo post-réparation (script d'origine v3.4, inchangé)
 * ===================================================================================== */
(function () {
  "use strict";

  // PNG obligatoire : pour accélérer, on limite le grand côté de l'image (en pixels)
  var COULEURS_REDUITES = true; // PNG en 256 couleurs, bien plus léger ; false = couleurs complètes
  var QUALITE_4K = false; // false = photos 1024 px, bien plus légères et rapides à envoyer
  var TAILLE_MAX = QUALITE_4K ? 3840 : 1024; // grand côté maximal de la photo, en pixels

  var ENVOIS_SIMULTANES = 1; // 1 = une photo à la fois (le plus sûr) ; 2 ou 3 = plus rapide mais le serveur peut refuser
  var SONS = true; // false = aucun son
  var VOLUME = 0.12; // volume des sons (0 à 1)

  // Ne rien faire hors de la page "photos post réparation"
  var oldVideo = document.getElementById("video");
  var oldTake = document.getElementById("prendre_photo");
  var oldSave = document.getElementById("enregistrer_photo");
  var oldBack = document.getElementById("retour_chantier");
  var oldCanvas = document.getElementById("canvas_photos");
  var oldPhoto = document.getElementById("photo");
  if (!oldVideo || !oldTake || !oldSave || !oldBack || !oldCanvas || !oldPhoto) return;

  // idSuivi est écrit en dur dans le script inline d'origine : on le récupère
  var idSuivi = "";
  Array.prototype.forEach.call(document.scripts, function (s) {
    var m = /"idSuivi"\s*:\s*"([^"]+)"/.exec(s.textContent || "");
    if (m) idSuivi = m[1];
  });

  // Neutralise l'ancienne page (le code d'origine plante sur iOS) : on clone les nœuds
  // pour supprimer leurs écouteurs, puis on les cache sous la nouvelle interface.
  function fresh(el) {
    var c = el.cloneNode(true);
    el.parentNode.replaceChild(c, el);
    return c;
  }
  [oldVideo, oldTake, oldSave, oldBack].forEach(function (el) {
    var c = fresh(el);
    c.style.display = "none";
  });

  // Le loader d'origine reste affiché quand le code plante : on le masque
  var loader = document.getElementById("loader");
  if (loader) loader.style.display = "none";

  // ---------------------------------------------------------------- Styles (neumorphic)
  // Affichage téléphone : sans cette balise, Safari dessine la page comme sur un ordinateur puis la rétrécit
  var metas = Array.prototype.slice.call(document.querySelectorAll('meta[name="viewport"]'));
  if (!metas.length) {
    var meta = document.createElement("meta");
    meta.name = "viewport";
    document.head.appendChild(meta);
    metas = [meta];
  }
  metas.forEach(function (m) {
    m.setAttribute("content", "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover");
  });

  var css = [
    // L'ancienne page est plus large que l'écran : on la retire de l'affichage
    "html,body{width:100%!important;min-width:0!important;margin:0!important;padding:0!important}",
    "body>*:not(.gp-root){display:none!important}",
    ".gp-root{--bg:#e4e9f1;--dark:#b9c1d0;--light:#ffffff;--txt:#3a4459;--mut:#8a94a8;--acc:#16b57b;--acc2:#0f9a68;--err:#e0445a;",
    "position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:var(--bg);color:var(--txt);",
    "font:16px/1.3 -apple-system,BlinkMacSystemFont,'SF Pro Rounded','Segoe UI',Roboto,sans-serif;",
    "-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;overflow:hidden;color-scheme:light}",
    ".gp-root *{box-sizing:border-box}",
    ".gp-root button{font:inherit;color:inherit;outline:0;cursor:pointer}",

    /* barre du haut */
    ".gp-top{display:flex;align-items:center;gap:14px;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px 10px}",
    ".gp-iconbtn{width:46px;height:46px;border-radius:50%;border:0;display:grid;place-items:center;flex:none;",
    "background:var(--bg);color:var(--txt);box-shadow:6px 6px 14px var(--dark),-6px -6px 14px var(--light);",
    "transition:box-shadow .15s,transform .15s}",
    ".gp-iconbtn:active{box-shadow:inset 4px 4px 9px var(--dark),inset -4px -4px 9px var(--light);transform:scale(.97)}",
    ".gp-title{font-weight:750;font-size:19px;letter-spacing:.2px}",
    ".gp-sub{font-size:12.5px;color:var(--mut);margin-top:2px}",

    /* ordres */
    ".gp-orders{display:flex;gap:12px;overflow-x:auto;padding:10px 18px 16px;scrollbar-width:none;-webkit-overflow-scrolling:touch}",
    ".gp-orders::-webkit-scrollbar{display:none}",
    ".gp-chip{flex:none;max-width:72vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0;",
    "padding:11px 18px;border-radius:999px;background:var(--bg);color:var(--mut);font-size:14px;font-weight:650;",
    "box-shadow:5px 5px 11px var(--dark),-5px -5px 11px var(--light);transition:all .2s}",
    ".gp-chip.on{color:var(--acc2);box-shadow:inset 4px 4px 9px var(--dark),inset -4px -4px 9px var(--light)}",
    ".gp-chip.on::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:8px;",
    "background:var(--acc);box-shadow:0 0 8px var(--acc);vertical-align:1px}",
    ".gp-shake{animation:gpshake .4s}",
    "@keyframes gpshake{20%,60%{transform:translateX(-7px)}40%,80%{transform:translateX(7px)}}",

    /* viseur */
    ".gp-frame{flex:1;min-height:0;margin:0 18px;padding:12px;border-radius:32px;background:var(--bg);",
    "box-shadow:9px 9px 20px var(--dark),-9px -9px 20px var(--light)}",
    ".gp-stage{position:relative;width:100%;height:100%;border-radius:22px;overflow:hidden;background:#cfd6e2;",
    "box-shadow:inset 6px 6px 12px var(--dark),inset -6px -6px 12px var(--light)}",
    ".gp-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:22px;background:#cfd6e2}",
    ".gp-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:2}",
    ".gp-flash.go{animation:gpflash .3s ease-out}",
    "@keyframes gpflash{0%{opacity:.9}100%{opacity:0}}",
    ".gp-zoom{position:absolute;z-index:3;top:12px;right:12px;min-width:52px;height:34px;padding:0 13px;border:0;border-radius:999px;",
    "background:rgba(228,233,241,.82);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-size:14px;font-weight:750;color:var(--txt)}",
    ".gp-zoom.on{background:var(--acc);color:#fff}",
    ".gp-torch{position:absolute;z-index:3;top:54px;right:12px;width:52px;height:34px;padding:0;border:0;border-radius:999px;display:grid;place-items:center;",
    "background:rgba(228,233,241,.82);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:var(--txt)}",
    ".gp-torch.on{background:#ffc83d;color:#fff}",
    ".gp-torch svg{width:18px;height:18px;fill:currentColor;display:block}",
    ".gp-live{position:absolute;z-index:3;top:12px;left:12px;display:none;align-items:center;gap:7px;padding:6px 12px;",
    "border-radius:999px;background:rgba(228,233,241,.82);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);",
    "font-size:12px;font-weight:700;color:var(--txt)}",
    ".gp-live i{width:8px;height:8px;border-radius:50%;background:var(--acc);animation:gppulse 1.6s infinite}",
    "@keyframes gppulse{0%{box-shadow:0 0 0 0 rgba(22,181,123,.6)}70%{box-shadow:0 0 0 8px rgba(22,181,123,0)}100%{box-shadow:0 0 0 0 rgba(22,181,123,0)}}",
    ".gp-cover{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;",
    "gap:18px;text-align:center;padding:26px;background:var(--bg)}",
    ".gp-cover.hide{display:none}",
    ".gp-cover p{margin:0;color:var(--mut);max-width:280px;font-size:15px}",
    ".gp-spin{width:46px;height:46px;border-radius:50%;border:5px solid transparent;border-top-color:var(--acc);",
    "box-shadow:5px 5px 11px var(--dark),-5px -5px 11px var(--light);animation:gpspin .9s linear infinite}",
    "@keyframes gpspin{to{transform:rotate(360deg)}}",
    ".gp-cta{border:0;border-radius:16px;padding:14px 26px;font-weight:700;color:#fff;",
    "background:linear-gradient(145deg,#22c98b,var(--acc2));box-shadow:6px 6px 14px var(--dark),-6px -6px 14px var(--light)}",
    ".gp-cta:active{transform:scale(.97)}",

    /* bas */
    ".gp-bottom{padding:18px 18px calc(env(safe-area-inset-bottom,0px) + 18px)}",
    ".gp-thumbs{display:flex;gap:14px;overflow-x:auto;padding:4px 4px 18px;scrollbar-width:none}",
    ".gp-thumbs::-webkit-scrollbar{display:none}",
    ".gp-thumb{position:relative;flex:none;width:66px;height:66px;padding:5px;border-radius:18px;background:var(--bg);",
    "box-shadow:inset 4px 4px 8px var(--dark),inset -4px -4px 8px var(--light)}",
    ".gp-thumb img{width:100%;height:100%;object-fit:cover;display:block;border-radius:13px}",
    ".gp-thumb button{position:absolute;top:-7px;right:-7px;width:24px;height:24px;border-radius:50%;border:0;padding:0;",
    "background:var(--bg);color:var(--err);font-size:12px;font-weight:800;line-height:24px;",
    "box-shadow:3px 3px 7px var(--dark),-3px -3px 7px var(--light)}",
    ".gp-bar{display:flex;align-items:center;justify-content:space-between;gap:10px}",
    ".gp-side{flex:1;display:flex}",
    ".gp-side.r{justify-content:flex-end}",
    ".gp-count{padding:11px 16px;border-radius:16px;font-size:13.5px;font-weight:700;color:var(--mut);white-space:nowrap;",
    "box-shadow:inset 4px 4px 8px var(--dark),inset -4px -4px 8px var(--light)}",
    ".gp-count b{color:var(--acc2)}",
    ".gp-shutter{flex:none;width:92px;height:92px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;",
    "background:var(--bg);box-shadow:9px 9px 18px var(--dark),-9px -9px 18px var(--light);transition:box-shadow .15s}",
    ".gp-shutter i{display:block;width:64px;height:64px;border-radius:50%;",
    "background:linear-gradient(145deg,#2ad69a,var(--acc2));box-shadow:inset 2px 2px 5px rgba(255,255,255,.45),",
    "inset -3px -3px 7px rgba(0,0,0,.18),0 4px 12px rgba(22,181,123,.45);transition:transform .12s}",
    ".gp-shutter:active{box-shadow:inset 5px 5px 11px var(--dark),inset -5px -5px 11px var(--light)}",
    ".gp-shutter:active i{transform:scale(.88)}",
    ".gp-send{min-width:98px;height:54px;border:0;border-radius:27px;display:flex;align-items:center;justify-content:center;",
    "gap:7px;padding:0 18px;font-weight:750;font-size:15px;color:#fff;background:linear-gradient(145deg,#22c98b,var(--acc2));",
    "box-shadow:6px 6px 14px var(--dark),-6px -6px 14px var(--light);transition:all .2s}",
    ".gp-send:active{transform:scale(.96)}",
    ".gp-send[disabled]{background:var(--bg);color:var(--mut);opacity:.9;",
    "box-shadow:inset 4px 4px 9px var(--dark),inset -4px -4px 9px var(--light)}",

    /* toast + attente */
    ".gp-toast{position:absolute;z-index:5;left:50%;top:calc(env(safe-area-inset-top,0px) + 82px);transform:translate(-50%,-14px);",
    "opacity:0;pointer-events:none;max-width:88vw;text-align:center;padding:13px 20px;border-radius:18px;background:var(--bg);",
    "font-size:14px;font-weight:650;box-shadow:7px 7px 16px var(--dark),-7px -7px 16px var(--light);transition:all .25s}",
    ".gp-toast.show{opacity:1;transform:translate(-50%,0)}",
    ".gp-toast.err{color:var(--err)}",
    ".gp-toast.ok{color:var(--acc2)}",
    ".gp-busy{position:absolute;inset:0;z-index:6;display:none;flex-direction:column;align-items:center;justify-content:center;",
    "gap:20px;background:rgba(228,233,241,.8);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font-weight:700}",
    ".gp-busy.show{display:flex}",

    /* photo en grand */
    ".gp-thumb img{cursor:pointer}",
    ".gp-view{position:absolute;inset:0;z-index:7;display:none;background:#0d1017;color:#fff;touch-action:none}",
    ".gp-view.show{display:block}",
    ".gp-view>img{position:absolute;left:0;top:calc(env(safe-area-inset-top,0px) + 74px);width:100%;",
    "height:calc(100% - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - 90px);object-fit:contain}",
    ".gp-view-top{position:absolute;left:18px;right:18px;top:calc(env(safe-area-inset-top,0px) + 14px);",
    "display:flex;align-items:center;justify-content:space-between;font-weight:700}",
    ".gp-view .gp-iconbtn{background:rgba(255,255,255,.18);color:#fff;box-shadow:none;font-size:22px}",
    ".gp-view .gp-nav{position:absolute;top:50%;margin-top:-23px}",
    ".gp-view .gp-prev{left:10px}",
    ".gp-view .gp-next{right:10px}",

    /* petits écrans : bouton Envoyer sur une ligne, croix des miniatures non coupées */
    ".gp-root .gp-send{white-space:nowrap;padding:0 13px;font-size:15px}",
    ".gp-root .gp-send:not([disabled]){color:#fff}",
    ".gp-root .gp-thumbs{padding-top:9px;padding-right:9px}",

    /* opérations l'une sous l'autre, liste défilante si elle est longue */
    ".gp-mid{flex:1;min-height:0;display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch}",
    ".gp-root .gp-orders{flex:none;flex-direction:column;gap:10px;overflow:visible}",
    ".gp-root .gp-frame{flex:1 0 300px;display:flex;margin-bottom:12px}",
    ".gp-root .gp-stage{flex:1;height:auto}",

    /* La page elle-même défile : Safari peut alors réduire sa barre quand on glisse vers le haut */
    "html,body{height:auto!important;overflow:visible!important}",
    ".gp-root.gp-root{box-sizing:border-box;position:relative;inset:auto;display:block;overflow:visible;min-height:calc(100vh + 100px);",
    "padding-bottom:calc(env(safe-area-inset-bottom,0px) + 215px)}",
    ".gp-root .gp-mid{display:block;overflow:visible}",
    ".gp-root .gp-frame{height:calc(100svh - 360px);min-height:260px;scroll-margin-top:10px}",
    ".gp-root .gp-thumbs{padding-bottom:8px}",
    ".gp-root .gp-bottom{position:fixed;left:0;right:0;bottom:0;z-index:4;background:var(--bg);padding-top:10px;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 12px)}",
    ".gp-root .gp-toast,.gp-root .gp-busy,.gp-root .gp-view{position:fixed}",
    ".gp-root .gp-chip.fait::after{content:'✓';flex:none;margin-left:auto;width:24px;height:24px;border-radius:50%;background:var(--acc);color:#fff;",
    "font-size:14px;font-weight:800;line-height:24px;text-align:center;box-shadow:0 0 8px rgba(22,181,123,.45)}",
    ".gp-root .gp-chip{display:flex;align-items:center;gap:10px;width:100%;max-width:100%;white-space:normal;text-align:left;border-radius:16px;line-height:1.25}"
  ].join("");
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  // ----------------------------------------------------------------- DOM
  var ICON_BACK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  var ICON_CHECK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  var root = document.createElement("div");
  root.className = "gp-root";
  root.innerHTML =
    '<div class="gp-top">' +
      '<button class="gp-iconbtn gp-back" aria-label="Retour">' + ICON_BACK + '</button>' +
      '<div><div class="gp-title">Photos post-réparation</div>' +
      '<div class="gp-sub">Choisis un ordre puis prends tes photos</div></div>' +
    '</div>' +
    '<div class="gp-mid">' +
    '<div class="gp-orders"></div>' +
    '<div class="gp-frame"><div class="gp-stage">' +
      '<video playsinline webkit-playsinline muted autoplay></video>' +
      '<div class="gp-flash"></div>' +
      '<div class="gp-live"><i></i>Caméra active</div>' +
      '<button class="gp-zoom" aria-label="Zoom de la caméra">1×</button>' +
      '<button class="gp-torch" aria-label="Flash"><svg viewBox="0 0 24 24"><path d="M13.5 2 5 13.5h5.5L9.5 22 19 9.5h-5.8z"/></svg></button>' +
      '<div class="gp-cover"><div class="gp-spin"></div><p>Démarrage de la caméra…</p></div>' +
    '</div></div>' +
    '</div>' +
    '<div class="gp-bottom">' +
      '<div class="gp-thumbs"></div>' +
      '<div class="gp-bar">' +
        '<div class="gp-side"><div class="gp-count">Aucune photo</div></div>' +
        '<button class="gp-shutter" aria-label="Prendre une photo"><i></i></button>' +
        '<div class="gp-side r"><button class="gp-send" disabled>' + ICON_CHECK + '<span>Envoyer</span></button></div>' +
      '</div>' +
    '</div>' +
    '<div class="gp-toast"></div>' +
    '<div class="gp-view">' +
        '<img alt="Photo en grand">' +
        '<div class="gp-view-top"><span class="gp-view-count"></span>' +
        '<button class="gp-iconbtn gp-close" aria-label="Fermer">✕</button></div>' +
        '<button class="gp-iconbtn gp-nav gp-prev" aria-label="Photo précédente">‹</button>' +
        '<button class="gp-iconbtn gp-nav gp-next" aria-label="Photo suivante">›</button>' +
      '</div>' +
    '<div class="gp-busy"><div class="gp-spin"></div><div class="gp-busy-txt">Envoi en cours…</div></div>';
  document.body.appendChild(root);

  function $(sel) { return root.querySelector(sel); }
  var video = $("video");
  video.muted = true;
  var flash = $(".gp-flash");
  var cover = $(".gp-cover");
  var live = $(".gp-live");
  var ordersBox = $(".gp-orders");
  var thumbsBox = $(".gp-thumbs");
  var countEl = $(".gp-count");
  var btnShutter = $(".gp-shutter");
  var btnSend = $(".gp-send");
  var btnBack = $(".gp-back");
  var toastEl = $(".gp-toast");
  var busy = $(".gp-busy");
  var busyTxt = $(".gp-busy-txt");

  // ---------------------------------------------------------------- Utilitaires
  var toastTimer = null;
  function toast(msg, kind, ms) {
    if (kind === "ok") son("succes");
    else if (kind === "err") setTimeout(function () { son("erreur"); }, 120);
    toastEl.textContent = msg;
    toastEl.className = "gp-toast show" + (kind ? " " + kind : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, ms || 2800);
  }
  function setBusy(on, txt) {
    if (txt) busyTxt.textContent = txt;
    busy.classList.toggle("show", !!on);
  }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  // ---------------------------------------------------------------- Sons et retour haptique
  var audio = null;
  // Une note douce : fréquence (Hz), départ et durée (s), force, glissement éventuel
  function note(f, t, d, force, fin) {
    var o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + t;
    o.type = "sine";
    o.frequency.setValueAtTime(f, t0);
    if (fin) o.frequency.exponentialRampToValueAtTime(fin, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(VOLUME * (force || 1), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(audio.destination);
    o.start(t0); o.stop(t0 + d + 0.02);
  }
  var SONNERIES = {
    touche: function () { note(880, 0, 0.09, 0.7); },
    choix: function () { note(659, 0, 0.1, 0.8); note(988, 0.05, 0.14, 0.7); },
    photo: function () { note(1568, 0, 0.07, 0.8); note(1047, 0.05, 0.16); },
    supprimer: function () { note(520, 0, 0.14, 0.9, 260); },
    envoi: function () { note(440, 0, 0.22, 0.8, 880); },
    succes: function () { note(784, 0, 0.2); note(988, 0.09, 0.2); note(1319, 0.18, 0.4); },
    erreur: function () { note(330, 0, 0.16); note(262, 0.13, 0.28); }
  };
  function son(nom) {
    if (!SONS) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state !== "running") audio.resume();
      SONNERIES[nom]();
    } catch (e) {}
  }
  root.addEventListener("click", function (e) {
    if (e.target.classList.contains("gp-hap-in")) return;
    var b = e.target.closest("button, .gp-thumb img");
    if (!b || b.disabled) return;
    son(b.matches(".gp-shutter") ? "photo" : b.matches(".gp-chip") ? "choix"
      : b.matches(".gp-send") ? "envoi" : b.matches(".gp-thumb button") ? "supprimer" : "touche");
    vibrate(12);
  }, true);

  // iPhone : pas de navigator.vibrate. Seul un vrai toucher sur un interrupteur Safari donne
  // un retour haptique : on pose une étiquette transparente reliée à un interrupteur caché.
  if (!navigator.vibrate) {
    var hapStyle = document.createElement("style");
    hapStyle.textContent =
      ".gp-root .gp-chip,.gp-root .gp-iconbtn:not(.gp-nav),.gp-root .gp-shutter,.gp-root .gp-send,.gp-root .gp-cta{position:relative}" +
      ".gp-root .gp-hap{position:absolute;top:0;left:0;right:0;bottom:0;margin:0;border-radius:inherit;opacity:0}" +
      ".gp-root .gp-hap-in{display:none}" +
      ".gp-root button[disabled] .gp-hap{display:none}";
    document.head.appendChild(hapStyle);
    var habiller = function () {
      Array.prototype.forEach.call(root.querySelectorAll("button"), function (b) {
        if (b.querySelector(".gp-hap")) return;
        var label = document.createElement("label");
        label.className = "gp-hap";
        label.setAttribute("aria-hidden", "true");
        var box = document.createElement("input");
        box.type = "checkbox";
        box.setAttribute("switch", "");
        box.className = "gp-hap-in";
        // évite que le bouton reçoive un deuxième clic
        box.addEventListener("click", function (e) { e.stopPropagation(); });
        label.appendChild(box);
        b.appendChild(label);
      });
    };
    habiller();
    new MutationObserver(habiller).observe(root, { childList: true, subtree: true });
  }

  // ---------------------------------------------------------------- Opérations
  var currentOrder = "";
  var chips = [];
  var faits = {}; // opérations dont les photos ont déjà été envoyées
  function majFaits() { chips.forEach(function (c) { c.el.classList.toggle("fait", !!faits[c.id]); }); }
  var autoSelected = false;
  var subEl = $(".gp-sub");

  function selectOrder(chip) {
    currentOrder = chip ? chip.id : "";
    chips.forEach(function (c) { c.el.classList.toggle("on", c === chip); });
    if (chip) subEl.textContent = chip.label;
  }
  // Ajoute toutes les opérations de la page, y compris celles qui arrivent après le chargement
  function readOrders() {
    var added = false;
    Array.prototype.forEach.call(document.querySelectorAll("[data-id-ordre-rep]"), function (el) {
      var id = el.getAttribute("data-id-ordre-rep");
      var text = (el.textContent || "").replace(/\s+/g, " ").trim();
      var same = chips.filter(function (c) { return c.id === id; });
      if (same.some(function (c) { return !text || c.label === text; })) return;
      var chip = same.filter(function (c) { return c.empty; })[0];
      if (!chip) {
        chip = { id: id, el: document.createElement("button") };
        chip.el.className = "gp-chip";
        chip.el.addEventListener("click", function () {
          autoSelected = false;
          selectOrder(chip);
          // liste longue : on redescend sur la caméra
          if (chips.length > 2) $(".gp-frame").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        ordersBox.appendChild(chip.el);
        chips.push(chip);
      }
      chip.empty = !text;
      chip.label = text || "Ordre " + id;
      chip.el.textContent = chip.label;
      added = true;
    });
    if (!added) return;
    majFaits();
    ordersBox.style.display = "";
    if (chips.length === 1 && !currentOrder) { selectOrder(chips[0]); autoSelected = true; }
    else if (chips.length > 1) {
      if (autoSelected) { selectOrder(null); autoSelected = false; }
      if (!currentOrder) subEl.textContent = chips.length + " opérations : choisis-en une";
    }
  }
  ordersBox.style.display = "none";
  readOrders();
  new MutationObserver(readOrders).observe(document.body, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ["data-id-ordre-rep"]
  });

  // ---------------------------------------------------------------- Caméra
  var stream = null;
  var starting = false;

  function showCover(msg, withButton) {
    cover.classList.remove("hide");
    live.style.display = "none";
    cover.innerHTML = withButton
      ? '<p>' + msg + '</p><button class="gp-cta">Activer la caméra</button>'
      : '<div class="gp-spin"></div><p>' + msg + '</p>';
    var cta = cover.querySelector(".gp-cta");
    if (cta) cta.addEventListener("click", function () { startCamera(); });
  }

  function stopStream() {
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    video.srcObject = null;
  }
  function streamIsLive() {
    if (!stream) return false;
    var tr = stream.getVideoTracks();
    return tr.length > 0 && tr.every(function (t) { return t.readyState === "live"; });
  }

  function startCamera() {
    if (starting) return;
    if (!window.isSecureContext) { showCover("La caméra nécessite une page en https://", false); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showCover("Caméra non supportée par ce navigateur.", false); return;
    }
    starting = true;
    stopStream();
    showCover("Démarrage de la caméra…", false);
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: wide && wideId ? undefined : { ideal: "environment" }, deviceId: wide && wideId ? { exact: wideId } : undefined, width: { ideal: QUALITE_4K ? 3840 : 1280 }, height: { ideal: QUALITE_4K ? 2160 : 960 } }
    }).then(function (s) {
      stream = s;
      s.getVideoTracks().forEach(function (t) {
        t.addEventListener("ended", function () { if (!document.hidden) setTimeout(ensureCamera, 400); });
      });
      video.srcObject = s;
      return video.play();
    }).then(function () {
      cover.classList.add("hide");
      live.style.display = "flex";
      if (wide && !wideId) applyZoom(0.5);
      if (torchOn) applyTorch(true).then(function (ok) { if (!ok) { torchOn = false; majTorch(); } });
      // affiche la définition réellement fournie par la caméra
      toast("Caméra : " + video.videoWidth + " × " + video.videoHeight);
    }).catch(function (err) {
      var name = err && err.name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        showCover("Accès à la caméra refusé. Autorise-la dans les réglages de Safari pour ce site, puis réessaie.", true);
      } else {
        showCover("Caméra indisponible" + (err && err.message ? " : " + err.message : "") + ".", true);
      }
    }).then(function () { starting = false; });
  }

  // ---------------------------------------------------------------- Zoom 0,5× / 1× (1× par défaut)
  var btnZoom = $(".gp-zoom");
  var wide = false, wideId = null;
  function majZoom() { btnZoom.textContent = wide ? "0,5×" : "1×"; btnZoom.classList.toggle("on", wide); }
  // Caméra ultra grand-angle (iPhone : "Back Ultra Wide Camera")
  function findWide() {
    return navigator.mediaDevices.enumerateDevices().then(function (list) {
      var c = list.filter(function (d) {
        return d.kind === "videoinput" && /ultra|0[.,]5/i.test(d.label) && !/front|avant|user/i.test(d.label);
      })[0];
      return c ? c.deviceId : null;
    }).catch(function () { return null; });
  }
  // Variante : zoom de la caméra en cours, si elle accepte moins de 1×
  function applyZoom(z) {
    var tr = stream && stream.getVideoTracks()[0];
    var cap = tr && tr.getCapabilities ? tr.getCapabilities() : null;
    if (!cap || !cap.zoom || cap.zoom.min > z) return Promise.resolve(false);
    return tr.applyConstraints({ advanced: [{ zoom: z }] }).then(function () { return true; }, function () { return false; });
  }
  // ---------------------------------------------------------------- Flash (lampe de la caméra)
  var btnTorch = $(".gp-torch");
  var torchOn = false;
  function majTorch() { btnTorch.classList.toggle("on", torchOn); }
  function applyTorch(on) {
    var tr = stream && stream.getVideoTracks()[0];
    var cap = tr && tr.getCapabilities ? tr.getCapabilities() : null;
    if (!cap || !cap.torch) return Promise.resolve(false);
    return tr.applyConstraints({ advanced: [{ torch: on }] }).then(function () { return true; }, function () { return false; });
  }
  btnTorch.addEventListener("click", function () {
    var want = !torchOn;
    applyTorch(want).then(function (ok) {
      if (ok) { torchOn = want; majTorch(); }
      else toast(want ? "Flash indisponible avec cette caméra" : "Impossible d'éteindre le flash", "err");
    });
  });
  btnZoom.addEventListener("click", function () {
    if (starting) return;
    if (wide) { wide = false; majZoom(); startCamera(); return; }
    findWide().then(function (id) {
      wideId = id;
      if (id) { wide = true; majZoom(); startCamera(); return; }
      applyZoom(0.5).then(function (ok) {
        if (ok) { wide = true; majZoom(); }
        else toast("0,5× indisponible sur cet appareil", "err");
      });
    });
  });

  // Garantit que la caméra tourne (iOS peut la couper : retour sur l'onglet, veille, appel...)
  function ensureCamera() {
    if (starting) return;
    if (!streamIsLive()) { startCamera(); return; }
    if (video.paused) {
      var p = video.play();
      if (p && p.catch) p.catch(function () { startCamera(); });
    }
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) ensureCamera(); });
  video.addEventListener("pause", function () {
    if (!document.hidden && !starting) setTimeout(ensureCamera, 300);
  });

  // Démarrage automatique, sans aucun clic
  startCamera();

  // ---------------------------------------------------------------- Photos en attente
  var queue = []; // { id, data }
  var seq = 0;
  var sending = false;
  var progress = "";

  function refreshUI() {
    thumbsBox.innerHTML = "";
    queue.forEach(function (p) {
      var d = document.createElement("div");
      d.className = "gp-thumb";
      var img = document.createElement("img");
      img.src = p.data;
      img.addEventListener("click", function () { openViewer(queue.indexOf(p)); });
      var x = document.createElement("button");
      x.textContent = "✕";
      x.setAttribute("aria-label", "Supprimer");
      x.addEventListener("click", function () {
        if (p.envoi) return; // photo en cours d'envoi
        queue = queue.filter(function (q) { return q.id !== p.id; });
        refreshUI();
      });
      d.appendChild(img);
      d.appendChild(x);
      thumbsBox.appendChild(d);
    });
    thumbsBox.style.display = queue.length ? "flex" : "none";
    if (queue.length) thumbsBox.scrollLeft = thumbsBox.scrollWidth;
    countEl.innerHTML = queue.length === 0 ? "Aucune photo"
      : "<b>" + queue.length + "</b> " + (queue.length > 1 ? "photos" : "photo");
    btnSend.disabled = queue.length === 0 || sending;
    btnSend.querySelector("span").textContent = sending ? "Envoi " + progress : queue.length > 1 ? "Envoyer (" + queue.length + ")" : "Envoyer";
  }
  refreshUI();

  // ---------------------------------------------------------------- PNG léger (256 couleurs)
  var CRC = [];
  for (var n = 0; n < 256; n++) {
    var v = n;
    for (var bit = 0; bit < 8; bit++) v = v & 1 ? 0xEDB88320 ^ (v >>> 1) : v >>> 1;
    CRC[n] = v >>> 0;
  }
  function chunk(type, data) {
    var out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer), c = 0xFFFFFFFF, i;
    dv.setUint32(0, data.length);
    for (i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    for (i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
    dv.setUint32(8 + data.length, (c ^ 0xFFFFFFFF) >>> 0);
    return out;
  }
  function lightPng(cv) {
    var w = cv.width, h = cv.height, px = cv.getContext("2d").getImageData(0, 0, w, h).data;
    var keys = new Uint16Array(w * h), count = new Uint32Array(32768);
    var sr = new Uint32Array(32768), sg = new Uint32Array(32768), sb = new Uint32Array(32768);
    var i, j, k, x, y;
    for (i = 0, j = 0; i < w * h; i++, j += 4) {
      k = ((px[j] >> 3) << 10) | ((px[j + 1] >> 3) << 5) | (px[j + 2] >> 3);
      keys[i] = k; count[k]++; sr[k] += px[j]; sg[k] += px[j + 1]; sb[k] += px[j + 2];
    }
    // Choix des 256 couleurs qui représentent le mieux la photo
    function box(list) {
      var total = 0, range = -1, shift = 0;
      list.forEach(function (c) { total += count[c]; });
      [10, 5, 0].forEach(function (s) {
        var lo = 31, hi = 0;
        list.forEach(function (c) { var q = (c >> s) & 31; if (q < lo) lo = q; if (q > hi) hi = q; });
        if (hi - lo > range) { range = hi - lo; shift = s; }
      });
      return { list: list, total: total, shift: shift, score: list.length > 1 ? Math.sqrt(total) * range : 0 };
    }
    var all = [];
    for (k = 0; k < 32768; k++) if (count[k]) all.push(k);
    var boxes = [box(all)];
    while (boxes.length < 256) {
      var best = 0;
      for (i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[best].score) best = i;
      var b = boxes[best];
      if (!b.score) break;
      b.list.sort(function (m, o) { return ((m >> b.shift) & 31) - ((o >> b.shift) & 31); });
      var acc = 0, cut = 0;
      while (cut < b.list.length - 1 && acc < b.total / 2) acc += count[b.list[cut++]];
      boxes[best] = box(b.list.slice(0, cut));
      boxes.push(box(b.list.slice(cut)));
    }
    var lut = new Uint8Array(32768), palette = new Uint8Array(boxes.length * 3);
    boxes.forEach(function (bx, n) {
      var r = 0, g = 0, bl = 0;
      bx.list.forEach(function (c) { lut[c] = n; r += sr[c]; g += sg[c]; bl += sb[c]; });
      palette[n * 3] = Math.round(r / bx.total);
      palette[n * 3 + 1] = Math.round(g / bx.total);
      palette[n * 3 + 2] = Math.round(bl / bx.total);
    });
    var raw = new Uint8Array((w + 1) * h);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = lut[keys[y * w + x]];
    var zip = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
    return new Response(zip).arrayBuffer().then(function (z) {
      var head = new Uint8Array(13), dv = new DataView(head.buffer);
      dv.setUint32(0, w); dv.setUint32(4, h); head[8] = 8; head[9] = 3;
      var png = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head),
        chunk("PLTE", palette), chunk("IDAT", new Uint8Array(z)), chunk("IEND", new Uint8Array(0))], { type: "image/png" });
      return new Promise(function (ok, ko) {
        var fr = new FileReader();
        fr.onload = function () { ok(fr.result); };
        fr.onerror = ko;
        fr.readAsDataURL(png);
      });
    });
  }
  function encodePng(cv) {
    function full() { return cv.toDataURL("image/png"); }
    if (!COULEURS_REDUITES || !window.CompressionStream) return Promise.resolve().then(full);
    return Promise.resolve().then(function () { return lightPng(cv); }).catch(full);
  }

  // ---------------------------------------------------------------- Photo en grand
  var view = $(".gp-view");
  var viewImg = $(".gp-view>img");
  var viewIndex = 0;
  var touchX = null;

  function openViewer(i) {
    if (i < 0 || i >= queue.length) return;
    viewIndex = i;
    viewImg.src = queue[i].data;
    $(".gp-view-count").textContent = "Photo " + (i + 1) + " / " + queue.length;
    $(".gp-prev").style.display = i > 0 ? "" : "none";
    $(".gp-next").style.display = i < queue.length - 1 ? "" : "none";
    view.classList.add("show");
  }
  function closeViewer() { view.classList.remove("show"); }

  // Un toucher sur la photo ou sur ✕ ferme ; les flèches et le glissement changent de photo
  view.addEventListener("click", function (e) {
    if (e.target.closest(".gp-prev")) openViewer(viewIndex - 1);
    else if (e.target.closest(".gp-next")) openViewer(viewIndex + 1);
    else closeViewer();
  });
  view.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
  view.addEventListener("touchend", function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) {
      e.preventDefault();
      openViewer(viewIndex + (dx < 0 ? 1 : -1));
    }
  });

  btnShutter.addEventListener("click", function () {
    if (!streamIsLive() || !video.videoWidth) {
      ensureCamera();
      toast("Caméra pas encore prête…", "err");
      return;
    }
    var k = Math.min(1, TAILLE_MAX / Math.max(video.videoWidth, video.videoHeight));
    var w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
    var cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(video, 0, 0, w, h);
    var id = ++seq;
    encodePng(cv).then(function (data) {
      queue.push({ id: id, data: data });
      queue.sort(function (m, o) { return m.id - o.id; });
      refreshUI();
    });
    flash.classList.remove("go");
    void flash.offsetWidth;
    flash.classList.add("go");
    vibrate(25);
    refreshUI();
  });

  // ---------------------------------------------------------------- Envoi
  function sendOne(item, order) {
    var body = new URLSearchParams();
    body.set("idOrdreRep", order);
    body.set("idSuivi", idSuivi);
    body.set("photo", item.data);
    function essai() {
      return fetch("pages/ajx_photos_post_repair.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: body.toString()
      }).then(function (r) {
        return r.text().then(function (txt) {
          if (!r.ok) throw new Error("serveur " + r.status);
          var json;
          try { json = JSON.parse(txt); } catch (e) { throw new Error("réponse illisible du serveur"); }
          if (json && json.ok && json.ok.length) throw new Error(json.ok);
        });
      });
    }
    // une seule nouvelle tentative après une courte pause (coupure réseau, serveur occupé)
    return essai().catch(function () {
      return new Promise(function (ok) { setTimeout(ok, 800); }).then(essai);
    });
  }

  btnSend.addEventListener("click", function () {
    if (sending || !queue.length) return;
    if (!currentOrder) {
      toast("Sélectionne d'abord un ordre de réparation", "err");
      window.scrollTo(0, 0);
      ordersBox.classList.remove("gp-shake");
      void ordersBox.offsetWidth;
      ordersBox.classList.add("gp-shake");
      vibrate(60);
      return;
    }
    sending = true;
    var total = queue.length, done = 0;
    var batch = queue.slice();
    var chip = chips.filter(function (c) { return c.id === currentOrder; })[0];
    var conteneur = GobyPhotos.courant(chip && chip.label), nonGardees = 0, gardes = [];
    var order = currentOrder; // figé : changer d'ordre pendant l'envoi n'a pas d'effet sur ce lot
    batch.forEach(function (p) { p.envoi = true; });
    progress = "1/" + total;
    var t0 = Date.now();
    var mo = batch.reduce(function (t, p) { return t + p.data.length; }, 0) / 1e6;
    refreshUI();

    var attente = batch.slice(), actifs = 0, erreur = null;

    function terminer() {
      sending = false;
      batch.forEach(function (p) { p.envoi = false; });
      refreshUI();
      if (erreur) {
        toast("Échec de l'envoi : " + (erreur.message || erreur) +
          (queue.length ? " (" + queue.length + " photo(s) conservée(s))" : ""), "err");
      } else {
        toast((done > 1 ? done + " photos enregistrées" : "Photo enregistrée") +
          " (" + mo.toFixed(1).replace(".", ",") + " Mo en " + Math.ceil((Date.now() - t0) / 1000) + " s)", "ok", 6000);
      }
      Promise.all(gardes).then(function () {
        if (nonGardees) toast(nonGardees + " photo(s) envoyée(s) mais pas gardée(s) sur le téléphone", "err", 6000);
      });
      ensureCamera();
    }

    // Lance des envois jusqu'à la limite ; après une erreur, on attend seulement ceux en cours
    function lancer() {
      while (!erreur && actifs < Math.max(1, ENVOIS_SIMULTANES) && attente.length) envoyer(attente.shift());
      if (!actifs) terminer();
    }
    function envoyer(item) {
      actifs++;
      sendOne(item, order).then(function () {
        if (!conteneur) nonGardees++;
        else gardes.push(GobyPhotos.ajouter(conteneur, order, item.data).catch(function () { nonGardees++; }));
        queue = queue.filter(function (q) { return q.id !== item.id; });
        done++;
        faits[order] = true;
        majFaits();
        progress = Math.min(done + 1, total) + "/" + total;
        refreshUI();
      }).catch(function (e) {
        erreur = e || new Error("erreur inconnue");
      }).then(function () {
        actifs--;
        lancer();
      });
    }
    lancer();
  });

  // ---------------------------------------------------------------- Retour
  var backArmed = false, backTimer = null;
  btnBack.addEventListener("click", function () {
    if (sending) { toast("Envoi en cours, patiente avant de quitter", "err"); return; }
    if (queue.length && !backArmed) {
      backArmed = true;
      toast("Photos non envoyées : touche encore pour quitter", "err");
      clearTimeout(backTimer);
      backTimer = setTimeout(function () { backArmed = false; }, 3000);
      return;
    }
    stopStream();
    setBusy(true, "Retour…");
    var f = document.getElementById("frm_rep");
    f.elements["type_action"].value = 1;
    f.submit();
  });
})();

/* =====================================================================================
 *  PARTIE 2 : toutes les autres pages du réparateur (menu, recherche, en cours, terminés,
 *  chantier, fenêtres, claviers...) dans le même style neumorphic que la page photo.
 *  Ne fait rien sur la page photo (gérée par la partie 1 ci-dessus).
 * ===================================================================================== */
(function () {
  "use strict";

  var SONS = true;                       // false = aucun son
  var VOLUME = 0.12;                     // 0 à 1
  var CONFIRMER_QUITTER_CHANTIER = true; // true = il faut toucher deux fois un onglet pour quitter la page chantier
  var OUTIL_DIAGNOSTIC = true;           // true = bouton "Copier le code de la page" dans la feuille Urgence

  if (window.top !== window) return;
  if (!/\/reparateur\//i.test(location.pathname)) return;
  // Page photo : déjà redessinée par la partie 1
  if (document.querySelector(".gp-root") || document.getElementById("enregistrer_photo")) return;
  if (!document.body) return;

  var root = document.documentElement;
  root.classList.add("gm");

  // ---------------------------------------------------------------- Affichage téléphone
  var metas = Array.prototype.slice.call(document.querySelectorAll('meta[name="viewport"]'));
  if (!metas.length) {
    var meta = document.createElement("meta");
    meta.name = "viewport";
    document.head.appendChild(meta);
    metas = [meta];
  }
  metas.forEach(function (m) { m.setAttribute("content", "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover"); });
  var tc = document.createElement("meta");
  tc.name = "theme-color"; tc.content = "#e4e9f1";
  document.head.appendChild(tc);

  // ---------------------------------------------------------------- Styles
  var FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Rounded','Segoe UI',Roboto,sans-serif";
  var RAISED = "6px 6px 14px var(--dark),-6px -6px 14px var(--light)";
  var RAISED_S = "4px 4px 9px var(--dark),-4px -4px 9px var(--light)";
  var INSET = "inset 4px 4px 9px var(--dark),inset -4px -4px 9px var(--light)";
  var GREEN = "linear-gradient(145deg,#22c98b,#0f9a68)";
  var rules = [];
  function R(sel, body) {
    rules.push(sel.split(",").map(function (s) { return "html.gm " + s.trim(); }).join(",") + "{" + body + "}");
  }
  function each(list, suffix) { return list.map(function (s) { return s + (suffix || ""); }).join(","); }

  var INP = ["input:not([type])", "input[type=text]", "input[type=password]", "input[type=number]", "input[type=tel]",
    "input[type=search]", "input[type=email]", "input[type=date]", "input[type=time]", "input[type=datetime-local]", "textarea", "select"];
  var BTN = ["input[type=button]:not(.gm-x)", "input[type=submit]:not(.gm-x)", "input[type=reset]:not(.gm-x)", "button:not(.gm-x)"];

  rules.push("html.gm{--bg:#e4e9f1;--dark:#b9c1d0;--light:#ffffff;--txt:#3a4459;--mut:#8a94a8;--acc:#16b57b;--acc2:#0f9a68;--err:#e0445a;--warn:#f0a020;" +
    "color-scheme:light;-webkit-text-size-adjust:100%;height:auto!important;background:#e4e9f1}");

  /* base */
  rules.push("html.gm,html.gm body{overflow-x:hidden!important;max-width:100vw!important}");
  R("body div,body table,body form,body img,body input,body select,body textarea,body iframe,body fieldset,body pre", "max-width:100%!important;box-sizing:border-box");
  R("table", "table-layout:auto");
  R("td,th", "min-width:0");
  R("body", "background:var(--bg)!important;color:var(--txt);margin:0!important;width:100%!important;min-width:0!important;height:auto!important;min-height:100vh;" +
    "font:15px/1.35 " + FONT + ";-webkit-tap-highlight-color:transparent;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)!important");
  R(".gm-bar-on body", "padding-bottom:calc(env(safe-area-inset-bottom,0px) + 104px)!important");
  R("body,td,th", "font-family:" + FONT + ";font-size:15px");
  R("a", "color:inherit;text-decoration:none");
  R("a:hover", "background:transparent");
  R("[onclick]", "cursor:pointer");
  R("a,button,input,select,textarea,td,[onclick]", "touch-action:manipulation");
  R("[style*='100vh']", "height:auto!important");
  R("img", "max-width:100%");
  R("iframe", "background:transparent");
  R("#iframe_frmprocess", "position:absolute;left:-9999px;top:0;width:1px;height:1px;border:0");
  R(".gm-hide", "display:none!important");
  R("fieldset", "border:0;border-radius:22px;padding:14px;margin:0 14px 14px;background:var(--bg);box-shadow:" + INSET);
  R("legend", "color:var(--mut);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding:0 8px");
  R("hr", "border:0;height:2px;border-radius:2px;background:var(--dark);opacity:.5;margin:10px 0");
  R("td,th", "overflow-wrap:break-word");
  R("table", "max-width:100%");

  /* champs */
  R(INP.join(","), "font:16px/1.3 " + FONT + "!important;color:var(--txt)!important;background-color:var(--bg)!important;border:0!important;border-radius:14px!important;" +
    "padding:10px 14px;min-height:46px;max-width:100%;box-sizing:border-box;outline:0;-webkit-appearance:none;appearance:none;box-shadow:" + INSET + "!important;text-decoration:none");
  R("textarea", "min-height:92px;line-height:1.35");
  R("select", "padding-right:34px;background-image:url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%238a94a8' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'><path d='M6 9l6 6 6-6'/></svg>\")!important;background-repeat:no-repeat!important;background-position:right 12px center!important");
  R(each(INP, ":focus"), "background-color:var(--bg)!important;color:var(--txt)!important;box-shadow:" + INSET + ",0 0 0 2px rgba(22,181,123,.55)!important");
  R("input.readonly,input.readonlynum,input[readonly],input:disabled,textarea:disabled,select:disabled", "opacity:.65");
  R("input.notfound,input.notfound:focus", "background-color:#fde3e6!important;color:var(--err)!important");
  R("input.num,input.readonlynum", "text-align:center");
  R("input[type=checkbox],input[type=radio]", "width:24px;height:24px;accent-color:#16b57b;vertical-align:middle;margin:0 8px 0 2px;box-shadow:none!important;min-height:0");

  /* boutons */
  R(BTN.join(","), "font:700 15px/1.2 " + FONT + "!important;color:var(--txt)!important;background-color:var(--bg)!important;background-image:none!important;border:0!important;" +
    "border-radius:16px!important;padding:12px 18px!important;min-height:46px;box-sizing:border-box;box-shadow:" + RAISED + "!important;" +
    "-webkit-appearance:none;appearance:none;cursor:pointer;text-decoration:none;transition:box-shadow .15s,transform .15s");
  R(each(BTN, ":active"), "box-shadow:" + INSET + "!important;transform:scale(.97)");
  R(each(BTN, ":focus"), "background-color:var(--bg)!important");
  R(each(BTN, ".gm-primary"), "color:#fff!important;background-image:" + GREEN + "!important");
  R(each(BTN, ".gm-danger"), "color:var(--err)!important");
  R(each(BTN, "[disabled]"), "opacity:.55;box-shadow:" + INSET + "!important");

  /* titres et libellés */
  R("#titrerub", "color:var(--txt);font-size:18px;font-weight:750;margin:12px 18px");
  R("#div_page", "margin:0 14px!important;font-size:15px");
  R("#div_page #titre", "margin:0 0 12px!important;padding:0;font-size:17px;font-weight:750;color:var(--txt);background:transparent!important;border:0!important");
  R(".label", "color:var(--mut);font-size:13px;font-weight:700");
  R(".remarque,.textinfos", "color:var(--mut)");
  R(".texterror", "color:var(--err)");
  R(".textgreen", "color:var(--acc2)");
  R(".msgInfos", "background:transparent;color:var(--mut)");
  R(".mainpagediv", "float:none!important;height:auto!important;overflow:visible!important;width:100%!important");
  R(".bordererror", "border:0;box-shadow:0 0 0 2px var(--err)");
  R(".borderwarning", "border:0;box-shadow:0 0 0 2px var(--warn)");

  /* tableaux */
  R(".tblist,.tbform,.tbform2,.tbformonglet,.tbformongleton,.tbformongletover", "border:0!important;background:transparent!important;padding:0!important;width:100%;font-size:14px");
  R(".tblist th,.tbform th,.tbform2 th,.tbformonglet th", "background:transparent!important;color:var(--mut);font-size:12px;font-weight:700;letter-spacing:.3px;text-transform:uppercase;text-align:left;padding:8px 10px");
  R(".tblist td,.tbform td,.tbform2 td", "background:transparent!important;padding:9px 10px;border-bottom:1px solid rgba(185,193,208,.5)");
  R("table.tblist tr:hover,table.tblist tr.hovered", "background:transparent");
  R(".tb_bg1,.tb_bg2", "background:transparent");
  R(".tb_bg_on,.tb_bg_on td", "background:rgba(22,181,123,.16)!important");
  R(".bgerror td", "background:#fde3e6!important");
  R(".bgwarning td", "background:#fff1d6!important");
  R(".tbformongleton", "background:rgba(22,181,123,.16)!important;border-radius:14px");
  R("#bloc_error", "background:#fde3e6!important;border-radius:16px;padding:10px");
  R("#bloc_warning", "background:#fff1d6!important;border-radius:16px;padding:10px");
  // liste transformée en cartes (voir decorateTables)
  R("table.gm-cards,table.gm-cards tbody", "display:block;border:0");
  R("table.gm-cards", "margin:0 14px;width:auto!important");
  R("table.gm-cards thead,table.gm-cards tr.gm-th", "display:none");
  R("table.gm-cards tr.gm-row", "display:block;margin:0 0 14px;padding:12px 16px;border-radius:22px;background:var(--bg)!important;box-shadow:7px 7px 16px var(--dark),-7px -7px 16px var(--light)");
  R("table.gm-cards tr.gm-row:active", "box-shadow:" + INSET);
  R("table.gm-cards tr.gm-row>td", "display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:6px 0!important;border:0!important;text-align:right;font-size:14px;background:transparent!important");
  R("table.gm-cards tr.gm-row>td::before", "content:attr(data-label);flex:none;max-width:42%;text-align:left;color:var(--mut);font-size:11.5px;font-weight:700;letter-spacing:.3px;text-transform:uppercase");
  R("table.gm-cards tr.gm-row>td[data-empty]", "display:none");
  R("table.gm-cards tr.gm-row.tb_bg_on", "box-shadow:" + INSET + ",0 0 0 2px rgba(22,181,123,.6)");


  /* mise en page téléphone : tout s'empile, rien ne dépasse, chaque bloc a sa bulle */
  R("#margin_page_top", "display:none");
  R("td,th,p,li,label", "white-space:normal!important");
  R("table.gm-flow,table.gm-flow tbody,table.gm-flow thead,table.gm-flow tfoot,table.gm-flow tr,table.gm-flow td,table.gm-flow th",
    "display:block;width:auto!important;max-width:100%!important;height:auto!important;box-sizing:border-box");
  R("table.gm-flow td,table.gm-flow th", "padding:6px 2px;text-align:left");
  R("table.gm-flow.gm-panel", "margin:0 14px 16px;padding:16px!important;border-radius:24px;background:var(--bg)!important;box-shadow:" + RAISED);
  R("table.gm-flow.gm-list", "margin:0 14px");
  R("table.gm-list tr.gm-th", "display:none");
  R("table.gm-list tr.gm-rec", "display:flex;flex-wrap:wrap;align-items:flex-start;gap:6px 12px;margin:0 0 14px;padding:14px 16px;border-radius:22px;background:var(--bg)!important;box-shadow:" + RAISED);
  R("table.gm-list tr.gm-rec:active", "box-shadow:" + INSET);
  R("table.gm-list tr.gm-rec>td", "flex:1 1 140px;min-width:0;padding:2px 0!important;border:0!important;text-align:left;background:transparent!important");
  R("table.gm-list tr.gm-rec>td.gm-num", "flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;padding:0!important;font-weight:800;color:var(--acc2);box-shadow:" + INSET);
  R(".gm-bubble", "margin:0 14px 16px!important;padding:16px!important;width:auto!important;max-width:calc(100% - 28px)!important;height:auto!important;float:none!important;" +
    "box-sizing:border-box;border-radius:24px;background:var(--bg)!important;box-shadow:" + RAISED + ";position:relative");
  R(".gm-bubble:has(>table.gm-list),.gm-bubble:has(>table.gm-cards)", "background:transparent!important;box-shadow:none;padding:0!important;margin:0 0 16px!important;max-width:100%!important");
  var FIELD = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=hidden]):not([type=image]):not([type=reset]),select,textarea";
  R(each(["table.gm-flow ", ".gm-bubble "].reduce(function (a, p) { return a.concat(FIELD.split(",").map(function (x) { return p + x; })); }, [])), "width:100%!important;display:block;margin:6px 0");
  R("table.gm-flow input[type=button],table.gm-flow input[type=submit],table.gm-flow button,.gm-bubble input[type=button],.gm-bubble input[type=submit],.gm-bubble button:not(.gm-x)", "width:100%;margin:8px 0");

  /* fenêtres (popups) en cartes centrées */
  R(".popupdiv", "position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:auto!important;height:auto!important;color:var(--txt)!important;z-index:99");
  R(".popupdivbg", "position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:auto!important;height:auto!important;" +
    "background:rgba(58,68,89,.38)!important;opacity:1!important;filter:none!important;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)");
  R(".popupcenter,.popupcenter2", "position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%);width:calc(100% - 28px)!important;max-width:540px;" +
    "height:auto!important;max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px);margin:0!important;overflow:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;" +
    "padding:18px;border-radius:28px;background:var(--bg);color:var(--txt);box-shadow:12px 12px 28px rgba(40,50,70,.35),-6px -6px 18px rgba(255,255,255,.35)");
  R("#popup_tab", "width:100%!important;margin:0 0 10px!important;border:0!important;background:transparent!important");
  R(".popup_tablist_text", "font-size:14px");
  R("#btclose,#btsave,#btyesno", "box-sizing:border-box;width:auto;min-width:104px;height:auto;min-height:50px;padding:12px 20px;margin:6px;border:0!important;border-radius:16px;" +
    "background:var(--bg)!important;font-size:15px;font-weight:750;text-align:center;box-shadow:" + RAISED + ";color:var(--txt)");
  R("#btclose", "color:var(--err)");
  R("#btsave", "color:#fff;background-image:" + GREEN + "!important");
  R("#btclose:hover,#btsave:hover,#btyesno:hover", "background-color:var(--bg)");
  R("#btclose:active,#btsave:active,#btyesno:active", "box-shadow:" + INSET + ";transform:scale(.97)");

  /* pavés numériques et commentaires */
  R("#numpad table,#prompt_autoctrl table,#commentpad table", "width:100%!important;max-width:380px;margin:0 auto;border:0!important;background:transparent!important;padding:0!important;border-collapse:separate;border-spacing:10px");
  R("#numpad th,#prompt_autoctrl th,#commentpad th", "color:var(--mut);font-size:13px;font-weight:700;text-align:center;padding:4px");
  R("#numpad td,#prompt_autoctrl td,#commentpad td", "background:var(--bg)!important;color:var(--txt)!important;border-radius:16px;height:58px;font-size:24px!important;font-weight:700;text-align:center;" +
    "box-shadow:" + RAISED_S + ";-webkit-user-select:none;user-select:none;-webkit-touch-callout:none");
  R("#commentpad td", "font-size:16px!important;height:auto;min-height:50px;padding:8px");
  R("#numpad td:hover,#prompt_autoctrl td:hover,#commentpad td:hover", "background:var(--bg)!important;color:var(--txt)!important");
  R("#numpad td:active,#prompt_autoctrl td:active,#commentpad td:active", "box-shadow:" + INSET + "!important");
  R("#numpad #btclosepad,#prompt_autoctrl #btclosepad,#commentpad #btclosepad", "color:var(--err)!important;background:var(--bg)!important");
  R("#minipad td", "font-size:15px!important");

  /* page chantier / devis */
  R("#frm_devis_tb", "display:block;width:100%;height:auto;padding:0;border:0");
  R("#frm_devis_tb tbody,#frm_devis_tb>tbody>tr", "display:block;width:100%");
  R("#frm_devis_tb>tbody>tr>td", "display:block;width:100%!important;height:auto!important;box-sizing:border-box");
  R("#frm_devis_tb #cell1", "background:transparent;padding:0 14px");
  R("#frm_devis_tb #cell2,#frm_devis_tb #cell3", "background:var(--bg)!important;margin:0 14px 16px;width:calc(100% - 28px)!important;padding:14px;border-radius:24px;box-shadow:8px 8px 18px var(--dark),-8px -8px 18px var(--light);font-size:14px");
  R("#frm_devis_box_informations", "font-size:15px");
  R("#frm_devis_orderlist", "height:auto!important;max-height:42vh;overflow-y:auto;-webkit-overflow-scrolling:touch;font-size:14px");
  R("#frm_devis_order_scroll", "height:auto!important;max-height:46vh;overflow-y:auto;-webkit-overflow-scrolling:touch");
  R("#frm_devis_page_scroll", "height:auto!important;overflow-y:visible!important");
  R("#frm_devis_tb #cell3 th", "background:transparent!important;color:var(--mut);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.3px;text-align:left");
  R("#frm_devis_tb #cell3 td", "background:transparent!important;color:var(--txt);font-size:14px;padding:8px 6px;text-align:left");
  R("#frm_devis_tb #cell3 td:hover", "background:transparent!important;color:var(--txt)");
  R("#frm_devis_tb #cell3 #frm_devis_current_comment_client", "font-size:13px;color:var(--mut)");
  R("#frm_devis_tb #cell3bis,#frm_devis_tb #cell4,#frm_devis_go_back,#frm_devis_add_order", "display:block;box-sizing:border-box;margin:10px 14px;padding:15px 14px;border-radius:20px;background:var(--bg)!important;" +
    "color:var(--txt);font-size:15px;font-weight:750;text-align:center;box-shadow:" + RAISED);
  R("#frm_devis_tb #cell3bis:hover,#frm_devis_tb #cell4:hover,#frm_devis_go_back:hover,#frm_devis_add_order:hover", "background:var(--bg)!important;color:var(--txt)");
  R("#frm_devis_tb #cell3bis:active,#frm_devis_tb #cell4:active,#frm_devis_go_back:active,#frm_devis_add_order:active", "box-shadow:" + INSET + ";transform:scale(.98)");
  R("#frm_devis_add_order,#frm_devis_add_order:hover", "background-image:" + GREEN + "!important;color:#fff");
  R("#frm_devis_go_back", "color:var(--err)");
  R("#frm_devis_header", "border-bottom:0;padding:6px 0;font-weight:750");
  R("#frm_devis_header:hover", "background:transparent;color:var(--txt)");
  R("#frm_devis_caddy #titre", "background:transparent;color:var(--mut);padding:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase");
  // boutons de choix (composant, dommage, réparation...)
  R("#btdevispad,#btbackpad", "float:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;vertical-align:top;" +
    "width:calc(33.333% - 10px);min-width:92px;height:auto;min-height:58px;margin:5px;padding:6px;border:0;border-radius:16px;background:var(--bg);" +
    "color:var(--txt);font-size:13px;font-weight:650;line-height:1.15;text-align:center;box-shadow:" + RAISED_S + ";-webkit-user-select:none;user-select:none;-webkit-touch-callout:none");
  R("#btdevispad:hover,#btbackpad:hover", "background:var(--bg);color:var(--txt);border:0");
  R("#btdevispad:active,#btbackpad:active", "box-shadow:" + INSET + ";transform:scale(.97)");
  R("#btbackpad", "color:var(--err)");
  R("#btdevispad .nextpage", "color:var(--acc2);background:transparent");
  R("#btdevispad .mini,#btclosepad .mini", "font-size:11px");
  R("#div_page .warninglevel1", "background:var(--bg);box-shadow:" + RAISED_S + ",inset 0 0 0 2px var(--warn)");
  R("#div_page .warninglevel2", "background:var(--bg);box-shadow:" + RAISED_S + ",inset 0 0 0 2px var(--err)");
  R("#div_page .warninglevel3", "background:#f6d5da;color:var(--err);border:0;box-shadow:" + RAISED_S + ",inset 0 0 0 2px var(--err)");
  R("#div_page .warninglevel1:hover,#div_page .warninglevel2:hover,#div_page .warninglevel3:hover", "color:var(--txt);border:0");
  // lignes de la liste des réparations
  R("#devis_order_item,#devis_face", "display:block;box-sizing:border-box;margin:0 0 12px;padding:12px 14px;border:0;border-radius:18px;background:var(--bg);font-size:13.5px;" +
    "box-shadow:" + RAISED_S + ";-webkit-user-select:none;user-select:none;-webkit-touch-callout:none");
  R("#devis_order_item:hover", "background:var(--bg);color:var(--txt);border:0");
  R("#devis_order_item table,#devis_order_item tbody", "display:block;width:100%!important;table-layout:auto");
  R("#devis_order_item tr", "display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px");
  R("#devis_order_item td", "display:block;width:auto!important;padding:2px 0!important;text-align:left!important");
  R(".ordre_rep_dm,.ordre_rep_be", "display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:750;width:auto!important");
  R(".ordre_rep_dm", "background:#fde3e6;color:var(--err)");
  R(".ordre_rep_be", "background:#dff6ec;color:var(--acc2)");

  /* page du devis : thème foncé très contrasté, blocs bien séparés */
  (function () {
    var P = "html.gm:has(#frm_devis_tb)";
    function D(sel, body) { rules.push(sel.split(",").map(function (s) { return P + " " + s.trim(); }).join(",") + "{" + body + "}"); }
    var CARTE = "background:#1c2333!important;background-image:none!important;border:1.5px solid #46536f!important;box-shadow:none!important;color:#fff!important";
    var BOUTON = "background:#2b3650!important;background-image:none!important;border:1.5px solid #7d8db0!important;box-shadow:none!important;color:#fff!important";
    rules.push(P + "{--bg:#10141f;--txt:#ffffff;--mut:#c3cbdc;--dark:#05070b;--light:#222a3b;--acc:#2fd693;--acc2:#4ee0a6;--err:#ff7b8a;color-scheme:dark;background:#10141f!important}");
    rules.push(P + " body{background:#10141f!important;background-image:none!important}");
    rules.push(P + " body::before," + P + " body::after{display:none!important}");
    D("#frm_devis_tb #cell2,#frm_devis_tb #cell3", CARTE + ";margin:0 10px 14px;width:calc(100% - 20px)!important;padding:14px 12px");
    D("#devis_order_item,#devis_face", CARTE + ";border-left:6px solid #4da3ff!important;margin:0 0 10px;padding:12px;font-size:15px;line-height:1.45");
    D("#devis_order_item tr", "display:flex;flex-direction:column;align-items:stretch;gap:4px");
    D("#devis_order_item td,#frm_devis_tb #cell3 td,#frm_devis_box_informations,#frm_devis_box_informations td", "color:#fff!important;font-size:15px");
    D("#frm_devis_tb th,#frm_devis_caddy #titre,.label,.remarque,.textinfos,#frm_devis_current_comment_client", "color:#c3cbdc!important;font-size:13px");
    D("#frm_devis_tb #cell3 tr", "border-bottom:1px solid #333e57");
    D("input[type=button],input[type=submit],button:not(.gm-x),#btdevispad,#btbackpad,#frm_devis_tb #cell3bis,#frm_devis_tb #cell4", BOUTON);
    D("#frm_devis_add_order", "background:#12895a!important;background-image:none!important;border:0!important;color:#fff!important");
    D("#frm_devis_go_back", "background:#8f2634!important;border:0!important;color:#fff!important");
    D("#btdevispad .nextpage", "color:#6fc0ff!important");
    D(".ordre_rep_dm", "background:#b3283a!important;color:#fff!important");
    // boutons et liens photo : bleu vif, impossible à manquer
    D("[onclick*=photo i],a[href*=photo i],input[value*=photo i]", "background:#1565d8!important;background-image:none!important;border:2px solid #9cc6ff!important;border-radius:14px!important;color:#fff!important;min-height:52px;padding:12px 16px!important;font-weight:800!important;opacity:1!important");
    D("[onclick*=photo i] *,a[href*=photo i] *", "color:#fff!important");
    D(".ordre_rep_be", "background:#0f7a52!important;color:#fff!important");
  })();

  /* bandeau d'alerte */
  R("#flashalerte_conteneur", "position:fixed!important;left:12px!important;right:12px!important;top:calc(env(safe-area-inset-top,0px) + 10px)!important;bottom:auto!important;width:auto!important;" +
    "height:auto!important;margin:0!important;transform:none;z-index:250;box-sizing:border-box;padding:12px 16px;border-radius:18px;background:var(--bg)!important;color:var(--err)!important;" +
    "font-size:14px;font-weight:650;gap:10px;align-items:center;box-shadow:" + RAISED);

  /* jQuery UI (calendrier, fenêtres) */
  R(".ui-widget,.ui-widget input,.ui-widget select,.ui-widget textarea,.ui-widget button", "font-family:" + FONT);
  R(".ui-widget-content,.ui-widget.ui-widget-content", "border:0;background:var(--bg);color:var(--txt);border-radius:20px;box-shadow:8px 8px 18px var(--dark),-8px -8px 18px var(--light)");
  R(".ui-widget-header", "border:0;background:transparent;color:var(--txt)");
  R(".ui-datepicker", "width:min(92vw,340px);padding:10px");
  R(".ui-datepicker td a,.ui-datepicker td span", "padding:.65em .2em;text-align:center;border-radius:12px");
  R(".ui-state-default,.ui-widget-content .ui-state-default", "border:0;background:var(--bg);color:var(--txt)");
  R(".ui-state-active,.ui-widget-content .ui-state-active,.ui-state-highlight", "border:0;background:var(--acc);color:#fff");
  R(".ui-dialog", "z-index:150");

  /* ---- Coque : en-tête, barre d'onglets, feuille urgence, messages ---- */
  R(".gm-top", "display:flex;align-items:center;gap:14px;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px 12px");
  R(".gm-badge", "width:46px;height:46px;border-radius:50%;flex:none;display:grid;place-items:center;background:var(--bg);color:var(--acc2);box-shadow:" + RAISED);
  R(".gm-heading", "flex:1;min-width:0");
  R(".gm-title", "font-weight:750;font-size:19px;letter-spacing:.2px");
  R(".gm-sub", "font-size:12.5px;color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis");
  R(".gm-avatar", "width:40px;height:40px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:14px;font-weight:800;color:var(--txt);background:var(--bg);box-shadow:" + INSET);
  R(".gm-bar", "position:fixed;left:0;right:0;bottom:0;z-index:90;display:flex;gap:8px;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 10px);background:var(--bg);box-shadow:0 -6px 18px rgba(185,193,208,.6)");
  R(".gm-tab", "flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;border:0;padding:9px 2px 8px;border-radius:18px;background:var(--bg);color:var(--mut);" +
    "font:700 10.5px/1.1 " + FONT + ";box-shadow:" + RAISED_S + ";transition:box-shadow .15s,transform .15s;cursor:pointer;outline:0");
  R(".gm-tab svg", "width:22px;height:22px;display:block");
  R(".gm-tab span", "max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap");
  R(".gm-tab:active", "transform:scale(.96)");
  R(".gm-tab.on", "color:var(--acc2);box-shadow:" + INSET);
  R(".gm-tab.urg", "color:var(--err)");
  R(".gm-reglages", "margin-left:auto;flex:none;width:40px;height:40px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--bg);color:var(--txt);box-shadow:3px 3px 8px var(--dark),-3px -3px 8px var(--light)");
  R(".gm-reglages svg", "width:20px;height:20px;display:block");
  R(".gm-reglages+.gm-avatar", "margin-left:0");
  R(".gm-sheet", "position:fixed;left:0;right:0;top:0;bottom:0;z-index:200;display:none;background:rgba(58,68,89,.38);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)");
  R(".gm-sheet.show", "display:block");
  R(".gm-sheet .gm-panel", "position:absolute;left:0;right:0;bottom:0;max-height:86vh;overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;padding:12px 18px calc(env(safe-area-inset-bottom,0px) + 18px);" +
    "border-radius:30px 30px 0 0;background:var(--bg);box-shadow:0 -10px 30px rgba(40,50,70,.3)");
  R(".gm-grab", "width:44px;height:5px;border-radius:3px;background:var(--dark);margin:0 auto 14px");
  R(".gm-h", "font-weight:750;font-size:17px;margin:0 0 12px");
  R(".gm-h2", "font-size:12px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.4px;margin:16px 4px 10px");
  R(".gm-call", "display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px;padding:14px 16px;border-radius:18px;background:var(--bg);color:var(--txt);" +
    "font-weight:700;box-shadow:" + RAISED_S + ";text-decoration:none");
  R(".gm-call:active", "box-shadow:" + INSET);
  R(".gm-call small", "display:block;margin-top:2px;font-size:13px;font-weight:600;color:var(--mut);letter-spacing:.3px");
  R(".gm-call svg", "width:22px;height:22px;flex:none;color:var(--acc2)");
  R(".gm-call.sos svg,.gm-call.sos b", "color:var(--err)");
  R(".gm-wide", "display:block;width:100%;margin-top:6px");
  R(".gm-toast", "position:fixed;z-index:300;left:50%;top:calc(env(safe-area-inset-top,0px) + 74px);transform:translate(-50%,-14px);opacity:0;pointer-events:none;max-width:88vw;text-align:center;" +
    "padding:13px 20px;border-radius:18px;background:var(--bg);font-size:14px;font-weight:650;box-shadow:7px 7px 16px var(--dark),-7px -7px 16px var(--light);transition:all .25s");
  R(".gm-toast.show", "opacity:1;transform:translate(-50%,0)");
  R(".gm-toast.err", "color:var(--err)");
  R(".gm-toast.ok", "color:var(--acc2)");
  R(".gm-busy", "position:fixed;left:0;right:0;top:0;bottom:0;z-index:400;display:none;flex-direction:column;align-items:center;justify-content:center;gap:20px;" +
    "background:rgba(228,233,241,.8);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font-weight:700");
  R(".gm-busy.show", "display:flex");
  R(".gm-spin", "width:46px;height:46px;border-radius:50%;border:5px solid transparent;border-top-color:var(--acc);box-shadow:5px 5px 11px var(--dark),-5px -5px 11px var(--light);animation:gmspin .9s linear infinite");
  rules.push("@keyframes gmspin{to{transform:rotate(360deg)}}");

  var style = document.createElement("style");
  style.id = "gm-style";
  style.textContent = rules.join("\n");
  document.head.appendChild(style);

  // ---------------------------------------------------------------- Icônes
  function svg(inner) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }
  var ICON = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    check: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>'),
    phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>'),
    exit: svg('<path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4"/><path d="M15 8l4 4-4 4M19 12H9"/>'),
    box: svg('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>')
  };
  function iconFor(text, action) {
    if (/rech/i.test(text)) return "search";
    if (/cours/i.test(text)) return "clock";
    if (/termin/i.test(text)) return "check";
    return "box";
  }

  // ---------------------------------------------------------------- Sons / messages
  var audio = null;
  function note(f, t, d, force) {
    var o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + t;
    o.type = "sine"; o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(VOLUME * (force || 1), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(audio.destination);
    o.start(t0); o.stop(t0 + d + 0.02);
  }
  var SONNERIES = {
    touche: function () { note(880, 0, 0.09, 0.7); },
    choix: function () { note(659, 0, 0.1, 0.8); note(988, 0.05, 0.14, 0.7); },
    succes: function () { note(784, 0, 0.2); note(988, 0.09, 0.2); note(1319, 0.18, 0.4); },
    erreur: function () { note(330, 0, 0.16); note(262, 0.13, 0.28); }
  };
  function son(nom) {
    if (!SONS) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state !== "running") audio.resume();
      SONNERIES[nom]();
    } catch (e) {}
  }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    e.setAttribute("data-gm", "1");
    return e;
  }
  var toastEl = el("div", "gm-toast");
  var busyEl = el("div", "gm-busy", '<div class="gm-spin"></div><div>Chargement…</div>');
  var toastTimer = null, busyTimer = null;
  function toast(msg, kind, ms) {
    if (kind === "ok") son("succes");
    else if (kind === "err") setTimeout(function () { son("erreur"); }, 120);
    toastEl.textContent = msg;
    toastEl.className = "gm-toast show" + (kind ? " " + kind : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, ms || 2800);
  }
  function setBusy(on) {
    busyEl.classList.toggle("show", !!on);
    clearTimeout(busyTimer);
    if (on) busyTimer = setTimeout(function () { busyEl.classList.remove("show"); }, 12000);
  }
  document.body.appendChild(toastEl);
  document.body.appendChild(busyEl);
  window.addEventListener("beforeunload", function () { setBusy(true); });
  window.addEventListener("pageshow", function () { setBusy(false); });

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("button,input[type=button],input[type=submit],a,[onclick]") : null;
    if (!t || t.disabled || e.target.classList.contains("gx-hap-in")) return;
    son("touche");
    vibrate(12);
  }, true);

  // ---------------------------------------------------------------- Menu d'origine -> coque
  var menu = document.getElementById("div_main_menu");
  var form = document.getElementById("frm_rep");
  var actionInput = document.getElementById("type_action");
  var currentAction = actionInput ? String(actionInput.value) : "";

  function go(action) {
    if (!form || !form.elements["type_action"]) return;
    form.elements["type_action"].value = action;
    setBusy(true);
    HTMLFormElement.prototype.submit.call(form);
  }
  function actionOf(a) {
    var m = /type_action\.value\s*=\s*(\d+)/.exec(a.getAttribute("onclick") || "");
    return m ? m[1] : null;
  }
  function cleanText(s) { return (s || "").replace(/\s+/g, " ").trim(); }

  var sheetUrg = null;
  function buildShell() {
    var wrapper = menu.parentNode;
    var anchors = Array.prototype.slice.call(menu.querySelectorAll("a"));
    var userName = "";
    var tabsData = [];
    var logoutHref = "";
    anchors.forEach(function (a, i) {
      var txt = cleanText(a.textContent);
      var act = actionOf(a);
      if (act !== null && txt) tabsData.push({ action: act, label: txt, current: /(^|\s)current(\s|$)/.test(a.className) });
      else if (/^bonjour/i.test(txt)) userName = txt.replace(/^bonjour\s*/i, "").replace(/[,\s]+$/, "");
      else if ((a.getAttribute("href") || "").indexOf("index.php") !== -1) logoutHref = a.getAttribute("href");
    });

    // masque l'ancien menu
    wrapper.classList.add("gm-hide");
    var nx = wrapper.nextElementSibling;
    if (nx && nx.tagName === "BR") nx.classList.add("gm-hide");

    // titre de la page
    var cur = tabsData.filter(function (t) { return t.current; })[0] ||
      tabsData.filter(function (t) { return t.action === currentAction; })[0];
    var title = cur ? cur.label : (currentAction === "1" ? "Chantier" : "GoBy Réparateur");
    var badgeIcon = cur ? iconFor(cur.label) : "box";
    var initials = userName.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("");

    var top = el("div", "gm-top",
      '<div class="gm-badge">' + ICON[badgeIcon] + '</div>' +
      '<div class="gm-heading"><div class="gm-title"></div><div class="gm-sub"></div></div>' +
      (initials ? '<div class="gm-avatar">' + initials + '</div>' : ''));
    top.querySelector(".gm-title").textContent = title;
    top.querySelector(".gm-sub").textContent = userName || "Réparateur";
    // réglages des couleurs, en haut à côté des initiales
    var bp = el("button", "gm-x gm-reglages", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>');
    bp.type = "button";
    bp.setAttribute("aria-label", "Réglages");
    bp.addEventListener("click", function () { GobyReglages.ouvrir(); });
    top.insertBefore(bp, top.querySelector(".gm-avatar"));
    wrapper.parentNode.insertBefore(top, wrapper);

    // barre d'onglets en bas
    var bar = el("div", "gm-bar");
    var armed = null, armTimer = null;
    function guard(key, msg, fn) {
      if (CONFIRMER_QUITTER_CHANTIER && currentAction === "1" && armed !== key) {
        armed = key;
        toast(msg, "err", 3000);
        clearTimeout(armTimer);
        armTimer = setTimeout(function () { armed = null; }, 3000);
        return;
      }
      fn();
    }
    tabsData.forEach(function (t) {
      var b = el("button", "gm-x gm-tab" + (cur && cur === t ? " on" : ""), ICON[iconFor(t.label)] + "<span></span>");
      b.querySelector("span").textContent = t.label;
      b.addEventListener("click", function () {
        if (cur && cur === t) return;
        guard("t" + t.action, "Touche encore pour quitter le chantier", function () { go(t.action); });
      });
      bar.appendChild(b);
    });

    // urgence
    var urgSrc = document.getElementById("conteneurNumerosUrgence");
    if (urgSrc) {
      var bu = el("button", "gm-x gm-tab urg", ICON.phone + "<span>Urgence</span>");
      bu.addEventListener("click", function () { openUrgence(urgSrc); });
      bar.appendChild(bu);
    }

    // sortir
    if (logoutHref) {
      var bo = el("button", "gm-x gm-tab", ICON.exit + "<span>Sortir</span>");
      var outArmed = false, outTimer = null;
      bo.addEventListener("click", function () {
        if (!outArmed) {
          outArmed = true;
          toast("Touche encore pour te déconnecter", "err", 3000);
          clearTimeout(outTimer);
          outTimer = setTimeout(function () { outArmed = false; }, 3000);
          return;
        }
        setBusy(true);
        window.location.href = logoutHref;
      });
      bar.appendChild(bo);
    }
    document.body.appendChild(bar);
    root.classList.add("gm-bar-on");
  }

  // ---------------------------------------------------------------- Feuille Urgence
  function fmtPhone(d) { return d.length === 10 ? d.replace(/(\d\d)(?=\d)/g, "$1 ") : d; }
  function openUrgence(src) {
    if (!sheetUrg) {
      var items = [];
      Array.prototype.forEach.call(src.querySelectorAll("tr"), function (tr) {
        var tds = tr.querySelectorAll("td");
        if (tds.length < 2) return;
        var label = cleanText(tds[0].textContent).replace(/\s*:\s*$/, "");
        var num = cleanText(tds[1].textContent).replace(/\D/g, "");
        if (label && num) items.push({ label: label, num: num });
      });
      var sos = items.filter(function (i) { return i.num.length <= 3 || /poison/i.test(i.label); });
      var others = items.filter(function (i) { return sos.indexOf(i) === -1; });
      function rowsHtml(list, cls) {
        return list.map(function (i) {
          return '<a class="gm-call ' + cls + '" href="tel:' + i.num + '"><span><b></b><small>' + fmtPhone(i.num) + '</small></span>' + ICON.phone + '</a>';
        }).join("");
      }
      var panel = el("div", "gm-panel",
        '<div class="gm-grab"></div><div class="gm-h">Numéros d\'urgence</div>' +
        (sos.length ? '<div class="gm-h2">Secours</div>' + rowsHtml(sos, "sos") : '') +
        (others.length ? '<div class="gm-h2">Contacts</div>' + rowsHtml(others, "") : '') +
        (!items.length ? '<div class="gm-sub">Aucun numéro disponible.</div>' : ''));
      // libellés insérés en texte (pas en HTML)
      var all = sos.concat(others);
      Array.prototype.forEach.call(panel.querySelectorAll(".gm-call b"), function (b, i) { b.textContent = all[i].label; });
      if (OUTIL_DIAGNOSTIC) {
        var dbg = el("button", "gm-x gm-tab gm-wide", "<span>Copier le code de cette page</span>");
        dbg.style.flexDirection = "row";
        dbg.style.marginTop = "18px";
        dbg.addEventListener("click", copyPageCode);
        panel.appendChild(dbg);
      }
      var close = el("button", "gm-x gm-tab gm-wide", "<span>Fermer</span>");
      close.style.marginTop = "12px";
      close.addEventListener("click", function () { sheetUrg.classList.remove("show"); });
      panel.appendChild(close);
      sheetUrg = el("div", "gm-sheet");
      sheetUrg.appendChild(panel);
      sheetUrg.addEventListener("click", function (e) { if (e.target === sheetUrg) sheetUrg.classList.remove("show"); });
      document.body.appendChild(sheetUrg);
    }
    sheetUrg.classList.add("show");
  }

  function copyPageCode() {
    var clone = document.documentElement.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll("[data-gm],#gm-style"), function (n) { n.parentNode.removeChild(n); });
    clone.classList.remove("gm", "gm-bar-on");
    var html = "<!-- " + location.pathname + " (type_action=" + currentAction + ") -->\n" + clone.outerHTML.replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+\/=]+/g, "data:...");
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = html; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      toast(ok ? "Code de la page copié" : "Copie impossible", ok ? "ok" : "err");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(html).then(function () { toast("Code de la page copié", "ok"); }, fallback);
    } else fallback();
  }

  // ---------------------------------------------------------------- Habillage des éléments (y compris ceux ajoutés plus tard)
  var RE_PRIMARY = /^(enregistrer|valider|sauvegarder|sauver|ok|oui|envoyer|ajouter|terminer|confirmer|rechercher|connexion|se connecter|suivant)\b/i;
  var RE_DANGER = /^(annuler|supprimer|effacer|retirer)\b/i;

  function decorateButtons(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("input[type=button],input[type=submit],button"), function (b) {
      if (b.__gm) return;
      b.__gm = true;
      if (b.classList.contains("gm-x")) return;
      var t = cleanText(b.tagName === "INPUT" ? b.value : b.textContent);
      if (RE_PRIMARY.test(t)) b.classList.add("gm-primary");
      else if (RE_DANGER.test(t)) b.classList.add("gm-danger");
    });
    Array.prototype.forEach.call(scope.querySelectorAll("input[id*=sigle i],input[name*=sigle i]"), function (i) {
      i.setAttribute("autocapitalize", "characters");
      i.setAttribute("autocorrect", "off");
    });
  }

  var SKIP_FLOW = "#numpad,#prompt_autoctrl,#commentpad,#minipad,#frm_devis_tb,#devis_order_item,#div_main_menu,.gm-hide,[data-gm],.ui-datepicker";

  function cardify(t) {
    var rows = t.rows;
    if (rows.length < 2) return false;
    var head = rows[0];
    var heads = Array.prototype.slice.call(head.cells);
    if (heads.length < 3 || !heads.every(function (c) { return c.tagName === "TH"; })) return false;
    var labels = heads.map(function (c) { return cleanText(c.textContent); });
    var ok = 0;
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], cells = Array.prototype.slice.call(r.cells);
      if (cells.length !== labels.length || cells.some(function (c) { return c.colSpan > 1 || c.rowSpan > 1; })) continue;
      cells.forEach(function (c, k) {
        c.setAttribute("data-label", labels[k]);
        if (!cleanText(c.textContent) && !c.querySelector("input,img,select,button")) c.setAttribute("data-empty", "1");
      });
      r.classList.add("gm-row");
      ok++;
    }
    if (!ok) return false;
    head.classList.add("gm-th");
    t.classList.add("gm-cards");
    return true;
  }

  function hasContent(e) {
    return !!cleanText(e.textContent) || !!e.querySelector("input:not([type=hidden]),img,select,textarea,canvas,video,button");
  }

  function decorateTables(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("table"), function (t) {
      if (t.__gmT) return;
      if (t.closest(SKIP_FLOW)) { t.__gmT = true; return; }
      var outer = !t.parentNode.closest("table");
      if (outer && !t.querySelector("table") && cardify(t)) { t.__gmT = true; return; }
      t.__gmT = true;
      t.classList.add("gm-flow");
      if (!outer) return;
      var rows = Array.prototype.slice.call(t.rows);
      var isHead = function (r) { return Array.prototype.every.call(r.cells, function (c) { return c.tagName === "TH"; }); };
      var data = rows.filter(function (r) { return !isHead(r); });
      var n = data.length ? data[0].cells.length : 0;
      var isList = data.length >= 3 && n >= 2 && data.every(function (r) { return r.cells.length === n && !r.querySelector("table"); });
      if (isList) {
        t.classList.add("gm-list");
        rows.forEach(function (r) { if (isHead(r)) r.classList.add("gm-th"); });
        data.forEach(function (r) {
          r.classList.add("gm-rec");
          if (/^\W*\d{1,3}\W*$/.test(cleanText(r.cells[0].textContent))) r.cells[0].classList.add("gm-num");
        });
      } else if (!t.closest(".gm-bubble") && hasContent(t)) {
        t.classList.add("gm-panel");
      }
    });
  }

  // ---- bulles : chaque bloc de contenu de la page dans sa carte
  var PASS = ".mainpagediv,[id^=page_],#div_page";
  var STOP = "#frm_devis_tb,.popupdiv,[data-gm],.gm-hide,.ui-datepicker";
  function meaningful(e) {
    var tg = e.tagName;
    if (/^(SCRIPT|STYLE|BR|LINK|META|NOSCRIPT|IFRAME|HR)$/.test(tg)) return false;
    if (tg === "INPUT" && e.type === "hidden") return false;
    if (e.matches(STOP) || e.id === "flashalerte_conteneur" || e.id === "loader") return false;
    var cs = window.getComputedStyle(e);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed" || cs.position === "absolute") return false;
    return hasContent(e);
  }
  function collect(parent, depth, out) {
    var kids = Array.prototype.filter.call(parent.children, meaningful);
    if (!kids.length) {
      if (depth > 0 && cleanText(parent.textContent) && !parent.matches(PASS)) out.push(parent);
      return;
    }
    if (kids.length === 1 && depth < 5 && /^(DIV|FORM|SECTION|CENTER)$/.test(kids[0].tagName)) { collect(kids[0], depth + 1, out); return; }
    kids.forEach(function (k) {
      if (k.matches(PASS)) collect(k, depth + 1, out);
      else out.push(k);
    });
  }
  function bubbles() {
    var out = [];
    collect(form || document.body, 0, out);
    out.forEach(function (u) {
      if (u.__gmB || /^(TABLE|INPUT|BUTTON|A|SELECT|TEXTAREA|IMG|H1|H2|H3|H4|P|SPAN|LABEL|UL|OL)$/.test(u.tagName)) return;
      u.__gmB = true;
      u.classList.add("gm-bubble");
    });
  }

  function decorateFields(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("input[type=text],input:not([type])"), function (i) {
      if (i.getAttribute("placeholder")) return;
      var k = (i.id + " " + i.name).toLowerCase();
      if (/sigle/.test(k)) i.setAttribute("placeholder", "Sigle (4 lettres)");
      else if (/numero|numéro/.test(k)) i.setAttribute("placeholder", "Numéro");
    });
  }

  var pending = false;
  function decorate() {
    pending = false;
    if (form) Array.prototype.forEach.call(form.children, function (c) { if (c.tagName === "BR") c.classList.add("gm-hide"); });
    decorateButtons(document.body);
    decorateFields(document.body);
    bubbles();
    decorateTables(document.body);
  }
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(decorate, 200);
  }

  // ---------------------------------------------------------------- Démarrage
  if (menu) {
    try { buildShell(); } catch (e) { if (window.console) console.error("GoBy mobile : menu", e); }
  }
  decorate();
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.target.closest && m.target.closest("[data-gm]")) continue;
      if (m.type === "attributes" || m.addedNodes.length) { schedule(); return; }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
})();

/* =====================================================================================
 *  PARTIE 3 : page de connexion et liste des réparations (cartes séparées)
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  if (!document.documentElement.classList.contains("gm")) return;

  var css = [
    "html.gm .gx-off{display:none!important}",
    "html.gm .gx-flat:not(#_){display:block!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;width:auto!important;max-width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;min-width:0!important;overflow:visible!important;float:none!important;position:static!important;transform:none!important}",
    "html.gm .gx-flat::before,html.gm .gx-flat::after{display:none!important}",

    /* connexion */
    "html.gm .gx-login{min-height:88vh;min-height:88svh;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:24px 26px;box-sizing:border-box}",
    "html.gm .gx-logo{width:104px;height:104px;border-radius:32px;display:grid;place-items:center;background:var(--bg);box-shadow:10px 10px 22px var(--dark),-10px -10px 22px var(--light)}",
    "html.gm .gx-logo i{width:70px;height:70px;border-radius:22px;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#2ad69a,#0f9a68);box-shadow:0 6px 16px rgba(22,181,123,.4)}",
    "html.gm .gx-logo svg{width:38px;height:38px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}",
    "html.gm .gx-name{margin:22px 0 4px;font-size:30px;font-weight:800;letter-spacing:-.4px}",
    "html.gm .gx-hello{margin:0 0 28px;color:var(--mut);font-size:15px}",
    "html.gm .gx-box{width:100%;max-width:380px;box-sizing:border-box;padding:24px 20px;border-radius:30px;box-shadow:10px 10px 24px var(--dark),-10px -10px 24px var(--light)}",
    "html.gm .gx-field{display:block;margin:0 0 18px}",
    "html.gm .gx-field span{display:block;margin:0 4px 8px;font-size:13px;font-weight:700;color:var(--mut)}",
    "html.gm .gx-box .gx-input{display:block!important;width:100%!important;height:54px!important;margin:0!important;padding:0 18px!important;border-radius:18px!important;font-size:18px!important;text-align:left!important}",
    "html.gm .gx-box .gx-go:not(#_){display:flex!important;align-items:center;justify-content:center;float:none!important;position:static!important;box-sizing:border-box;width:100%!important;max-width:100%!important;height:56px!important;margin:6px 0 0!important;border:0!important;border-radius:18px!important;font-size:17px!important;font-weight:800!important;color:#fff!important;background:linear-gradient(145deg,#22c98b,#0f9a68)!important;box-shadow:6px 6px 14px var(--dark),-6px -6px 14px var(--light)!important;cursor:pointer}",
    "html.gm .gx-box .gx-go:active{transform:scale(.97)}",
    "html.gm .gx-err{margin:0 0 16px;padding:12px 14px;border-radius:14px;background:#fde3e6;color:var(--err);font-weight:650;font-size:14px}",

    /* ordres de réparation : la carte est posée DANS la ligne d'origine */
    "html.gm .gx-rep:not(#_){display:block!important;box-sizing:border-box;width:auto!important;height:auto!important;margin:0 12px 9px!important;padding:0!important;border:0!important;border-radius:15px!important;background:transparent!important;box-shadow:none!important;cursor:pointer}",
    /* fond uni, de la même couleur que les cases : indispensable au relief néomorphique */
    "html.gm.gx-neu{background:#e4e9f1!important}",
    "html.gm.gx-neu .gx-bg{display:none}",
    "html.gm .gx-rep>.gx-cardcell:not(#_){display:block;width:auto!important;padding:0!important;border:0!important;background:transparent!important}",
    "html.gm .gx-card{display:grid;grid-template-columns:24px minmax(0,1fr) auto;column-gap:9px;align-items:center;margin-top:2px;padding:8px 6px 8px 9px;border-radius:15px;background:#e4e9f1;box-shadow:4px 4px 9px #b9c1d0,-4px -4px 9px #fff;text-align:left;line-height:1.3;transition:box-shadow .15s}",
    "html.gm .gx-rep:active .gx-card{box-shadow:inset 4px 4px 9px #b9c1d0,inset -4px -4px 9px #fff}",
    "html.gm .gx-rep.gx-sel .gx-card{background:#dcefe8;box-shadow:inset 4px 4px 9px #b4ccc6,inset -4px -4px 9px #fff,inset 0 0 0 2px #0f9a68}",
    "html.gm .gx-num{grid-column:1;grid-row:1/span 2;align-self:start;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;color:#0f9a68;box-shadow:3px 3px 6px #b9c1d0,-3px -3px 6px #fff}",
    "html.gm .gx-main{grid-column:2;min-width:0}",
    "html.gm .gx-card .gx-title{white-space:nowrap!important;line-height:1.3}",
    "html.gm .gx-lieu{font-size:.86em;font-weight:700}",
    "html.gm .gx-title{font-size:14px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "html.gm .gx-job{font-size:12.5px;font-weight:650;overflow-wrap:anywhere}",
    "html.gm .gx-sub{font-size:11.5px;color:#667089}",
    "html.gm .gx-side{grid-column:3;display:flex;flex-direction:column;align-items:center;gap:2px}",
    "html.gm .gx-qty{padding:1px 7px;border-radius:7px;font-size:13px;font-weight:800;color:#0f9a68;box-shadow:inset 2px 2px 5px #b9c1d0,inset -2px -2px 5px #fff}",
    "html.gm .gx-toggle{width:34px;height:28px;display:grid;place-items:center;color:#667089;cursor:pointer}",
    "html.gm .gx-toggle::before{content:'';width:7px;height:7px;margin-top:-4px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg)}",
    "html.gm .gx-open .gx-toggle::before{margin-top:4px;transform:rotate(-135deg)}",
    "html.gm .gx-more{display:none;grid-column:1/-1;margin-top:7px;padding-top:4px;border-top:1px solid rgba(185,193,208,.6)}",
    "html.gm .gx-open .gx-more{display:block}",
    "html.gm .gx-row{display:flex;align-items:baseline;gap:8px;padding:2px 0;font-size:12px}",
    "html.gm .gx-row>small{flex:none;width:52px;font-size:11px;color:#667089}",
    "html.gm .gx-row>span{flex:1;min-width:0;font-weight:650;overflow-wrap:anywhere}",
    "html.gm .gx-row>i{flex:none;font-style:normal;font-size:10px;font-weight:700;color:#667089}",
    /* en-tête d'ordre compact */
    "html.gm .gx-head-old:not(#_){height:auto!important;min-height:0!important;margin-top:0!important;margin-bottom:0!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important}",
    "html.gm .gx-info{margin:2px 14px 6px;padding:0;background:transparent;box-shadow:none;border:0;text-align:left;font-size:11.5px;font-weight:650;line-height:1.45}",
    "html.gm .gx-info>div{display:flex;flex-wrap:wrap;column-gap:10px}",
    "html.gm .gx-info b{font-size:12.5px}",
    "html.gm .gx-info small{font-size:10.5px;font-weight:600;color:#667089}",
    "html.gm .div_ordre_rep>br{display:none}",
    "html.gm table:has(>tbody.gx-head-old):not(#_){margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}",
    "html.gm .gx-head-old td:not(#_){padding:0!important;border:0!important}",
    "html.gm .gx-note{grid-column:1/-1;margin-top:5px;padding:5px 9px;border-radius:9px;background:#fff1d6;font-size:12px;font-weight:650}"
  ].join("\n");
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  var CTRL = "input:not([type=hidden]),select,textarea,button,a[href],#btclose,#btsave,#btyesno";
  function clean(s) { return String(s || "").normalize("NFC").replace(/\s+/g, " ").trim(); }
  function shown(e) { return e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; }
  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    e.setAttribute("data-gm", "1");
    return e;
  }

  // ---------------------------------------------------------------- Connexion : effet vitré
  var st2 = document.createElement("style");
  st2.textContent = [
    "html.gm .gx-login{position:relative;z-index:0}",
    "html.gm .gx-login .gx-box{background:rgba(233,237,245,.86);box-shadow:0 18px 40px rgba(60,75,120,.16),inset 0 0 0 1px rgba(255,255,255,.7)}"
  ].join("\n");
  document.head.appendChild(st2);

  // ---------------------------------------------------------------- Connexion : fond à petits dessins
  // Une seule tuile immobile, répétée : dessinée une fois, rien à recalculer ensuite.
  var MOTIFS = [
    // [x, y, rotation, dessin centré sur 0,0]
    [30, 28, -12, "M-17-10H17V10H-17ZM-11-6V6M-5-6V6M1-6V6M7-6V6M13-6V6"], // conteneur
    [92, 22, 35, "M-3-4V13a3 3 0 0 0 6 0V-4a8 8 0 0 0 2-13l-2 6h-6l-2-6a8 8 0 0 0 2 13Z"], // clé
    [152, 30, 8, "M-13 5a13 13 0 0 1 26 0M-17 5H17V9H-17ZM-4-7V-1M4-7V-1"], // casque
    [213, 24, -30, "M-12-12H8a5 5 0 0 1 5 5V-4H-12ZM-3-4V15H3V-4"], // marteau
    [62, 72, 0, "M-10 0L-5-9H5L10 0L5 9H-5ZM-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0"], // écrou
    [122, 76, -8, "M-15-6H-8L-5-10H5L8-6H15V11H-15ZM-6 2a6 6 0 1 0 12 0a6 6 0 1 0-12 0"], // appareil photo
    [184, 76, 20, "M-12-13H9V-4H-12ZM9-9H13V1H-2V5M-4 5H0V15H-4Z"], // rouleau
    [27, 122, 14, "M-14-12H8V12H-14ZM8 6H17V12H8M-8-4a5 5 0 1 0 10 0a5 5 0 1 0-10 0"], // mètre
    [92, 128, -18, "M-16 8H4V-2H-4V-12H-12V-2H-16ZM8-16V11H17M-14 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M-3 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0"], // chariot
    [154, 126, 10, "M-10-13H10V15H-10ZM-4-16H4V-10H-4ZM-5-3H5M-5 3H5M-5 9H2"], // bloc-notes
    [213, 128, 45, "M-3-16H3V-4H-3ZM-1-4V11L0 15L1 11V-4"], // tournevis
    [34, 178, -6, "M0-17V-6M-4-6H4V-1H-4ZM0-1V4C9 4 9 16 0 16C-4 16-7 13-7 10"], // crochet
    [95, 180, 0, "M-3-13H3L4-8L8-11L12-7L9-3L14-2V4L9 4L12 9L8 12L4 9L3 14H-3L-4 9L-8 12L-12 8L-9 4L-14 3V-3L-9-3L-12-8L-8-11L-4-8ZM-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0"], // engrenage
    [153, 180, -22, "M3-16L-9 3H0L-3 16L9-3H0Z"], // éclair
    [212, 178, 12, "M-13 14L0-14L13 14ZM-6 0H6M-9 7H9M-17 14H17"], // cône
    [60, 220, 25, "M-15-5H15V5H-15ZM-9-5V0M-3-5V1M3-5V0M9-5V1"], // règle
    [124, 222, -10, "M-12-8H12L9 12H-9ZM-12-8C-12-18 12-18 12-8"], // seau
    [186, 222, 30, "M-14 0H6M6-6L15 0L6 6ZM-14-4V4"] // vis
  ];
  // petits remplissages entre les dessins : ronds, croix, points
  var MIETTES = "M58 26h8M62 22v8M120 45a3 3 0 1 0 .1 0M184 45h6M10 70a2 2 0 1 0 .1 0M222 68a4 4 0 1 0 .1 0M92 96h8M96 92v8M152 98a3 3 0 1 0 .1 0M60 148a4 4 0 1 0 .1 0M122 156h8M126 152v8M184 150a2 2 0 1 0 .1 0M8 204h8M12 200v8M66 188a2 2 0 1 0 .1 0M122 196a3 3 0 1 0 .1 0M236 200a2 2 0 1 0 .1 0M92 232a2 2 0 1 0 .1 0M154 232h6";
  var tuile = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="#bac3d4" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    MOTIFS.map(function (m) { return '<path transform="translate(' + m[0] + " " + m[1] + ") rotate(" + m[2] + ')" d="' + m[3] + '"/>'; }).join("") +
    '<path d="' + MIETTES + '"/></svg>';
  var st4 = document.createElement("style");
  st4.textContent = [
    "html.gm.gx-conn .gx-bg{background:linear-gradient(to bottom,rgba(228,233,241,0) 30%,#e4e9f1 68%),url(\"data:image/svg+xml," + encodeURIComponent(tuile) + "\") repeat,#e4e9f1}",
    "html.gm.gx-conn .gx-name{text-shadow:0 0 6px #e4e9f1,0 0 12px #e4e9f1,0 0 18px #e4e9f1}",
    "html.gm.gx-conn .gx-hello{padding:9px 16px;border-radius:16px;text-align:center;font-weight:700;color:#3a4459;background:#e4e9f1;box-shadow:4px 4px 10px #b9c1d0,-4px -4px 10px #fff}",
    "html.gm.gx-conn .gx-bg i{display:none}" // plus de grosses taches floues animées derrière la connexion
  ].join("\n");
  document.head.appendChild(st4);

  // ---------------------------------------------------------------- Connexion : chariot à mât dans le dépôt
  // Vue de profil : le conteneur, porté en travers, se voit donc par le bout (portes).
  // Huit scènes à tour de rôle (dont la découpe au chalumeau et la pose sur tréteaux) : le chariot passe, pose son conteneur ARNAL, redresse un conteneur mal posé,
  // charge un camion par le côté (conteneur dans la longueur, salut de la main), des réparateurs soudent sur un toit, ou des clients visitent le dépôt.
  function truck() {
    var scene = make("div", "gx3"), i, k;
    var CW = 68, CH = 70, SX = 30, DECK = 50; // DECK : hauteur du plateau du camion // bout de conteneur (largeur, hauteur) et abscisse de la pile
    function R(x, y, w, h, fill, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" ' + (more || "") + '/>'; }
    function P(d, stroke, width, fill) { return '<path d="' + d + '" stroke="' + stroke + '" stroke-width="' + (width || 1) + '" fill="' + (fill || "none") + '"/>'; }
    function T(x, y, size, text, more) { return '<text x="' + x + '" y="' + y + '" font-family="Arial,sans-serif" font-size="' + size + '" font-weight="800" fill="#fff" ' + (more || "") + '>' + text + '</text>'; }

    // conteneur vu par le bout (portes), coin bas gauche en (0,0)
    function box(color, name) {
      var s = R(0, -CH, CW, CH, color) + R(4, -CH + 5, CW - 8, CH - 10, "#000", 'opacity=".08"');
      s += R(0, -CH, CW, 5, "#000", 'opacity=".3"') + R(0, -5, CW, 5, "#000", 'opacity=".4"') + R(0, -CH, 4, CH, "#000", 'opacity=".25"') + R(CW - 4, -CH, 4, CH, "#000", 'opacity=".25"');
      s += R(CW / 2 - .75, -CH + 5, 1.5, CH - 10, "#000", 'opacity=".45"');
      [13, 24, 44, 55].forEach(function (x) {
        s += R(x - 1, -CH + 4, 2, CH - 8, "#d5d9df", 'opacity=".75"') + R(x - 2, -CH + 3, 4, 3, "#222") + R(x - 2, -6, 4, 3, "#222") + R(x - 5, -22, 7, 2, "#222");
      });
      [0, CW - 5].forEach(function (x) { s += R(x, -CH, 5, 5, "#222") + R(x, -5, 5, 5, "#222"); });
      if (name) s += R(8, -54, 52, 16, color) + T(34, -41.5, 13, name, 'text-anchor="middle" letter-spacing="1"') + T(34, -31, 5, "ARNU 538120", 'text-anchor="middle"');
      return s;
    }
    function wheel(x) {
      var s = '<g transform="translate(' + x + ' -25)"><g class="w"><circle r="25" fill="#15171b"/>';
      for (var a = 0; a < 360; a += 20) s += R(-2, -26, 4, 6, "#2c3038", 'transform="rotate(' + a + ')"');
      s += '<circle r="18" fill="#22252b"/><circle r="13" fill="#d8dce2"/><circle r="9" fill="#9aa1ac"/>';
      for (a = 0; a < 360; a += 45) s += '<circle cy="-6.5" r="1.4" fill="#2a2e35" transform="rotate(' + a + ')"/>';
      return s + '<circle r="3.5" fill="#3a3f47"/></g></g>';
    }

    // ---- fond : le dépôt, plus petit, pâle et flou pour laisser la scène devant
    function depot() {
      var s = "", colors = ["#5d7fae", "#a8655f", "#5f9385", "#b59257", "#7d7f9e", "#8a9bb0"], n = 7;
      function rnd() { n = (n * 9301 + 49297) % 233280; return n / 233280; }
      function block(x, y, w) {
        var c = colors[Math.floor(rnd() * colors.length)], b = R(x, y - 42, w, 42, c) + R(x, y - 42, w, 3, "#000", 'opacity=".2"');
        for (var u = x + 5; u < x + w - 3; u += w > 60 ? 9 : 8) b += R(u, y - 38, 3, 34, "#000", 'opacity=".16"');
        return b;
      }
      // portique au loin
      s += P("M230 270V92M330 270V92M214 92H352M230 130L330 92", "#8592ab", 6);
      [-20, 420].forEach(function (x) { s += P("M" + x + " 270V60", "#8592ab", 3) + R(x - 12, 54, 24, 8, "#8592ab"); });
      for (var x = -600; x < 1000;) {
        var w = rnd() < .55 ? 118 : 42, high = 2 + Math.floor(rnd() * 3);
        for (var e = 0; e < high; e++) s += block(x, 270 - e * 43, w);
        x += w + 3;
      }
      return s + R(-600, 270, 1600, 16, "#a7b0c2");
    }

    // ---- mât noir télescopique
    var mast = "";
    [-10, 8].forEach(function (x) {
      mast += R(x, -262, 6, 240, "#1c1f25") + R(x + 1.5, -262, 1.2, 240, "#596070");
    });
    for (i = -250; i < -40; i += 34) mast += R(-10, i, 24, 4, "#2b2f37");
    mast += R(-13, -268, 30, 8, "#15171b", 'rx="2"') + '<circle cx="-7" cy="-267" r="4" fill="#3a3f47"/><circle cx="11" cy="-267" r="4" fill="#3a3f47"/>' +
      P("M1 -258V-60", "#c5ccd6", 2.5) + P("M1 -140V-35", "#2b2f37", 6) + P("M5 -258V-60", "#111", 1);

    // ---- châssis rouge, contrepoids, escalier, cabine surélevée
    var body = P("M-20 -28V-52H22L30 -60H96L104 -52H150Q166 -50 166 -36V-10Q164 -6 156 -6H146A27 27 0 0 0 94 -24L90 -10H42A28 28 0 0 0 -14 -34Z", "#7c1012", 1.5, "#d92b27") +
      P("M-14 -50H24L31 -57H95L103 -50H152", "#ff7a70", 1.5) +
      R(36, -46, 50, 26, "#c31f1d", 'rx="2" stroke="#7c1012"') + T(44, -38, 6, "DCE 90-45") + T(62, -27, 9, "538") + R(48, -18, 18, 8, "#1c1f25") + P("M50 -15H64M50 -12H64", "#777", 1) +
      R(150, -42, 9, 6, "#ffb020", 'rx="1.5"') + R(150, -33, 9, 5, "#ff3b30", 'rx="1.5"') + R(146, -18, 18, 5, "#eee") +
      P("M98 -54L104 -86L122 -100H150L146 -90L126 -82L124 -52Z", "#7c1012", 1.5, "#d92b27") +
      P("M42 -56L84 -112M54 -56L96 -112", "#1c1f25", 3);
    for (i = 0; i < 7; i++) body += P("M" + (45 + i * 6) + " " + (-60 - i * 8) + "h13", "#4a505c", 2.5);
    body += R(84, -114, 70, 9, "#1c1f25", 'rx="2"') +
      P("M84 -114V-140H104M84 -127H104M94 -140V-114M40 -68L82 -124L84 -140", "#23262d", 2) +
      P("M100 -114V-164L106 -172H144L152 -160V-114Z", "#15171b", 3, "#2b2f37") +
      P("M104 -130V-163L108 -168H122V-130Z", "#15171b", 1, "#b9dcee") + P("M126 -168H142L148 -159V-130H126Z", "#15171b", 1, "#86b4cf") +
      P("M108 -135L118 -165M130 -135L140 -165", "#fff", 1.5) +
      '<circle cx="134" cy="-150" r="5" fill="#1b2630"/>' + P("M126 -130q1-13 9-13t10 13z", "#1b2630", 1, "#1b2630") +
      P("M102 -114V-128H124L130 -122H150V-114Z", "#7c1012", 1, "#d92b27") +
      R(116, -180, 8, 8, "#ffb020", 'rx="3" class="gx3-beacon"') + P("M100 -158L90 -154", "#23262d", 2) + R(86, -161, 5, 13, "#15171b") +
      P("M154 -114V-134H164V-52", "#23262d", 2);

    // ---- spreader vu de côté : chariot sur le mât, bras au-dessus du conteneur, butée jaune devant
    var spread = R(-16, -CH - 22, 34, 32, "#23262d", 'rx="3"') + R(-90, -CH - 8, 80, 8, "#1c1f25", 'rx="2"') +
      P("M-16 " + (-CH - 20) + "L-56 " + (-CH - 7), "#1c1f25", 4) +
      R(-88, -CH - 1, 6, 7, "#f4c020") + R(-30, -CH - 1, 6, 7, "#f4c020") + R(-94, -CH - 10, 6, 14, "#f4c020", 'rx="1.5"');

    // ---- animation fluide : chaque pièce mobile est un calque séparé. Seuls transform et opacity
    // changent : Safari les anime sur la puce graphique, sans redessiner le dessin à chaque image.
    var layers = [];
    // calque découpé autour de sa pièce ; (x, y, w, h) en unités du dessin, (ox, oy) = origine locale
    function layer(parent, x, y, w, h, inner, ox, oy) {
      var d = make("div", "gx3-layer");
      d.innerHTML = '<svg viewBox="' + x + " " + y + " " + w + " " + h + '" aria-hidden="true">' + inner + "</svg>";
      parent.appendChild(d);
      layers.push({ el: d, x: x + (ox || 0), y: y + (oy || 0), w: w, h: h });
      return d;
    }
    function group(parent) {
      var d = make("div", "gx3-group");
      parent.appendChild(d);
      return d;
    }

    scene.innerHTML = '<svg class="gx3-back" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">' + depot() + "</svg>";
    layer(scene, -600, 283, 1600, 6, P("M-600 286H1000", "#8d97ad", 2));
    var stack = group(scene);
    layer(stack, 0, -CH, CW, CH, box("#2c5d99"), SX, 285);
    var top = layer(stack, 0, -CH, CW, CH, box("#2f7d6b"), SX, 285 - CH);
    var placed = layer(stack, 0, -CH, CW, CH, box("#a2433a", "ARNAL"), SX, 285 - 2 * CH);
    var hit = layer(scene, 2, -20, 22, 34, '<path d="M4 -10L15 -17M6 0H20M4 10L15 17" stroke="#f08a00" stroke-width="3" stroke-linecap="round" fill="none"/>', SX + CW, 285 - 109);
    // conteneur vu de côté (dans la longueur), coin bas gauche en (0,0)
    function side(color, name, w) {
      var s = R(0, -CH, w, CH, color);
      for (var x = 9; x < w - 9; x += 10) s += R(x, -CH + 6, 4, CH - 12, "#000", 'opacity=".14"');
      s += R(0, -CH, w, 5, "#000", 'opacity=".3"') + R(0, -5, w, 5, "#000", 'opacity=".4"') + R(0, -CH, 5, CH, "#000", 'opacity=".25"') + R(w - 5, -CH, 5, CH, "#000", 'opacity=".25"');
      [0, w - 6].forEach(function (x) { s += R(x, -CH, 6, 6, "#222") + R(x, -6, 6, 6, "#222"); });
      if (name) s += R(w / 2 - 34, -52, 68, 30, color) + T(w / 2, -37, 16, name, 'text-anchor="middle" letter-spacing="2"') + T(w / 2, -27, 6, "ARNU 538120", 'text-anchor="middle"');
      return s;
    }
    var LONG = 164, MID = 168; // longueur d'un 20 pieds à la même échelle, et son milieu sur la remorque

    // ---- chariot vu de face, derrière la remorque : il arrive du fond du dépôt, le conteneur en travers devant lui
    var rear = group(scene);
    var front = R(-22, -268, 7, 250, "#1c1f25") + R(15, -268, 7, 250, "#1c1f25") + R(-24, -272, 48, 9, "#15171b", 'rx="2"') +
      R(-3, -262, 6, 220, "#8a93a3") + R(-60, -72, 120, 50, "#d92b27", 'rx="5" stroke="#7c1012" stroke-width="1.5"') +
      R(24, -186, 46, 66, "#2b2f37", 'rx="5"') + R(29, -180, 36, 46, "#b9dcee") + '<circle cx="47" cy="-160" r="7" fill="#1b2630"/>' +
      P("M36 -134q1-18 11-18t12 18z", "#1b2630", 1, "#1b2630") + R(43, -194, 9, 8, "#ffb020", 'rx="3" class="gx3-beacon"') + R(30, -120, 32, 50, "#7c1012");
    [-86, 56].forEach(function (x) {
      front += R(x, -60, 30, 53, "#15171b", 'rx="8"');
      for (var y = -54; y < -12; y += 9) front += R(x + 3, y, 24, 3, "#343944");
    });
    layer(rear, -90, -276, 180, 278, front, MID, 285);
    var rLoad = layer(rear, 0, -CH, LONG, CH, side("#a2433a", "ARNAL", LONG), MID - LONG / 2, 285);
    var rSpread = layer(rear, -90, -CH - 30, 180, 36,
      R(-20, -CH - 28, 40, 22, "#23262d", 'rx="3"') + R(-84, -CH - 9, 168, 9, "#1c1f25", 'rx="2"') +
      R(-86, -CH - 11, 10, 15, "#f4c020", 'rx="1.5"') + R(76, -CH - 11, 10, 15, "#f4c020", 'rx="1.5"'), MID, 285);

    // ---- camion porte-conteneur vu de profil, cabine à gauche
    var truckG = group(scene);
    var cargo = layer(truckG, 0, -CH, LONG, CH, side("#a2433a", "ARNAL", LONG), MID - LONG / 2, 285 - DECK);
    layer(truckG, 8, 176, 252, 100,
      R(70, 242, 40, 10, "#23262d") + R(82, 235, 174, 8, "#2b2f37", 'rx="1.5"') + R(88, 243, 164, 4, "#15171b") +
      R(86, 231, 8, 4, "#f4c020") + R(242, 231, 8, 4, "#f4c020") + R(251, 244, 5, 16, "#15171b") + R(250, 246, 7, 5, "#ff3b30") +
      P("M12 262V218L20 184Q22 180 28 180H70Q74 180 74 186V262Z", "#173f6d", 1.5, "#2c6cb0") +
      P("M19 218L25 188H56V218Z", "#15171b", 1.5, "#b9dcee") +
      '<circle cx="40" cy="202" r="6" fill="#d9a47c"/>' + P("M33 201q2-10 14-6l1 4z", "#1b2630", 1, "#1b2630") +
      P("M31 218q1-10 9-10t10 10z", "#f08a00", 1, "#f08a00") +
      P("M58 222V256M62 228H68", "#173f6d", 1.5) + R(9, 240, 9, 9, "#ffe08a", 'rx="2"') + R(8, 256, 68, 8, "#1c1f25", 'rx="2"'));
    var tWheels = [32, 98, 204, 240].map(function (wx) {
      var spokes = "";
      for (var a = 0; a < 360; a += 60) spokes += '<circle cx="' + wx + '" cy="261" r="1.5" fill="#2a2e35" transform="rotate(' + a + " " + wx + ' 268)"/>';
      return layer(truckG, wx - 18, 250, 36, 36, '<circle cx="' + wx + '" cy="268" r="17" fill="#15171b"/><circle cx="' + wx + '" cy="268" r="10" fill="#d8dce2"/>' + spokes);
    });
    // salut de la main du chauffeur : le calque est centré sur le coude
    var fingers = "M57.3 195V188.5M60 194V186M62.7 194V186.5M65.2 196V189.5M57 199L52.8 194.5";
    function stroke(d, c, w) { return '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'; }
    var arm = layer(truckG, 26, 186, 56, 56, stroke("M46 217L55 214L60.5 203", "#c96f00", 7.5) + stroke("M46 217L55 214L60.5 203", "#f08a00", 5.5) +
      stroke(fingers, "#a8714c", 3.6) + R(55.3, 192.5, 11.4, 10, "#d9a47c", 'rx="4.5" stroke="#a8714c" stroke-width=".8"') +
      stroke(fingers, "#d9a47c", 2.2) + stroke("M58 203L63.5 204", "#e8edf2", 2.5));

    // ---- réparateurs qui soudent sur le toit d'un conteneur posé au sol
    var weld = group(scene), ROOF = 285 - CH;
    // réparateur à genoux, tourné vers la droite (dir = -1 : vers la gauche)
    function welder(x, dir) {
      return '<g transform="translate(' + x + " " + ROOF + ") scale(" + dir * 1.25 + ' 1.25)">' +
        P("M-16 -3H4L-8 -17", "#1d4f91", 7) + P("M-8 -17L4 -35", "#1d4f91", 11) + P("M-6 -20L3 -33", "#ff7a00", 13) +
        P("M-9 -26L2 -19M-4 -33L7 -26", "#e8edf2", 1.6) +
        P("M2 -31L10 -19L21 -13", "#2a66b0", 5) + P("M19 -14L29 -2", "#15171b", 2.5) + '<circle cx="21" cy="-13" r="3.5" fill="#5b4a3a"/>' +
        '<circle cx="9" cy="-41" r="7.5" fill="#f4c020"/>' + P("M10 -47L19 -43L17 -33L10 -35Z", "#15171b", 1, "#2b2f37") + R(13, -42, 5, 3, "#86b4cf") + "</g>";
    }
    function gazelle() {
      var top = ROOF, foot = 278, g = P("M318 " + top + "L362 " + foot + "M318 " + top + "V" + foot + "M338 " + (top + 33) + "V" + foot, "#8a93a3", 3.5);
      for (var i = 1; i <= 6; i++) { var y = top + i * (foot - top) / 7, x = 318 + i * 44 / 7; g += R(x - 11, y - 1.5, 18, 4, "#c5ccd6", 'stroke="#596070" stroke-width=".8"'); }
      // plateforme et barres de sécurité sur les côtés
      g += R(304, top - 2, 24, 5, "#c5ccd6", 'stroke="#596070" stroke-width=".8"');
      g += P("M306 " + top + "V" + (top - 32) + "H326L368 " + (foot - 34) + "V" + foot + "M326 " + (top - 32) + "V" + top + "M306 " + (top - 17) + "H326L364 " + (foot - 17) + "M347 " + (top + 4) + "V" + (top + 35), "#f4c020", 3);
      [320, 364].forEach(function (x) { g += '<circle cx="' + x + '" cy="281" r="4.5" fill="#15171b"/>'; });
      return g;
    }
    layer(weld, 20, 130, 360, 158,
      '<ellipse cx="200" cy="285" rx="140" ry="4" fill="#000" opacity=".2"/>' +
      '<g transform="translate(84 285)">' + side("#2f7d6b", "ARNAL", 232) + "</g>" +
      gazelle() +
      R(34, 256, 38, 26, "#f08a00", 'rx="3"') + R(40, 262, 26, 8, "#1c1f25") + '<circle cx="42" cy="282" r="4" fill="#15171b"/><circle cx="64" cy="282" r="4" fill="#15171b"/>' +
      P("M62 256C66 220 76 " + (ROOF - 4) + " 112 " + (ROOF - 2), "#15171b", 2) +
      R(166, ROOF - 2, 22, 3, "#ff9b30") + R(212, ROOF - 2, 20, 3, "#ff9b30") +
      welder(140, 1) + welder(262, -1));
    var sparks = [176, 226].map(function (x) {
      return layer(weld, x - 30, ROOF - 34, 60, 46,
        '<circle cx="' + x + '" cy="' + ROOF + '" r="11" fill="#9fd8ff" opacity=".55"/><circle cx="' + x + '" cy="' + ROOF + '" r="4" fill="#fff"/>' +
        P("M" + x + " " + ROOF + "m-6-5l-13-10m16 7l-4-19m9 20l6-17m-2 19l17-9m-35 13l-12 1m46 0l13 3m-38 3l-9 8m31-8l8 9", "#ffb020", 2));
    });

    // ---- visite : vingt clients en gilet orange et leur guide, devant les conteneurs
    var visit = group(scene);
    layer(visit, 6, 118, 388, 152,
      [[10, 268, "#2c5d99", 130], [142, 268, "#a2433a", 118], [262, 268, "#2f7d6b", 130], [10, 196, "#b59257", 130], [262, 196, "#2c5d99", 130]].map(function (c) {
        return '<g transform="translate(' + c[0] + " " + c[1] + ')">' + side(c[2], "", c[3]) + "</g>";
      }).join(""));
    // personnage simple : pas de visage, juste un sourire et des mains
    function person(x, y, k, n, helmet, o) {
      o = o || {};
      var skin = o.skin || ["#f1c7a0", "#d9a47c", "#a8714c", "#7a4f36"][n % 4], suit = ["#2b3448", "#4a505c", "#1d3557", "#5b4a5e"][(n * 3) % 4];
      var hair = o.hair || ["#3a2618", "#15171b", "#b98a46", "#8d8f96"][(n * 7) % 4], up = n % 5 === 2 && !o.noR;
      var arms = "M-8 -37L-13 -23" + (o.noR ? "" : up ? "M8 -37L16 -40L18 -50" : "M8 -37L13 -23");
      return '<g transform="translate(' + x + " " + y + ") scale(" + k + ')">' +
        P("M-4 -20L-5 -2M4 -20L5 -2", suit, 6) + P("M-8 -1H-3M3 -1H8", "#15171b", 3) +
        (o.noArms ? "" : P(arms, suit, 4.5) + '<circle cx="-13" cy="-21" r="3" fill="' + skin + '"/>' +
          (o.noR ? "" : '<circle cx="' + (up ? 18 : 13) + '" cy="' + (up ? -52 : -21) + '" r="3" fill="' + skin + '"/>')) +
        (o.woman ? P("M-10 -53Q-11 -63 0 -63T10 -53L13 -37Q8 -34 5 -41H-5Q-8 -34 -13 -37Z", hair, 1, hair) : "") +
        (o.shirt ? P("M-9 -19V-35Q-9 -42 0 -42T9 -35V-19Z", "#0003", 1, o.shirt) + P("M-4 -41L0 -35L4 -41", "#fff", 2) :
          P("M-9 -19V-35Q-9 -42 0 -42T9 -35V-19Z", "#d95f00", 1, "#ff7a00") + P("M-4 -41L0 -33L4 -41", "#fff", 2) + P("M-9 -28H9M-9 -23H9", "#e8edf2", 2)) +
        '<circle cy="-51" r="8.5" fill="' + skin + '"/>' +
        (helmet ? P("M-10 -53Q-9 -64 0 -64T10 -53Z", "#8a93a3", 1, "#fff") : o.woman ? P("M-9 -51Q-10 -62 1 -61T9 -50Q2 -52 -1 -58Q-4 -53 -9 -51Z", hair, 1, hair) : P("M-9 -52Q-10 -62 0 -61T9 -52Q3 -57 -9 -52Z", hair, 1, hair)) +
        P("M-4 -48Q0 -44 4 -48", "#5a2a1c", 1.4) + "</g>";
    }
    var walkers = [0, 1, 2, 3].map(function (g) {
      var back = g < 2, html = "";
      for (var i = g % 2; i < 10; i += 2) {
        var q = (back ? 0 : 10) + i, white = [0, 1, 4, 6, 9, 10, 13, 14, 17, 19].indexOf(q) >= 0;
        html += person((back ? 101 : 88) + i * 30, back ? 263 : 283, back ? .9 : 1.05, i + (back ? 0 : 11), false,
          { woman: [1, 3, 6, 8, 10, 13, 15, 17, 19].indexOf(q) >= 0, skin: white ? "#f6d0b1" : null,
            hair: white ? ["#d8ae58", "#6b4226", "#b5532a"][q % 3] : null });
      }
      return layer(visit, 60, 190, 340, 98, html);
    });
    var guide = layer(visit, 18, 200, 70, 88, person(44, 284, 1.15, 1, true, { noR: true }));
    // bras du guide qui montre les conteneurs : le calque est centré sur l'épaule
    var gArm = layer(visit, 20, 208, 68, 68, P("M54 242L67 236L74 221", "#4a505c", 5) + '<circle cx="75" cy="218" r="3.8" fill="#d9a47c"/>');

    // ---- découpe au chalumeau, version cinéma : travelling, masque, gerbes d'étincelles, métal en fusion, chute en 3D
    var cutting = group(scene), PX = 196, PY = 222, PW = 60, PH = 56;
    var decoupe = null;
    function creerDecoupe() {
      var els = [], fns = [], camX = 0, camY = 0;
      function add(el, fn) { els.push(el); fns.push(fn); return el; }
      function L(x, y, w, h, inner, fn) { return add(layer(cutting, x, y, w, h, inner), fn); }
      function c01(v) { return Math.max(0, Math.min(1, v)); }
      function ramp(t, a, b) { var u = c01((t - a) / (b - a)); return u * u * (3 - 2 * u); }
      function rnd(n) { var v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }
      function halo(id, stops, cx, cy, rx, ry) {
        return '<defs><radialGradient id="' + id + '">' + stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + s[2] + '"/>'; }).join("") +
          '</radialGradient></defs><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + id + ')"/>';
      }
      var T0 = 2, SEG = 1.6, END = T0 + 4 * SEG, HIT = 10.7;
      var P4 = [[PX, PY + PH], [PX, PY], [PX + PW, PY], [PX + PW, PY + PH], [PX, PY + PH]];
      function tip(t) {
        var u = Math.max(0, Math.min(3.999, (t - T0) / SEG)), k = Math.floor(u), a = P4[k], b = P4[k + 1];
        return [a[0] + (b[0] - a[0]) * (u - k), a[1] + (b[1] - a[1]) * (u - k)];
      }
      function lit(t) { return t > 1.75 && t < END; }
      function flick(t) { return .8 + .2 * Math.sin(t * 47) * Math.sin(t * 29); }
      function manX(t) { return t < T0 ? PX - 120 + 78 * ramp(t, 0, 1.3) : t < END ? tip(t)[0] - 42 : PX + PW - 42 - (PW + 44) * ramp(t, END, 9.7); }
      function manY(t) { var walk = t < 1.3 || (t > END && t < 9.7); return walk ? -2.2 * Math.abs(Math.sin(t * 9)) : lit(t) ? Math.max(0, tip(t)[1] - 250) * .12 : 0; }

      // pénombre autour de la zone de travail
      L(-24, 90, 500, 260, halo("gcDim", [[0, "#0a1020", .55], [.6, "#0a1020", .3], [1, "#0a1020", 0]], 226, 220, 250, 130), function (t) { return { opacity: ramp(t, 1, 2) - ramp(t, 11, 12.5) }; });
      // conteneur vide : parois nervurées et plancher
      var vide = "";
      for (var r = 8; r < PW - 4; r += 9) vide += P("M" + (PX + r) + " " + (PY + 3) + "v45", "#1c332e", 3);
      vide += R(PX, PY + PH - 8, PW, 8, "#2a2018") + P("M" + PX + " " + (PY + PH - 8) + "h" + PW, "#4a3a2a", 1);
      L(60, 205, 290, 90, '<ellipse cx="200" cy="285" rx="130" ry="4" fill="#000" opacity=".25"/><g transform="translate(84 285)">' + side("#2f7d6b", "", 232) + "</g>" +
        R(PX, PY, PW, PH, "#07100f") + vide +
        R(314, 250, 11, 34, "#1d4f91", 'rx="5"') + R(327, 250, 11, 34, "#a2433a", 'rx="5"') + P("M319 250v-5M332 250v-5M311 284h30", "#23262d", 3) +
        [319.5, 332.5].map(function (x) { return '<circle cx="' + x + '" cy="243" r="4" fill="#e8edf2" stroke="#8a6d2f" stroke-width="1.5"/>' + P("M" + x + " 243l2 -2", "#c0261f", 1); }).join(""), function () { return {}; });
      var bars = R(PX, PY, PW, PH, "#2f7d6b");
      for (var i = 5; i < PW - 4; i += 10) bars += R(PX + i, PY + 3, 4, PH - 6, "#000", 'opacity=".14"');
      var panel = L(PX, PY, PW, PH, bars, function (t) {
        var creak = t > 9.4 && t < 10 ? 3 * Math.sin((t - 9.4) * 26) * (t - 9.4) : 0;
        var fall = Math.pow(c01((t - 10) / (HIT - 10)), 2.4);
        var bounce = t > HIT && t < HIT + .45 ? 11 * Math.sin(Math.PI * (t - HIT) / .45) : 0;
        return { transform: "perspective(" + (240 * scale).toFixed(1) + "px) rotateX(" + (-(creak + 101 * fall - bounce)).toFixed(2) + "deg)" };
      });
      panel.style.transformOrigin = "50% 100%";
      // traits de coupe : saignée noire durable, métal incandescent qui refroidit
      [[PX - 1.5, PY, 3, PH, "50% 100%", "Y"], [PX, PY - 1.5, PW, 3, "0% 50%", "X"], [PX + PW - 1.5, PY, 3, PH, "50% 0%", "Y"], [PX, PY + PH - 1.5, PW, 3, "100% 50%", "X"]].forEach(function (c, k) {
        function grow(t) { return "scale" + c[5] + "(" + c01((t - T0 - k * SEG) / SEG).toFixed(3) + ")"; }
        L(c[0], c[1], c[2], c[3], R(c[0], c[1], c[2], c[3], "#140c08"), function (t) { return { transform: grow(t), opacity: t > T0 + k * SEG ? 1 : 0 }; }).style.transformOrigin = c[4];
        var hot = L(c[0] - 3, c[1] - 3, c[2] + 6, c[3] + 6, R(c[0] - 2, c[1] - 2, c[2] + 4, c[3] + 4, "#ff4d00", 'opacity=".4" rx="3"') + R(c[0], c[1], c[2], c[3], "#ffb43a") + R(c[0] + .8, c[1] + .8, c[2] - 1.6, c[3] - 1.6, "#fff3c4"),
          function (t) { return { transform: grow(t), opacity: t > T0 + k * SEG ? 1 - .92 * c01((t - T0 - (k + 1) * SEG) / 3.5) - .08 * ramp(t, 13, 14) : 0 }; });
        hot.style.transformOrigin = c[4];
      });
      // tuyaux bleu et rouge, de la poignée du chalumeau aux bouteilles, en traînant au sol
      function grip(t) {
        var mx = manX(t), my = manY(t), p = t < T0 ? [mx + 40, 270] : t < END ? tip(t) : [mx + 34, 262];
        var x = mx + 8 + (p[0] - mx - 8) * .45, y = 241 + my + (p[1] - 241 - my) * .45, g = ramp(t, 11.4, 11.6);
        return [x + (mx + 24 - x) * g, y + (282 - y) * g];
      }
      var hoses = [], hoseCv = toile(cutting);
      [["#2f8cff", 319.5, 0], ["#ff3326", 332.5, 3]].forEach(function (h) {
        function pt(t, u) {
          var a = grip(t), v = 1 - u, k0 = v * v * v, k1 = 3 * v * v * u, k2 = 3 * v * u * u, k3 = u * u * u;
          return [k0 * a[0] + k1 * (a[0] - 14) + k2 * (h[1] - 40 + h[2]) + k3 * h[1], Math.min(283 - h[2], k0 * a[1] + k1 * (312 - h[2]) + k2 * (310 - h[2]) + k3 * 243)];
        }
        hoses.push({ c: h[0], pt: pt });
      });
      // réparateur, masque qui bascule, bras et chalumeau
      L(-22, 205, 44, 84, person(0, 285, 1.15, 0, true, { noR: true, skin: "#d9a47c" }), function (t) { return { transform: move(manX(t), manY(t)) }; });
      L(-15, 206, 30, 30, P("M-1 218Q10 216 12 222L11 235L2 236Z", "#15171b", 1, "#2b2f37") + R(5, 222, 6, 4, "#86b4cf") + '<circle cy="221" r="2" fill="#5b6270"/>', function (t) {
        var down = ramp(t, 1.3, 1.6) - ramp(t, 9.7, 10);
        return { transform: move(manX(t), manY(t)) + " rotate(" + (-105 * (1 - down)).toFixed(1) + "deg)" };
      });
      L(-52, 181, 120, 120, P("M8 241L22 244", "#d95f00", 5.5) + '<circle cx="23" cy="244" r="3.8" fill="#5b4a3a"/>' + P("M22 244L36 241H42", "#c5a35a", 2.6), function (t) {
        var p = t < T0 ? [manX(t) + 34 + 8 * ramp(t, 1.5, T0), 252 + 26 * ramp(t, 1.5, T0)] : t < END ? tip(t) : [manX(t) + 34, 262];
        var dx = p[0] - manX(t) - 8, dy = p[1] - 241 - manY(t);
        return { transform: move(manX(t), manY(t)) + " rotate(" + Math.atan2(dy, dx).toFixed(3) + "rad) scale(" + (Math.sqrt(dx * dx + dy * dy) / 34.1).toFixed(3) + ",1)", opacity: t < 11.6 ? 1 : 0 };
      });
      // pouce levé
      L(-52, 181, 120, 120, P("M8 241L19 246L24 232", "#d95f00", 5.5) + '<circle cx="24" cy="230" r="4" fill="#d9a47c"/>' + P("M24 228v-6", "#d9a47c", 2.6), function (t) {
        return { transform: move(manX(t), 0) + " rotate(" + (8 * Math.sin((t - 11.6) * 7) * (1 - ramp(t, 12, 13.5))).toFixed(2) + "deg)", opacity: t >= 11.6 ? 1 : 0 };
      });
      // halo de l'arc, flamme et éclair d'allumage
      function atTip(t, k) { var p = tip(t); return move(p[0], p[1]) + " scale(" + k.toFixed(2) + ")"; }
      L(-60, -60, 120, 120, halo("gcGlow", [[0, "#dff4ff", .9], [.18, "#7cc6ff", .55], [.5, "#ff9a3c", .18], [1, "#ff7a00", 0]], 0, 0, 60, 60), function (t) {
        return { transform: atTip(t, flick(t) + (t > 1.75 && t < 2.1 ? 1.1 * (2.1 - t) / .35 : 0)), opacity: lit(t) ? flick(t) : 0 };
      });
      L(-20, -20, 40, 40, '<circle r="6" fill="#4fb4ff" opacity=".7"/><circle r="3" fill="#fff"/>' + P("M-16 0H16M0 -11V11", "#eaf8ff", .9), function (t) { return { transform: atTip(t, .7 + .6 * rnd(Math.floor(t * 30))), opacity: lit(t) ? 1 : 0 }; });
      // toutes les particules sont dessinées sur trois toiles au lieu de ~120 calques animés
      var fx = toile(cutting), lens = document.createElement("canvas"), raf = 0, view = null, box = null;
      lens.setAttribute("aria-hidden", "true");
      lens.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;display:none";
      function toile(parent) {
        var c = document.createElement("canvas");
        c.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
        parent.appendChild(c);
        return c;
      }
      function sprite(stops) {
        var c = document.createElement("canvas"); c.width = c.height = 64;
        var g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        stops.forEach(function (s) { r.addColorStop(s[0], s[1]); });
        g.fillStyle = r; g.fillRect(0, 0, 64, 64);
        return c;
      }
      var smoke = sprite([[0, "rgba(207,214,226,.6)"], [1, "rgba(207,214,226,0)"]]);
      var dirt = sprite([[0, "rgba(217,211,199,.95)"], [.6, "rgba(191,184,170,.6)"], [1, "rgba(191,184,170,0)"]]);
      var streak = sprite([[0, "#fff"], [.35, "#ffd36b"], [.65, "#ff7a00"], [1, "rgba(255,90,0,0)"]]);
      var burn = sprite([[0, "#fff"], [.16, "#ffe08a"], [.34, "#ff6a00"], [.48, "rgba(40,15,0,.85)"], [.7, "rgba(255,110,0,.25)"], [1, "rgba(255,110,0,0)"]]);
      function put(g, img, x, y, w, h, a) { if (a > .01) { g.globalAlpha = Math.min(1, a); g.drawImage(img, x - w / 2, y - h / 2, w, h); } }
      function line(g, x1, y1, x2, y2, color, width) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
      function clear(c) { var g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); return g; }

      // le bouton « Se connecter » : touché par une flammèche, il prend feu, disparaît, puis revient.
      // Dès qu'il prend feu, plus moyen de se connecter jusqu'au rechargement de la page.
      var btn = null, FEU = 6.2, cuit = false, enCours = false;
      function bloquer(e) { if (cuit && btn && btn.isConnected && (e.type === "submit" || e.key === "Enter")) { e.preventDefault(); e.stopImmediatePropagation(); } }
      document.addEventListener("submit", bloquer, true);
      document.addEventListener("keydown", bloquer, true);
      var flame = sprite([[0, "rgba(255,244,190,1)"], [.3, "rgba(255,190,40,.95)"], [.65, "rgba(255,80,0,.6)"], [1, "rgba(200,30,0,0)"]]);
      function rendre() {
        enCours = false;
        if (!btn) return;
        btn.style.removeProperty("filter");
        if (cuit) btn.style.setProperty("visibility", "hidden", "important");
        else btn.style.removeProperty("opacity");
      }
      // vrai feu simulé case par case : la chaleur monte, dérive et se refroidit
      var FW = 72, FH = 52, heat = new Uint8Array(FW * FH), grille = document.createElement("canvas"), tint = "#b3261e";
      grille.width = FW; grille.height = FH;
      var gg = grille.getContext("2d"), img = gg.createImageData ? gg.createImageData(FW, FH) : { data: new Uint8ClampedArray(FW * FH * 4) };
      function brasier(g, r, power, spread) {
        var x, y, i, d = img.data;
        for (x = 0; x < FW; x++) {
          var u = (x / FW - .12) / .76, pris = u > 0 && u < 1 && Math.abs(u - .3) < .06 + spread;
          heat[(FH - 1) * FW + x] = pris && Math.random() < .88 ? 36 * power : 0;
        }
        // deux pas de chaleur par image : les flammes gardent leur vitesse à 30 images par seconde
        for (var pas = 0; pas < 2; pas++) for (y = 0; y < FH - 1; y++) for (x = 0; x < FW; x++) {
          var rn = Math.random() * 3 | 0, from = Math.min(FW - 1, Math.max(0, x + rn - 1));
          heat[y * FW + x] = Math.max(0, heat[(y + 1) * FW + from] - (Math.random() * 2.1 | 0));
        }
        for (i = 0; i < FW * FH; i++) {
          var k = heat[i] / 36;
          d[i * 4] = 150 + 210 * k; d[i * 4 + 1] = 250 * Math.pow(k, 1.6); d[i * 4 + 2] = (k - .7) * 700; d[i * 4 + 3] = k * 560;
        }
        if (gg.putImageData) gg.putImageData(img, 0, 0);
        g.globalAlpha = 1;
        g.drawImage(grille, r.left - r.width * .16, r.bottom - r.height * .25 - 150, r.width * 1.32, 156);
      }
      // trous calcinés au liseré incandescent, puis le bouton tombe en morceaux de braise
      function carbonise(g, r, t) {
        var i, j;
        if (t > 7.1 && t < 8.6) {
          g.save(); g.beginPath(); g.rect(r.left, r.top, r.width, r.height); g.clip(); g.globalAlpha = 1;
          for (i = 0; i < 11; i++) {
            var R0 = r.height * (.25 + .6 * rnd(i + 2)) * ramp(t, 7.1 + rnd(i) * .8, 8.6);
            if (R0 < 1) continue;
            g.beginPath();
            for (j = 0; j < 11; j++) {
              var an = j * .571, q = R0 * (.6 + .7 * rnd(i * 13 + j)), px = r.left + r.width * rnd(i + 60) + q * Math.cos(an), py = r.top + r.height * rnd(i + 70) + q * Math.sin(an);
              if (j) g.lineTo(px, py); else g.moveTo(px, py);
            }
            g.closePath(); g.fillStyle = "#130a06"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#ff7a18"; g.stroke();
          }
          g.restore();
        }
        if (t >= 8.6 && t < 11.4) for (i = 0; i < 10; i++) for (j = 0; j < 3; j++) {
          var n = i * 3 + j, a = Math.max(0, t - 8.6 - 1.1 * rnd(n + 5)), fin = 1 - c01(a / 1.3), w = r.width / 10, h = r.height / 3;
          if (fin <= 0) continue;
          g.save();
          g.translate(r.left + w * (i + .5) + (rnd(n) - .5) * 90 * a, r.top + h * (j + .5) - 50 * a * rnd(n + 1) + 260 * a * a);
          g.rotate((rnd(n + 2) - .5) * 9 * a);
          g.globalAlpha = fin; g.fillStyle = a > 0 ? "#1b0f0a" : tint; g.fillRect(-w / 2 * fin, -h / 2 * fin, (w + .6) * fin, (h + .6) * fin);
          if (a > 0 || rnd(n + Math.floor(t * 9)) > .55) { g.fillStyle = "#1b0f0a"; g.fillRect(-w / 2 * fin, -h / 2 * fin, w * fin, h * fin); g.strokeStyle = rnd(n + 9) > .4 ? "#ff8a1f" : "#ffd36b"; g.lineWidth = 1.5; g.strokeRect(-w / 2 * fin, -h / 2 * fin, w * fin, h * fin); }
          g.restore();
        }
      }
      // l'arc : lumière additive, reflet d'objectif, filaments électriques, métal en fusion qui goutte
      function arc(g, t) {
        var i, p = tip(t), k = flick(t);
        g.globalCompositeOperation = "lighter";
        if (lit(t)) {
          put(g, blue, p[0], p[1], 110 * k, 110 * k, .55);
          put(g, blue, p[0], p[1], 230 * k, 5, .9);
          put(g, blue, p[0], p[1], 4, 80 * k, .7);
          put(g, flame, p[0] - 14, p[1] + 8, 60, 60, .35 * k);
          put(g, streak, p[0], p[1], 20 * k, 20 * k, 1);
          g.globalAlpha = .9;
          for (i = 0; i < 7; i++) {
            var a = Math.random() * 6.28, l = 7 + 15 * Math.random(), mx = p[0] + Math.cos(a) * l * .5 + 5 * (Math.random() - .5), my = p[1] + Math.sin(a) * l * .5 + 5 * (Math.random() - .5);
            line(g, p[0], p[1], mx, my, "#bfe6ff", .9); line(g, mx, my, p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, "#7cc6ff", .6);
          }
        }
        for (i = 0; i < 26; i++) {
          var born = T0 + i * (END - T0) / 26, age = t - born;
          if (age < 0 || age > 2.6) continue;
          var o = tip(born), y = Math.min(284, o[1] + 130 * age * age), sol = y >= 284;
          put(g, streak, o[0] + 4 * (rnd(i) - .5), y, sol ? 14 : 5, sol ? 3.5 : 9, 1 - age / 2.6);
        }
        var c = (t - HIT) / .5;
        if (c > 0 && c < 1 && g.ellipse) { g.globalAlpha = 1 - c; g.strokeStyle = "#fff1d0"; g.lineWidth = 3 * (1 - c); g.beginPath(); g.ellipse(PX + 30, 283, 20 + 130 * c, 3 + 14 * c, 0, 0, 6.29); g.stroke(); }
        g.globalCompositeOperation = "source-over";
      }
      var blue = sprite([[0, "rgba(235,250,255,1)"], [.2, "rgba(120,195,255,.7)"], [1, "rgba(30,110,255,0)"]]);

      function incendie(g, t, z) {
        if (!btn || !btn.isConnected) return;
        var r = btn.getBoundingClientRect(), i;
        if (!r.width || (cuit && !enCours)) return;
        if (t >= FEU && !cuit) {
          cuit = enCours = true;
          var fond = window.getComputedStyle ? window.getComputedStyle(btn).backgroundColor : "";
          if (fond && !/, 0\)$|transparent/.test(fond)) tint = fond;
          btn.disabled = true;
          btn.style.setProperty("pointer-events", "none", "important");
        }
        // une seule grosse flammèche, lente et bien visible : on la suit du chalumeau jusqu'au bouton
        var DEP = FEU - 1.7, hx = r.left + r.width * .3, hy = r.top + r.height * .45;
        var nuit = ramp(t, DEP, DEP + .3) * (1 - ramp(t, FEU + .5, FEU + 1));
        if (nuit > 0) { g.globalAlpha = .45 * nuit; g.fillStyle = "#050814"; g.fillRect(0, 0, window.innerWidth, window.innerHeight); }
        if (t > DEP && t < FEU) {
          var p = tip(DEP), x0 = box.left + view.cx + z * (p[0] - 226) * view.s, y0 = box.top + view.cy + z * (p[1] - 262) * view.s;
          var vol = function (u) { return [x0 + (hx - x0) * u + 45 * Math.sin(Math.PI * 2 * u), y0 + (hy - y0) * u - 150 * Math.sin(Math.PI * u)]; };
          var a = c01((t - DEP) / 1.7);
          for (i = 22; i >= 0; i--) {
            var c = vol(c01(a - i * .018)), dim = 34 * (1 - i / 26);
            put(g, i ? flame : burn, c[0] + (i ? 5 * Math.sin(t * 30 + i) : 0), c[1], i ? dim : 58, i ? dim : 58, 1 - i / 25);
          }
          var h = vol(a);
          put(g, flame, h[0], h[1], 90, 90, .6);
          put(g, streak, h[0], h[1], 26, 26, 1);
        }
        // l'impact : éclair, onde et gerbe, puis la braise reste collée et grésille avant que ça prenne
        var choc = (t - FEU) / .45;
        if (choc >= 0 && choc < 1) {
          put(g, streak, hx, hy, 170 * (1 - choc) + 20, 170 * (1 - choc) + 20, 1 - choc);
          g.globalAlpha = 1 - choc; g.strokeStyle = "#ffb43a"; g.lineWidth = 5 * (1 - choc) + 1; g.beginPath(); g.arc(hx, hy, 10 + 75 * choc, 0, 6.29); g.stroke();
          for (i = 0; i < 18; i++) { var an = i * .349 + rnd(i), d = choc * (40 + 60 * rnd(i + 4)); put(g, streak, hx + Math.cos(an) * d, hy + Math.sin(an) * d + 60 * choc * choc, 9, 9, 1 - choc); }
        }
        if (t >= FEU && t < FEU + 1.1) {
          var vif = 26 + 9 * Math.sin(t * 40) + 40 * ramp(t, FEU + .25, FEU + .8);
          put(g, burn, hx, hy, vif * 1.3, vif * 1.3, 1);
          put(g, flame, hx, hy - vif * .5, vif * .8, vif * 1.6, ramp(t, FEU + .2, FEU + .5));
          for (i = 0; i < 4; i++) { var m = (t * 1.4 + i / 4) % 1; put(g, smoke, hx + 8 * Math.sin(t * 5 + i), hy - 60 * m, 14 + 30 * m, 14 + 30 * m, 1 - m); }
        }
        btn.style.setProperty("opacity", t < 8.6 ? "1" : "0", "important");
        var burnt = ramp(t, 7, 8.8);
        if (burnt > 0) btn.style.setProperty("filter", "brightness(" + (1 - .75 * burnt).toFixed(2) + ") sepia(" + burnt.toFixed(2) + ")", "important");
        else btn.style.removeProperty("filter");
        if (t >= FEU + .6 && t < FEU + .95) { g.globalAlpha = .3 * (1 - c01((t - FEU - .6) / .35)); g.fillStyle = "#ff9a2e"; g.fillRect(0, 0, window.innerWidth, window.innerHeight); }
        var power = ramp(t, FEU + .6, FEU + 1.1) * (1 - ramp(t, 9.4, 10.6));
        if (power > 0) put(g, flame, r.left + r.width / 2, r.top + r.height / 2, r.width * 1.7, r.height * 3.4, .4 * power * flick(t));
        carbonise(g, r, t);
        if (t >= FEU + .6 && t < 11.4) brasier(g, r, power, c01((t - FEU - .7) / 1.4));
        if (power > 0) for (i = 0; i < 28; i++) {
          var q = (t * (.6 + .5 * rnd(i + 8)) + rnd(i)) % 1;
          put(g, streak, r.left + r.width * rnd(i + 14) + 22 * Math.sin(q * 7 + i), r.top + r.height * .5 - 190 * q, 7 * (1 - q) + 2, 7 * (1 - q) + 2, (1 - q) * power);
        }
        // fumée et braises qui restent après la disparition
        if (t > 7.4 && t < 11.8) for (i = 0; i < 14; i++) {
          var v = (t * .7 + rnd(i + 31)) % 1, cx = r.left + r.width * rnd(i + 41), fin = 1 - ramp(t, 10, 11.5);
          put(g, smoke, cx + 14 * Math.sin(t * 2 + i), r.top - 70 * v, 18 + 40 * v, 18 + 40 * v, Math.sin(Math.PI * v) * fin);
          if (t > 9) put(g, streak, cx, r.top + r.height / 2 + 90 * v * v, 7, 7, (1 - v) * fin);
        }
      }

      function draw(t) {
        if (!view) return;
        var g = clear(hoseCv), d = view.d, i;
        function world() { g.setTransform(d * view.s, 0, 0, d * view.s, d * view.ox, d * view.oy); g.lineCap = g.lineJoin = "round"; }
        world();
        hoses.forEach(function (h) {
          g.beginPath();
          for (var n = 0; n <= 16; n++) { var p = h.pt(t, n / 16); if (n) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
          g.strokeStyle = "#111"; g.lineWidth = 3.8; g.stroke();
          g.strokeStyle = h.c; g.lineWidth = 2.4; g.stroke();
        });
        g = clear(fx); world();
        for (i = 0; i < 9; i++) {
          var born = Math.floor((t - i * 2 / 9) / 2) * 2 + i * 2 / 9, a = (t - born) / 2, p = tip(born), r = 28 * (.3 + 1.5 * a);
          if (born > 1.9 && born < END) put(g, smoke, p[0] + 16 * a * Math.sin(i * 3 + t), p[1] - 58 * a, r, r, Math.sin(Math.PI * a) * .7);
        }
        for (i = 0; i < 12; i++) {
          var u = c01((t - HIT) / (1 + .7 * rnd(i + 7))), e = 1 - Math.pow(1 - u, 3), w = 32 * (.3 + 1.3 * e);
          if (u > 0 && u < 1) put(g, dirt, PX + 30 + (i - 5.5) / 5.5 * (30 + 62 * e), 284 - (4 + 20 * rnd(i)) * e, w, w, 1 - u);
        }
        arc(g, t);
        for (i = 0; i < 90; i++) {
          var life = .45 + .55 * rnd(i + 1), off = rnd(i + 50) * life, k = Math.floor((t - off) / life), b = k * life + off, age = t - b;
          if (b <= 1.8 || b >= END) continue;
          var o = tip(b), vx = (rnd(i * 31 + k) - .5) * 190, vy = 30 - 140 * rnd(i * 17 + k + 9), y = o[1] + vy * age + 210 * age * age, v = vy + 420 * age;
          if (y > 284) { y = 284 - Math.min(14, (y - 284) * .3); v = -v * .3; }
          var x = o[0] + vx * age, len = Math.sqrt(vx * vx + v * v) || 1, q = .35 + Math.min(1.1, len / 190);
          g.globalAlpha = 1 - Math.pow(age / life, 2);
          line(g, x - 8 * q * vx / len, y - 8 * q * v / len, x + 6 * q * vx / len, y + 6 * q * v / len, i % 3 ? "#ffb020" : "#ff6a00", 1.5);
          line(g, x, y, x + 7 * q * vx / len, y + 7 * q * v / len, "#fff6cf", 1.1);
        }
        // salves vers l'écran
        g = clear(lens);
        g.setTransform(view.d, 0, 0, view.d, 0, 0);
        var W = window.innerWidth, H = window.innerHeight, z = zoom(t);
        [2.6].forEach(function (when, wave) {
          for (var n = 0; n < 6; n++) {
            var k = wave * 6 + n, start = when + .5 * rnd(k + 3), hit = start + .55, size = .7 + 1.1 * rnd(k + 37);
            var ex = (.08 + .84 * rnd(k + 11)) * W, ey = (.08 + .7 * rnd(k + 23)) * H;
            if (t > start && t < hit) {
              var a = (t - start) / .55, e = a * a, p = tip(start);
              var x0 = box.left + view.cx + z * (p[0] - 226) * view.s, y0 = box.top + view.cy + z * (p[1] - 262) * view.s, q = .3 + 2.4 * e * size;
              g.save();
              g.translate(x0 + (ex - x0) * e, y0 + (ey - y0) * e - 90 * Math.sin(Math.PI * a));
              g.rotate(Math.atan2(ey - y0, ex - x0));
              put(g, streak, 0, 0, 44 * q, 8 * q, 1);
              g.restore();
            } else if (t >= hit && t < hit + 2.4) {
              var f = (t - hit) / 2.4, m = 40 * size * (2.2 - 1.2 * c01((t - hit) / .18)) * (1 - .35 * f);
              put(g, burn, ex, ey + 26 * f * f, m, m, 1 - f);
            }
          }
        });
      }
      function zoom(t) { return 1 + .2 * (ramp(t, .8, 2.6) - ramp(t, 8.6, 10)) + .05 * (ramp(t, 11.4, 13) - ramp(t, 13.8, 15)); }
      function stop() { cancelAnimationFrame(raf); raf = 0; lens.style.display = "none"; rendre(); }

      return {
        els: [cutting].concat(els),
        stop: stop,
        jouer: function (parent, anim) {
          if (lens.parentNode !== parent) parent.appendChild(lens);
          btn = document.querySelector(".gx-go");
          box = scene.getBoundingClientRect();
          lens.style.display = "";
          var dernier = 0;
          (function tick(now) {
            raf = requestAnimationFrame(tick);
            if (now && now - dernier < 30) return; // 30 images par seconde suffisent
            dernier = now || 0;
            var an = anim();
            if (an) draw((an.currentTime || 0) / 1000);
          })();
        },
        cadrer: function (ox, oy, sc) {
          var d = Math.min(2, window.devicePixelRatio || 1), w = scene.clientWidth, h = scene.clientHeight;
          view = { ox: ox, oy: oy, s: sc, d: d, cx: ox + 226 * sc, cy: oy + 262 * sc };
          [hoseCv, fx].forEach(function (c) { c.width = w * d; c.height = h * d; c.style.width = w + "px"; c.style.height = h + "px"; });
          lens.width = window.innerWidth * d; lens.height = window.innerHeight * d;
          box = scene.getBoundingClientRect();
          cutting.style.transformOrigin = view.cx + "px " + view.cy + "px";
        },
        f: function (t, fade) {
          var z = zoom(t);
          var shake = t > HIT && t < HIT + .5 ? 5 * (1 - (t - HIT) / .5) : lit(t) ? .35 : 0;
          return [{ opacity: fade, transform: "translate3d(" + (shake * Math.sin(t * 71) * scale).toFixed(2) + "px," + (shake * Math.cos(t * 53) * scale).toFixed(2) + "px,0) scale(" + z.toFixed(4) + ")" }]
            .concat(fns.map(function (fn) { return fn(t); }));
        }
      };
    }

    // ---- pose sur tréteaux, guidée par le réparateur
    var trestle = group(scene), TH = 34;
    function legs(dx, dy, c) {
      return P("M" + (62 + dx) + " " + (253 + dy) + "l-9 32M" + (62 + dx) + " " + (253 + dy) + "l9 32M" + (124 + dx) + " " + (253 + dy) + "l-9 32M" + (124 + dx) + " " + (253 + dy) + "l9 32", c, 4.5) +
        R(52 + dx, 285 - TH + dy, 82, 6, c);
    }
    layer(trestle, 40, 235, 120, 54, legs(12, -5, "#a87f10") + legs(0, 0, "#f4c020"));
    var onT = layer(trestle, 0, -CH, CW, CH, box("#a2433a", "ARNAL"), 60, 285 - TH);
    layer(trestle, 0, 200, 56, 88, person(24, 285, 1.2, 0, true, { noR: true, skin: "#d9a47c" }));
    // second bras du réparateur, centré sur l'épaule
    var sign = layer(trestle, 4, 211, 60, 60, P("M34 241L45 246L54 236", "#2b3448", 5.4) + '<circle cx="55" cy="234" r="3.8" fill="#d9a47c"/>' +
      P("M55 233L55 227", "#d9a47c", 2.4));

    var rig = group(scene);
    layer(rig, -60, -6, 232, 14, '<ellipse cx="56" cy="1" rx="112" ry="4" fill="#000" opacity=".2"/>', 0, 285);
    var load = layer(rig, 0, -CH, CW, CH, box("#a2433a", "ARNAL"), -22 - CW, 285);
    layer(rig, -24, -274, 196, 278, mast + body, 0, 285);
    var sp = layer(rig, -98, -CH - 26, 122, 40, spread, 0, 285);
    var wheels = [14, 120].map(function (wx) {
      // wheel() dessine la roue en (wx, -25) : le calque est centré dessus pour tourner sur l'axe
      return layer(rig, wx - 28, -53, 56, 56, wheel(wx), 0, 285);
    });

    // ---- scènes détaillées : chaque pièce a sa propre fonction d'animation (t = secondes)
    var extra2 = [];
    function c01b(v) { return Math.max(0, Math.min(1, v)); }
    function doux(a, b, t) { var u = c01b((t - a) / (b - a)); return u * u * (3 - 2 * u); }
    function an(el, f, origine) { if (origine) el.style.transformOrigin = origine; extra2.push({ el: el, f: f }); return el; }
    function piece(g, x, y, w, h, svg, f, origine) { return an(layer(g, x, y, w, h, svg), f, origine); }
    function apparait(a, b) { return function (t) { var k = doux(a, a + .35, t) * (b ? 1 - doux(b - .3, b, t) : 1); return { opacity: k, transform: "translate3d(0," + ((1 - k) * 8 * scale).toFixed(1) + "px,0)" }; }; }
    function sol(g) { layer(g, 0, 276, 400, 16, '<ellipse cx="200" cy="286" rx="196" ry="5" fill="#000" opacity=".16"/>'); }
    function groupe(mode_) { var g = group(scene); an(g, function (t, p, fade) { return { opacity: mode === mode_ ? fade : 0 }; }); return g; }

    // dégradés communs aux scènes détaillées
    (function () {
      function G(id, stops, h) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (h ? 1 : 0) + '" y2="' + (h ? 0 : 1) + '">' + stops.map(function (s, i) { return '<stop offset="' + i / (stops.length - 1) + '" stop-color="' + s + '"/>'; }).join("") + "</linearGradient>"; }
      var d = make("div", "");
      d.innerHTML = '<svg aria-hidden="true" style="width:0;height:0"><defs>' + G("gxVest", ["#ffa23a", "#ff7a00", "#c95500"], 1) + G("gxJean", ["#3d5a80", "#22344f"], 1) +
        G("gxSkin", ["#f3cba6", "#cf9a70"], 1) + G("gxHelm", ["#ffffff", "#c3cad6"]) + G("gxSuit", ["#ffffff", "#ccd3df"], 1) + G("gxSteel", ["#eef1f6", "#8b95a8"]) +
        G("gxShade", ["rgba(255,255,255,.22)", "rgba(255,255,255,0)", "rgba(0,0,0,.28)"]) + G("gxBag", ["#ffffff", "#ece8da", "#c9c3b0"]) + G("gxFan", ["rgba(255,63,154,.85)", "rgba(255,63,154,.12)"], 1) + "</defs></svg>";
      scene.appendChild(d);
    })();
    var U = function (id) { return "url(#" + id + ")"; };
    function capsule(d, c, w) { return '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'; }

    // bandeau clair avec pastille de couleur
    function bandeau(g, texte, a, b, c) { piece(g, 50, 104, 300, 32, R(58, 108, 284, 23, "#f4f6fb", 'rx="11.5" stroke="#c5ccd9"') + '<circle cx="73" cy="119.5" r="4.5" fill="' + (c || "#1d4f91") + '"/>' + T(207, 123.5, 10.5, texte, 'text-anchor="middle" style="fill:#1d2a44"'), apparait(a, b)); }

    // grand conteneur détaillé : ondes, longerons, pièces de coin, ombrage
    function caisse(x, y, w, h, c, nom) {
      var s = R(x, y, w, h, c);
      for (var i = x + 9; i < x + w - 12; i += 13) s += R(i, y + 8, 6, h - 16, "#000", 'opacity=".16"') + R(i + 6, y + 8, 2, h - 16, "#fff", 'opacity=".18"');
      s += R(x, y, w, h, U("gxShade")) + R(x, y, w, 8, "#000", 'opacity=".28"') + R(x, y + h - 9, w, 9, "#000", 'opacity=".4"') + R(x, y, 7, h, "#000", 'opacity=".25"') + R(x + w - 7, y, 7, h, "#000", 'opacity=".25"');
      [[x, y], [x + w - 10, y], [x, y + h - 9], [x + w - 10, y + h - 9]].forEach(function (q) { s += R(q[0], q[1], 10, 9, "#1c1f25", 'rx="1.5"') + R(q[0] + 3, q[1] + 3, 4, 3, "#596070"); });
      return s + (nom ? T(x + w / 2, y + h / 2, 24, nom, 'text-anchor="middle" letter-spacing="5"') + T(x + w / 2, y + h / 2 + 15, 8, "ARNU 538120  22G1", 'text-anchor="middle"') : "");
    }

    // réparateur de profil, articulé : jambes qui marchent, buste, casque
    function ouvrier(g, x, o, pose) {
      var bloc = an(group(g), function (t) { var q = pose(t); return { transform: move(q.x || 0, q.y || 0), opacity: q.o === undefined ? 1 : q.o }; });
      function jambe(dos, phase) {
        var c = o.suit ? "#b9c1cf" : dos ? "#1b2a41" : U("gxJean");
        piece(bloc, x - 62, 170, 124, 124, capsule("M" + x + " 232L" + (x + 3) + " 256", c, 13) + capsule("M" + (x + 3) + " 256L" + x + " 279", c, 11) +
          '<path d="M' + (x - 6) + " 277h10q10 1 11 9h-22Z" + '" fill="#4a3424"/>' + R(x - 7, 285, 23, 3, "#15171b"), function (t) { var q = pose(t); return { transform: "rotate(" + (q.marche ? 24 * Math.sin(t * 7 + phase) : dos ? 5 : -5).toFixed(1) + "deg)" }; });
      }
      jambe(true, Math.PI); jambe(false, 0);
      var v = o.suit ? U("gxSuit") : o.sans ? "#2e3a52" : U("gxVest");
      var buste = (o.bras === false ? "" : capsule("M" + (x - 3) + " 196L" + (x - 9) + " 214L" + (x - 3) + " 229", o.suit ? "#b9c1cf" : "#1d2a44", 8)) +
        '<path d="M' + (x - 11) + " 234Q" + (x - 15) + " 190 " + (x - 2) + " 187Q" + (x + 13) + " 189 " + (x + 11) + ' 234Z" fill="' + v + '"/>' +
        (o.suit || o.sans ? "" : P("M" + (x - 12) + " 215H" + (x + 11) + "M" + (x - 12) + " 224H" + (x + 11), "#eef3f8", 3.5) + P("M" + (x - 4) + " 189L" + (x + 4) + " 214", "#eef3f8", 3)) +
        R(x - 11, 230, 22, 5, "#23262e") + R(x - 3, 181, 7, 9, U("gxSkin")) + '<circle cx="' + (x + 1) + '" cy="175" r="10" fill="' + U("gxSkin") + '"/>' +
        '<circle cx="' + (x + 6) + '" cy="173" r="1.5" fill="#26180f"/>' + P("M" + (x + 6) + " 180q3 1 5-1", "#7a3b28", 1.3) +
        '<path d="M' + (x - 12) + " 172Q" + (x - 10) + " 157 " + (x + 2) + " 158Q" + (x + 13) + " 160 " + (x + 13) + " 171L" + (x + 18) + " 172v3H" + (x - 12) + 'Z" fill="' + U("gxHelm") + '" stroke="#8f99ab" stroke-width=".8"/>' +
        (o.masque ? '<path d="M' + (x + 3) + " 176q9-3 11 3q-1 8-9 7Z" + '" fill="#2b2f37"/><circle cx="' + (x + 9) + '" cy="182" r="3.6" fill="#f4c020"/>' + R(x + 2, 169, 10, 6, "rgba(150,215,255,.8)", 'rx="2" stroke="#15171b"') : "") +
        (o.bras === false ? "" : capsule("M" + (x + 1) + " 196L" + (x + 10) + " 213L" + (x + 21) + " 219", o.suit ? "#e4e8f0" : "#2a3d63", 9) + '<circle cx="' + (x + 23) + '" cy="220" r="4.5" fill="#f4c020"/>');
      piece(bloc, x - 24, 150, 52, 90, buste, function (t) { var q = pose(t); return { transform: move(0, q.marche ? -1.8 * Math.abs(Math.sin(t * 7)) : .6 * Math.sin(t * 2.4)) }; });
      return bloc;
    }

    // ===== peinture airless =====
    var gp = groupe(8), N = 16, X0 = 112, L = 272, W = L / N, T0 = 1, PAS = .66, FIN = T0 + N * PAS;
    sol(gp);
    var peinte = function (c) { return caisse(X0, 166, L, 118, c, "ARNAL"); };
    layer(gp, X0, 166, L, 118, peinte("#6d7789"));
    for (var s = 0; s < N; s++) (function (n) {
      var d = piece(gp, X0 + n * W, 166, W + .5, 118, peinte("#f0358f"), function (t) { var k = c01b((t - T0 - n * PAS) / PAS); return { opacity: k > 0 ? 1 : 0, transform: "scale(1," + k.toFixed(3) + ")" }; }, n % 2 ? "50% 100%" : "50% 0%");
      d.firstChild.style.overflow = "hidden";
    })(s);
    var suit = function (t) { return Math.max(0, Math.min(N - 1, (t - T0) / PAS - .5)) * W; };
    var ang = function (t) { var u = (t - T0) / PAS, n = Math.floor(u), k = u - n; return t < T0 || n >= N ? 40 : -48 + 96 * (n % 2 ? 1 - k : k); };
    // pompe airless sur son chariot, avec seau
    piece(gp, 4, 206, 66, 84, capsule("M14 280V224Q14 214 25 214H34", "#2b2f37", 4) + R(19, 232, 30, 30, "#1d4f91", 'rx="7"') + R(19, 232, 30, 30, U("gxShade"), 'rx="7"') + R(27, 218, 12, 15, U("gxSteel"), 'rx="3"') +
      '<circle cx="34" cy="247" r="8" fill="#eef1f6"/>' + P("M34 247l4-4", "#d92b27", 1.6) + capsule("M42 262V284", "#8b95a8", 5) + R(49, 258, 18, 27, U("gxSteel"), 'rx="3"') + R(49, 267, 18, 11, "#f0358f") + '<circle cx="18" cy="281" r="7" fill="#15171b"/><circle cx="18" cy="281" r="2.5" fill="#c5ccd6"/>',
      function (t) { return { transform: move(0, t > T0 && t < FIN ? .7 * Math.sin(t * 63) : 0) }; });
    var PX = 90, EPX = PX + 1, EPY = 197;
    piece(gp, 40, 240, 90, 50, capsule("M44 260C56 296 70 270 " + PX + " 283", "#23262e", 2.6), function (t) { return { transform: "scale(" + ((46 + suit(t)) / 46).toFixed(3) + ",1)" }; }, "4% 50%");
    ouvrier(gp, PX, { suit: true, masque: true, bras: false }, function (t) { return { x: suit(t), marche: t > T0 && t < FIN && ((t - T0) / PAS) % 1 > .8 }; });
    var bras = function (t) { return { transform: move(suit(t), 0) + " rotate(" + ang(t).toFixed(1) + "deg)" }; };
    piece(gp, EPX - 60, EPY - 60, 120, 120, capsule("M" + EPX + " " + EPY + "L" + (EPX + 13) + " " + (EPY + 9) + "L" + (EPX + 27) + " " + (EPY + 1), "#e4e8f0", 9) + '<circle cx="' + (EPX + 29) + '" cy="' + EPY + '" r="4.5" fill="#1d4f91"/>' +
      R(EPX + 27, EPY - 7, 17, 7, "#2b2f37", 'rx="2"') + capsule("M" + (EPX + 31) + " " + EPY + "l-3 11", "#2b2f37", 4) + R(EPX + 44, EPY - 8, 5, 9, "#f4c020", 'rx="1"'), bras);
    piece(gp, EPX - 90, EPY - 90, 180, 180, '<path d="M' + (EPX + 49) + " " + (EPY - 4) + "L" + (EPX + 78) + " " + (EPY - 24) + "Q" + (EPX + 86) + " " + (EPY - 4) + " " + (EPX + 78) + " " + (EPY + 17) + 'Z" fill="' + U("gxFan") + '"/>' +
      [[62, -15], [70, -8], [76, 2], [66, 8], [73, -19], [80, 11], [57, -1], [83, -9]].map(function (q) { return '<circle cx="' + (EPX + q[0]) + '" cy="' + (EPY + q[1]) + '" r="1.7" fill="#ff5ca8"/>'; }).join(""),
      function (t) { var f = bras(t); f.opacity = t > T0 && t < FIN ? .8 + .2 * Math.sin(t * 51) : 0; return f; });
    bandeau(gp, "PEINTURE AIRLESS EN COURS", .2, FIN, "#f0358f");
    bandeau(gp, "CONTENEUR PEINT EN ROSE", FIN + .1, 0, "#0f9a68");

    // ===== cartes fixes : accidents du travail en France, 2025 (Assurance Maladie, régime général) =====
    var CARTE = 9;
    [["551 225", "accidents du travail avec arrêt", "ou incapacité permanente", "#1d4f91"],
      ["783", "salariés décédés après", "un accident du travail", "#c2303a"],
      ["51 %", "des accidents viennent de la", "manutention manuelle", "#e06a00"],
      ["14 %", "des accidents sont des", "chutes de plain-pied", "#0f7f9a"],
      ["11 %", "des accidents sont des", "chutes de hauteur", "#6b3fb5"],
      ["8 %", "des accidents sont liés à", "l’outillage à main", "#0f7a52"]].forEach(function (v, n) {
      var g = group(scene);
      an(g, function () { return { opacity: mode === CARTE + n ? 1 : 0 }; });
      layer(g, 40, 130, 320, 150, R(44, 134, 312, 142, "#f4f6fb", 'rx="18" stroke="#c5ccd9"') +
        T(200, 162, 11, "ACCIDENTS DU TRAVAIL · 2025", 'text-anchor="middle" style="fill:#5b6478"') +
        T(200, 208, 42, v[0], 'text-anchor="middle" style="fill:' + v[3] + '"') +
        T(200, 231, 13, v[1], 'text-anchor="middle" style="fill:#1d2a44"') +
        T(200, 248, 13, v[2], 'text-anchor="middle" style="fill:#1d2a44"') +
        T(200, 267, 8, "Source : Assurance Maladie" + (n > 1 ? " · part des accidents à risque identifié" : ""), 'text-anchor="middle" style="fill:#5b6478"'));
    });

    // ===== conteneur mal posé : le chariot le croche et le repose =====
    var croche = layer(rig, 0, -CH, CW, CH, box("#2f7d6b"), -22 - CW, 285);
    an(croche, function (t, p) { return { transform: move(0, -p.s), opacity: mode === PUSH && t >= 4.4 && t < 9.4 ? 1 : 0 }; });

    var PASS = 0, DROP = 1, PUSH = 2, TRUCK = 3, WELD = 4, VISIT = 5, CUT = 6, TRESTLE = 7, PAINT = 8, SCENES = 15, OFF = 26;
    // première scène au hasard, mais jamais la découpe au chalumeau
    var mode = Math.floor(Math.random() * (SCENES - 1)), anims = [], scale = 1, extra = 0, width = 0, height = 0;
    if (mode >= CUT) mode++;

    function layout() {
      width = scene.clientWidth; height = scene.clientHeight;
      scale = Math.min(width / 400, height / 300);
      var ox = (width - 400 * scale) / 2, oy = height - 300 * scale;
      extra = Math.max(0, ox / scale);
      rear.style.transformOrigin = ox + MID * scale + "px " + (oy + 278 * scale) + "px";
      if (decoupe) decoupe.cadrer(ox, oy, scale);
      layers.forEach(function (l) {
        l.el.style.left = ox + l.x * scale + "px";
        l.el.style.top = oy + l.y * scale + "px";
        l.el.style.width = l.w * scale + "px";
        l.el.style.height = l.h * scale + "px";
      });
    }
    function plan() {
      var right = 520 + extra, left = -180 - extra;
      // [seconde, x, hauteur du spreader]
      if (mode === DROP) return [[0, right, 12], [3, 230, 12], [4.4, 230, 150], [5.8, 120, 150], [6.6, 120, 140], [7.2, 120, 140],
        [7.9, 120, 149], [9.3, 230, 149], [10.4, 230, 12], [13, right, 12]];
      if (mode === PUSH) return [[0, right, 90], [3, 146, 90], [4, 146, 70], [4.8, 146, 70], [6, 146, 86],
        [7.6, 120, 86], [8.8, 120, 70], [9.4, 120, 70], [10.2, 120, 90], [13, right, 90]];
      // camion : [seconde, taille du chariot (éloignement), hauteur du spreader]
      if (mode === TRUCK) return [[0, .4, DECK + 22], [1.4, .4, DECK + 22], [4.2, 1, DECK + 22], [4.5, 1, DECK + 22], [5.3, 1, DECK],
        [5.8, 1, DECK], [6.3, 1, DECK + 14], [8.6, .4, DECK + 14], [15, .4, DECK + 14]];
      if (mode === WELD) return [[0, 0, 0], [11, 0, 0]];
      if (mode >= CARTE) return [[0, 0, 0], [8, 0, 0]]; // carte fixe : 8 secondes
      if (mode >= PAINT) return [[0, 0, 0], [13, 0, 0]];
      // visite : [seconde, décalage du groupe]
      if (mode === VISIT) return [[0, 420 + extra, 0], [5, 0, 0], [11.5, 0, 0], [16.5, -420 - extra, 0]];
      if (mode === CUT) return [[0, 0, 0], [15, 0, 0]];
      if (mode === TRESTLE) return [[0, right, 70], [3.5, 185, 70], [4.5, 150, 70], [5.3, 150, 70], [7.8, 150, 34], [8.4, 150, 34],
        [9.2, 150, 50], [10.4, 150, 50], [13.5, right, 50]];
      return [[0, right, 14], [8.5, left, 14], [9, left, 14]];
    }
    function move(x, y) { return "translate3d(" + (x * scale).toFixed(2) + "px," + (y * scale).toFixed(2) + "px,0)"; }

    // position du camion : il recule jusqu'à sa place, attend son chargement, puis s'en va
    function truckAt(t) {
      var away = -300 - extra;
      return state([[0, away, 0], [2.6, 0, 0], [10, 0, 0], [14, away, 0], [15, away, 0]], t, 0).x;
    }

    // état de toutes les pièces à l'instant t
    function state(keys, t, off) {
      for (var j = 1; j < keys.length - 1 && keys[j][0] < t; j++);
      var a = keys[j - 1], z = keys[j], u = Math.max(0, Math.min(1, (t - a[0]) / (z[0] - a[0])));
      u = u * u * u * (u * (u * 6 - 15) + 10); // départs et arrêts sans à-coup
      return { x: a[1] + (z[1] - a[1]) * u, s: a[2] + (z[2] - a[2]) * u, off: off };
    }

    // étincelles : les deux soudeurs travaillent chacun leur tour, avec une courte pause
    function spark(t, who) {
      var on = (t + who * 2.2) % 4.4 < 3;
      var v = Math.abs(Math.sin(t * 37 + who * 5) * Math.sin(t * 23));
      return { opacity: on ? .35 + .65 * v : 0, transform: "scale(" + (.7 + .45 * v).toFixed(3) + ")" };
    }

    // marche : petit rebond tant que le groupe avance
    function step(t, x, phase) {
      var walking = mode === VISIT && (t < 5 || t > 11.5);
      return { transform: move(mode === VISIT ? x : 0, walking ? -2.5 * Math.abs(Math.sin(t * 7 + phase * 1.6)) : 0) };
    }

    // calcule toute la scène à l'avance (30 points par seconde), puis la confie au navigateur
    function play() {
      var cutOn = mode === CUT;
      if (decoupe) decoupe.stop();
      if (cutOn && !decoupe) { decoupe = creerDecoupe(); layout(); }
      cutting.style.display = cutOn ? "" : "none";
      scene.style.visibility = "";
      var keys = plan(), end = keys[keys.length - 1][0], steps = Math.ceil(end * 30);
      var off = mode === PUSH ? OFF : 0;
      var tracks = (cutOn ? decoupe.els : []).concat([trestle, onT, sign, rig, load, sp, wheels[0], wheels[1], top, placed, hit, stack, truckG, cargo, arm, rear, rLoad, rSpread, weld, sparks[0], sparks[1], visit, guide, gArm].concat(walkers, tWheels, extra2.map(function (e) { return e.el; }))).map(function (e) { return { el: e, frames: [] }; });
      for (var n = 0; n <= steps; n++) {
        var t = end * n / steps, pushing = false;
        var p = state(keys, t, off);
        if (mode === PUSH) off = t < 4.4 ? OFF : 0;
        var dropped = mode === DROP && t >= 7.1;
        var loaded = mode === TRUCK && t >= 5.3;
        var set = mode === TRESTLE && t >= 7.8;
        var wave = t < 4.5 ? -35 + 30 * Math.sin(t * 7) : t < 7.8 ? 30 + 18 * Math.sin(t * 5) : -40;
        var fade = Math.max(0, Math.min(1, t / .6, (end - t) / .6));
        var far = mode === TRUCK ? 1 - p.x : 0;
        var tx = mode === TRUCK ? truckAt(t) : 0;
        // la remorque s'affaisse un instant quand le conteneur se pose
        var dip = loaded && t < 5.75 ? 2.5 * Math.sin(Math.PI * (t - 5.3) / .45) : 0;
        var thanks = mode === TRUCK && t >= 8.4 && t < 11.4;
        var pop = thanks ? Math.min(1, (t - 8.4) / .25, (11.4 - t) / .25) : 0;
        var tTurn = "rotate(" + (tx * 180 / Math.PI / 17).toFixed(2) + "deg)";
        var turn = "rotate(" + (p.x * 180 / Math.PI / 25).toFixed(2) + "deg)";
        var f = (cutOn ? decoupe.f(t, fade) : []).concat([
          { opacity: mode === TRESTLE ? fade : 0 },
          { opacity: set ? 1 : 0 },
          { transform: "rotate(" + wave.toFixed(2) + "deg)" },
          { transform: move(p.x, 0), opacity: mode === TRUCK || mode === WELD || mode === VISIT || mode === CUT || mode >= PAINT ? 0 : 1 },
          { transform: move(0, -p.s), opacity: mode === PUSH || dropped || loaded || set ? 0 : 1 },
          { transform: move(0, -p.s) },
          { transform: turn },
          { transform: turn },
          { transform: move(off, 0), opacity: mode === PUSH && t >= 4.4 && t < 9.4 ? 0 : 1 },
          { opacity: dropped ? 1 : 0 },
          { transform: move(off, 0), opacity: pushing ? 1 : 0 },
          // pas de pile quand le chariot traverse ; fondu au changement de scène
          { opacity: mode === DROP || mode === PUSH ? fade : 0 },
          { transform: move(tx, dip), opacity: mode === TRUCK ? 1 : 0 },
          { opacity: loaded ? 1 : 0 },
          { transform: "rotate(" + (thanks ? 20 * Math.sin((t - 8.4) * 9) : 0).toFixed(2) + "deg)", opacity: pop },
          // plus le chariot est loin, plus il est petit et haut sur l'écran
          { transform: move(70 * far, -55 * far) + " scale(" + (mode === TRUCK ? p.x : 1).toFixed(3) + ")",
            opacity: mode === TRUCK ? Math.max(0, Math.min(1, (t - 1.4) / .5, (8.6 - t) / .6)) : 0 },
          { transform: move(0, -p.s), opacity: loaded ? 0 : 1 },
          { transform: move(0, -p.s) },
          { opacity: mode === WELD ? fade : 0 },
          spark(t, 0), spark(t, 1),
          { opacity: mode === VISIT ? fade : 0 },
          step(t, p.x, 0), { transform: step(t, p.x, 0).transform + " rotate(" + (mode === VISIT && t > 5 && t < 11.5 ? 14 * Math.sin(t * 4) : 0).toFixed(2) + "deg)" },
          step(t, p.x, 1), step(t, p.x, 2), step(t, p.x, 3), step(t, p.x, 4),
          { transform: tTurn }, { transform: tTurn }, { transform: tTurn }, { transform: tTurn }
        ]);
        extra2.forEach(function (e) { f.push(e.f(t, p, fade)); });
        for (var j = 0; j < f.length; j++) tracks[j].frames.push(f[j]);
      }
      var old = anims;
      anims = [];
      tracks.forEach(function (tr, n) {
        var el = tr.el, a = tr.frames[0];
        var fixe = n > 0 && tr.frames.every(function (b) { return b.transform === a.transform && b.opacity === a.opacity; });
        el.style.display = fixe && a.opacity === 0 ? "none" : "";
        el.style.transform = fixe && a.transform || "";
        el.style.opacity = fixe && a.opacity !== undefined ? a.opacity : "";
        if (!fixe) anims.push(el.animate(tr.frames, { duration: end * 1000, fill: "both" }));
      });
      old.forEach(function (a) { a.cancel(); });
      if (cutOn) decoupe.jouer(scene.parentNode, function () { return anims[0]; });
      anims[0].onfinish = function () {
        if (!scene.isConnected) { if (decoupe) decoupe.stop(); document.documentElement.classList.remove("gx-truck"); return; }
        mode = (mode + 1 + Math.floor(Math.random() * (SCENES - 1))) % SCENES; // au hasard, jamais deux fois de suite
        layout(); // remesure avant chaque nouvelle scène
        play();
      };
    }

    // dès que le doigt touche « Se connecter » : tout s'arrête pour laisser le téléphone se connecter
    var halted = false, resume = null;
    function halt() {
      halted = true;
      if (decoupe) decoupe.stop();
      anims.forEach(function (a) { a.cancel(); });
      anims = [];
      scene.style.display = "none";
      document.documentElement.classList.add("gx-halt");
      clearTimeout(resume);
      resume = setTimeout(restart, 8000); // la page n'a pas changé (code refusé…) : les animations reviennent
    }
    function restart() {
      clearTimeout(resume);
      if (!halted || !scene.isConnected) return;
      halted = false;
      if (mode === CUT) mode = TRESTLE; // à la reprise non plus, on ne commence pas par le chalumeau
      scene.style.display = "";
      document.documentElement.classList.remove("gx-halt");
      layout();
      if (calm || !scene.animate) still(); else play();
    }
    scene.halt = halt;
    window.addEventListener("pageshow", function (e) { if (e.persisted) restart(); }); // retour arrière

    function still() { // « réduire les animations » activé sur le téléphone
      rig.style.transform = move(200, 0);
      load.style.transform = sp.style.transform = move(0, -12);
      stack.style.opacity = placed.style.opacity = hit.style.opacity = truckG.style.opacity = rear.style.opacity = weld.style.opacity = visit.style.opacity = cutting.style.opacity = trestle.style.opacity = 0;
      extra2.forEach(function (e) { e.el.style.opacity = 0; });
    }
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion:reduce)").matches;
    function start() {
      if (halted) return;
      if (!scene.isConnected || !scene.clientWidth) { requestAnimationFrame(start); return; }
      document.documentElement.classList.add("gx-truck");
      layout();
      if (calm || !scene.animate) still(); else play();
      fit();
    }
    // recentrage : la scène suit la partie réellement visible de l'écran (zoom, clavier, rotation)
    function fit() {
      if (halted || !scene.isConnected) return;
      var vv = window.visualViewport;
      if (vv) {
        scene.style.left = vv.offsetLeft + "px";
        scene.style.width = vv.width + "px";
        scene.style.right = "auto";
      }
      if (!width || !scene.clientWidth || (scene.clientWidth === width && scene.clientHeight === height)) return;
      layout();
      if (calm || !scene.animate) still(); else play();
    }
    window.addEventListener("resize", fit);
    window.addEventListener("orientationchange", function () { setTimeout(fit, 350); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", fit);
      window.visualViewport.addEventListener("scroll", fit);
    }
    // la taille peut aussi changer sans aucun « resize » (page encore en train de se mettre en place)
    if (window.ResizeObserver) new ResizeObserver(fit).observe(scene);
    // la scène n'est créée qu'après l'attente (voir login) : elle démarre tout de suite
    scene.style.visibility = "hidden";
    requestAnimationFrame(start);
    return scene;
  }
  var st3 = document.createElement("style");
  st3.textContent = [
    "html.gm .gx3{position:fixed;left:0;right:0;bottom:env(safe-area-inset-bottom,0px);height:min(48vh,320px);z-index:-1;overflow:hidden;pointer-events:none}",
    "html.gm .gx3 svg{position:absolute;left:0;top:0;display:block;width:100%;height:100%;overflow:visible}",
    "html.gm .gx3-layer{position:absolute;max-width:none!important;will-change:transform,opacity}",
    "html.gm .gx3-group{position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform,opacity}",
    // le fond flouté est figé sur l'écran de connexion : toute la puissance va au chariot
    "html.gm.gx-truck .gx-bg i{animation-play-state:paused}",
    "html.gm .gx3 .gx3-back{filter:blur(2.5px);opacity:.5}",
    "html.gm.gx-halt .gx-bg i{display:none}",
    "html.gm.gx-halt .gx-login *{animation:none!important;transition:none!important}",
    "html.gm .gx3-beacon{animation:gx3-blink .9s steps(2,jump-none) infinite}",
    "@keyframes gx3-blink{from{opacity:1}to{opacity:.25}}"
  ].join("\n");
  document.head.appendChild(st3);

  // ---------------------------------------------------------------- Connexion
  var CODE = "1257";
  var ATTENTE = 5000; // millisecondes d'attente avant que les animations se lancent
  var loginDone = false;
  function login() {
    if (loginDone || document.querySelector(".gm-bar")) return;
    if (!/veuillez vous identifier/i.test(document.body.textContent)) return;
    var usable = function (e) { return !e.closest(".popupdiv,[data-gm]") && shown(e); };
    var all = Array.prototype.slice.call(document.body.querySelectorAll("*")).filter(usable);
    var fields = all.filter(function (e) {
      return e.matches("select,textarea,input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=checkbox]):not([type=radio])");
    });
    var buttons = all.filter(function (e) {
      var label = clean(e.tagName === "INPUT" ? e.value : e.textContent);
      if (fields.indexOf(e) !== -1) return false;
      if (/^ok$/i.test(label) && !e.children.length) return true;
      if (e.matches("input[type=submit],input[type=image]")) return true;
      return e.matches("button,input[type=button],[onclick],#btclose,#btsave,#btyesno") && label && label.length < 30 && !e.querySelector("input,select");
    });
    // on garde l'élément le plus extérieur quand deux boutons sont imbriqués
    buttons = buttons.filter(function (b) { return !buttons.some(function (o) { return o !== b && o.contains(b); }); });
    if (!fields.length) return;
    loginDone = true;

    var errors = all.filter(function (e) {
      return !e.children.length && (e.matches(".texterror") || /incorrect|invalide|inconnu|erron/i.test(e.textContent)) && clean(e.textContent);
    }).map(function (e) { return clean(e.textContent); });

    var host = fields[0].form || document.body;
    var page = make("div", "gx-login");
    page.innerHTML = '<div class="gx-logo"><i><svg viewBox="0 0 24 24"><path d="M2 7h20v11H2zM6 10v5M10 10v5M14 10v5M18 10v5"/></svg></i></div>' +
      '<div class="gx-name">GoBy</div><p class="gx-hello">Identifie-toi pour accéder à tes chantiers</p>';
    var box = make("div", "gx-box");
    if (errors.length) box.appendChild(make("div", "gx-err", errors[0]));
    fields.forEach(function (f, i) {
      var name = f.type === "password" ? "Mot de passe" : f.tagName === "SELECT" ? "Réparateur" : (i ? "Code" : "Identifiant");
      var wrap = make("label", "gx-field");
      wrap.appendChild(make("span", "", name));
      f.classList.add("gx-input");
      wrap.appendChild(f);
      box.appendChild(wrap);
    });
    buttons.forEach(function (b) {
      b.classList.add("gx-go");
      if (/^ok$/i.test(clean(b.textContent))) b.textContent = "Se connecter";
      else if (b.tagName === "INPUT" && /^ok$/i.test(clean(b.value)) && b.type === "button") b.value = "Se connecter";
      box.appendChild(b);
    });
    page.appendChild(box);
    // Rien n'est dessiné ni animé à l'ouverture : la scène n'est construite qu'après
    // ATTENTE sans toucher l'écran ni le clavier. Le bouton reste ainsi immédiat.
    var scene = null, minuterie = null;
    function patienter(delai) {
      clearTimeout(minuterie);
      if (scene) return;
      minuterie = setTimeout(function () {
        if (!page.isConnected) return;
        if (document.hidden) { patienter(ATTENTE); return; }
        scene = truck();
        page.appendChild(scene);
      }, delai);
    }
    function attendre() { patienter(ATTENTE); }
    // « Se connecter » : la scène s'arrête ; si elle n'existe pas encore, on la repousse
    function liberer() { if (scene) scene.halt(); else patienter(ATTENTE + 8000); }
    document.addEventListener("pointerdown", attendre, true);
    document.addEventListener("keydown", attendre, true);
    window.addEventListener("pageshow", function (e) { if (e.persisted) attendre(); }); // retour arrière
    buttons.forEach(function (b) {
      b.addEventListener("pointerdown", liberer, true);
      b.addEventListener("click", liberer, true);
    });
    if (host.tagName === "FORM") host.addEventListener("submit", liberer); // touche « Entrée » du clavier
    host.appendChild(page);
    document.documentElement.classList.add("gx-conn");
    var version = page.appendChild(make("div", "", "Version 0.1 BETA"));
    version.style.cssText = "position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);z-index:5;text-align:center;font-size:12px;font-weight:700;color:#5b6478;pointer-events:none";
    attendre();

    // code pré-rempli (il reste à toucher « Se connecter »)
    var touche = false; // on ne remplace jamais ce que tu tapes toi-même
    fields[0].addEventListener("keydown", function (e) { if (e.isTrusted) touche = true; });
    var fill = function () {
      var f = fields[0];
      if (f.tagName === "SELECT" || touche || f.value === CODE) return;
      f.value = CODE;
      f.dispatchEvent(new Event("input", { bubbles: true }));
      f.dispatchEvent(new Event("change", { bubbles: true }));
    };
    fill();
    setTimeout(fill, 600); // au cas où le site vide le champ après son chargement
    setTimeout(fill, 1500); // et après le remplissage automatique de Safari

    // masque tout le reste de l'ancienne page, sans toucher aux fenêtres ni aux claviers cachés
    for (var node = page; node && node !== document.body; node = node.parentNode) {
      Array.prototype.forEach.call(node.parentNode.children, function (s) {
        if (s === node || s.matches("script,style,[data-gm],.popupdiv,input[type=hidden],iframe") || !shown(s)) return;
        if (getComputedStyle(s).position === "fixed") return;
        s.classList.add("gx-off");
      });
      if (node.parentNode !== document.body) node.parentNode.classList.add("gx-flat");
    }
  }

  // ---------------------------------------------------------------- Liste des réparations
  var LABEL = /^(Opération|Quantité|Localisation|Dimension|Matière|Note complémentaire)\s*:\s*(.*)$/i;

  // texte de l'ancienne liste, ligne par ligne, avec l'élément d'origine
  function lines(block) {
    var out = [], text = "", from = null;
    function flush() { if (clean(text)) out.push({ t: clean(text), el: from }); text = ""; }
    (function walk(n) {
      if (n.nodeType === 3) { if (!text) from = n.parentNode; text += n.nodeValue; return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|SELECT|TEXTAREA|BUTTON)$/.test(n.tagName)) return;
      if (n !== block && getComputedStyle(n).display === "none") return;
      // les lignes "photos" et les boutons ne font pas partie du texte des réparations
      if (n !== block && n.matches("tr,[onclick],a[href]") && !/Opération/i.test(n.textContent) && !/^\s*\d{1,3}\s*$/.test(n.textContent) &&
          (n.matches("[onclick],a[href]") || /photos/i.test(n.textContent))) return;
      var brk = /^(BR|TR|TD|TH|DIV|P|LI|TABLE|TBODY|H\d)$/.test(n.tagName);
      if (brk) flush();
      Array.prototype.forEach.call(n.childNodes, walk);
      if (brk) flush();
    })(block);
    flush();
    return out;
  }

  function parse(list) {
    var reps = [], cur = null, wait = [], vals = [];
    function assign() {
      if (!cur || !wait.length) { vals = []; return; }
      vals.forEach(function (v) {
        var key = null;
        if (wait.indexOf("quantité") !== -1 && /^\d+([.,]\d+)?$/.test(v)) key = "quantité";
        else if (wait.indexOf("dimension") !== -1 && /^\d+\s*[x×*]\s*\d+/i.test(v)) key = "dimension";
        else if (wait.indexOf("opération") !== -1 && /^\[/.test(v)) key = "opération";
        else if (wait.indexOf("localisation") !== -1 && / - /.test(v)) key = "localisation";
        else if (wait.indexOf("matière") !== -1) key = "matière";
        else key = wait[wait.length - 1];
        cur.v[key] = cur.v[key] ? cur.v[key] + " " + v : v;
      });
      vals = [];
    }
    for (var i = 0; i < list.length; i++) {
      var t = list[i].t, m = LABEL.exec(t);
      if (/^\d{1,3}$/.test(t) && list[i + 1] && /^Opération\s*:/i.test(list[i + 1].t)) {
        assign(); wait = [];
        cur = { num: t, el: list[i].el, v: {} };
        reps.push(cur);
      } else if (m && cur) {
        if (vals.length) { assign(); wait = []; }
        var k = m[1].toLowerCase();
        wait.push(k);
        if (m[2]) cur.v[k] = m[2];
      } else if (cur) vals.push(t);
    }
    assign();
    return reps;
  }

  // MAJUSCULES -> écriture normale, plus facile à lire
  function soft(s) { s = clean(s).toLowerCase(); return (s.charAt(0).toUpperCase() + s.slice(1)).replace("/ n", "/ N"); }

  function row(c, name, value, code) {
    if (!value) return;
    var l = make("div", "gx-row");
    l.appendChild(make("small", "", name));
    l.appendChild(make("span", "", value));
    if (code) l.appendChild(make("i", "", code));
    c.appendChild(l);
  }

  // carte repliée : lieu, travail, dégât. La flèche déplie le détail.
  function card(r) {
    var c = make("div", "gx-card"), main = make("div", "gx-main"), side = make("div", "gx-side"), more = make("div", "gx-more");
    var loc = (r.v["localisation"] || "").split(" - ");
    if (loc.length > 1 && loc[0].length <= 2) loc.shift();
    var parts = (r.v["opération"] || "").split(";").map(clean).filter(Boolean).map(function (part) {
      var m = /^\[\s*([^\]]+?)\s*\]\s*-?\s*(.*)$/.exec(part);
      return { code: m ? m[1] : "", text: soft(m ? m[2] : part) };
    });
    var full = parts.length === 3;
    var job = full ? parts[2].text + " · " + parts[0].text : parts.map(function (p) { return p.text; }).join(" · ");
    var taille = r.v["dimension"] === "0x0" ? "" : r.v["dimension"];
    var sub = [full ? parts[1].text : "", taille].filter(Boolean).join(" · ");

    var titre = main.appendChild(make("div", "gx-title", soft(loc[0]) || "Réparation " + r.num));
    var lieu = loc.slice(1).map(soft).filter(Boolean).join(", "); // le détail du lieu, à la suite
    if (lieu) titre.appendChild(make("span", "gx-lieu", " · " + lieu));
    if (job) main.appendChild(make("div", "gx-job", job));
    if (sub) main.appendChild(make("div", "gx-sub", sub));

    if (r.v["quantité"]) side.appendChild(make("div", "gx-qty", "×" + r.v["quantité"]));
    var toggle = side.appendChild(make("span", "gx-toggle"));
    toggle.setAttribute("role", "button");
    toggle.setAttribute("aria-label", "Détails");
    toggle.setAttribute("aria-expanded", "false");
    // la flèche déplie sans sélectionner la réparation
    toggle.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggle.setAttribute("aria-expanded", c.classList.toggle("gx-open"));
    });

    row(more, "Lieu", loc.map(soft).filter(Boolean).join(", "));
    parts.forEach(function (p, i) {
      row(more, full ? ["Pièce", "Dégât", "Travail"][i] : (i ? "" : "Travail") || " ", p.text, p.code);
    });
    row(more, "Matière", soft(r.v["matière"] || ""));
    row(more, "Taille", taille);

    c.appendChild(make("div", "gx-num", r.num));
    c.appendChild(main);
    c.appendChild(side);
    if (r.v["note complémentaire"]) c.appendChild(make("div", "gx-note", "Note : " + r.v["note complémentaire"]));
    c.appendChild(more);
    return c;
  }

  // bloc qui contient TOUTE une réparation (et elle seule)
  function count(n) { return (n.textContent.normalize("NFC").match(/Opération\s*:/gi) || []).length; }
  function startsNext(n) { return count(n) > 0 || /^\s*\d{1,3}\s*$/.test(n.textContent) || /ORDRE DE R[EÉ]PARATION|DEVIS\s*:/i.test(n.textContent) || MO.test(n.textContent); }

  function rowOf(mark) {
    // GoBy range chaque ordre dans #devis_order_item ; sinon on prend le plus grand bloc à une seule opération
    var n = mark.closest("#devis_order_item");
    if (!n || count(n) !== 1) {
      n = mark;
      while (n.parentNode && !/^(BODY|FORM|TABLE|TBODY)$/.test(n.parentNode.tagName) && count(n.parentNode) === 1) n = n.parentNode;
    }
    // suite de la réparation écrite dans les lignes voisines
    var extra = [], text = lines(n);
    for (var x = n.nextElementSibling; x && !startsNext(x) && !x.matches("#devis_order_item,script,style,[data-gm],.popupdiv") &&
         !x.matches(CTRL) && !x.querySelector(CTRL); x = x.nextElementSibling) {
      extra.push(x);
      text = text.concat(lines(x));
    }
    var data = parse(text);
    return data.length === 1 ? { el: n, extra: extra, data: data[0] } : null;
  }

  // masque tout l'ancien texte, en gardant cases à cocher, boutons et liens photos
  function hideOld(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 3) {
        if (!child.nodeValue.trim() || /^(TABLE|TBODY|TR)$/.test(node.tagName)) return;
        var span = make("span", "gx-off");
        node.insertBefore(span, child);
        span.appendChild(child);
        return;
      }
      if (child.nodeType !== 1 || child.matches("script,style," + CTRL)) return;
      if (child.matches("[onclick]") && /photo/i.test(child.textContent + child.getAttribute("onclick"))) return;
      if (child.querySelector(CTRL + ",[onclick*=photo i]")) hideOld(child);
      else child.classList.add("gx-off");
    });
  }

  // l'ordre est-il sélectionné ? (case cochée, ou apparence de la ligne modifiée par GoBy)
  function watch(row) {
    var first = row.getAttribute("class") + "|" + row.getAttribute("style");
    function update() {
      var box = row.querySelector("input[type=checkbox],input[type=radio]");
      var on = !!(box && box.checked) || (row.getAttribute("class") + "|" + row.getAttribute("style")).replace(/ ?gx-sel/, "") !== first;
      if (row.classList.contains("gx-sel") !== on) row.classList.toggle("gx-sel", on);
    }
    first = first.replace(/ ?gx-sel/, "");
    new MutationObserver(update).observe(row, { attributes: true, attributeFilter: ["class", "style"] });
    row.addEventListener("change", update);
    document.addEventListener("click", function () { setTimeout(update, 80); }, true);
    update();
  }

  function repairs() {
    var marks = Array.prototype.filter.call(document.body.querySelectorAll("*"), function (e) {
      if (e.closest("[data-gm],.gx-rep,script,style,.popupdiv")) return false;
      return Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && /^\s*Opération\s*:/i.test(n.nodeValue.normalize("NFC")); }) && shown(e);
    });
    marks.forEach(function (mark) {
      if (mark.closest(".gx-rep")) return;
      var found = rowOf(mark);
      // en cas de doute, la ligne garde son affichage d'origine
      if (!found) return;
      var row = found.el;
      row.classList.add("gx-rep");
      document.documentElement.classList.add("gx-neu");
      // le tout est lu AVANT d'être masqué ; les cases et boutons restent visibles
      var tap = Array.prototype.filter.call(row.querySelectorAll("[onclick]"), function (e) {
        return !/photo/i.test(e.textContent + e.getAttribute("onclick"));
      })[0];
      hideOld(row);
      found.extra.forEach(function (e) { e.classList.add("gx-off"); });
      var holder = make(/^(TR|TABLE|TBODY)$/.test(row.tagName) ? "td" : "div", "gx-cardcell");
      holder.appendChild(card(found.data));
      // si GoBy attend le toucher sur une case précise de la ligne, on le lui transmet
      if (tap) holder.addEventListener("click", function (e) { e.stopPropagation(); tap.click(); });
      if (/^(TABLE|TBODY)$/.test(row.tagName)) row.appendChild(make("tr", "")).appendChild(holder);
      else row.appendChild(holder);
      for (var p = row.parentNode; p && p !== document.body && p.tagName !== "FORM"; p = p.parentNode) p.classList.add("gx-flat");
      watch(row);
    });
  }

  // ---------------------------------------------------------------- En-tête de l'ordre : petites lignes empilées
  var INFO = /^(DEVIS|CONTR[OÔ]LE|RESTITUANT|ARTISAN|TYPE|NATURE)\s*:\s*(.*)$/i;
  var TITLE = /ORDRE DE R[EÉ]PARATION/i;

  function headers() {
    var marks = Array.prototype.filter.call(document.body.querySelectorAll("*"), function (e) {
      if (e.closest("[data-gm]:not(table),.gx-off,script,style,.popupdiv")) return false;
      return Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && /^\s*DEVIS\s*:/i.test(n.nodeValue); }) && shown(e);
    });
    marks.forEach(function (mark) {
      if (mark.closest(".gx-info,.gx-off")) return;
      var n = mark;
      while (n && !(/NATURE\s*:/i.test(n.textContent) && /ARTISAN\s*:/i.test(n.textContent))) n = n.parentElement;
      if (!n || /^(BODY|FORM|HTML)$/.test(n.tagName) || count(n)) return;
      while (!TITLE.test(n.textContent) && !/^(BODY|FORM)$/.test(n.parentElement.tagName) && !count(n.parentElement)) n = n.parentElement;

      var title = "", items = [], wait = [];
      lines(n).forEach(function (l) {
        var m = INFO.exec(l.t);
        if (TITLE.test(l.t)) title = l.t;
        else if (m) {
          var item = { k: soft(m[1]), v: m[2] };
          items.push(item);
          if (!m[2]) wait.push(item);
        } else if (wait.length) wait.shift().v = l.t;
        else items.push({ k: "", v: l.t });
      });
      // 3 lignes : type d'ordre + conteneur, puis devis / contrôle / restituant, puis artisan / type / nature
      var box = make("div", "gx-info");
      var rows = [0, 1, 2].map(function () { return box.appendChild(make("div", "")); });
      if (title) rows[0].appendChild(make("b", "", title.replace(/\s*-?\s*ORDRE DE R[EÉ]PARATION/i, "")));
      items.forEach(function (i) {
        var line = rows[!i.k ? 0 : /^(devis|contr|restit)/i.test(i.k) ? 1 : 2];
        var part = line.appendChild(make("span", ""));
        if (i.k) part.appendChild(make("small", "", i.k + " "));
        part.appendChild(make("span", "", i.v));
      });
      n.classList.add("gx-head-old");
      hideOld(n);
      if (/^(TABLE|TBODY)$/.test(n.tagName)) n.appendChild(make("tr", "")).appendChild(make("td", "")).appendChild(box);
      else if (n.tagName === "TR") n.appendChild(make("td", "")).appendChild(box);
      else n.appendChild(box);
    });
  }

  // ---------------------------------------------------------------- Total MO : bandeau centré
  var MO = /(total\s*(?:(?:des?\s+)?unit[ée]s?\s+)?(?:de\s+(?:la\s+)?)?(?:m\.?\s?o\.?(?![a-z])|main[\s-]*d['’]?\s*(?:oe|œ)uvre)|(?:\bm\.?o\.?|main[\s-]*d['’]?\s*(?:oe|œ)uvre)\s*totale?)/i;
  var totals = []; // un bandeau par ordre de réparation
  var mo = document.createElement("style");
  mo.textContent = [
    "html.gm .gx-has-mo:not(#_):not(#__){display:block!important;height:66px!important;min-height:66px!important;padding-top:0!important;padding-bottom:20px!important;line-height:1.2!important}",
    "html.gm .gx-mo{position:relative;z-index:2;pointer-events:none;height:0;overflow:visible;text-align:center;font-size:13px;font-weight:700;line-height:18px;font-variant-numeric:tabular-nums}",
    "html.gm .gx-mo b{display:inline-block;margin-left:5px;padding:0 9px;border-radius:9px;background:rgba(255,255,255,.95);color:#0b7a52;font-size:14px;font-weight:800}"
  ].join("\n");
  document.head.appendChild(mo);

  // le montant écrit après le libellé, ou contenu dans un champ voisin
  function moValue(n) {
    var field = n.matches("input") ? n : n.querySelector("input:not([type=button]):not([type=submit]):not([type=checkbox])");
    if (field && /\d/.test(field.value)) return clean(field.value);
    var t = clean(n.textContent), m = MO.exec(t);
    if (!m) return "";
    var v = /^\D{0,15}?(\d+(?:[.,]\d+)?(?:\s*(?:heures?|h\s?\d{0,2}|€))?)/i.exec(t.slice(m.index + m[0].length));
    return v ? v[1] : "";
  }

  function total() {
    if (!document.documentElement.classList.contains("gx-neu")) return;
    Array.prototype.forEach.call(document.body.querySelectorAll("*"), function (e) {
      if (e.closest("[data-gm]:not(table):not(.gx-off),script,style,.popupdiv")) return;
      if (!Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && MO.test(n.nodeValue.normalize("NFC")); })) return;
      if (totals.some(function (t) { return t.src === e || t.src.contains(e); })) return;
      // on remonte jusqu'au bloc qui contient aussi le montant
      for (var n = e, i = 0; n && i < 4 && !/^(BODY|FORM|TABLE|TBODY)$/.test(n.tagName) && !count(n); n = n.parentElement, i++) {
        if (moValue(n)) { totals.push({ src: n, box: null }); break; }
      }
    });
    totals = totals.filter(function (t) {
      if (t.src.isConnected) return true;
      if (t.box) t.box.remove();
      return false;
    });
    var buttons = Array.prototype.filter.call(document.body.querySelectorAll("input[type=button],input[type=submit],button,a,[onclick]"), function (e) {
      return !e.closest("[data-gm],.popupdiv") && shown(e) && /^valider tous/i.test(clean(e.value || e.textContent));
    });
    totals.forEach(function (t) {
      var value = moValue(t.src);
      if (!value) return;
      // le bouton « Valider tous » qui suit ce total
      var btn = buttons.filter(function (b) { return t.src.compareDocumentPosition(b) & 4; })[0] || null;
      if (!t.box || !t.box.isConnected || t.btn !== btn) {
        if (t.box) t.box.remove();
        t.btn = btn;
        t.box = make("div", "gx-mo");
        t.box.appendChild(make("span", "", "Total MO"));
        t.box.appendChild(make("b", ""));
        var after = btn || t.src.closest(".gx-rep") || (/^(TD|TH|TR)$/.test(t.src.tagName) ? t.src.closest("table") : t.src);
        after.parentNode.insertBefore(t.box, after.nextSibling);
        if (btn) {
          // posé sur le bas du bouton ; le texte du bouton n'est pas modifié
          btn.classList.add("gx-has-mo");
          var st = getComputedStyle(btn);
          t.box.style.top = -(parseFloat(st.marginBottom) + 26) + "px";
          t.box.style.color = st.color;
        } else {
          t.box.style.height = "auto";
          t.box.style.margin = "8px 0 12px";
        }
        if (!t.src.querySelector("button,a[href],[onclick]")) t.src.classList.add("gx-off");
      }
      if (t.box.lastChild.textContent !== value) t.box.lastChild.textContent = value;
    });
  }
  setInterval(total, 800);

  // ---- page des ordres de réparation : fond uni, blocs séparés, texte foncé et plus grand
  var clair = document.createElement("style");
  clair.textContent = (function () {
    var P = "html.gm.gx-neu:not(#_) ";
    function c(sel, body) { return sel.split(",").map(function (v) { return P + v; }).join(",") + "{" + body + "}"; }
    var bouton = "display:block;box-sizing:border-box;width:calc(100% - 24px)!important;margin-left:12px!important;margin-right:12px!important;border-radius:14px!important;text-align:center;font-weight:800!important";
    return [
      "html.gm.gx-neu:not(#_),html.gm.gx-neu:not(#_) body{background:#d5dbe6!important}",
      c(".gx-bg", "display:none!important"),
      // en-tête d'un ordre : bandeau foncé, c'est là que commence un nouveau bloc
      c(".gx-info", "margin:34px 12px 12px!important;padding:14px!important;border-radius:14px;background:#17233b!important;color:#fff!important;font-size:16px;line-height:1.7;text-align:left"),
      c(".gx-info *", "color:#fff!important"),
      c(".gx-info b", "font-size:19px"),
      c(".gx-info small", "color:#aebbd6!important;font-size:13px"),
      c(".gx-card", "margin-left:2px;margin-right:2px;background:#fff!important;border:2px solid #8d99b0!important;box-shadow:none!important"),
      c(".gx-title", "color:#0d1526!important;font-size:18px"),
      c(".gx-job", "color:#0d1526!important;font-size:16px"),
      c(".gx-sub,.gx-row small", "color:#414d66!important;font-size:14px"),
      c(".gx-has-mo", bouton + ";background:#0b7a4f!important;background-image:none!important;color:#fff!important"),
      c(".gx-photo", bouton + ";margin-top:12px!important;margin-bottom:8px!important;padding:16px 10px!important;background:#1259c3!important;background-image:none!important;border:0!important;color:#fff!important;font-size:17px!important"),
      c(".gx-photo *", "color:#fff!important")
    ].concat([
      // disposition : en-tête (numéro, lieu, quantité), puis travail et dégât, puis détail en tableau
      c(".gx-card", "display:grid!important;grid-template-columns:28px minmax(0,1fr) auto;column-gap:10px;row-gap:0;align-items:center;padding:12px!important;margin-bottom:4px;border-width:1px!important;border-radius:16px"),
      c(".gx-main,.gx-side", "display:contents"),
      c(".gx-num", "grid-column:1;grid-row:1;align-self:center;width:28px;height:28px;background:#17233b;color:#fff;box-shadow:none"),
      c(".gx-title", "grid-column:2;grid-row:1;min-width:0"),
      c(".gx-lieu", "color:#414d66!important"),
      c(".gx-qty", "grid-column:3;grid-row:1;background:#e3f4ec;box-shadow:none;font-size:14px;padding:3px 9px"),
      c(".gx-job", "grid-column:1/3;grid-row:2;margin-top:10px;padding-top:10px;border-top:1px solid #dde2ec"),
      c(".gx-sub", "grid-column:1/3;grid-row:3;margin-top:2px"),
      c(".gx-toggle", "grid-column:3;grid-row:2/span 2;align-self:stretch;justify-self:end;margin-top:10px;border-top:1px solid #dde2ec;width:100%;min-width:40px;height:auto;min-height:40px"),
      c(".gx-note", "grid-column:1/-1;margin-top:8px"),
      c(".gx-more", "grid-column:1/-1;margin-top:10px;padding:0 10px;border:0;border-radius:12px;background:#f0f3f8"),
      c(".gx-row", "display:grid;grid-template-columns:68px minmax(0,1fr) auto;column-gap:10px;padding:8px 0;border-bottom:1px solid #dde2ec"),
      c(".gx-row:last-child", "border-bottom:0"),
      c(".gx-row>small", "width:auto;font-size:13px"),
      c(".gx-row>span", "font-size:13.5px;color:#0d1526"),
      c(".gx-row>i", "align-self:center;padding:2px 6px;border-radius:6px;background:#fff"),
      // bandeau bleu : titre et conteneur aux deux bords, puis 3 colonnes égales
      c(".gx-info", "padding:14px 10px!important"),
      c(".gx-info>div", "display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:6px;margin:0!important;padding:10px 0 0!important;text-align:center;line-height:1.3"),
      c(".gx-info>div:first-child", "display:flex!important;flex-wrap:wrap;justify-content:space-between;align-items:center;column-gap:10px;padding:0 6px 12px!important;border-bottom:1px solid #3a4866"),
      c(".gx-info>div:not(:first-child)>span", "display:block;margin:0!important;min-width:0;overflow-wrap:anywhere;font-size:16px;font-weight:800"),
      c(".gx-info>div:not(:first-child) small", "display:block;margin:0!important;font-weight:600")
    ]).join("\n");
  })();
  document.head.appendChild(clair);
  function boutonsPhoto() {
    Array.prototype.forEach.call(document.body.querySelectorAll("input[type=button],input[type=submit],button,a,[onclick]"), function (e) {
      if (/^\s*prendre (des|les) photos/i.test(e.value || e.textContent)) e.classList.add("gx-photo");
    });
  }

  // titre et lieu sur une seule ligne : la taille du texte s'ajuste à la largeur
  function uneLigne() {
    Array.prototype.forEach.call(document.querySelectorAll(".gx-card .gx-title"), function (t) {
      var lieu = t.querySelector(".gx-lieu");
      if (!lieu || !t.clientWidth || t.dataset.large === String(t.clientWidth)) return;
      var taille = 17;
      function poser() {
        t.style.setProperty("font-size", taille + "px", "important");
        lieu.style.setProperty("font-size", Math.max(10, taille - 4) + "px", "important");
      }
      poser();
      while (t.scrollWidth > t.clientWidth && taille > 13) { taille -= 0.5; poser(); }
      t.dataset.large = String(t.clientWidth);
    });
  }
  setInterval(uneLigne, 300);

  var timer = null;
  function run() {
    timer = null;
    try { login(); if (!loginDone) { headers(); repairs(); total(); boutonsPhoto(); } }
    catch (e) { if (window.console) console.error("GoBy partie 3", e); }
  }
  setTimeout(run, 50);
  new MutationObserver(function () { if (!timer) timer = setTimeout(run, 350); })
    .observe(document.body, { childList: true, subtree: true });
})();

/* =====================================================================================
 *  PARTIE 4 : fond animé sur toutes les pages
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  // pas de fond animé sur la page photo : il ralentit le téléphone
  if (document.querySelector(".gp-root")) return;
  var st = document.createElement("style");
  st.textContent = [
    "html.gm{background:#e6ebf6!important}",
    "html.gm body:not(#_),html.gm body>form:not(#_),html.gm #div_page:not(#_){background:transparent!important}",
    ".gx-bg{position:fixed;left:0;top:0;right:0;bottom:0;z-index:-1;overflow:hidden;pointer-events:none;background:linear-gradient(160deg,#e9eefb,#dfe8f3 50%,#e2f1ee)}",
    ".gx-bg i{position:absolute;border-radius:50%;filter:blur(38px);opacity:.55;animation:gx-float 16s ease-in-out infinite alternate}",
    ".gx-bg i:nth-child(1){width:270px;height:270px;left:-80px;top:-50px;background:#5ee0b0}",
    ".gx-bg i:nth-child(2){width:240px;height:240px;right:-90px;top:18%;background:#7aa8ff;animation-duration:19s;animation-delay:-6s}",
    ".gx-bg i:nth-child(3){width:290px;height:290px;left:-100px;bottom:-70px;background:#a99bff;animation-duration:22s;animation-delay:-11s}",
    ".gx-bg i:nth-child(4){width:190px;height:190px;right:-30px;bottom:8%;background:#6fd3ee;animation-duration:14s;animation-delay:-3s}",
    "@keyframes gx-float{0%{transform:translate(0,0) scale(1)}50%{transform:translate(70px,50px) scale(1.18)}100%{transform:translate(-30px,110px) scale(.9)}}",
    "@media (prefers-reduced-motion:reduce){.gx-bg i{animation:none}}"
  ].join("\n");
  document.head.appendChild(st);

  var bg = document.createElement("div");
  bg.className = "gx-bg";
  bg.setAttribute("data-gm", "1");
  bg.innerHTML = "<i></i><i></i><i></i><i></i>";
  (document.querySelector(".gp-root") || document.body).appendChild(bg);
})();

/* =====================================================================================
 *  PARTIE 5 : conteneurs terminés / en cours, une bulle compacte par conteneur
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  var st = document.createElement("style");
  st.textContent = [
    "html.gm .gx-done:not(#_){display:flex!important;flex-wrap:wrap;align-items:center;gap:2px 10px;box-sizing:border-box;width:auto!important;height:auto!important;margin:0 10px 10px!important;padding:10px 13px!important;border:0!important;border-radius:15px!important;background:var(--bg)!important;box-shadow:4px 4px 10px var(--dark),-4px -4px 10px var(--light)!important;font-size:12px}",
    "html.gm .gx-done>td:not(#_){display:block;width:auto!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;font-size:12px!important;text-align:left!important}",
    "html.gm .gx-done>td:empty{display:none}",
    "html.gm .gx-done>.gx-cn:not(#_){flex:1 0 100%;font-size:16px!important;font-weight:800;letter-spacing:.4px}"
  ].join("\n");
  document.head.appendChild(st);

  var NUM = /\b[A-Z]{3}[UJZ]\s?\d{6}[\s-]?\d\b/;
  function apply() {
    var title = document.querySelector(".gm-title");
    if (!title || !/termin|cours/i.test(title.textContent)) return;
    Array.prototype.forEach.call(document.body.querySelectorAll("td,div,span,a,b,strong,li,p"), function (e) {
      if (e.children.length || !NUM.test(e.textContent) || e.closest("[data-gm]:not(table),.popupdiv,.gx-done")) return;
      var row = e.closest("tr,li,[onclick]") || e.parentNode;
      // une ligne qui regroupe plusieurs conteneurs : une bulle par case
      if ((row.textContent.match(new RegExp(NUM.source, "g")) || []).length > 1) row = e;
      if (row === document.body || row.tagName === "FORM") return;
      row.classList.add("gx-done");
      var cell = e;
      while (cell.parentNode !== row && cell !== row) cell = cell.parentNode;
      if (cell !== row) cell.classList.add("gx-cn");
    });
  }
  setTimeout(apply, 150);
  setTimeout(apply, 900);
})();

/* =====================================================================================
 *  PARTIE 6 : les 10 derniers conteneurs recherchés, affichés dans « En cours »
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  var KEY = "goby-derniers-conteneurs-3", GO = "goby-recherche-demandee";
  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function field(re) {
    return Array.prototype.filter.call(document.querySelectorAll("input:not([type=hidden]):not([type=button]):not([type=submit])"), function (i) {
      return re.test(i.id + " " + i.name + " " + (i.placeholder || "")) && i.getClientRects().length && !i.closest(".popupdiv");
    })[0];
  }
  var sigle = field(/sigle/i), numero = field(/num[ée]ro/i), seen = null;

  // ---- on retient uniquement le conteneur écrit en tête d'un ordre de réparation par GoBy
  var vu = "";
  function retenir() {
    var tete = document.querySelector(".gx-info > div:first-child");
    // morceau par morceau : « LAVAGE » et « ONEU » se touchent dans le texte complet
    var c = tete ? GobyPhotos.cle(Array.prototype.map.call(tete.children, function (e) { return e.textContent; }).join(" ").replace(/\s+/g, " ")) : "";
    if (!c || c === vu) return;
    vu = c;
    var item = { s: c.slice(0, 4), n: c.slice(4) };
    var list = read().filter(function (x) { return x.s !== item.s || x.n !== item.n; });
    list.unshift(item);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10))); } catch (e) {}
  }
  setInterval(retenir, 500);

  // ---- relance la recherche demandée depuis « En cours »
  var wanted = null;
  try { wanted = JSON.parse(sessionStorage.getItem(GO)); } catch (e) {}
  if (wanted && sigle && numero) {
    try { sessionStorage.removeItem(GO); } catch (e) {}
    setTimeout(function () {
      [[sigle, wanted.s], [numero, wanted.n]].forEach(function (p) {
        p[0].value = p[1];
        ["input", "keyup", "change"].forEach(function (t) { p[0].dispatchEvent(new Event(t, { bubbles: true })); });
      });
      var go = Array.prototype.filter.call(document.querySelectorAll("button,input[type=button],input[type=submit],a,[onclick]"), function (b) {
        return !b.closest("[data-gm],.popupdiv") && b.getClientRects().length &&
          /^(rechercher|chercher|valider|ok)$/i.test((b.value || b.textContent || "").trim());
      })[0];
      if (go) go.click();
    }, 400);
  }

  // ---- onglet En cours : la liste
  function show() {
    var title = document.querySelector(".gm-title"), top = document.querySelector(".gm-top");
    if (!title || !top || !/en cours/i.test(title.textContent) || document.querySelector(".gx-last")) return;
    var box = document.createElement("div");
    box.className = "gx-last";
    box.setAttribute("data-gm", "1");
    var h = box.appendChild(document.createElement("h3"));
    h.textContent = "Derniers recherchés";
    var list = read();
    if (!list.length) box.appendChild(document.createElement("p")).textContent = "Tes prochaines recherches apparaîtront ici.";
    list.forEach(function (c) {
      var b = box.appendChild(document.createElement("button"));
      b.type = "button";
      b.className = "gm-x";
      b.textContent = c.s + " " + c.n;
      b.addEventListener("click", function () {
        var tab = Array.prototype.filter.call(document.querySelectorAll(".gm-tab"), function (t) { return /recherche/i.test(t.textContent); })[0];
        if (!tab) return;
        try { sessionStorage.setItem(GO, JSON.stringify(c)); } catch (e) {}
        tab.click();
      });
    });
    top.parentNode.insertBefore(box, top.nextSibling);
  }
  var st = document.createElement("style");
  st.textContent = [
    "html.gm .gx-last{margin:0 10px 16px}",
    "html.gm .gx-last h3{margin:0 4px 8px;font-size:15px}",
    "html.gm .gx-last p{margin:0 4px;font-size:13px;color:var(--mut)}",
    "html.gm .gx-last button{display:block;width:100%;margin:0 0 8px;padding:11px 14px;border:0;border-radius:14px;text-align:left;font-size:16px;font-weight:800;letter-spacing:.5px;color:var(--txt);background:var(--bg);box-shadow:4px 4px 10px var(--dark),-4px -4px 10px var(--light)}"
  ].join("\n");
  document.head.appendChild(st);
  setTimeout(show, 200);
  setTimeout(show, 900);

  // l'encadré « aucune réparation en cours » de GoBy est masqué (seulement quand il est vide)
  function masquerVide() {
    var titre = /liste des conteneurs en cours de r[ée]paration/i, vide = /aucune r[ée]paration en cours/i;
    // seulement quand des conteneurs sont bien affichés dans « Derniers recherchés »
    if (!document.querySelector(".gx-last button")) return;
    Array.prototype.forEach.call(document.body.querySelectorAll("*"), function (e) {
      if (e.matches("script,style") || e.closest(".gx-last,.popupdiv,.gx-nolist")) return;
      if (!titre.test(e.textContent) && !vide.test(e.textContent)) return;
      if (!vide.test(document.body.textContent) || e.querySelector(".gx-last,.gm-top,.gm-bar")) return;
      // ce qui reste en dehors des deux phrases ne doit être que de la ponctuation
      var reste = e.textContent.replace(titre, "").replace(/vous n['’]avez/i, "").replace(vide, "").replace(/[\s:.]/g, "");
      if (!reste) e.classList.add("gx-nolist");
    });
  }
  setTimeout(masquerVide, 250);
  setInterval(masquerVide, 800);
})();

/* =====================================================================================
 *  PARTIE 7 : listes de réparation sans les boutons PDF, Retour et Imprimer
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  if (!document.body || document.querySelector(".gp-root")) return;
  var st = document.createElement("style");
  st.textContent = "html .gx-nolist:not(#_):not(#__){display:none!important}";
  document.head.appendChild(st);
  var WORD = /^[^a-z]*((voir|générer|télécharger|ouvrir)\s+)?((le|en)\s+)?(pdf|imprimer|impression|retour)(?![a-zé])/i;
  var FILE = /(pdf|print|imprim|retour)[^\/]*\.(png|gif|jpe?g|svg)/i;

  function unwanted(e) {
    var label = (e.tagName === "INPUT" ? e.value : e.textContent) || "";
    label = label.replace(/\s+/g, " ").trim();
    if (label.length < 30 && WORD.test(label)) return true;
    if (WORD.test(e.getAttribute("title") || e.getAttribute("alt") || e.getAttribute("aria-label") || "")) return true;
    var img = e.matches("img,input[type=image]") ? e : e.querySelector("img");
    if (img && !label && (FILE.test(img.getAttribute("src") || "") || WORD.test(img.alt || img.title || ""))) return true;
    return /window\.print|\bpdf|imprim/i.test((e.getAttribute("onclick") || "") + " " + (e.getAttribute("href") || ""));
  }

  function clean() {
    // uniquement sur les pages qui affichent des réparations
    if (!document.querySelector(".gx-rep,.gx-info") && !/ORDRE DE R[EÉ]PARATION|Opération\s*:/i.test(document.body.textContent)) return;
    var list = document.body.querySelectorAll("a,button,input[type=button],input[type=submit],input[type=image],img,[onclick]");
    Array.prototype.forEach.call(list, function (e) {
      // les onglets du bas, les fenêtres et les claviers ne sont pas touchés ; ni les blocs qui contiennent des réparations
      if (e.closest("[data-gm]:not(table),.popupdiv,#numpad,#commentpad,#minipad,.gm-bar,.gx-rep")) return;
      if (e.querySelector("table,.gx-rep,input:not([type=hidden]),select,textarea")) return;
      if (unwanted(e)) e.classList.add("gx-nolist");
    });
  }
  var timer = null;
  new MutationObserver(function () { if (!timer) timer = setTimeout(function () { timer = null; clean(); }, 250); })
    .observe(document.body, { childList: true, subtree: true });
  setTimeout(clean, 100);
  setTimeout(clean, 1200);
})();

/* =====================================================================================
 *  PARTIE 8 : liste des conteneurs terminés, une carte par conteneur
 *  On lit les textes de la page (date, conteneur, nature, devis, MO), quelle que soit
 *  sa structure, puis on remplace l'affichage d'origine par des cartes.
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  if (!document.body) return;

  var NUM = /^([A-Z]{4})\s?(\d{6})\s?[\/\s-]?\s?(\d)$/;
  var DATE = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/;
  var HEAD = /^(date fin( de)? r[ée]p\.?|conteneur|nature|devis|mo)$/i;

  var st = document.createElement("style");
  st.textContent = [
    "html.gm .gxt-wide:not(#_):not(#__):not(#___){display:block!important;box-sizing:border-box!important;float:none!important;width:100%!important;min-width:0!important;max-width:none!important;margin-left:0!important;margin-right:0!important;padding-left:0!important;padding-right:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}",
    "html.gm .gxt-src:not(#_):not(#__):not(#___){display:none!important}",
    "html.gm.gxt-page,html.gm.gxt-page body{background:var(--bg)!important}",
    "html.gm.gxt-page .gx-bg{display:none!important}",
    "html.gm .gxt-list{display:block;box-sizing:border-box;width:100%;margin:14px 0;padding:0 16px;text-align:left;font-variant-numeric:tabular-nums}",
    "html.gm .gxt-stats{display:flex;gap:14px;margin-bottom:6px}",
    "html.gm .gxt-stat{flex:1;padding:14px 16px;border-radius:22px;background:var(--bg);box-shadow:7px 7px 16px var(--dark),-7px -7px 16px var(--light);font-size:12px;font-weight:600;color:var(--mut)}",
    "html.gm .gxt-stat strong{display:block;font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-.5px;color:var(--txt)}",
    "html.gm .gxt-stat+.gxt-stat strong{color:#0f9a68}",
    "html.gm .gxt-day{margin:20px 4px 10px;font-size:13px;font-weight:700;color:var(--mut)}",
    "html.gm .gxt-card{display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:10px 12px;border-radius:20px;background:var(--bg);box-shadow:5px 5px 12px var(--dark),-5px -5px 12px var(--light);-webkit-tap-highlight-color:transparent;transition:box-shadow .15s}",
    "html.gm .gxt-ico{flex:none;width:40px;height:40px;border-radius:14px;display:flex;align-items:center;justify-content:center;box-shadow:inset 3px 3px 7px var(--dark),inset -3px -3px 7px var(--light)}",
    "html.gm .gxt-ico::before{content:'';width:8px;height:15px;margin-top:-4px;border:solid #0f9a68;border-width:0 3px 3px 0;transform:rotate(45deg)}",
    "html.gm .gxt-mid{flex:1;min-width:0}",
    "html.gm .gxt-num{font-size:17px;font-weight:800;color:var(--txt);white-space:nowrap}",
    "html.gm .gxt-sub{margin-top:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;font-weight:600;color:var(--mut)}",
    "html.gm .gxt-nat{display:inline-block;padding:1px 7px;border-radius:7px;background:#1d2130;font-weight:800}",
    "html.gm .gxt-photos{position:fixed;inset:0;z-index:2147483647;overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 40px;background:var(--bg);text-align:center}",
    "html.gm .gxt-photos img{display:block;width:100%;margin:14px 0 4px;border-radius:14px}",
    "html.gm .gxt-btn{display:block;width:100%;margin:0 0 12px;padding:13px;border:0;border-radius:14px;font-size:15px;font-weight:800;background:var(--bg);color:var(--txt);box-shadow:3px 3px 8px var(--dark),-3px -3px 8px var(--light)}",
    "html.gm .gxt-mo{flex:none;text-align:right;font-size:17px;font-weight:800;color:#0f9a68}",
    "html.gm .gxt-total{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:22px 0 8px;padding:18px 20px;border-radius:26px;background:var(--bg);box-shadow:8px 8px 18px var(--dark),-8px -8px 18px var(--light)}",
    "html.gm .gxt-tl{font-size:17px;font-weight:800;color:var(--txt)}",
    "html.gm .gxt-tn{margin-top:2px;font-size:12px;font-weight:600;color:var(--mut)}",
    "html.gm .gxt-tv{padding:8px 18px;border-radius:18px;font-size:30px;font-weight:800;letter-spacing:-.5px;color:#0f9a68;box-shadow:inset 4px 4px 9px var(--dark),inset -4px -4px 9px var(--light)}",
    "html.gm .gxt-mo small{display:block;font-size:10px;font-weight:700;letter-spacing:1px;color:var(--mut)}"
  ].join("\n");
  document.head.appendChild(st);

  var box = null, last = "";
  // couleur de la nature selon le type de travail
  var COULEURS = [
    [/\bdivers\b/i, "#fff200"],                        // jaune
    [/\b(malt|alimentaire)/i, "#ff5a5a"],                            // rouge
    [/\bvente/i, "#4da3ff"],                           // bleu
    [/\bIICL/i, "#d4a23a"],                            // or
    [/\b(VLF|VLI|BT[\s_-]?PACK|SIA|MBBM)\b/i, "#c58cff"]    // violet
  ];
  // tous les blocs autour de la liste prennent la largeur de l'écran
  function elargir(e) {
    for (var p = e && e.parentNode; p && p !== document.documentElement; p = p.parentNode)
      if (!p.classList.contains("gxt-wide")) p.classList.add("gxt-wide");
  }
  function clean(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

  function texts() {
    var out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var p = n.parentNode;
      if (!clean(n.nodeValue) || p.closest("script,style,noscript,option,[data-gm]:not(table),.popupdiv")) continue;
      out.push({ node: n, text: clean(n.nodeValue) });
    }
    return out;
  }

  // "23/12/2026" -> "mercredi 23 décembre"
  function jour(v, long) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$|^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
    if (!m) return v;
    var d = m[1] ? new Date(+m[3], m[2] - 1, +m[1]) : new Date(+m[4], m[5] - 1, +m[6]);
    return d.toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }

  function el(parent, cls, text) {
    var e = parent.appendChild(document.createElement("div"));
    e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function update() {
    var list = texts(), recs = [], used = new Set();
    var title = document.querySelector(".gm-title");
    var isDone = (title && /termin/i.test(title.textContent)) || list.some(function (t) { return /^date fin/i.test(t.text); });
    if (!isDone) return;
    document.documentElement.classList.add("gxt-page");
    roulette();

    for (var i = 0; i < list.length; i++) {
      var m = NUM.exec(list[i].text.toUpperCase());
      if (!m) continue;
      var r = { num: m[1] + " " + m[2] + "/" + m[3], node: list[i].node, date: "", nat: "", devis: "", mo: "" };
      if (i && DATE.test(list[i - 1].text)) { r.date = list[i - 1].text; used.add(list[i - 1].node); }
      used.add(list[i].node);
      for (var j = i + 1; j < list.length && j <= i + 3; j++) {
        var t = list[j].text;
        if (!r.devis && /^\d{4,}-\d+$/.test(t)) r.devis = t;
        else if (!r.mo && /^\d{1,3}[,.]\d{1,2}$/.test(t)) r.mo = t;
        else if (!r.nat && !r.devis && !r.mo && !DATE.test(t) && !NUM.test(t) && t.length < 30) r.nat = t;
        else break;
        used.add(list[j].node);
      }
      recs.push(r);
    }
    if (!recs.length) return;

    // le total écrit par GoBy sous la liste : on le reprend dans notre bloc
    var officiel = "", fin = -1;
    list.forEach(function (x, k) { if (used.has(x.node)) fin = k; });
    for (var k = fin + 1; k < list.length; k++) {
      var label = /total/i.test(list[k].text);
      var seul = /^\d{1,4}[,.]\d{1,2}$/.test(list[k].text);
      if (!label && !seul) continue;
      var val = /(\d{1,4}(?:[,.]\d{1,2})?)\s*(h|heures?)?$/i.exec(list[k].text);
      if (!val && label && list[k + 1]) {
        val = /^(\d{1,4}(?:[,.]\d{1,2})?)\s*(h|heures?)?$/i.exec(list[k + 1].text);
        if (val) used.add(list[k + 1].node);
      }
      if (!val) continue;
      officiel = val[1].replace(".", ",");
      used.add(list[k].node);
      break;
    }
    list.forEach(function (x) { if (HEAD.test(x.text)) used.add(x.node); });

    // masque l'ancien affichage, sans toucher aux champs ni aux boutons (date, OK...)
    var first = null, garder = new Set();
    function marquer(e) { for (; e && !garder.has(e); e = e.parentNode) garder.add(e); }
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) if (!used.has(n) && clean(n.nodeValue) && !n.parentNode.closest("script,style")) marquer(n.parentNode);
    Array.prototype.forEach.call(document.body.querySelectorAll("input:not([type=hidden]),button,select,textarea,.gxt-list"), marquer);
    used.forEach(function (node) {
      var e = node.parentNode;
      while (e.parentNode && e.parentNode !== document.body && e.parentNode.tagName !== "FORM" && !garder.has(e.parentNode)) e = e.parentNode;
      if (e.tagName === "FORM" || e === document.body) return;
      e.classList.add("gxt-src");
      if (!first || (first.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING)) first = e;
    });
    if (!first) return;

    var sig = JSON.stringify(recs.map(function (r) { return [r.date, r.num, r.nat, r.devis, r.mo]; }).concat(officiel));
    if (sig === last && box && box.isConnected) { elargir(box); return; }
    last = sig;
    if (!box || !box.isConnected) {
      box = document.createElement("div");
      box.className = "gxt-list";
      box.setAttribute("data-gm", "1");
      // toucher une carte n'ouvre rien
      box.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); });
      var anchor = first.closest("table") || first;
      anchor.parentNode.insertBefore(box, anchor);
    }
    elargir(box);
    box.textContent = "";
    var total = recs.reduce(function (t, r) { return t + (parseFloat(r.mo.replace(",", ".")) || 0); }, 0);
    var stats = el(box, "gxt-stats");
    [[String(recs.length), recs.length > 1 ? "conteneurs terminés" : "conteneur terminé"], [officiel || total.toFixed(2).replace(".", ","), "MO au total"]].forEach(function (v) {
      var tile = el(stats, "gxt-stat");
      tile.appendChild(document.createElement("strong")).textContent = v[0];
      tile.appendChild(document.createTextNode(v[1]));
    });
    var day = null;
    recs.forEach(function (r) {
      if (r.date !== day) { day = r.date; if (day) el(box, "gxt-day", "Terminés le " + jour(day, true)); }
      var card = el(box, "gxt-card");
      el(card, "gxt-ico");
      var mid = el(card, "gxt-mid");
      el(mid, "gxt-num", r.num);
      var sub = el(mid, "gxt-sub"), coul = COULEURS.filter(function (c) { return c[0].test(r.nat); })[0];
      if (r.nat) {
        var nat = sub.appendChild(document.createElement("span"));
        nat.textContent = r.nat;
        if (coul) { nat.className = "gxt-nat"; nat.style.setProperty("color", coul[1], "important"); }
      }
      if (r.devis) sub.appendChild(document.createTextNode((r.nat ? "  ·  " : "") + "Devis " + r.devis));
      var cle = GobyPhotos.cle(r.num), sous = mid.lastChild;
      card.addEventListener("click", function () { galerie(r.num, cle); });
      if (cle) GobyPhotos.compter(cle).then(function (n) {
        if (n) sous.appendChild(document.createTextNode("  ·  📷 " + n));
      }).catch(function () {});
      if (r.mo) el(card, "gxt-mo", r.mo).appendChild(document.createElement("small")).textContent = "MO";
    });
    var bas = el(box, "gxt-total"), gauche = el(bas, "");
    el(gauche, "gxt-tl", "Total MO");
    el(gauche, "gxt-tn", recs.length + (recs.length > 1 ? " conteneurs" : " conteneur"));
    el(bas, "gxt-tv", officiel || total.toFixed(2).replace(".", ","));
    var exp = box.appendChild(document.createElement("button"));
    exp.type = "button";
    exp.className = "gm-x gxt-btn";
    exp.textContent = "Exporter les photos (JSON)";
    exp.addEventListener("click", exporter);
  }

  // ---- photos d'un conteneur, en plein écran
  function galerie(num, cle) {
    if (document.querySelector(".gxt-photos")) return;
    var bg = document.body.appendChild(document.createElement("div"));
    bg.className = "gxt-photos";
    bg.setAttribute("data-gm", "1");
    var fermer = bg.appendChild(document.createElement("button"));
    fermer.type = "button";
    fermer.className = "gm-x gxt-btn";
    fermer.textContent = "Fermer  ✕";
    fermer.addEventListener("click", function () { bg.remove(); });
    el(bg, "gxt-num", num);
    var info = el(bg, "gxt-sub", "Chargement…");
    GobyPhotos.lire(cle).then(function (photos) {
      info.textContent = photos.length ? photos.length + (photos.length > 1 ? " photos" : " photo") : "Aucune photo gardée sur ce téléphone pour ce conteneur.";
      photos.forEach(function (p) {
        bg.appendChild(document.createElement("img")).src = p.image;
        el(bg, "gxt-sub", new Date(p.date).toLocaleString("fr-FR"));
      });
    }).catch(function () { info.textContent = "Impossible de lire les photos."; });
  }

  // ---- le fichier JSON : partagé vers « Fichiers » sur iPhone, sinon téléchargé
  var fichier = null;
  function exporter(e) {
    var bouton = e.currentTarget;
    function envoyer() {
      var f = fichier;
      fichier = null;
      bouton.textContent = "Exporter les photos (JSON)";
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(function () {}); return; }
      var a = document.body.appendChild(document.createElement("a"));
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      a.setAttribute("data-gm", "1");
      a.addEventListener("click", function (ev) { ev.stopPropagation(); });
      a.click();
      a.remove();
    }
    if (fichier) { envoyer(); return; }
    bouton.textContent = "Préparation…";
    GobyPhotos.tout().then(function (photos) {
      fichier = new File([JSON.stringify(photos)], "goby-photos.json", { type: "application/json" });
      // Safari n'ouvre le partage qu'à la suite directe d'un toucher : on en demande un second
      bouton.textContent = "Fichier prêt : touche pour l’enregistrer";
    }).catch(function () { bouton.textContent = "Export impossible"; });
  }

  // ---- la date du haut se choisit avec une roulette
  var H = 40, MOIS = ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var css = document.createElement("style");
  css.textContent = [
    "html.gm .gxd-src:not(#_):not(#__):not(#___){display:none!important}",
    "html.gm .gxd-btn{display:flex;align-items:center;justify-content:space-between;width:calc(100% - 32px);margin:0 16px;box-sizing:border-box;padding:15px 18px;border:0;border-radius:18px;background:var(--bg);color:var(--txt);font-size:16px;font-weight:700;box-shadow:inset 4px 4px 9px var(--dark),inset -4px -4px 9px var(--light)}",
    "html.gm .gxd-btn::after{content:'';width:8px;height:8px;margin-top:-4px;border:solid #0f9a68;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}",
    "html.gm .gxd-texte{display:block;box-sizing:border-box;padding:0 18px}",
    "html.gm .gxd-marge:not(#_):not(#__):not(#___){display:flex;box-sizing:border-box!important;width:calc(100% - 32px)!important;max-width:calc(100% - 32px)!important;margin-left:16px!important;margin-right:16px!important}",
    "html.gm .gxd-bg{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:flex-end;background:rgba(10,15,30,.45)}",
    "html.gm .gxd-sheet{width:100%;box-sizing:border-box;padding:12px 14px calc(14px + env(safe-area-inset-bottom,0px));border-radius:24px 24px 0 0;background:var(--bg)}",
    "html.gm .gxd-wheels{position:relative;display:flex;gap:8px;height:200px}",
    "html.gm .gxd-wheels::before{content:'';position:absolute;left:0;right:0;top:80px;height:40px;border-radius:12px;background:rgba(15,154,104,.16);pointer-events:none}",
    "html.gm .gxd-col{flex:1;height:200px;overflow-y:scroll;scroll-snap-type:y mandatory;overscroll-behavior:contain;padding:80px 0;box-sizing:border-box;scrollbar-width:none}",
    "html.gm .gxd-col div{height:40px;line-height:40px;text-align:center;font-size:21px;font-weight:600;color:var(--txt);scroll-snap-align:center}",
    "html.gm .gxd-acts{display:flex;gap:10px;margin-top:12px}",
    "html.gm .gxd-acts button{flex:1;padding:13px;border:0;border-radius:14px;font-size:16px;font-weight:800;background:var(--bg);color:var(--txt);box-shadow:3px 3px 8px var(--dark),-3px -3px 8px var(--light)}",
    "html.gm .gxd-acts button.gxd-ok{background:#0f9a68;color:#fff}"
  ].join("\n");
  document.head.appendChild(css);

  function two(n) { return (n < 10 ? "0" : "") + n; }
  function read(v) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); if (m) return [+m[3], +m[2], +m[1]];
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v); if (m) return [+m[1], +m[2], +m[3]];
    var d = new Date(); return [d.getDate(), d.getMonth() + 1, d.getFullYear()];
  }

  function boutonOk(input) {
    return Array.prototype.filter.call((input.form || document).querySelectorAll("input[type=button],input[type=submit],button"), function (x) {
      return !x.closest("[data-gm],.popupdiv") && /^ok$/i.test(clean(x.value || x.textContent));
    })[0];
  }

  function roulette() {
    var input = Array.prototype.filter.call(document.querySelectorAll("input[type=text],input[type=date],input:not([type])"), function (i) {
      return !i.closest("[data-gm],.popupdiv") && (/date/i.test(i.id + " " + i.name + " " + i.className) || /^\d{1,2}\/\d{1,2}\/\d{4}$|^\d{4}-\d\d-\d\d$/.test(i.value));
    })[0];
    if (!input) return;
    var btn = input.previousElementSibling;
    if (!btn || !btn.classList.contains("gxd-btn")) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gm-x gxd-btn";
      btn.setAttribute("data-gm", "1");
      btn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); ouvrir(input, btn); });
      input.parentNode.insertBefore(btn, input);
      input.classList.add("gxd-src");
    }
    elargir(btn);
    marges(btn);
    var ok = boutonOk(input);
    if (ok && !ok.classList.contains("gxd-src")) ok.classList.add("gxd-src");
    var d = read(input.value), text = jour(two(d[0]) + "/" + two(d[1]) + "/" + d[2]);
    if (btn.textContent !== text) btn.textContent = text;
  }

  // écarte des bords le titre, les deux dates et le « et le »
  function marges(btn) {
    btn.classList.add("gxd-marge");
    Array.prototype.forEach.call(document.querySelectorAll("input:not([type=hidden]):not([type=button]):not([type=submit])"), function (i) {
      if (!i.classList.contains("gxd-src") && /^\d{1,2}\/\d{1,2}\/\d{4}$|^\d{4}-\d\d-\d\d$/.test(i.value)) i.classList.add("gxd-marge");
    });
    texts().forEach(function (t) {
      var p = t.node.parentNode;
      if (!/^(liste des conteneurs sortis|et le$)/i.test(t.text) || p.classList.contains("gxd-texte")) return;
      var span = document.createElement("span");
      span.className = "gxd-texte";
      p.insertBefore(span, t.node);
      span.appendChild(t.node);
    });
  }

  function ouvrir(input, btn) {
    var d = read(input.value), y = new Date().getFullYear(), first = Math.min(y - 5, d[2]);
    var bg = document.body.appendChild(document.createElement("div"));
    bg.className = "gxd-bg";
    bg.setAttribute("data-gm", "1");
    var sheet = el(bg, "gxd-sheet"), wheels = el(sheet, "gxd-wheels");
    var lists = [[], MOIS, []];
    for (var i = 1; i <= 31; i++) lists[0].push(two(i));
    for (i = first; i <= Math.max(y + 1, d[2]); i++) lists[2].push(String(i));
    var cols = lists.map(function (list) {
      var col = el(wheels, "gxd-col");
      list.forEach(function (t) { el(col, "", t); });
      return col;
    });
    [d[0] - 1, d[1] - 1, d[2] - first].forEach(function (n, k) { cols[k].scrollTop = n * H; });
    var acts = el(sheet, "gxd-acts");
    function action(label, cls, fn) {
      var b = acts.appendChild(document.createElement("button"));
      b.type = "button"; b.className = "gm-x " + cls; b.textContent = label;
      b.addEventListener("click", fn);
    }
    action("Annuler", "", function () { bg.remove(); });
    action("Afficher", "gxd-ok", function () {
      var v = cols.map(function (c) { return Math.round(c.scrollTop / H); });
      var month = v[1] + 1, year = first + v[2], day = Math.min(v[0] + 1, new Date(year, month, 0).getDate());
      input.value = input.type === "date" ? year + "-" + two(month) + "-" + two(day) : two(day) + "/" + two(month) + "/" + year;
      ["input", "change"].forEach(function (t) { input.dispatchEvent(new Event(t, { bubbles: true })); });
      bg.remove();
      roulette();
      var ok = boutonOk(input);
      if (ok) ok.click();
    });
    bg.addEventListener("click", function (e) { if (e.target === bg) bg.remove(); });
  }

  var timer = null;
  new MutationObserver(function () { if (!timer) timer = setTimeout(function () { timer = null; update(); }, 250); })
    .observe(document.body, { childList: true, subtree: true });
  update(); // tout de suite, sans attendre
  setTimeout(update, 1100);
})();

/* =====================================================================================
 *  PARTIE CLICS : petit bruit et vibration sur les touches que les autres parties ne couvrent pas
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;
  var PAVE = "#numpad td,#commentpad td,#prompt_autoctrl td,#minipad td";
  // déjà sonorisé ailleurs : la page photo (.gp-root) et les boutons et liens des autres pages
  var DEJA = ".gp-root,button,input[type=button],input[type=submit],a,[onclick]";
  var TOUCHES = PAVE + ",input[type=checkbox],input[type=radio],select,[role=button],.gxt-card,.gx-cardcell,.gx-toggle,#devis_order_item,#btdevispad,#btbackpad";
  var audio = null;
  function clic() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state !== "running") audio.resume();
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = "triangle";
      o.frequency.value = 1100;
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(g); g.connect(audio.destination);
      o.start(t); o.stop(t + 0.05);
    } catch (e) {}
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest || t.classList.contains("gx-hap-in")) return;
    if (t.closest(DEJA) || !t.closest(TOUCHES)) return;
    clic();
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (err) {}
  }, true);

  // iPhone : interrupteur Safari transparent, seulement sur les touches ajoutées
  // par ce script. Jamais sur les boutons de GoBy (connexion, validation), qu'il avait cassés.
  if (navigator.vibrate) return;
  var st = document.createElement("style");
  st.textContent = ".gx-hap{position:absolute;top:0;left:0;right:0;bottom:0;margin:0;border-radius:inherit;opacity:0}.gx-hap-in{display:none!important}";
  document.head.appendChild(st);
  function habiller() {
    Array.prototype.forEach.call(document.querySelectorAll(".gm-tab,.gm-reglages,.gxt-btn"), function (b) {
      if (b.querySelector(".gx-hap")) return;
      if (getComputedStyle(b).position === "static") b.style.position = "relative";
      var label = document.createElement("label"), box = document.createElement("input");
      label.className = "gx-hap";
      label.setAttribute("aria-hidden", "true");
      label.setAttribute("data-gm", "1");
      box.type = "checkbox";
      box.setAttribute("switch", "");
      box.className = "gx-hap-in";
      box.addEventListener("click", function (e) { e.stopPropagation(); }); // pas de deuxième clic
      label.appendChild(box);
      b.appendChild(label);
    });
  }
  habiller();
  setInterval(habiller, 800);

})();

/* =====================================================================================
 *  RÉGLAGES : couleur du fond et des boutons, page par page (gardée sur le téléphone)
 * ===================================================================================== */
var GobyReglages = (function () {
  "use strict";
  var CLE = "goby-couleurs";
  var PAGES = { connexion: "Connexion", recherche: "Recherche", encours: "En cours", termines: "Terminés",
    ordres: "Ordres de réparation", devis: "Devis", photos: "Prise de photos", autres: "Autres pages" };

  function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
  function ecrire(v) { try { localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) {} appliquer(); }
  function page() {
    if (document.querySelector(".gp-root")) return "photos";
    if (document.documentElement.classList.contains("gx-conn")) return "connexion";
    if (document.getElementById("frm_devis_tb")) return "devis";
    if (document.documentElement.classList.contains("gx-neu")) return "ordres";
    var t = document.querySelector(".gm-title"), x = t ? t.textContent : "";
    return /termin/i.test(x) ? "termines" : /en cours/i.test(x) ? "encours" : /rech/i.test(x) ? "recherche" : "autres";
  }
  // vrai si la couleur est foncée : le texte posé dessus passe en blanc
  function fonce(c) {
    var n = parseInt(c.slice(1), 16);
    return 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255) < 150;
  }

  var style = document.createElement("style"), dernier = "";
  function appliquer() {
    var c = lire()[page()] || {}, P = "html:not(#_):not(#__):not(#___):not(#____)", css = "";
    function sur(liste) { return liste.split(",").map(function (v) { return P + " " + v; }).join(","); }
    if (c.fond) {
      css += P + "," + P + " body," + sur(".gp-root,.gp-root .gp-bottom") + "{background:" + c.fond + "!important;background-image:none!important}";
      css += sur(".gx-bg") + "{display:none!important}";
      var encre = fonce(c.fond) ? "#ffffff" : "#1d2438";
      css += sur(".gm-top .gm-title,.gm-top .gm-sub,.gx-last h3,.gxd-texte,.gp-title,.gp-sub") + "{color:" + encre + "!important}";
    }
    if (c.bouton) {
      var B = "button:not(.gm-tab):not(.gxr-x):not(.gp-shutter):not(.gp-hap),input[type=button],input[type=submit],.gx-go,.gx-photo,.gx-has-mo,#numpad td";
      css += sur(B) + "{background:" + c.bouton + "!important;background-image:none!important;color:" + (fonce(c.bouton) ? "#ffffff" : "#1d2438") + "!important}";
      css += sur("button:not(.gm-tab):not(.gxr-x) span") + "{color:inherit!important}";
      css += sur(".gp-shutter i") + "{background:" + c.bouton + "!important}";
    }
    if (css !== dernier) { dernier = css; style.textContent = css; }
    if (!style.isConnected) document.head.appendChild(style);
  }

  function ouvrir() {
    if (document.querySelector(".gxr-fond")) return;
    var fond = document.body.appendChild(document.createElement("div"));
    fond.className = "gxr-fond";
    fond.setAttribute("data-gm", "1");
    function ajoute(parent, tag, cls, texte) {
      var e = parent.appendChild(document.createElement(tag));
      e.setAttribute("data-gm", "1");
      if (cls) e.className = cls;
      if (texte) e.textContent = texte;
      return e;
    }
    function bouton(parent, texte, action) {
      var b = ajoute(parent, "button", "gm-x gxr-x", texte);
      b.type = "button";
      b.addEventListener("click", action);
    }
    var choisie = page() === "autres" ? "recherche" : page();
    var TEINTES = {
      fond: ["#e4e9f1", "#ffffff", "#f4ede1", "#e3f1e8", "#e2ecfa", "#eee6f8", "#1c2436", "#10141f"],
      bouton: ["#0f9a68", "#1259c3", "#6b45c6", "#c2303a", "#e06a00", "#0f7f9a", "#3a4766", "#111827"]
    };
    function changer(sorte, couleur) {
      var tout = lire();
      (tout[choisie] = tout[choisie] || {})[sorte] = couleur;
      ecrire(tout);
      dessiner();
    }
    function dessiner() {
      var haut = fond.scrollTop, v = lire()[choisie] || {};
      fond.textContent = "";
      var tete = ajoute(fond, "div", "gxr-tete");
      ajoute(tete, "h2", "", "Réglages");
      bouton(tete, "✕", function () { fond.remove(); });
      var puces = ajoute(fond, "div", "gxr-pages");
      Object.keys(PAGES).forEach(function (k) {
        bouton(puces, PAGES[k], function () { choisie = k; dessiner(); });
        if (k === choisie) puces.lastChild.classList.add("actif");
      });
      // aperçu de la page choisie
      var apercu = ajoute(fond, "div", "gxr-apercu");
      apercu.style.background = v.fond || "#e4e9f1";
      var faux = ajoute(apercu, "span", "", "Bouton");
      faux.style.background = v.bouton || "#0f9a68";
      faux.style.color = fonce(v.bouton || "#0f9a68") ? "#fff" : "#1d2438";
      [["fond", "Fond de la page"], ["bouton", "Couleur des boutons"]].forEach(function (t) {
        var carte = ajoute(fond, "div", "gxr-carte");
        ajoute(carte, "b", "", t[1]);
        var grille = ajoute(carte, "div", "gxr-grille");
        TEINTES[t[0]].forEach(function (c) {
          bouton(grille, "", function () { changer(t[0], c); });
          var p = grille.lastChild;
          p.setAttribute("aria-label", c);
          p.style.setProperty("background", c, "important");
          if (v[t[0]] === c) { p.classList.add("actif"); p.textContent = "✓"; p.style.color = fonce(c) ? "#fff" : "#1d2438"; }
        });
        var l = ajoute(carte, "label", "", "Autre couleur"), champ = ajoute(l, "input");
        champ.type = "color";
        champ.value = v[t[0]] || TEINTES[t[0]][0];
        champ.addEventListener("change", function () { changer(t[0], champ.value); });
      });
      bouton(fond, "Remettre les couleurs d’origine", function () { var tout = lire(); delete tout[choisie]; ecrire(tout); dessiner(); });
      fond.lastChild.classList.add("gxr-reset");
      fond.scrollTop = haut;
    }
    dessiner();
  }

  var base = document.createElement("style");
  base.textContent = (function () {
    var F = "html .gxr-fond", B = F + " button.gxr-x";
    var relief = "box-shadow:4px 4px 10px #c3cad8,-4px -4px 10px #fff";
    return [
      ".gxr-fond{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px 50px;background:#e8ecf3;color:#27314a;font-family:-apple-system,sans-serif;text-align:left}",
      F + " .gxr-tete{display:flex;align-items:center;justify-content:space-between;margin:4px 0 16px}",
      F + " h2{margin:0;font-size:26px;font-weight:800;color:#27314a}",
      B + "{margin:0;padding:0;border:0;background:#e8ecf3;color:#27314a;font-size:14px;font-weight:700;" + relief + "}",
      F + " .gxr-tete button.gxr-x{width:40px;height:40px;border-radius:50%}",
      F + " .gxr-pages{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
      F + " .gxr-pages button.gxr-x{min-height:44px;padding:6px;border-radius:14px}",
      F + " .gxr-pages button.gxr-x.actif{background:#27314a;color:#fff}",
      F + " .gxr-apercu{display:flex;align-items:center;justify-content:center;height:92px;margin:18px 0;border-radius:20px;border:2px solid #c3cad8}",
      F + " .gxr-apercu span{padding:12px 34px;border-radius:14px;font-weight:800}",
      F + " .gxr-carte{margin:0 0 16px;padding:16px;border-radius:20px;background:#e8ecf3;" + relief + "}",
      F + " .gxr-carte b{display:block;margin-bottom:12px;font-size:16px;color:#27314a}",
      F + " .gxr-grille{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;justify-items:center}",
      F + " .gxr-grille button.gxr-x{width:48px;height:48px;border-radius:50%;border:3px solid #fff;font-size:20px}",
      F + " .gxr-grille button.gxr-x.actif{outline:3px solid #27314a}",
      F + " label{display:flex;align-items:center;justify-content:space-between;margin-top:14px;font-size:15px;color:#27314a}",
      F + " input[type=color]{width:56px!important;height:36px!important;padding:0!important;border:0!important;background:none!important}",
      B + ".gxr-reset{display:block;width:100%;padding:14px;border-radius:14px;color:#c2303a}"
    ].join("\n");
  })();
  if (window.top === window && /\/reparateur\//i.test(location.pathname)) {
    document.head.appendChild(base);
    appliquer();
    setInterval(appliquer, 500);
  }
  return { ouvrir: ouvrir };
})();

/* =====================================================================================
 *  PHOTO DU NUMÉRO : lit les 4 lettres et 6 chiffres sur une photo, puis lance la recherche
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window || !/\/reparateur\//i.test(location.pathname)) return;

  var MODELES = {"A":"0.99:wAPAA+AH4AfgB+AHcA5wDnAOcA44HjgcOBw4HPw//D/8P/w/HngeeA5wDnAP8A/w 0.8:wAPgB+AH4AfgB+AHcA9wDnAOcA44HDgcOBw4HPw//D/8P/w/HngecA5wDnAP8A/w 0.79:wAPAA+AH4AfgB+AH8A/wD3AOcA54HngeeB44HDw8/D/8P/w//n8eeB54DnAP8A/w 0.95:wAPAA+AH4AfgB+AH8A/wD3APcA5wHngeOBw4HDw8/D/8P/w//n8eeB54DnAP8A/w 0.96:wAPgB+AH4AfgB/AP8A/wD3AOeA54HngeeB48HDw8/D/8P/w//n/+fx54HngP+A/w 0.55:+B/4H/gf/B/8P/w/fD98P3w/fD58Pnw+fj5+fn5+fn7+f/5//n/+fz98P3w//D/8 0.8:wAPAA8ADwAPgB2AGYAZgBnAOMAwwDDgcOBwYGBgY/D/8PwwwDDAOcAZgBmAHYAfg 0.74:gAPAA8ADwAfgB2AHYAZgDnAOMA4wDDgcOBwYHPgf/D/8PwwwDjAOcA5wBmAHYAfg","B":"0.9:/w//H/8//38PfA94D3gPeA94Dz7/H/8f/z//fw/4D/AP8A/wD/AP+P9//3//P/8P 0.74:/w//H/8//z8PfA94D3gPeA88/z//H/8f/z8PfA94D/AP8A/wD/AP+P9//3//P/8P 0.68:/w//P/8//38PfA94D3gPeA94/3//P/8//38Pfg/4D/AP8A/wD/gP/P9//3//P/8P 0.81:/w//H/8//38PfA94D3gPeA94Dz7/P/8f/z//fw/4D/AP8A/wD/gP/P9//3//P/8P 0.75:/wf/H/8//38ffx98H3wffB98/z//P/8f/z8ffx98H/gf+B/4H/wffv9//3//P/8P 0.5:/x//P/9///9//n/+f/5//n9+/3//H/8//39//n/8f/x//H/8f/x///9//3//P/8f 0.65:/wf/Hwc+BzgHeAdwB3AHcAc4Bzz/H/8P/z8HeAdwB+AH4AfgB+AH8AdwB3z/P/8P 0.64:/wf/H/8/BzgHeAdwB3AHcAc4Bzz/H/8f/z8HeAfwB+AH4AfgB+AHcAd4/z//P/8P","C":"0.93:4AfwH/g//H8+eB5wDnAPAA8ADwAPAA8ADwAPAA8ADwAPIA7wHvA+ePx/+D/wH+AH 0.76:4AfwH/g//H8+eB7wDnAPAA8ADwAPAA8ADwAPAA8ADwAOIB7wHvA+ePx/+D/wH+AH 0.71:wAfwD/g//D98fD54Hnge8A8ADwAPAA8ADwAPAA8ADwAO8B54Pnh+fPw/+B/wD+AH 0.87:wAfwH/g//D9+fD54HvAf8A8ADwAPAA8ADwAPAA8ADwAf8B7wHnh8fPx/+D/wH8AH 0.74:AB/gf/D/+P/8//7AfgA+AD8AHwAfAB8AHwAfAB8APwA+AH4AfsD8+/j/8P/gf4Af 0.49:8A/8P/5//n9//3/+P/4//j/+P/w/AD8APwA/AD/+P/4//j/+f/5//////n/8P/AP 0.75:4AfwH/g/PHgOcA5gBiAHAAcABwADAAMAAwADAAcABwAHAAZgDmAecDx4+D/wH+AH 0.7:wAfwH/g/PHgccA5gDuAGQAYABwAHAAcABwAHAAcAB8AG4A5gDnAccDw4+B/wD+AH","D":"0.9:/wP/D/8f/z8Pfg98D3gP+A/wD/AP8A/wD/AP8A/wD/AP+A94D3wPPv8//x//D/8D 0.74:/wP/D/8f/z8PPg98D3gP8A/wD/AP8A/wD/AP8A/wD/APeA94D3wPPv8//x//D/8D 0.71:/wf/H/8f/z8Pfg98D3gPeA/wD/AP8A/wD/AP8A/wD3gPeA94D3wPPv8//x//D/8H 0.85:/wf/D/8f/z8PPg98D3gPeA/4D/AP8A/wD/AP8A/wD/gPeA94D3wPPv8//x//D/8H 0.86:/wP/D/8f/z//Pw9+D3wPfA/4D/gP+A/4D/gP+A/4D/gPfA98D37/P/8//x//D/8D 0.51:/x//P/9//39//n/+f/5//n/+f/5//n/+f/5//n/+f/5//n/+f/5/fv9//3//P/8P 0.72:/wP/D4cfBzwHOAdwB3AHYAfgB+AH4AfgB+AH4AfgB2AHcAdwB3AHOAccBx//D/8D 0.69:/wf/D/8fBzwHOAdwB3AHcAfgB+AH4AfgB+AH4AfgB2AHcAdwB3AHOAc8/x//D/8H","E":"0.83://///////38PAA8ADwAPAA8AHwD/f/9//3//Pw8ADwAPAA8ADwAPAP////////// 0.68:/3//f/9//38PAA8ADwAPAA8ADwD/f/9//3//fw8ADwAPAA8ADwAPAP////////// 0.62://////////8fAA8ADwAPAA8A/3//f/9//3//Pw8ADwAPAA8ADwAfAP////////// 0.77:/3//f/9//38fAB8AHwAfAB8AHwD/f/9//3//Px8AHwAfAB8AHwAfAP////////// 0.64://///////////z8APwA/AD8A/3//f/9//3//fz8APwA/AD8APwD///////////// 0.43:/3//f/9//3//f/8A/wD/AP8A/3//f/9//3//f/8A/wD/AP8A/wD///////////// 0.67:/3//f/9/BwAHAAcABwAHAAcABwD/P/8//z8HAAcABwAHAAcABwAHAAcA//////// 0.61:////////BwAHAAcABwAHAAcABwD/P/9//38HAAcABwAHAAcABwAHAAcA////////","F":"0.75://////////8fAB8AHwAfAB8AHwAfAP9//3//f/9/HwAfAB8AHwAfAB8AHwAfAB8A 0.62://////////8fAB8AHwAfAB8AHwAfAP9//3//f/9/HwAfAB8AHwAfAB8AHwAfAB8A 0.6://////////8fAB8AHwAfAB8AHwD/P/8//z//Px8AHwAfAB8AHwAfAB8AHwAfAB8A 0.71://////////8fAB8AHwAfAB8AHwD/P/8//z//Px8AHwAfAB8AHwAfAB8AHwAfAB8A 0.63://///////////z8APwA/AD8A/3//f/9//3//fz8APwA/AD8APwA/AD8APwA/AD8A 0.42://////////////8A/wD/AP9//3//f/9//3//AP8A/wD/AP8A/wD/AP8A/wD/AP8A 0.59:////////BwAHAAcABwAHAAcABwAHAP9//////w8ABwAHAAcABwAHAAcABwAHAAcA 0.57:////////BwAHAAcABwAHAAcABwD/P/9//38HAAcABwAHAAcABwAHAAcABwAHAAcA","G":"0.96:4AfwH/w//H8+fB54DjAPAA8ADwAPAAf+B/4P/g/+D+AP4A7gHuA++Pz//H/wH+AH 0.79:4AfwH/g//H8+eB5wDjAPAA8ADwAPAA/+D/4P/g/+D/AP4A7gHuA++Pz/+H/wH+AH 0.74:wAfwH/g//D88fB54HvAO8A8ADwAPAA/+D/4P/g/+D/AO8B7wHvh+/Pz/+O/w7+AD 0.91:wAfwH/g//D8+fB54HvAP8A8ADwAPAA/+D/4P/g/+D+AO8B7wPvh8/Pz/+P/w78DD 0.83:gA/gP/h//H/8f35gPgAeAB8AHwAfAB/+H/4f/h/+H/Ae8D7wfvD8/fz/+P/gP4AP 0.49:8A/8P/5//39//n/+P/w//D8APwA//z//P/8//z/+P/w//D/8f/5//v7//v/87/jj 0.76:4AfwH/g/HHgOcA5gBgAHAAcABwADAAMAA/4D/gf+B8AGwAbADsAO4Dxw+H/wH8AH 0.72:wAfwH/gfPDgccA5gDmAGYAYABwAHAAf/B/8H/wfABsAG4A7gDuAM8Bz4+N/wz8AH","H":"0.87:D/AP8A/wD/AP8A/wD/AP8A/w/////////////w/wD/AP8A/wD/AP8A/wD/AP8A/w 0.71:D/AP8A/wD/AP8A/wD/AP8A/w/////////////w/wD/AP8A/wD/AP8A/wD/AP8A/w 0.68:D/AP8A/wD/AP8A/wD/AP8A/w//////////8P8A/wD/AP8A/wD/AP8A/wD/AP8A/w 0.82:D/AP8A/wD/AP8A/wD/AP8A/w//////////8P8A/wD/AP8A/wD/AP8A/wD/AP8A/w 0.82:H/gf+B/4H/gf+B/4H/gf+B/4/////////////x/4H/gf+B/4H/gf+B/4H/gf+B/4 0.51:f/5//n/+f/5//n/+f/5//n/+//////////9//n/+f/5//n/+f/5//n/+f/5//n/+ 0.68:B+AH4AfgB+AH4AfgB+AH4AfgB+D///////8H4AfgB+AH4AfgB+AH4AfgB+AH4Afg 0.65:B+AH4AfgB+AH4AfgB+AH4AfgB+D///////8H4AfgB+AH4AfgB+AH4AfgB+AH4Afg","I":"0.23:/n/+f/5//n/+f/5//n/+f/5//n/+f/5//n/+f/5//n/+f/5//n/+f/5//n/+f/5/ 0.19:/3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9/ 0.18://////////////////////////////////////////////////////////////// 0.22:/3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9/ 0.25:/3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9/ 0.2://////////////////////////////////////////////////////////////// 0.13:/z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8/ 0.12:/z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8/","J":"0.69:gP+A/4D/gP8A+AD4APgA+AD4APgA+AD4APgA+AD4APgY+B/4P/g+/P5//D/4H+AP 0.56:wP/A/8D/gP8A+AD4APgA+AD4APgA+AD4APgA+AD4APgQ+B/4H/g+fP5//D/4H/AP 0.53:APgA+AD4APgA+AD4APgA+AD4APgA+AD4APgA+AD4H/gf+B/4Pvw+fP5//D/4P/AP 0.64:APgA+AD4APgA+AD4APgA+AD4APgA+AD4APgA+AD4H/gf+B/4P/x+/v5//D/4H/AP 0.34:gP+A/4D/gP+A/4D/gP+A/4D/gP+A/4D/gP+A/4D/gP+A/4D/gH/gf/4//x//B34A 0.49:AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+Pv5//n/+f/5//n/+f/7///5//n/8P/AP 0.49:gP+A/4D/APAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8A7wD/AO8B54/D/4H/AP 0.47:APAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAP8A/wD3APeB58/j/8H/AH","K":"0.96:D3gPPA8eDx4PD48PjwfPA+8B/wH/AP8B/wPfA88HjwcPDw8PDx4PHg88DzwPeA/4 0.78:D3gPPA8eDx4PD48HjwfPA+8B/wH/AP8B/wP/A88HjwcPDw8PDx4PHg88DzwPeA/4 0.74:D3wPPg8+Dx+PD48HzwfvA+8B/wD/AP8B/wP/A98HzwePD48PDx8PHw8+DzwPfA/4 0.89:D3wPPA8eDx8PD48HjwfPA+8B7wH/AP8B/wH/A98DjwePDw8PDx8PHg8+D3wPeA/4 0.89:D3wPPg8fDx+PD48HzwfvA/8B/wH/AP8A/wD/Af8B7wPPB88Pjw8PHw8/Dz4Pfg/8 0.53:P34/fz8/Pz8/P78fvx+/H/8P/w//D/8P/w//D78fvx+/Pz8/Pz8/Pz9/P34/fj/+ 0.7:B3gHOAccBw4HBwcHhwPHAecA5wB3AP8A/wDPAccDhwMHBwcOBw4HHAc8BzgHcAfw 0.68:B3gHOAc8Bx4HDwcHhwPHAecA9wD3AP8B3wGfA48DBwcHBwcOBx4HHAc8BzgHeAfw","L":"0.77:HwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAP////////// 0.62:HwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAP////////// 0.58:HwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAP////////// 0.68:HwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAP////////// 0.64:PwA/AD8APwA/AD8APwA/AD8APwA/AD8APwA/AD8APwA/AD8APwD///////////// 0.42:/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP////////// 0.54:DwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8A//////// 0.53:BwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcABwAHAAcA////////","M":"1.03:H/gf+B/4H/gf+D/8P/w//Dfsd+x37nfud+5n5mfm5+fn5+fnx+PH48fjx+PH44fh 0.84:H/gf+B/4H/gf+D/8P/w//Dfsd+x37nfud+5n5ufm5+fn5+fnx+PH48fjx+OH44fh 0.81:H/gf+D/4P/w//D/8P/w/7Hfsd+x37nfuZ+Zn5ufm5+bn5+fn5+fH48fjx+PH48fj 0.99:H/gf+B/8P/w//D/8P/w//D/8d/53/nf+d/Zn9mf25/fn9+f35/fH88fzx/PH88fz 1.01:H/gf+B/4P/w//D/8P/x//n/+f/5/9+/37/fv98/zz/PP88/zj/EP8A/wD/AP8A/w 0.79:P/x//n/+f/5//n/+f/5//n/+f/7/////7//v9+/37/fv9+/37/fP98/zz/PP88/z 0.81:B+AH4A/wD/AP8A/wG9gb2BvYO9gzzDPMM8xzzGPGY8ZjxsPCw8PDw8PDw8GDwYPB 0.79:B/AP8A/wD/AP8B/4G9gb2BvYG8wzzDPMM8wzzmPGY8ZjxmPHQ8PDw8PDw8PDwYPB","N":"0.87:H/Af8D/wP/B/8H/wf/D/8O/w7/Hv8c/zz/OP84/3D/cP/w//D/4P/g/8D/wP+A/4 0.71:H/Af8D/wP/B/8H/wf/D/8O/w7/HP8c/zz/OP84/3D/cP/w//D/4P/g/8D/wP+A/4 0.68:H/Af8D/wP/B/8H/wf/D/8O/w7/HP8c/zj/OP94/3D/cP/w/+D/4P/A/8D/gP+A/4 0.84:H/Af8B/wP/A/8H/wf/D/8P/w7/Hv8c/zz/OP94/3D/8P/w/+D/4P/A/8D/gP+A/4 0.82:H/g/+D/4P/h/+H/4//j/+P/47/nv+c/5z/uP+4//j/8P/w//D/4P/g/+D/wP/A/8 0.5:f/x//H/8//z//P/8//3//f/9//////////////////9//3//f/9//3/+f/5//n/8 0.68:D+AP4B/gH+Af4D/gN+B34Gfg5+DH4cfhh+OH4wfnB+cH7gfsB9wH+Af4B/gH8Afw 0.65:D+AP4B/gH+A/4D/gd+B34Ofg5+DH4cfhh+OH4wfnB+cH7gfsB/wH+Af4B/AH8Afg","O":"0.99:4Af4D/gf/D8+fB54DnAP8A/wD/AH8AfwB/AH8A/wD/APcA5wHng+fPw/+B/wD+AH 0.82:4Af4D/gf/D8+fB54DngP8A/wB/AH8AfwB/AH8A/wD/AP8A54Hng+PPw/+B/wD+AH 0.76:4AfwD/gf/D8+PB54HngPcA/wD/AP8A/wD/AP8A/wD/AOcB54Hng+PPw/+B/wD+AH 0.95:4APwD/gf/D8+PB54HngPcA/wD/AP8AfwB/AP8A/wD/APcB54Hnh8Pvw/+B/wD+AD 0.88:wAPwD/gf/D/+fz58Hnge+B/4D/AP8A/wD/AP8A/wH/Ae+B54Pnz+f/w/+B/wD8AD 0.49:8A/8P/5//39//3/+P/4//j/+P/4//j/+P/4//j/+P/4//j/+f/5///5//n/8P/AP 0.8:4AfwH/g/PDgOcA5wBmAG4AfgB8AHwAPAA8AHwAfAB+AG4AZgDnAMcDw4+B/wD+AH 0.76:4AfwD/gfPDwOOA5wBmAHYAfgB+AD4APAA8AD4AfgB+AHYAZgDnAMOBw8+B/wD+AH","P":"0.84:/w//P/9//38PfA/4D/gP8A/wD/gP+A9+/3//P/8f/wcPAA8ADwAPAA8ADwAPAA8A 0.68:/w//P/9//38P+A/4D/AP8A/wD/AP+A9+/3//P/8f/wcPAA8ADwAPAA8ADwAPAA8A 0.64:/w//P/9//38PfA/4D/gP+A/4D/gPfP9//3//P/8PHwAPAA8ADwAPAA8ADwAPAA8A 0.78:/w//P/9//38f/A/4D/gP+A/4D/gP+P9//3//P/8fHwAPAA8ADwAPAA8ADwAPAA8A 0.75:/wf/H/8//3//fx/8H/wf+B/4H/wf/P9//3//P/8f/wMfAB8AHwAfAB8AHwAfAB8A 0.5:/w//P/9//3///3/+f/5//n/+f/7///9//3//H/8DfwB/AH8AfwB/AH8AfwB/AH8A 0.65:/w//Pwd8B3AH8AfgB+AH4AfgB/AHcAd4/z//H/8HBwAHAAcABwAHAAcABwAHAAcA 0.61:/w//P/9/B3AH8AfgB+AH4AfgB/AHeP9//x//DwcABwAHAAcABwAHAAcABwAHAAcA","Q":"0.78:4Af4H/w/PnweeA5wD/AP8AfwB/AH8A/wD/AOcB54Pjz8P/gP4AeAA4AHAD8APwA+ 0.64:4Af4H/w/PjweeA9wD/AP8AfwB/AH8A/wD/AOeB54Pjz8P/gP4AeAA4AHAD8APwA+ 0.73:4AfwD/gf/D8+PB54DngP8A/wD/AP8A/wD/AP8A/wD/YOfx5+Pn78P/h/+P/gZwAA 0.91:4AfwD/gf/D8+PB54DngPcA/wD/AP8A/wD/AP8A/2D3YOfx5+PDz8P/h/8P/gZwBA 0.76:4Af4H/w//D8+fB54Hvgf8A/wD/AP8A/wD/Af+B54Pnx+fvw/+B/wDwAPAB4APAA4 0.47:8Af8H/4//n9/fz9+P34/fj9+P34/fj9+P34/fj9+P34/fn9//n/+P/w/4P8AeAAg 0.64:4Af4H3w8HHAOYAbgB+AHwAfAA8AHwAfAB+AG4A5gDnA8OPgf4AeAAwADAAcAPgA8 0.72:4AfwD/gfHDwOeA5wBmAH4AfgB+AD4APAA+AH4AfgB+AGYg52Dj48PPg/8H/A4wBA","R":"0.94:/w//H/8//z8PfA94D3gPeA94D3gPPP8//x//D/8HDw8PDw8eDx4PPA88D3gPeA/4 0.77:/w//H/8//z8PfA94D3gPeA94D3gPPP8//x//D/8PDw8PDw8eDz4PPA88D3gPeA/w 0.69:/w//H/8//38PfA94D/gP+A94D3gPfv8//x//P/8/D3wPeA94D3gPeA94D3gPeA/4 0.82:/x//P/9//38P/A/4D/AP8A/wD3j/f/8//x//Pw9+D3gPeA94D3gPeA94D3gP+A/4 0.82:/wP/D/8f/x//Hx8+Hz4fPh8eHx4fH/8P/wf/D/8PHx8fHx8+Hz4fPh98H3wffB/4 0.5:/x//f/9//////3/8f/x//H/+////f/8//39/fn/+f/5//n/+f/5//n/+f/5//n/+ 0.72:/w//Hwc8B3gHcAdwB3AHcAdwB3AHOP8//x//BwcHBw4HDAccBxgHOAc4B3AHcAfg 0.69:/w//H/8/BzgHcAdwB3AHcAdwBzAHPP8f/x//Pwc4B3AHcAdwB3AHcAdwB3AHcAfw","S":"0.86:4A/4P/w//n4eeB54HgAeAD4A/AH8D/g/4H+AfwD8APgA8A7wH/Ae+P5//H/4P+AP 0.7:4A/4H/w/fn4eeB54HgAeAD4A/AH8D/g/8D+AfwD8APgA8A7wD/Ae+P5//D/4H/AP 0.64:4Af4D/wf/j8efB94D3gPAB8A/gD+B/wf+H/gfwD/APgP8A/wH/A+eP5//D/4H+AH 0.81:8Af4H/w//j8efA94D3gPcB8AfgD+B/w/8H+AfwD8APgP8A/wH/A+eP5//D/4H+AH 0.69:4Af4P/x//n/+fx9gHwAfAD8A/wH+D/4/+H/wfwD/APwA+AH4B/x/f/9//z/+H/AH 0.49:8A/8H/4//39/fz/+f/5/AP8B/gP8D/gf4D/Af4B/P/4//j/+P/5///9//n/8P/AP 0.68:4A/4P3w+HHAOcA5gDgAOAB4AfAD4A/AfwD8AfgBwAOAA4ADgB+AO4A5wfHz4P/AP 0.62:4Af4H/w/HngOcAZgBmAGAA4APgD8A/gf4D8AfgD4AOAH4AfgB+AP4A5w/D/4H+AP","T":"0.87:///////////AA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.72:///////////AA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.67:///////////AA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.81:///////////AA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.84://///////////8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.45:///////////+f+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+AP 0.7:////////gAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYAB 0.67:////////gAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYAB","U":"0.87:D/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/4H3g+fP5//D/4H+AH 0.73:D/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wHng+fP4//D/4H+AH 0.66:H/Af8B/wH/Af8B/wH/Af8B/wH/Af8B/wH/Af8B/wH/Af+B/4Pnh+fv5//D/4H+AH 0.8:D/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8B/4H/h+fv5//D/4H+AH 0.76:H/gf+B/4H/gf+B/4H/gf+B/4H/gf+B/4H/gf+B/4H/gf+B/4P/z+f/5//D/4H+AH 0.49:f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/7///5//n/8P/AP 0.67:B+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB+AOcB54/D/4H+AH 0.64:B+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgDnAOcD58/D/4H+AH","V":"0.96:D/AO8A5wHngeeBx4HDgcODw4ODw4HDgceBxwHnAOcA7wDuAO4AfgB+AHwAfAA8AD 0.8:D/AOcA5wHngeeB44HDgcODw8OBw4HDgceB54DnAOcA5wD+AH4AfgB+AH4APAA8AD 0.74:D/AeeB54HngeeB44PDg8PDw8PBw4HHgeeB5wDnAOcA/wD/AH4AfgB+AH4APAA8AD 0.86:D/AP8A5wHngeeB54HDg8PDw8PDw4HDgceB5wDnAOcA7wD+AH4AfgB+AHwAPAA8AD 0.96:D/AP+B54HngeeB54HDw8PDw8PDw8PHgeeB54HngO8A/wD/AP8A/wB+AH4AfgB+AD 0.52:P/w//D/8P3w+fH5+fn5+fn5+fn58Pnw+/D/8P/w//D/4H/gf+B/4H/gf+A/wD/AP 0.8:B+AGYAZgDnAOcAwwDDAcOBwYGBgYGDgcMAwwDDAMcA5gBmAGYAfgA8ADwAPAA4AB 0.74:B+AGYA5wDnAOcAwwHDgcOBw4GBgYHDgcMAwwDHAOcA5gBmAGYAfgB8ADwAPAA8AB","W":"1.38:x+PH48fjx2PGY8ZjxmPGY8Zzbndud252bjZsNmw2bDZ8Pnw+PD48PDwcOBw4HDgc 1.13:h+HH48fjx2PHY8ZjxmPGY8ZzxnNud252bjZsNmw2bDZsPnw+fD48PjweOBw4HDgc 1.06:x+HH4cfjx2PGY85zznPOc85z7jNuM2w3bDZsNnw+fD58HngeeB54HjgeOB44HDgM 1.27:h+HH4cfjx2PGY85zznPOc85zznNuM2w2bDZsNmw2fD58PngeeB44HDgcOBw4HDAM 1.3:x+PH48fjx+PG48ZjznPOc85zznfud252bnZsdmw2fD58Pnw+fD58PDw8PDw8PDgc 0.8:z/PP88/zz/PP885zznPef/5//n/+f/5//n/+f/5//n/+f/w//D98P3w+fD58Pnw+ 1.13:g8GDwYPBgkGCQcJhxmPGY0ZjRmJGIkQiRDJsNmw2bDYsNiwUKBw4HDgcOBw4HDgc 1.06:g8GDwYPBw2HCYcZjxmPGY0ZjRmJmImYmZDZsNiw2LDYsNDwcPBw4HDgcGBwYHBgY","X":"0.96:HngeeDw4PDw4HHgecB7wD/AP4AfgB8AH4AfgB/AP8A9wHngeODw8PBw4HngecA/w 0.78:HngeeDw4PDw4PHgecB7wDuAP4AfAB8AH4AfgB/AP8A5wHngeODw8PDx4HngeeA/w 0.74:HngeeD48PDx8HngeeA/wD/AP4AfgB+AD4AfgB/AP8A/wD3gffB48Pjw8HnweeB/4 0.88:H3geeD48PDx8PngeeB/wD/AP4AfgB+AD4APgB/AH8A/wD3geeB48Pjw8HnweeB/4 0.92:HvgeeD58PDx8PngeeB/wH/AP8A/gB+AH4AfgB/AP8A/4H3gefD48PDw8PngeeB/4 0.55:fn5+fn5+fj58Pnw//D/8P/gf+B/4H/gf+B/4H/wf/D98P3w/fj5+fn5+Pn4/fD/8 0.75:DmAOcBw4GDg4HDAccAxgDuAGwAfAA4ADwAPAA+AHYA5wDjAcOBwcOBwwDHAOYAbg 0.74:DnAOcBw4HDg4HDgccA5wDuAH4AfAA8ADwAPgB+AHcA9wDjgMOBwcOBw4DnAOcAdw","Y":"0.94:D/AeeB54HDw8PDw8eB54HnAO8A/gB+AH4APAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.77:D/AeeB54HDg8PDw8eB54HnAP8A/gB+AH4AfAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.74:H/geeB54Pnw8PDw8eB54HnAe8A/wD+AH4AfgB8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.86:H/Ae+B54Png8PDw8eDx4Hnge8A7wD+AP4AfAB8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.92:H/geeD58PHw8PHw+eB74H/gf8A/wD+AH4AfAA8ADwAPAA8ADwAPAA8ADwAPAA8AD 0.52:P/x+fn5+fn5+fnw//D/8H/gf+B/4D/AP8A/wD+AH4AfgB+AH4AfgB+AH4AfgB+AH 0.75:B+AOYA5wHDAcOBgYOBwwHHAOYAbgB8ADwAPAA4ABgAGAAYABgAGAAYABgAGAAYAB 0.74:B+AOcA5wDDgcOBwYOBwwDHAOcA7gB+AHwAPAA4ABgAGAAYABgAGAAYABgAGAAYAB","Z":"0.83:/n/+f/5//n8AfAA8AB4AHwAPgAfAB8AD4APgAfAA+AB4ADwAPgAeAP////////// 0.67:/n/+f/5//n8AfAA8AD4AHwAPgAfAB8AD4APgAfAA+AB8AHwAPgAeAP////////// 0.65://////////8AfAB8AD4AH4AfgA/AB+AH4APwAfgB+AB8AH4APgAfAP////////// 0.75://////////8A/AB8AD4APwAfgA/AD8AH4APwA/AB+AB8AHwAPgA/AP////////// 0.79:////////////fwB+AD4AH4AfgA/AB+AH4APwAfgB+AD8AHwAPgD///////////// 0.45:/v/+//7//v/8/wB/gH+AP8AfwB/gD+AP8Af4B/gD/AP8Af4B/gD/f/9//3//f/9/ 0.67:/n/+f/5/AHgAOAAcABwADgAHAAeAA4ABwAHgAOAAcAA4ADgAHAAOAA4A//////// 0.67:/v/+//7/AHAAeAA4ABwAHgAOAAeAB4ADwAHgAeAAcAB4ADgAHAAeAA4A////////","0":"0.69:4Af4H/w//D8+fD54Hnge+B/4H/gf+B/4H/gf+B/4H/ge+B54Pnw+fPw/+D/wH+AH 0.56:4Af4H/wf/j8+fB58H3gfeB94H/gf+B/4H/gf+B/4H3gfeB94Hnw+PPw//B/4D+AH 0.56:4Af4H/w//D8+fD54Hvgf+B/4H/gf+B/4H/gf+B/4H/gf+B74Png+fPw//D/4H+AH 0.68:4Af4H/w//D8+fB54Hnge+B/4H/gf+B/4H/gf+B/4H/ge+B54Png+fPw//D/4H+AH 0.71:wAPwD/gf/D9+Pj58PnweeB/4H/gf+B/4H/gf+B/4H/gfeD58Pnx+Pvw/+B/wD8AD 0.53:8A/8P/x//n9+/n/+f/x//H/8f/x//H/8f/x//H/8f/x//H/8f/7///5//n/8P/AP 0.56:4Af4H3weHDgOeA5wB3AHcAfwB+AH4AfgB+AH4AfgB/AHcAdwDnAOeBw4fB74D+AH 0.56:4Af4D/wfHDweOA5wD3AHcAfwB/AH4AfgB+AH4AfwB/AHcA9wDnAeOBw8/B/4D+AH","1":"0.68:4AfwB/wH/gffB88HwwfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB/////////// 0.57:4AfwB/wH/gf/B88HwwfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB/9///////// 0.37:APwA/AD/wP////////8A/wD+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+ 0.45:APgA/AD+wP////////8A/gD+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+AP4A/gD+ 0.64:+Af/B/8H/wf/B+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB+AH4AfgB/////////// 0.35:AP/A//j/////////x//A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/ 0.52:wAPwA/gD/gPOA8YDwgPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAPAA8ADwAP///// 0.31:AHgAfAB8AH/+f/9//38AfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8AHwAfAB8","2":"0.7:4A/4H/w//n8+fB94HvgA+AB8AHwAfgA/gB/AD+AH8AH4AHwAfgA+AP////////// 0.59:4Af4H/w//n8+fB54H/gA+AB4AHwAPgA/gB/AD+AH8AP4AHwAfAA+AP////////// 0.56:4Af4H/w//n8+fB/4H/gf+AD4APgAfAB+AD+AH+AP8Af4A/wAfgA+AP////////// 0.68:4Af4H/w//n8+fB74H/gf+B/4APgAfAB+AD+AH8AP8AP4AfwAfgA+AP7///////// 0.64:8AP+H/8//38ffwP+APwA/AD8AHwAfgA/gD/AH+AP8Af4A/wB/gD/f/////////// 0.55:8A/8P/5//n/+/3/+P/w//D/+Pn4AfwB/gD/AH+AP8Af4A/wB/AD+f/7///////// 0.54:8Af4H3w+HngOcA9wAHAAcABwAHgAOAAcAA6AB8AD4AHwAHgAPAAeAA4ADwD///// 0.57:4Af4H/w/HHgOcA7wDuAO4AbwAPAAeAB8AD+AD+AH8AF4ADwAHgAOAAcA////////","3":"0.7:4A/4H/w//n8+fB54HHgAeAB8AD/AH8APwB/AfwB8APgA+B/4H/g++P5//H/4P/AP 0.59:4Af4H/w//H8+fB54HngAeAB8AD7AH8APwB/APwB8APgA+B74H/g++P5//H/4P+AP 0.56:4Af4H/w//j8+fh58H3wOfAB8AD7AH8AfwH8AfgD4APgf+B/4H/g+fP5//D/4H/AH 0.68:4Af4H/w//j8+fB58HngeeAB8AD7AH8AfwD8AfAD4APgP+B/4Hvg+fP5//D/4H+AH 0.65:8AP+H/4//n8OfwB+AHwAfAB+AD/wH/Af8D/wfwB+APwA/AD8AfwPf/9//z//H/gD 0.53:8A/8P/5//v/+/n/+f/wA/gD/gH+AP4B/gH8A/gD+f/x//H/8f/7///5//n/8P/AP 0.55:4A/4H3w+HngOcA5wAHAAcABwADjAH+AP4B8APgBwAPAA4ADgB+AP8B5wfH74P/AP 0.57:4Af4H/w/HHgecA5wDnAOcAB4ADzAH8AfgH8AeADwAOAH4AfgDuAO8B54/D/4H+AH","4":"0.8:AB8AH4AfgB/AH8Af4B7wHnAeeB44HjweHB4eHg4eDx7///////8AHgAeAB4AHgAe 0.65:AB+AH4AfwB/AH8Af4B7wHnAeeB44HjweHB4eHg4eDx7///////8AHgAeAB4AHgAe 0.59:AB+AH4AfwB/AH+Af8B5wHngeOB48HhweHh4OHg8e//////////8AHgAeAB4AHgAe 0.72:AD+AP4A/wD/AP+A+8D5wPng+OD48Phw+Dj4OPg8+//////////8APgA+AD4APgA+ 0.75:gB+AH8AfwB/gH+Af8B9wH3gfOB88HxwfHh8PHwcf/////////////wAfAB8AHwAf 0.57:4D/gP+A/8D/wP/A/+D/4P/g/eD98P3w/fD8+Pz4/Pj///////////wA/AD8APwA/ 0.62:ABwAHgAfAB+AH4AdwB3AHGAccBwwHDgcGBwcHA4cBhz/////ABwAHAAcABwAHAAc 0.59:ABwAHgAfAB+AH4AfwB3gHGAccBw4HBwcHBwOHAcc////////AB4AHAAcABwAHAAc","5":"0.71:/n/+f/5/PgAeAB4AHgAeAN4P/h/+P/5/PvwA+AD4APgA+AD4H/gffP5//D/4H/AH 0.6:/n/+f/5/PgAeAB4AHgAeAN4P/h/+P/5/PnwA+AD4APgA+Az4H/g/fP5//D/4H/AH 0.57:/H/8f/x//H88ABwAHgAeAN4P/h/+P/5/PnwA+AD4APgA+B/4H3w/fP4//D/4H/AH 0.69:+H/4f/h//H88ABwAHAAcANwP/j/+P35/HnwA+AD4APgA+B/4H/g+fP5//D/4H/AH 0.68:/j/+P/4//j8+AB4AHgAeAP4P/h/+P/5/An4A/AD8APwA/AD8A36ff/8//z/+H/AD 0.53:/n/+f/5//n9+AH4AfgD+H/4//n/+f37+AP4A/gD+P/4//j/+f/7/f/9//n/8P/AP 0.57:/j/+Pw4ADgAOAA4ADgAOAA4A7g/+Hx48DngAcABwAPAA8ADwB3AHcA54fj78H/AH 0.58:+H/8f/w/HAAcABwADAAMAMwH/h/+Px58DngAcADwAOAA4AbwB3AOcB54/D/4H/AH","6":"0.69:wA/wH/g//H98fD54HgAeAB8A3x//P/9/f34//B/4H/gf+B74Pvg+/Px/+D/wH+AP 0.56:4A/wH/g//H8+fB54HgAfAB8Azx//P/9/f34ffB/4H/gf+B/4Hvg+fPx//D/4H+AH 0.56:4A/wH/g//H8+fD54HgAfAJ8H/x//P/9/P3wf+B/4H/gf+B74Hvg+fPx//D/4H+AH 0.67:wA/wH/g//H98fD54HgAeAB8A3x//P/9/f34f+B/4H/gf+B/4Hvh+fPx//D/4H+AH 0.69:gA/gf/B//H/8cH4APgAeAJ8H/x//P/9/f3w/+D/4P/g++D74Pvh+fPx/+D/wH8AH 0.53:8A/8P/x//n9+fj98P3w/AD8APw//P/9//39//z/+P/4//j/+P/5/f/5//j/8P/AP 0.54:wA/wP/g+PHgecA4ADgAGAIcH5x//Px94D3AP8AfgB+AH4A7gDvAOcBx4fD74H+AH 0.56:wAfwH/g/PHgecA5wDgAPAIcD5w/3Pz98H3gPcA/wB+AH4A/wDnAOcBw4/D/4H+AH","7":"0.7://////////8AeAB8ADwAPgAeAA+AD4AHwAfAB+AD4APgAfAB8AHwAfAB8AD4APgA 0.57://////////8A+AB4ADwAPgAeAB+AD4APwAfAB8AD4APgA/AB8AHwAfAB8ADwAPAA 0.6://////////8AeAA8AD4AHgAPAA+AB8AHwAPgA+AD4AHwAfAB8ADwAPgA+AD4APgA 0.72://////////8AeAB8ADwAHgAfAA+AD4AHwAfAA8AD4APgAeAB8AHwAPAA8ADwAPgA 0.68://///////////wB8AH4APgA+AB8AH4AfgA/AD8AHwAfgB+AD8APwA/AB+AH4APgA 0.51:///////////+/wB/AH+AP4A/wB/AH+AP4A/wB/AH+Af4A/gD/AH8AfwB/AH+Af4B 0.55://///wDwAHAAeAA4ABwAHAAOAA4AB4AHgAOAA8ABwAHAAeAB4ADgAOAA8ADwAPAA 0.58:////////AHAAeAA4ABwAHgAOAAcAB4ADgAPAAcAB4AHgAOAA8ABwAHAAcAB4AHgA","8":"0.7:8A/4H/w/fn4efB54HngeeD58fD74H/AP/D9+fh54H/gf+B/4H/gf+H5+/j/4H/AP 0.59:8Af4H/w/fn4+fB54HngeeD58fD74H/AP/D9+fh54H/gf+B/4H/gfeH5+/j/4H/AH 0.56:4Af4H/w//H8+fD54HngeeD58fD74H/g//H8+/B/4H/gf+B/4H/g+/P5//D/4H+AH 0.7:4Af4H/w//D8+fB54HngeeB54PDz4H/gf/D8+fB/4H/gP+B/4H/g+fP5//D/4H+AH 0.69:4Af4H/w//n8+fD58HnwefD58/D/8H/gf/D9+fh58H/gf+B/4H/g/fP5//j/4H+AH 0.52:8A/8P/5//3///3/+P/5//n9+/n/8P/4//n9//n/+P/4//j/+f/7/f/5//n/8P/AP 0.56:8Af4H3w+HngOcA5wDnAOcA44PDz4H/AP/D8eOA5wB3AH8AfwB3APcA54fj78H/AH 0.56:4Af4H/w/HjwOeA5wDnAOeB44PD74H/gffj4eeA9wB/AH8AfwB3APcB54/D/4H+AH","9":"0.69:4Af4H/w//j8+fB98H/gf+B/4H/g//H7+/v/8//j74PgA+AB4Hnw+fP4//B/4D/AH 0.58:4Af4H/w//j8+fB94H/gf+B/4H/g/+H7+/v/8//j74PgA+AB4Hnw+fP4//B/4D/AH 0.56:4Af4H/w//j8+fB94H/gf+B/4H/gf+D78/v/8//j/4PkA+AB4Hnw+fP4//B/4D+AH 0.68:4Af4H/w//j8+fB54H3gP+A/4H/ge+D78/v/8//j74PkAeAB4Hnw+Pv4//B/4D/AH 0.69:wAPwD/wf/j8+fj58H3wf+B/4H/w//H7+/v/8//j/4PkAeAB8AH4OP/4//h/+B/AB 0.53:8A/8P/x//n9+fn/+f/x//H/8f/x//v7//v/8//j9APwA/D78Pvx+fv5//j/8P/AP 0.55:4Af4H3w+HjgOcA5wD3AH4AfgDvAO8A7wHvh8/vjv8OMAcABwAHAOOB44PB/4D/AH 0.56:4Af4D/wfHjwOeA9wB3AHcAdwB/AP8A74Hvz8f/h3wHEAcABwBzgOOA4c/B/8D/AD"};

  // repère les rangées (ou colonnes) de grands caractères, clairs ou foncés, dans une image en gris
  // ---- moteur de lecture : chaque caractère est comparé à des modèles de lettres et de chiffres
  var COLS = 16, LIGS = 24, modeles = null;
  // flou léger puis mise à moyenne nulle et norme 1 : la comparaison devient une corrélation
  function empreinte(g) {
    var v = new Float32Array(COLS * LIGS), moy = 0, norme = 0, i, x, y;
    for (y = 0; y < LIGS; y++) for (x = 0; x < COLS; x++) {
      var s = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var a = x + dx, b = y + dy;
        if (a >= 0 && a < COLS && b >= 0 && b < LIGS) s += g[b * COLS + a] * (2 - Math.abs(dx)) * (2 - Math.abs(dy));
      }
      v[y * COLS + x] = s / 16; moy += s / 16;
    }
    moy /= v.length;
    for (i = 0; i < v.length; i++) { v[i] -= moy; norme += v[i] * v[i]; }
    norme = Math.sqrt(norme) || 1;
    for (i = 0; i < v.length; i++) v[i] /= norme;
    return v;
  }
  function preparerModeles() {
    modeles = {};
    var deja = appris();
    Object.keys(MODELES).forEach(function (c) {
      modeles[c] = MODELES[c].split(" ").map(function (m) {
        var p = m.split(":"), bin = atob(p[1]), g = new Float32Array(COLS * LIGS);
        for (var i = 0; i < g.length; i++) g[i] = bin.charCodeAt(i >> 3) >> (i & 7) & 1;
        return { r: +p[0], v: empreinte(g) };
      }).concat(deja[c] || []);
    });
  }
  // ---- apprentissage : les numéros que tu valides servent de nouveaux modèles sur ce téléphone
  var CLE_APPRIS = "goby-modeles-appris";
  // l'apprentissage est arrêté : des formes mal découpées faussaient les lectures suivantes
  function appris() {
    try { localStorage.removeItem(CLE_APPRIS); } catch (e) {}
    return {};
  }
  function apprendre(texte) { retenirSigle(texte.slice(0, 4)); }
  // note de ressemblance d'une forme avec chacun des 36 caractères
  function noter(f, W) {
    var g = new Float32Array(COLS * LIGS), n = new Float32Array(COLS * LIGS), sx, sy;
    // chaque case reçoit la part de pixels allumés (4 x 4 sondages par case)
    var allume = {};
    f.px.forEach(function (q) { allume[q] = 1; });
    for (sy = 0; sy < LIGS * 4; sy++) for (sx = 0; sx < COLS * 4; sx++) {
      var x = f.x0 + Math.floor((sx + 0.5) * f.w / (COLS * 4)), y = f.y0 + Math.floor((sy + 0.5) * f.h / (LIGS * 4));
      var k = (sy >> 2) * COLS + (sx >> 2);
      n[k]++; if (allume[y * W + x]) g[k]++;
    }
    for (var i = 0; i < g.length; i++) g[i] /= n[i];
    var v = empreinte(g), r = f.w / f.h, notes = {};
    f.v = v; f.r = r;
    Object.keys(modeles).forEach(function (c) {
      var mieux = -1;
      modeles[c].forEach(function (m) {
        var s = 0;
        for (var j = 0; j < v.length; j++) s += v[j] * m.v[j];
        s -= 0.18 * Math.abs(Math.log(r / m.r));
        if (s > mieux) mieux = s;
      });
      notes[c] = mieux;
    });
    return notes;
  }
  // ---- image en noir et blanc : chaque pixel est comparé à la moyenne de son voisinage
  function binaire(gris, W, H, clair, rayon, marge) {
    var I = new Float64Array((W + 1) * (H + 1)), b = new Uint8Array(W * H), x, y, s;
    for (y = 0; y < H; y++) for (x = 0, s = 0; x < W; x++) { s += gris[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var x0 = Math.max(0, x - rayon), x1 = Math.min(W, x + rayon + 1), y0 = Math.max(0, y - rayon), y1 = Math.min(H, y + rayon + 1);
      var m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      var v = gris[y * W + x];
      if (clair ? v > m + marge : v < m - marge) b[y * W + x] = 1;
    }
    return b;
  }
  // ---- formes isolées qui ont la taille d'un caractère
  function formes(b, W, H, dedans) {
    var out = [], pile = [];
    for (var d = 0; d < W * H; d++) {
      if (!b[d]) continue;
      var px = [], x0 = W, x1 = 0, y0 = H, y1 = 0;
      b[d] = 0; pile.push(d);
      while (pile.length) {
        var q = pile.pop(), x = q % W, y = (q - x) / W;
        px.push(q);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var a = x + dx, c = y + dy, k = c * W + a;
          if (a >= 0 && a < W && c >= 0 && c < H && b[k]) { b[k] = 0; pile.push(k); }
        }
      }
      var w = x1 - x0 + 1, h = y1 - y0 + 1;
      if (h < 14 || (!dedans && h > H * 0.2) || w > h * 1.3 || w < 3 || px.length < w * h * 0.12) continue;
      out.push({ x0: x0, x1: x1, y0: y0, y1: y1, w: w, h: h, x: (x0 + x1) / 2, y: (y0 + y1) / 2, px: px });
    }
    // le cadre du chiffre de contrôle est retiré : seul le chiffre qu'il entoure reste
    return out.filter(function (f) {
      return f.px.length > f.w * f.h * 0.4 || !out.some(function (g) {
        return g !== f && g.x0 > f.x0 && g.x1 < f.x1 && g.y0 > f.y0 && g.y1 < f.y1 && g.h > f.h * 0.45;
      });
    });
  }
  // ---- chiffre collé à son cadre : la forme située à l'intérieur, sans le bord
  function interieur(f, W) {
    var mx = Math.round(f.w * 0.17), my = Math.round(f.h * 0.13), iw = f.w - 2 * mx, ih = f.h - 2 * my;
    if (iw < 8 || ih < 14) return null;
    var sous = new Uint8Array(iw * ih), ox = f.x0 + mx, oy = f.y0 + my;
    f.px.forEach(function (q) { var a = q % W - ox, c = (q - q % W) / W - oy; if (a >= 0 && a < iw && c >= 0 && c < ih) sous[c * iw + a] = 1; });
    var g = formes(sous, iw, ih, true).sort(function (a, b) { return b.px.length - a.px.length; })[0];
    if (!g || g.h < ih * 0.7) return null;
    return { x0: g.x0 + ox, x1: g.x1 + ox, y0: g.y0 + oy, y1: g.y1 + oy, w: g.w, h: g.h, x: g.x + ox, y: g.y + oy,
      px: g.px.map(function (q) { return (Math.floor(q / iw) + oy) * W + q % iw + ox; }) };
  }
  // ---- forme qui suit « a » dans le sens de lecture (horizontal ou vertical)
  function suivante(a, liste, vertical, ecart) {
    var mieux = null, dist = 1e9;
    for (var i = 0; i < liste.length; i++) {
      var f = liste[i], h = Math.max(a.h, f.h);
      if (Math.min(a.h, f.h) < h * 0.68) continue;
      var avance = vertical ? f.y0 - a.y1 : f.x0 - a.x1;
      if (vertical ? (f.y <= a.y || Math.abs(f.x - a.x) > h * 0.4) : (f.x <= a.x || Math.abs(f.y - a.y) > h * 0.3)) continue;
      if (avance < -h * 0.15 || avance > h * ecart) continue;
      if (avance < dist) { dist = avance; mieux = f; }
    }
    return mieux;
  }
  function suite(depart, liste, vertical, taille) {
    var s = [depart];
    while (s.length < taille) {
      var f = suivante(s[s.length - 1], liste, vertical, 1.1);
      if (!f) return null;
      s.push(f);
    }
    return s;
  }
  // meilleure lecture d'une suite de formes, parmi les caractères permis
  function lire(s, permis, W) {
    var texte = "", somme = 0, pire = 1;
    for (var i = 0; i < s.length; i++) {
      var f = s[i], choix = permis(i), mieux = -1, car = "";
      if (!f.notes) f.notes = noter(f, W);
      for (var k = 0; k < choix.length; k++) if (f.notes[choix[k]] > mieux) { mieux = f.notes[choix[k]]; car = choix[k]; }
      texte += car; somme += mieux; pire = Math.min(pire, mieux);
    }
    return { texte: texte, somme: somme, pire: pire };
  }
  // ---- chiffre de contrôle officiel des conteneurs (ISO 6346)
  function controle(t) {
    var s = 0;
    for (var i = 0; i < 10; i++) {
      var v = i < 4 ? 10 : +t[i];
      if (i < 4) { for (var c = 65; c < t.charCodeAt(i); c++) { v++; if (v % 11 === 0) v++; } }
      s += v * Math.pow(2, i);
    }
    return s % 11 % 10;
  }
  // ---- sigles de propriétaires courants : un conteneur porte presque toujours l'un d'eux
  var SIGLES = ("APHU APZU AMFU AMCU BEAU BMOU BSIU CAAU CAIU CARU CBHU CCLU CGMU CMAU CRSU CRXU CSLU CSNU CSQU CXDU CXRU " +
    "DFSU DRYU ECMU EGHU EGSU EISU EITU EMCU FBIU FCIU FFAU FSCU GAOU GATU GCXU GESU GLDU HAMU HASU HDMU HJCU HLBU HLXU HMCU " +
    "IPXU KKFU KKTU KMTU MAEU MAGU MEDU MIEU MNBU MOAU MOFU MOTU MRKU MRSU MSCU MSDU MSKU MSMU MSNU MWCU NYKU OOCU OOLU " +
    "PCIU PONU SEGU SEKU SUDU SZLU TCKU TCLU TCNU TEMU TGBU TGHU TLLU TRHU TRIU TTNU TXGU UACU UESU UETU WHLU WHSU XINU YMLU YMMU ZCSU ZIMU").split(" ");
  var CLE_SIGLES = "goby-sigles";
  function siglesVus() {
    try { return JSON.parse(localStorage.getItem(CLE_SIGLES)) || []; } catch (e) { return []; }
  }
  function retenirSigle(sg) {
    var v = siglesVus();
    if (SIGLES.indexOf(sg) >= 0 || v.indexOf(sg) >= 0 || !/^[A-Z]{3}[UJZ]$/.test(sg)) return;
    try { localStorage.setItem(CLE_SIGLES, JSON.stringify(v.concat(sg).slice(-200))); } catch (e) {}
  }
  // sigle connu dont les formes sont les plus proches, et qui passe le contrôle s'il est lisible
  function sigleConnu(a, reste) {
    var meilleur = null;
    SIGLES.concat(siglesVus()).forEach(function (sg) {
      var somme = 0;
      for (var i = 0; i < 4; i++) somme += a.s[i].notes[sg[i]] || 0;
      var perte = (a.m.somme - somme) / 4;
      if (perte > 0.16 || (meilleur && perte >= meilleur.perte)) return;
      if (reste.length === 7 && controle(sg + reste) !== +reste[6]) return;
      meilleur = { sg: sg, perte: perte };
    });
    return meilleur;
  }
  // ---- cherche sigle + 6 chiffres + contrôle ; seules les lectures au contrôle juste sont gardées
  function chercher(liste, W, trouves, lues) {
    var LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", CHIFFRES = "0123456789";
    [false, true].forEach(function (vertical) {
      var sigles = [], nombres = [];
      liste.forEach(function (f) {
        var s = suite(f, liste, vertical, 4), m;
        if (s) { m = lire(s, function (i) { return i === 3 ? "UJZ" : LETTRES; }, W); if (m.pire > 0.22) sigles.push({ s: s, m: m }); }
        s = suite(f, liste, vertical, 6);
        if (!s) return;
        m = lire(s, function () { return CHIFFRES; }, W);
        if (m.pire > 0.35) nombres.push({ s: s, m: m, seul: true });
        var c = suivante(s[5], liste, vertical, 2.5);
        if (!c) return;
        [c, interieur(c, W)].forEach(function (d) {
          if (!d) return;
          m = lire(s.concat(d), function () { return CHIFFRES; }, W);
          if (m.pire > 0.35) nombres.push({ s: s, m: m, d: d });
        });
      });
      sigles.forEach(function (a) {
        nombres.forEach(function (n) {
          var u = a.s[3], d = n.s[0], h = Math.max(u.h, d.h);
          if (Math.min(u.h, d.h) < h * 0.75) return;
          // le numéro suit le sigle, sur la même ligne (ou la même colonne)
          var avance = vertical ? d.y0 - u.y1 : d.x0 - u.x1, travers = vertical ? d.x - u.x : d.y - u.y;
          if (avance < 0 || avance > h * 6 || Math.abs(travers) > h * 0.6) return;
          var t = a.m.texte + n.m.texte;
          // sans chiffre de contrôle juste : la lecture est gardée à part, à vérifier
          var sur = !n.seul && controle(t) === +t[10];
          var note = (a.m.somme + n.m.somme) / t.length;
          var toutes = a.s.concat(n.s);
          var connu = sigleConnu(a, t.slice(4));
          if (connu) {
            t = connu.sg + t.slice(4);
            sur = !n.seul && connu.perte < 0.08;
            note += 0.05 - connu.perte / 2;
            if (!sur) t = t.slice(0, 10) + "?";
          } else if (!sur) {
            // contrôle faux : on essaie de changer UN caractère hésitant (O/D, 8/B, 5/6…) pour retomber juste
            var meilleur = null, perte = 0.08;
            if (!n.seul) for (var i = 0; i < 11; i++) {
              var f = i < 10 ? toutes[i] : n.d, permis = i === 3 ? "UJZ" : i < 4 ? LETTRES : CHIFFRES;
              for (var k = 0; k < permis.length; k++) {
                if (permis[k] === t[i]) continue;
                var e = f.notes[t[i]] - f.notes[permis[k]], essai = t.slice(0, i) + permis[k] + t.slice(i + 1);
                if (e < perte && controle(essai) === +essai[10]) { perte = e; meilleur = essai; }
              }
            }
            // une correction reste « à vérifier »
            if (meilleur) { t = meilleur; note += 0.02 - perte / 11; }
            t = t.slice(0, 10) + "?";
          }
          if (note > 0.6 && !(trouves[t] >= note)) { trouves[t] = note; lues[t] = toutes; }
        });
      });
    });
  }

  function charger(fichier) {
    return new Promise(function (ok, ko) {
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(img.src); ok(img); };
      img.onerror = ko;
      img.src = URL.createObjectURL(fichier);
    });
  }
  // photo penchée : l'image est redressée de quelques degrés
  function tourner(gris, W, H, degres) {
    var a = degres * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), out = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var dx = x - W / 2, dy = y - H / 2;
      var u = Math.max(0, Math.min(W - 1, Math.round(W / 2 + dx * co - dy * si)));
      var v = Math.max(0, Math.min(H - 1, Math.round(H / 2 + dx * si + dy * co)));
      out[y * W + x] = gris[v * W + u];
    }
    return out;
  }
  // zone : partie de la photo encadrée au doigt (fractions de l'image), ou rien
  function lireNumero(fichier, zone) {
    return charger(fichier).then(function (image) {
      var z = zone || { x: 0, y: 0, w: 1, h: 1 };
      var sw = image.width * z.w, sh = image.height * z.h;
      var k = Math.min(zone ? 2 : 1, 1600 / Math.max(sw, sh));
      var c = document.createElement("canvas");
      var W = c.width = Math.round(sw * k), H = c.height = Math.round(sh * k);
      var x = c.getContext("2d");
      x.drawImage(image, image.width * z.x, image.height * z.y, sw, sh, 0, 0, W, H);
      var p = x.getImageData(0, 0, W, H).data, gris = new Uint8Array(W * H);
      for (var i = 0; i < W * H; i++) gris[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
      var meilleur = null, angles = [0, -4, 4, -8, 8];
      for (var j = 0; j < angles.length; j++) {
        var r = decoder(angles[j] ? tourner(gris, W, H, angles[j]) : gris, W, H, !!zone);
        if (r && (!meilleur || (r.sur && !meilleur.sur) || (r.sur === meilleur.sur && r.note > meilleur.note))) meilleur = r;
        if (meilleur && meilleur.sur) break;
      }
      return meilleur;
    });
  }
  // cadrage au doigt : le lecteur ne voit que le numéro, sans le reste du conteneur
  function cadrer(fichier, suite) {
    var fond = document.body.appendChild(document.createElement("div"));
    fond.setAttribute("data-gm", "1");
    fond.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;background:#0a0f1e";
    var aide = fond.appendChild(document.createElement("div"));
    aide.textContent = "Glisse le doigt pour encadrer le numéro";
    aide.style.cssText = "color:#fff;font-weight:700";
    var cadre = fond.appendChild(document.createElement("div"));
    cadre.style.cssText = "position:relative;touch-action:none;line-height:0;overflow:hidden";
    var img = cadre.appendChild(document.createElement("img"));
    img.src = URL.createObjectURL(fichier);
    img.draggable = false;
    img.style.cssText = "max-width:100%;max-height:65vh;-webkit-user-select:none;-webkit-touch-callout:none;pointer-events:none";
    var boite = cadre.appendChild(document.createElement("div"));
    boite.style.cssText = "position:absolute;display:none;border:3px solid #22d38a;box-sizing:border-box;pointer-events:none";
    var debut = null, zone = null;
    function point(e) {
      var b = img.getBoundingClientRect();
      return { x: Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), y: Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)) };
    }
    cadre.addEventListener("pointerdown", function (e) { debut = point(e); zone = null; cadre.setPointerCapture(e.pointerId); });
    cadre.addEventListener("pointermove", function (e) {
      if (!debut) return;
      var p = point(e);
      zone = { x: Math.min(p.x, debut.x), y: Math.min(p.y, debut.y), w: Math.abs(p.x - debut.x), h: Math.abs(p.y - debut.y) };
      boite.style.display = "block";
      ["left", "top", "width", "height"].forEach(function (n, i) { boite.style[n] = [zone.x, zone.y, zone.w, zone.h][i] * 100 + "%"; });
    });
    cadre.addEventListener("pointerup", function () { debut = null; });
    [["Lire", "#147d55"], ["Annuler", "#596579"]].forEach(function (d, i) {
      var b = fond.appendChild(document.createElement("button"));
      b.type = "button";
      b.className = "gm-x";
      b.textContent = d[0];
      b.style.cssText = "width:100%;max-width:360px;padding:15px;border:0;border-radius:13px;color:#fff;font-size:17px;font-weight:800;background:" + d[1];
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        URL.revokeObjectURL(img.src);
        fond.remove();
        suite(i === 0, zone && zone.w > 0.05 && zone.h > 0.03 ? zone : null);
      });
    });
  }
  function decoder(gris, W, H, cadre) {
    if (!modeles) preparerModeles();
    var trouves = {}, lues = {};
    var essais = [[true, 40, 25], [true, 80, 35], [false, 40, 25], [true, 25, 18], [true, 120, 50], [false, 80, 35], [false, 25, 18], [false, 120, 50]];
    for (var e = 0; e < essais.length; e++) {
      var r = essais[e];
      chercher(formes(binaire(gris, W, H, r[0], r[1], r[2]), W, H, cadre), W, trouves, lues);
      // lecture nette et contrôle juste : inutile de continuer
      if (e && Object.keys(trouves).some(function (t) { return t[10] !== "?" && trouves[t] > 0.75; })) break;
    }
    var tri = Object.keys(trouves).sort(function (a, b) { return trouves[b] - trouves[a]; });
    var surs = tri.filter(function (t) { return t[10] !== "?"; });
    // d'abord une lecture confirmée par le contrôle, sinon les 4 lettres et 6 chiffres les mieux lus
    var t = surs[0] || tri[0];
    if (!t) return null;
    var sur = !!surs[0] && !(surs[1] && trouves[surs[0]] - trouves[surs[1]] < 0.03);
    return { s: t.slice(0, 4), n: t.slice(4, 10), c: sur ? t[10] : "", sur: sur, note: trouves[t], formes: lues[t] };
  }

  // ---- MOTEUR PaddleOCR (réseau de neurones) : tourne sur le téléphone, la photo n'est envoyée nulle part
  var ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.26.0/dist/";
  var DEPOT = "https://raw.githubusercontent.com/PT-Perkasa-Pilar-Utama/ppu-paddle-ocr/d0525570a5c83c2e65d897bdb6906fb463fe0aa6/models/";
  var PERMIS = /^[0-9A-Z]$/, paddle = null;

  function telecharger(nom) {
    var url = DEPOT + nom;
    function reseau() {
      return fetch(url).then(function (r) { if (!r.ok) throw new Error(nom + " " + r.status); return r; });
    }
    // gardé sur le téléphone après le premier téléchargement
    var reponse = window.caches ? caches.open("goby-ocr").then(function (c) {
      return c.match(url).then(function (deja) {
        return deja || reseau().then(function (r) { c.put(url, r.clone()).catch(function () {}); return r; });
      });
    }).catch(reseau) : reseau();
    return reponse.then(function (r) { return r.arrayBuffer(); });
  }
  function chargerPaddle() {
    if (paddle) return paddle;
    paddle = import(ORT + "ort.wasm.min.mjs").then(function (ort) {
      ort.env.wasm.wasmPaths = ORT;
      ort.env.wasm.numThreads = 1;
      function session(nom) {
        return telecharger(nom).then(function (b) { return ort.InferenceSession.create(new Uint8Array(b)); });
      }
      // l'une après l'autre : moins de mémoire d'un coup sur iPhone
      return session("PP-OCRv5_mobile_det_infer.onnx").then(function (det) {
        return session("paddleocr-recognition.onnx").then(function (rec) {
          return telecharger("ppocrv5_en_dict.txt").then(function (b) {
            return { ort: ort, det: det, rec: rec, dico: new TextDecoder().decode(b).split("\n") };
          });
        });
      });
    });
    paddle.catch(function () { paddle = null; });
    return paddle;
  }
  var toiles = [];
  function liberer() { toiles.splice(0).forEach(function (c) { c.width = c.height = 0; }); }
  function toile(w, h) {
    var c = document.createElement("canvas");
    toiles.push(c);
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function tenseur(m, c, moy, ecart) {
    var W = c.width, H = c.height, p = c.getContext("2d").getImageData(0, 0, W, H).data, d = new Float32Array(3 * W * H);
    for (var i = 0; i < W * H; i++) for (var k = 0; k < 3; k++) d[k * W * H + i] = (p[4 * i + k] / 255 - moy[k]) / ecart[k];
    return new m.ort.Tensor("float32", d, [1, 3, H, W]);
  }
  // zones de texte de l'image
  function detecter(m, image, cote) {
    var k = Math.min(1, cote / Math.max(image.width, image.height));
    var c = toile(Math.max(32, Math.round(image.width * k / 32) * 32), Math.max(32, Math.round(image.height * k / 32) * 32));
    c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
    var entree = {};
    entree[m.det.inputNames[0]] = tenseur(m, c, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]);
    return m.det.run(entree).then(function (res) {
      var carte = res[m.det.outputNames[0]].data, W = c.width, H = c.height, vu = new Uint8Array(W * H), boites = [];
      var ex = image.width / W, ey = image.height / H;
      for (var d = 0; d < W * H; d++) {
        if (vu[d] || carte[d] < 0.3) continue;
        var pile = [d], x0 = W, x1 = 0, y0 = H, y1 = 0; vu[d] = 1;
        while (pile.length) {
          var q = pile.pop(), x = q % W, y = (q - x) / W;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W].forEach(function (v) {
            if (v >= 0 && v < W * H && !vu[v] && carte[v] >= 0.3) { vu[v] = 1; pile.push(v); }
          });
        }
        var w = x1 - x0 + 1, h = y1 - y0 + 1;
        if (w < 6 || h < 6) continue;
        // la zone trouvée est plus étroite que le texte : on l'élargit
        var g = w * h * 1.6 / (2 * (w + h));
        var a = Math.max(0, x0 - g) * ex, b = Math.max(0, y0 - g) * ey;
        boites.push({ x: a, y: b, w: Math.min(W, x1 + g) * ex - a, h: Math.min(H, y1 + g) * ey - b });
      }
      return boites.sort(function (a, b) { return b.w * b.h - a.w * a.h; }).slice(0, 25);
    });
  }
  // lecture d'une ligne : seuls les chiffres et les majuscules sont permis
  function reconnaitre(m, image) {
    var H = 48, w = Math.max(16, Math.min(960, Math.round(image.width * H / image.height)));
    var c = toile(Math.max(320, w), H), x = c.getContext("2d");
    x.fillStyle = "#808080"; x.fillRect(0, 0, c.width, H);
    x.drawImage(image, 0, 0, w, H);
    var entree = {};
    entree[m.rec.inputNames[0]] = tenseur(m, c, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);
    return m.rec.run(entree).then(function (res) {
      var t = res[m.rec.outputNames[0]], pas = t.dims[1], n = t.dims[2], d = t.data, texte = "", probas = [], avant = 0;
      for (var i = 0; i < pas; i++) {
        var choix = 0, mieux = d[i * n];
        for (var k = 1; k < n; k++) if (d[i * n + k] > mieux && PERMIS.test(m.dico[k] || "")) { mieux = d[i * n + k]; choix = k; }
        if (choix && choix !== avant) { texte += m.dico[choix]; probas.push(mieux); }
        avant = choix;
      }
      return { texte: texte, probas: probas };
    });
  }
  function decouper(image, b) {
    var c = toile(b.w, b.h);
    c.getContext("2d").drawImage(image, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
    return c;
  }
  // numéro écrit lettre sous lettre : les caractères sont découpés puis remis côte à côte
  function aligner(c) {
    var W = c.width, H = c.height, p = c.getContext("2d").getImageData(0, 0, W, H).data, gris = new Uint8Array(W * H);
    for (var i = 0; i < W * H; i++) gris[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
    var mieux = [];
    [true, false].forEach(function (clair) {
      var f = formes(binaire(gris, W, H, clair, Math.max(10, Math.round(W / 2)), 25), W, H, true)
        .filter(function (f) { return f.h > W * 0.25 && f.h < W * 1.6; }).sort(function (a, b) { return a.y - b.y; });
      if (f.length > mieux.length) mieux = f;
    });
    if (mieux.length < 4) return null;
    var hm = mieux.map(function (f) { return f.h; }).sort(function (a, b) { return a - b; })[mieux.length >> 1];
    var marge = Math.round(hm * 0.15);
    var out = toile(mieux.reduce(function (s, f) { return s + f.w + marge; }, marge), hm + 2 * marge), x = out.getContext("2d"), pos = marge;
    x.drawImage(c, 0, 0, 1, 1, 0, 0, out.width, out.height); // fond de la même couleur
    mieux.forEach(function (f) {
      x.drawImage(c, f.x0, f.y0, f.w, f.h, pos, marge, f.w, hm);
      pos += f.w + marge;
    });
    return out;
  }
  // confusions habituelles, corrigées selon la place (lettre ou chiffre)
  var EN_LETTRE = { "0": "O", "1": "I", "2": "Z", "5": "S", "6": "G", "8": "B" };
  var EN_CHIFFRE = { O: "0", D: "0", Q: "0", I: "1", L: "1", Z: "2", S: "5", G: "6", B: "8" };
  // réunit sigle, 6 chiffres et chiffre de contrôle à partir des lignes lues
  function assembler(lignes) {
    var sigles = [], nombres = [], cles = [], connus = SIGLES.concat(siglesVus());
    lignes.forEach(function (l) {
      var t = l.texte, i, j, v;
      function note(a, n) { var s = 0; for (var k = a; k < a + n; k++) s += l.probas[k]; return s / n; }
      for (i = 0; i + 4 <= t.length; i++) {
        v = "";
        for (j = 0; j < 4; j++) v += EN_LETTRE[t[i + j]] || t[i + j];
        if (/^[A-Z]{3}[UJZ]$/.test(v)) sigles.push({ v: v, l: l, fin: i + 4, note: note(i, 4) - 0.05 * (v !== t.substr(i, 4)) + 0.2 * (connus.indexOf(v) >= 0) });
      }
      for (i = 0; i + 6 <= t.length; i++) {
        v = "";
        for (j = 0; j < 7 && i + j < t.length; j++) v += EN_CHIFFRE[t[i + j]] || t[i + j];
        if (/^\d{6}/.test(v)) nombres.push({ v: v.slice(0, 6), c: /^\d{7}/.test(v) ? v[6] : "", l: l, debut: i, note: note(i, 6) });
      }
      v = EN_CHIFFRE[t] || t;
      if (/^\d$/.test(v)) cles.push({ v: v, l: l });
    });
    // « b » suit « a » : sur la même ligne à droite, ou juste en dessous
    function suit(a, b) {
      var h = Math.min(a.h, a.w) || a.h, dx = b.x + b.w / 2 - (a.x + a.w / 2), dy = b.y + b.h / 2 - (a.y + a.h / 2);
      return (dx > 0 && Math.abs(dy) < h * 0.8 && b.x - (a.x + a.w) < h * 6) || (dy > 0 && b.y - (a.y + a.h) < h * 3 && Math.abs(dx) < Math.max(a.w, b.w));
    }
    var lus = [];
    sigles.forEach(function (s) {
      nombres.forEach(function (n) {
        if (s.l === n.l ? n.debut < s.fin || n.debut > s.fin + 2 : !suit(s.l.b, n.l.b)) return;
        var c = n.c;
        if (!c) cles.forEach(function (k) { if (!c && k.l !== n.l && suit(n.l.b, k.l.b)) c = k.v; });
        var sur = c !== "" && controle(s.v + n.v) === +c;
        var note = (s.note * 4 + n.note * 6) / 10;
        lus.push({ nb: n.l.b, s: s.v, n: n.v, c: sur ? c : "", sur: sur, note: note, rang: note + (sur ? 1 : 0) });
      });
    });
    lus.sort(function (a, b) { return b.rang - a.rang; });
    var r = lus[0];
    if (!r) return null;
    // deux numéros différents et aussi crédibles : à vérifier
    if (r.sur && lus.some(function (a) { return a.sur && a.s + a.n !== r.s + r.n && r.note - a.note < 0.05; })) { r.sur = false; r.c = ""; }
    return r;
  }
  // chiffre de contrôle dans son cadre, juste après le numéro : on lit l'intérieur du cadre
  function lireCle(m, image, b) {
    var x = Math.max(0, b.x + b.w - b.h * 0.3), y = Math.max(0, b.y - b.h * 0.25);
    var c = decouper(image, { x: x, y: y, w: Math.min(image.width - x, b.h * 2.2), h: Math.min(image.height - y, b.h * 1.5) });
    if (c.width < 10) return Promise.resolve("");
    var W = c.width, H = c.height, p = c.getContext("2d").getImageData(0, 0, W, H).data, gris = new Uint8Array(W * H);
    for (var i = 0; i < W * H; i++) gris[i] = 0.299 * p[4 * i] + 0.587 * p[4 * i + 1] + 0.114 * p[4 * i + 2];
    var dedans = null;
    [true, false].forEach(function (clair) {
      formes(binaire(gris, W, H, clair, Math.max(10, Math.round(H / 2)), 25), W, H, true)
        .sort(function (a, b) { return b.h * b.w - a.h * a.w; }).forEach(function (f) {
          if (dedans || f.h < b.h * 0.5 || f.w < f.h * 0.4) return;
          dedans = interieur(f, W);
        });
    });
    if (!dedans) return Promise.resolve("");
    var mx = dedans.h * 0.25, my = dedans.h * 0.15;
    var chiffre = decouper(c, { x: dedans.x0 - mx, y: dedans.y0 - my, w: dedans.w + 2 * mx, h: dedans.h + 2 * my });
    return reconnaitre(m, chiffre).then(function (l) {
      var v = EN_CHIFFRE[l.texte] || l.texte;
      return /^\d$/.test(v) && l.probas[0] > 0.6 ? v : "";
    });
  }
  function lirePaddle(fichier, zone) {
    return Promise.all([chargerPaddle(), charger(fichier)]).then(function (v) {
      var m = v[0], photo = v[1], z = zone || { x: 0, y: 0, w: 1, h: 1 };
      var sw = photo.width * z.w, sh = photo.height * z.h, k = Math.min(zone ? 2 : 1, 1920 / Math.max(sw, sh));
      var image = toile(sw * k, sh * k);
      image.getContext("2d").drawImage(photo, photo.width * z.x, photo.height * z.y, sw, sh, 0, 0, image.width, image.height);
      // d'abord en petit (rapide) ; en plus grand seulement si rien n'est confirmé
      function essayer(cote) { return detecter(m, image, cote).then(function (boites) {
        // cadrage serré : tout le cadre est aussi lu comme une seule ligne
        if (zone && image.width > image.height * 2.5) boites.push({ x: 0, y: 0, w: image.width, h: image.height });
        var lignes = [];
        return boites.reduce(function (file, b) {
          return file.then(function () {
            var deja = assembler(lignes);
            if (deja && deja.sur && deja.note > 0.9) return;
            var c = decouper(image, b), essais = [c];
            if (b.h > b.w * 2) {
              essais = [aligner(c)].filter(Boolean);
              [1, -1].forEach(function (sens) { // texte couché sur le côté
                var t = toile(c.height, c.width), x = t.getContext("2d");
                x.translate(t.width / 2, t.height / 2); x.rotate(sens * Math.PI / 2); x.drawImage(c, -c.width / 2, -c.height / 2);
                essais.push(t);
              });
            }
            return essais.reduce(function (f, e) {
              return f.then(function () { return reconnaitre(m, e); }).then(function (l) { if (l.texte) { l.b = b; lignes.push(l); } });
            }, Promise.resolve());
          });
        }, Promise.resolve()).then(function () {
          var r = assembler(lignes);
          if (!r || r.sur) return r;
          return lireCle(m, image, r.nb).then(function (c) {
            if (c !== "" && controle(r.s + r.n) === +c) { r.c = c; r.sur = true; }
            return r;
          });
        });
      }); }
      return essayer(736).then(function (r) {
        if (r && r.sur) return r;
        return essayer(960).then(function (g) { return g && (g.sur || !r) ? g : r; });
      });
    });
  }
  // lecture par PaddleOCR uniquement
  function lireMeilleur(fichier, zone) {
    var delai = new Promise(function (ok, ko) { setTimeout(function () { ko(new Error("trop long")); }, 90000); });
    return Promise.race([lirePaddle(fichier, zone), delai]).then(function (r) { liberer(); return r; },
      function (e) { liberer(); throw e; });
  }

  // le numéro lu part directement en recherche ; s'il n'est pas confirmé, un message le signale
  var CLE_ALERTE = "goby-a-verifier";
  function rechercher(r, info) {
    var doute = !r.sur || r.verifier;
    var texte = r.s + " " + r.n + (doute ? " : non confirmé, compare avec le conteneur." : " : recherche lancée.");
    info.textContent = texte;
    info.style.color = doute ? "#b45309" : "";
    try { if (doute) sessionStorage.setItem(CLE_ALERTE, texte); else sessionStorage.removeItem(CLE_ALERTE); } catch (e) {}
    retenirSigle(r.s);
    remplir(r);
  }

  function champ(re) {
    return Array.prototype.filter.call(document.querySelectorAll("input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=file]),select"), function (i) {
      return re.test(i.id + " " + i.name + " " + (i.placeholder || "")) && i.getClientRects().length && !i.closest(".popupdiv");
    })[0];
  }
  function remplir(r) {
    var sigle = champ(/sigle/i), numero = champ(/num[ée]ro/i);
    if (!sigle || !numero) return;
    [[sigle, r.s], [numero, r.n]].forEach(function (p) {
      p[0].value = p[1];
      ["input", "keyup", "change"].forEach(function (t) { p[0].dispatchEvent(new Event(t, { bubbles: true })); });
    });
    var go = Array.prototype.filter.call(document.querySelectorAll("button,input[type=button],input[type=submit],a,[onclick]"), function (b) {
      return !b.closest("[data-gm],.popupdiv") && b.getClientRects().length &&
        /^(rechercher|chercher|valider|ok)$/i.test((b.value || b.textContent || "").trim());
    })[0];
    if (go) go.click();
  }

  // ---- texte copié depuis une photo : on en extrait 4 lettres et 6 chiffres (+ contrôle s'il y est)
  function extraire(texte) {
    var t = String(texte || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), re = /(?=([A-Z]{3}[UJZ])(\d{6})(\d?))/g, m, premier = null;
    while ((m = re.exec(t))) {
      var sur = m[3] !== "" && controle(m[1] + m[2]) === +m[3];
      var r = { s: m[1], n: m[2], c: sur ? m[3] : "", sur: sur };
      if (sur) return r;
      premier = premier || r;
      re.lastIndex++;
    }
    return premier;
  }

  function poser() {
    var numero = champ(/num[ée]ro/i);
    if (!numero || !champ(/sigle/i) || document.querySelector(".gx-scan")) return;
    var zone = document.createElement("div");
    zone.className = "gx-scan";
    zone.setAttribute("data-gm", "1");
    zone.style.cssText = "margin:14px 16px;text-align:center";
    var fichier = zone.appendChild(document.createElement("input"));
    fichier.type = "file";
    fichier.accept = "image/*";
    fichier.setAttribute("capture", "environment");
    fichier.style.display = "none";
    var b = zone.appendChild(document.createElement("button"));
    b.type = "button";
    b.className = "gm-x";
    b.textContent = "📷  Photo du numéro";
    b.style.cssText = "display:block;width:100%;padding:16px;border:0;border-radius:14px;background:#1259c3;color:#fff;font-size:17px;font-weight:800";
    var info = zone.appendChild(document.createElement("p"));
    info.setAttribute("data-gm", "1");
    info.style.cssText = "margin:8px 0 0;font-size:14px;font-weight:700";
    b.addEventListener("click", function () { fichier.value = ""; fichier.click(); });
    fichier.addEventListener("change", function () {
      if (!fichier.files[0]) return;
      lancer(null);
    });
    function lancer(cadrage) {
      b.disabled = true;
      info.textContent = "Lecture du numéro… (la première fois, le moteur se télécharge)";
      // le message s’affiche avant le calcul
      new Promise(function (ok) { setTimeout(ok, 60); }).then(function () { return lireMeilleur(fichier.files[0], cadrage); }).then(function (r) {
        b.disabled = false;
        if (!r) {
          info.textContent = "Numéro illisible : encadre-le, ou reprends la photo de près.";
          if (!cadrage) cadrer(fichier.files[0], function (ok, z) { if (ok && z) lancer(z); });
          return;
        }
        rechercher(r, info);
      }).catch(function () {
        b.disabled = false;
        info.textContent = "La lecture de photo n’a pas pu démarrer. Saisis le numéro à la main.";
      });
    }
    var coller = zone.insertBefore(document.createElement("button"), info);
    coller.type = "button";
    coller.className = "gm-x";
    coller.textContent = "📋  Coller le numéro";
    coller.style.cssText = "display:block;width:100%;margin-top:10px;padding:16px;border:0;border-radius:14px;background:#147d55;color:#fff;font-size:17px;font-weight:800";
    function traiter(texte) {
      var r = extraire(texte);
      if (!r) { info.textContent = "Aucun numéro (4 lettres + 6 chiffres) dans le texte copié."; return; }
      info.textContent = "";
      rechercher(r, info);
    }
    coller.addEventListener("click", function () {
      if (!navigator.clipboard || !navigator.clipboard.readText) { info.textContent = "Collage impossible sur ce navigateur."; return; }
      navigator.clipboard.readText().then(traiter).catch(function () { info.textContent = "Collage refusé : touche à nouveau puis « Coller »."; });
    });
    var apres = numero.closest("table") || numero.parentNode;
    apres.parentNode.insertBefore(zone, apres.nextSibling);
    try {
      var alerte = sessionStorage.getItem(CLE_ALERTE);
      if (alerte) { info.textContent = alerte; info.style.color = "#b45309"; sessionStorage.removeItem(CLE_ALERTE); }
    } catch (e) {}
    chargerPaddle().catch(function () {});
  }
  setTimeout(poser, 300);
  setInterval(poser, 1000);
})();

/* =====================================================================================
 *  ÉCRAN DE MISE À JOUR : 25 secondes au premier affichage d'une nouvelle version.
 *  Titre, notes et image viennent de version.json sur GitHub.
 * ===================================================================================== */
(function () {
  "use strict";
  if (window.top !== window) return;
  // la version est lue dans l'en-tête du script : seule la ligne @version est à changer
  var VERSION = "1.7";
  try { VERSION = String(GM_info.script.version || VERSION); } catch (e) {}
  var CLE = "goby-version-installee", DUREE = 25000;
  var NOTES = "https://raw.githubusercontent.com/Karim7665/ProjetG/main/version.json";
  try { if (localStorage.getItem(CLE) === VERSION) return; } catch (e) { return; }

  // style neumorphique : même fond partout, relief par une ombre claire et une ombre foncée
  var BASE = "#e4e9f1", RELIEF = "9px 9px 20px #c3cad8,-9px -9px 20px #ffffff", PETIT = "4px 4px 9px #c3cad8,-4px -4px 9px #ffffff",
    CREUX = "inset 4px 4px 9px #c3cad8,inset -4px -4px 9px #ffffff", ACCENT = "linear-gradient(135deg,#19b5fe,#8a2cf5)";
  var fond = document.createElement("div");
  fond.setAttribute("data-gm", "1");
  fond.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;" +
    "overflow:hidden;touch-action:none;padding:calc(env(safe-area-inset-top,0px) + 12px) 24px calc(env(safe-area-inset-bottom,0px) + 24px);box-sizing:border-box;" +
    "background:" + BASE + ";color:#1d2438;text-align:center;font-family:-apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none";
  function ajoute(parent, tag, css, texte) {
    var e = parent.appendChild(document.createElement(tag));
    e.setAttribute("data-gm", "1");
    e.style.cssText = css;
    if (texte) e.textContent = texte;
    return e;
  }
  var corps = ajoute(fond, "div", "flex:1;min-height:0;width:calc(100% + 48px);padding:22px 24px 4px;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;align-items:center");
  var colonne = "width:100%;max-width:360px;flex-shrink:0;";
  var cadre = ajoute(corps, "div", "display:none;padding:12px;margin:0 0 22px;border-radius:34px;background:" + BASE + ";box-shadow:" + RELIEF + ";flex-shrink:0;line-height:0");
  var image = ajoute(cadre, "img", "display:block;max-width:100%;max-height:25vh;border-radius:24px");
  var titre = ajoute(corps, "div", colonne + "font-size:28px;font-weight:800;letter-spacing:-.5px", "Mise à jour");
  ajoute(corps, "div", "margin-top:10px;padding:6px 16px;border-radius:20px;font-size:13px;font-weight:700;color:#5b4bd6;flex-shrink:0;box-shadow:" + CREUX, "Version " + VERSION);
  var liste = ajoute(corps, "div", colonne + "margin-top:22px;text-align:left;font-size:15px;line-height:1.35");
  function note(texte) {
    var l = ajoute(liste, "div", "display:flex;align-items:center;gap:13px;margin-bottom:13px;padding:13px 15px;border-radius:18px;background:" + BASE + ";box-shadow:" + PETIT);
    ajoute(l, "span", "flex:0 0 26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:800;background:" + ACCENT, "✓");
    ajoute(l, "span", "font-weight:600", texte);
  }
  var bas = ajoute(fond, "div", colonne + "margin-top:14px");
  var piste = ajoute(bas, "div", "height:18px;padding:4px;box-sizing:border-box;border-radius:10px;box-shadow:" + CREUX);
  var barre = ajoute(piste, "div", "width:0;height:100%;border-radius:6px;background:" + ACCENT);
  var etat = ajoute(bas, "div", "margin-top:12px;font-size:14px;font-weight:700;color:#6b7489", "Installation en cours…");

  function bloquer(e) { e.preventDefault(); e.stopPropagation(); }
  var EVTS = ["touchstart", "touchmove", "wheel", "click", "keydown"];
  EVTS.forEach(function (t) { window.addEventListener(t, bloquer, { capture: true, passive: false }); });
  document.documentElement.appendChild(fond);

  fetch(NOTES + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
    if (j.titre) titre.textContent = j.titre;
    if (/^https:\/\//.test(j.image || "")) {
      image.onload = function () { cadre.style.display = "block"; };
      image.src = j.image;
    }
    (j.notes || []).forEach(note);
  }).catch(function () { note("Améliorations et corrections"); });

  var debut = Date.now();
  var minuteur = setInterval(function () {
    var p = Math.min(1, (Date.now() - debut) / DUREE);
    barre.style.width = p * 100 + "%";
    etat.textContent = "Installation en cours… " + Math.round(p * 100) + " %";
    if (!fond.isConnected) document.documentElement.appendChild(fond);
    if (p < 1) return;
    clearInterval(minuteur);
    EVTS.forEach(function (t) { window.removeEventListener(t, bloquer, { capture: true }); });
    fond.remove();
    try { localStorage.setItem(CLE, VERSION); } catch (e) {}
  }, 100);
})();

} // fin de principal()
