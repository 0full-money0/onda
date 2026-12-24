// volta — petits outils partagés. Tout vit dans l'objet V.
'use strict';
const V = window.V = {};
// les erreurs de la page sont gardées (les 30 dernières) : utile pour comprendre un souci sans outils
V.erreurs = [];
const noter = (x) => { if (V.erreurs[V.erreurs.length - 1] !== x && V.erreurs.push(x) > 30) V.erreurs.shift(); };
addEventListener('error', (e) => noter(String(e.message)));
addEventListener('unhandledrejection', (e) => noter('promesse : ' + String(e.reason && e.reason.message || e.reason)));
const T = window.__TAURI__;
V.tauri = !!T;
V.appel = (cmd, args) => (T ? T.core.invoke(cmd, args) : Promise.reject(new Error('hors app')));
V.ecouter = (nom, f) => (T ? T.event.listen(nom, (e) => f(e.payload)) : Promise.resolve());
V.fichierUrl = (chemin) => (T ? T.core.convertFileSrc(chemin) : chemin);
V.$ = (s, r = document) => r.querySelector(s);
V.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
V.el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
V.attendre = (ms) => new Promise((r) => setTimeout(r, ms));
V.borne = (x, a, b) => Math.min(b, Math.max(a, x));
V.duree = (ms) => { if (!(ms > 0)) return '0:00'; const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// comparer deux titres sans accents, casse ni ponctuation
V.plier = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
// le titre sans ce que les plateformes ajoutent : (feat. …), - Single, - Remastered 2011…
V.titrePropre = (t) => (t || '')
  .replace(/\s*[\(\[][^\)\]]*(feat|ft\.|with |remaster|version|live|edit|official|video|audio|lyrics|explicit|clean|mono|stereo|deluxe|bonus)[^\)\]]*[\)\]]/gi, '')
  .replace(/\s+[-–—]\s+(single|ep|remaster(ed)?(\s+\d{4})?|\d{4}\s+remaster(ed)?|radio edit|single version|album version|mono|stereo|explicit|clean|live\b.*)$/i, '')
  .trim();
V.artistePrincipal = (a) => (a || '').split(/\s*(?:,|&| et | x | feat\.?| ft\.?| with )\s*/i)[0].trim();

let toastT = 0;
V.dire = (texte, ms = 4200) => {
  const t = V.$('#toast'); t.textContent = texte; t.classList.add('visible');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('visible'), ms);
};

// Garder une valeur. Quand la mémoire est pleine, on libère des paroles en cache (elles se retéléchargent), jamais tes réglages.
V.garder = (cle, valeur) => {
  for (let essai = 0; essai < 6; essai++) {
    try { localStorage.setItem(cle, valeur); return true; } catch {
      const par = Object.keys(localStorage).filter((k) => /^par\d*:/.test(k) && k !== cle);
      if (!par.length) return false;
      par.slice(0, Math.max(20, par.length >> 2)).forEach((k) => localStorage.removeItem(k));
    }
  }
  return false;
};
try { Object.keys(localStorage).filter((k) => /^par[23]?:/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch {}

// Un petit bus d'évènements entre les modules.
const abonnes = {};
V.sur = (nom, f) => (abonnes[nom] = abonnes[nom] || []).push(f);
V.emettre = (nom, x) => (abonnes[nom] || []).forEach((f) => { try { f(x); } catch (e) { console.error(nom, e); } });

V.web = async (url) => {
  if (T) return JSON.parse(await V.appel('web', { url }));
  return (await fetch(url)).json();
};

// une image chargée, prête à dessiner dans un canvas (les pochettes d'Apple et de Deezer acceptent l'accès croisé)
const images = new Map();
V.image = async (src) => {
  if (!src) throw new Error('pas d\'image');
  if (T && /^https:/.test(src)) {
    if (!images.has(src)) images.set(src, V.appel('web_image', { url: src }));
    try { src = await images.get(src); } catch (e) { images.delete(src); throw e; }
  }
  return charger(src);
};
const charger = (src) => new Promise((ok, ko) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async';
  i.onload = () => ok(i); i.onerror = ko; i.src = src;
});
