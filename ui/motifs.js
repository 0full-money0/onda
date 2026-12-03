// Onda — illustrations des paroles : quand un mot évoque une image (« vole », « cœur », « pluie »…),
// un motif simple se dessine, au rythme. Partagé par l'écran principal et les autres écrans.
(() => {
  const css = `
  .mo { position:absolute; inset:0; overflow:hidden; pointer-events:none; }
  .mo > *, .mo svg { position:absolute; overflow:visible; }
  .mo .bird svg { position:static; width:100%; height:100%; }
  .mo .bird { left:50%; top:46%; width:9vh; height:4.6vh; margin:-2.3vh 0 0 -4.5vh; opacity:0;
    animation:moBird var(--t) cubic-bezier(.5,0,.85,.4) var(--d) forwards; }
  .mo .bird path { fill:none; stroke:var(--col, #fff); stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; transform-origin:50% 30%; animation:moFlap var(--f, .32s) ease-in-out infinite alternate; }
  .mo .bird.cover path { stroke-width:2.6; }
  @keyframes moBird { 0% { opacity:0; transform:translate(0, 0) scale(.08); } 12% { opacity:1; } 100% { opacity:1; transform:translate(var(--x), var(--y)) scale(var(--s)); } }
  @keyframes moFlap { from { transform:scaleY(1); } to { transform:scaleY(-.55); } }
  .mo .heart { left:50%; top:50%; width:46vh; height:42vh; margin:-21vh 0 0 -23vh; }
  .mo .heart path { fill:none; stroke:var(--c1, #ff6a6a); stroke-width:1.2; stroke-dasharray:120; stroke-dashoffset:120; animation:moDraw calc(var(--t) * .45) ease forwards, moBeat calc(60s / var(--bpm, 100)) ease-in-out calc(var(--t) * .45) infinite; transform-origin:50% 55%; }
  .mo .heart { animation:moAway var(--t) cubic-bezier(.6,0,.9,.4) forwards; }
  @keyframes moDraw { to { stroke-dashoffset:0; } }
  @keyframes moBeat { 0%, 100% { transform:scale(1); } 15% { transform:scale(1.08); } }
  @keyframes moAway { 0%, 70% { opacity:1; transform:scale(1); } 100% { opacity:0; transform:scale(3.2); } }
  .mo .drop { top:-12vh; width:.25vh; height:9vh; background:linear-gradient(transparent, rgba(220,235,255,.85)); transform:rotate(12deg); animation:moRain var(--t2) linear var(--d) infinite; }
  @keyframes moRain { to { transform:translate(-14vh, 125vh) rotate(12deg); } }
  .mo .star { width:var(--z); height:var(--z); border-radius:50%; background:radial-gradient(#fff 35%, rgba(255,255,255,.35) 55%, transparent 72%); scale:2.2; opacity:0; will-change:transform, opacity; animation:moTwinkle calc(var(--t) * .55) ease var(--d) forwards, moWarp calc(var(--t) * .4) cubic-bezier(.6,0,1,.5) calc(var(--t) * .58) forwards; }
  @keyframes moTwinkle { 0% { opacity:0; } 40% { opacity:1; } 70% { opacity:.4; } 100% { opacity:1; } }
  @keyframes moWarp { to { transform:translate(var(--x), var(--y)) scale(1, 4); opacity:0; } }
  .mo .ember { bottom:-4vh; width:var(--z); height:var(--z); border-radius:50%; background:radial-gradient(#fff6c0, #ff9a3c 45%, transparent 70%); opacity:0; animation:moRise var(--t2) ease-out var(--d) forwards; }
  @keyframes moRise { 0% { opacity:0; transform:none; } 15% { opacity:1; } 100% { opacity:0; transform:translate(var(--x), -95vh); } }
  .mo .flake { top:-4vh; width:var(--z); height:var(--z); border-radius:50%; background:#fff; opacity:.85; animation:moSnow var(--t2) linear var(--d) forwards; }
  @keyframes moSnow { to { transform:translate(var(--x), 110vh); opacity:.2; } }
  .mo .wave { left:-50%; width:200%; height:30vh; bottom:var(--b); animation:moWave var(--t) linear forwards; opacity:0; }
  .mo .wave path { fill:none; stroke:var(--c2, #7a5cff); stroke-width:.6; }
  @keyframes moWave { 0% { opacity:0; transform:translateX(0); } 15% { opacity:.8; } 85% { opacity:.8; } 100% { opacity:0; transform:translateX(25%); } }
  .mo .moon { left:50%; top:110%; width:30vh; height:30vh; margin-left:-15vh; border-radius:50%; box-shadow:inset -5vh 0 0 0 #f4efe2, 0 0 9vh rgba(244,239,226,.35); animation:moMoon var(--t) cubic-bezier(.2,.8,.3,1) forwards; }
  @keyframes moMoon { 0% { top:110%; opacity:0; } 50% { top:22%; opacity:1; } 85% { top:20%; opacity:1; } 100% { top:18%; opacity:0; } }
  .mo .sun { left:50%; top:50%; width:150vmax; height:150vmax; margin:-75vmax 0 0 -75vmax; border-radius:50%;
    background:repeating-conic-gradient(rgba(255,210,120,.5) 0 4deg, transparent 4deg 14deg); mask:radial-gradient(closest-side, transparent 6%, #000 9%, transparent 60%); animation:moSun var(--t) ease-out forwards; }
  @keyframes moSun { 0% { opacity:0; transform:scale(.2) rotate(0deg); } 30% { opacity:1; } 100% { opacity:0; transform:scale(1.3) rotate(40deg); } }
  .mo .core { left:50%; top:50%; width:16vh; height:16vh; margin:-8vh; border-radius:50%; background:radial-gradient(#fff, #ffd27a 40%, transparent 70%); animation:moSun var(--t) ease-out forwards; }
  `;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const R = Math.random, BIRD = '<svg viewBox="0 0 20 10"><path d="M1 2 Q5 2 10 7 Q15 2 19 2"/></svg>';
  // les mots qui appellent une image (début de mot, sans accents)
  const WORDS = [
    ['birds', /^(vol(e|es|ent|er|ons|ez|ais|ait)?|envol|s.?envol|fly|flying|flew|oiseau|bird|aile|wing|plane|planer)$/],
    ['heart', /^(coeur|heart|aime|amour|love)$/],
    ['rain', /^(pluie|pleut|pleur|pleure|pleurer|pleures|larme|larmes|tear|tears|rain|raining|rainy|cry|cries|crying|storm|orage|tempete)$/],
    ['stars', /^(etoile|etoiles|star|stars|ciel|sky|cosmos|galaxie|univers)$/],
    ['fire', /^(feu|feux|fire|fires|flame|flames|flamme|flammes|flaming|blaze|blazing|brule|bruler|brulant|burn|burns|burning|burned|burnt|enfer|hell|braise|cendre|cendres|ash|ashes|incendie|ignite|fuego|llamas|smoke|fumee)$/],
    ['snow', /^(neige|snow|hiver|winter|glace|froid|cold)$/],
    ['waves', /^(mer|ocean|vague|vagues|wave|waves|plage|sea|maree)$/],
    ['moon', /^(lune|moon|minuit|midnight)$/],
    ['sun', /^(soleil|sun|sunshine|lumiere|light|aube|aurore)$/],
  ];
  const fold = (w) => (w || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
  function kindOf(word) { const w = fold(word); if (w.length < 3) return ''; for (const [k, re] of WORDS) if (re.test(w)) return k; return ''; }
  // dessine le motif ; onCover est appelé quand l'écran est couvert (le moment de changer de plan)
  function play(box, kind, o = {}) {
    const t = Math.max(1200, Math.min(4200, o.dur || 2400)), el = document.createElement('div');
    el.className = 'mo'; el.style.setProperty('--t', t + 'ms'); if (o.bpm) el.style.setProperty('--bpm', o.bpm);
    if (o.c1) el.style.setProperty('--c1', o.c1); if (o.c2) el.style.setProperty('--c2', o.c2);
    let h = '', cover = 0;
    const N = o.lite ? 0.3 : 1;   // PC modeste : moins d'éléments, la même image
    if (kind === 'birds') {   // des oiseaux en V qui viennent vers nous ; les derniers couvrent l'écran
      const n = Math.round(14 * N);
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI * 2, r = 40 + R() * 70;
        h += `<div class="bird" style="--d:${Math.round(i / n * t * 0.55)}ms;--t:${Math.round(t * 0.5)}ms;--x:${(Math.cos(a) * r).toFixed(0)}vw;--y:${(Math.sin(a) * r * 0.6).toFixed(0)}vh;--s:${(4 + R() * 5).toFixed(1)};--f:${(0.22 + R() * 0.16).toFixed(2)}s">${BIRD}</div>`;
      }
      for (let i = 0; i < 3; i++) h += `<div class="bird cover" style="--col:#000;--d:${Math.round(t * (0.55 + i * 0.06))}ms;--t:${Math.round(t * 0.32)}ms;--x:${((i - 1) * 6)}vw;--y:${(i % 2 ? -4 : 3)}vh;--s:${38 + i * 8};--f:.3s">${BIRD}</div>`;
      cover = t * 0.86;
    } else if (kind === 'heart') {
      h = `<svg class="heart" viewBox="0 0 40 36"><path pathLength="120" d="M20 34 C 4 22, 0 12, 6 6 C 11 1, 18 3, 20 9 C 22 3, 29 1, 34 6 C 40 12, 36 22, 20 34 Z"/></svg>`; cover = t * 0.85;
    } else if (kind === 'rain') {
      for (let i = 0; i < Math.round(70 * N); i++) h += `<div class="drop" style="left:${(R() * 120).toFixed(1)}vw;--d:${Math.round(R() * 600)}ms;--t2:${Math.round(500 + R() * 400)}ms;opacity:${(0.3 + R() * 0.6).toFixed(2)}"></div>`;
    } else if (kind === 'stars') {
      for (let i = 0; i < Math.round(60 * N); i++) { const x = R() * 100, y = R() * 100; h += `<div class="star" style="left:${x.toFixed(1)}vw;top:${y.toFixed(1)}vh;--z:${(0.2 + R() * 0.5).toFixed(2)}vh;--d:${Math.round(R() * t * 0.3)}ms;--x:${((x - 50) * 1.6).toFixed(0)}vw;--y:${((y - 50) * 1.6).toFixed(0)}vh"></div>`; }
      cover = t * 0.9;
    } else if (kind === 'fire') {
      for (let i = 0; i < Math.round(45 * N); i++) h += `<div class="ember" style="left:${(R() * 100).toFixed(1)}vw;--z:${(0.5 + R() * 1.4).toFixed(2)}vh;--d:${Math.round(R() * t * 0.5)}ms;--t2:${Math.round(t * (0.4 + R() * 0.4))}ms;--x:${((R() - 0.5) * 18).toFixed(0)}vw"></div>`;
    } else if (kind === 'snow') {
      for (let i = 0; i < Math.round(60 * N); i++) h += `<div class="flake" style="left:${(R() * 100).toFixed(1)}vw;--z:${(0.3 + R() * 0.8).toFixed(2)}vh;--d:${Math.round(R() * t * 0.5)}ms;--t2:${Math.round(t * (0.6 + R() * 0.5))}ms;--x:${((R() - 0.5) * 12).toFixed(0)}vw"></div>`;
    } else if (kind === 'waves') {
      for (let i = 0; i < 3; i++) h += `<svg class="wave" viewBox="0 0 200 30" preserveAspectRatio="none" style="--b:${4 + i * 9}vh;animation-delay:${i * 180}ms"><path d="M0 15 ${Array.from({ length: 10 }, (_, k) => `Q ${k * 20 + 5} ${k % 2 ? 26 : 4} ${k * 20 + 10} 15 T ${k * 20 + 20} 15`).join(' ')}"/></svg>`;
    } else if (kind === 'moon') {
      h = '<div class="moon"></div>';
    } else if (kind === 'sun') {
      h = '<div class="sun"></div><div class="core"></div>';
    } else return null;
    el.innerHTML = h; box.appendChild(el);
    if (cover && o.onCover) setTimeout(o.onCover, cover);
    setTimeout(() => el.remove(), t + 1200);
    return el;
  }
  window.Motif = { kindOf, play };
})();
