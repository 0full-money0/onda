// Raccord « feu » : un front de flammes monte, la phrase brûle par le bas, des braises s'envolent.
// Un seul shader plein écran, rendu en basse définition (le feu est flou par nature), actif seulement pendant le raccord.
(function () {
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision mediump float;
uniform vec2 R;uniform float T,P;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.07+vec2(1.7,9.2);a*=.5;}return v;}
float front(float x){return P*1.55-.3+(fbm(vec2(x*2.2,T*.35))-.5)*.22;}
void main(){
  vec2 uv=gl_FragCoord.xy/R;float as=R.x/R.y;vec2 q=vec2(uv.x*as,uv.y);
  float d=uv.y-front(q.x);
  // langues de feu : bruit tordu sur lui-même, étiré vers le haut, qui défile vite
  vec2 p=vec2(q.x*4.2,q.y*2.1-T*2.8);
  float w=fbm(p+vec2(fbm(p*.6+vec2(0.,T*.5)),0.)*1.6);
  float I=w*1.35-max(d,0.)*(2.6/(.35+w*w));
  I-=smoothstep(-.03,-.32,d)*1.3;
  I=clamp(I*1.7-.45,0.,1.);
  // braises : une étincelle par case, qui monte et ondule au-dessus du front
  vec2 g=vec2(q.x*15.,q.y*8.-T*2.9);vec2 id=floor(g);float r=h(id);
  vec2 o=vec2(h(id+3.1),h(id+7.7))-.5;o.x+=sin(T*3.+r*20.)*.2;
  float e=smoothstep(.1,.0,length(fract(g)-.5-o*.7))*step(.78,r);
  e*=smoothstep(-.02,.1,d)*(1.-smoothstep(.12,.6,d))*(.5+.5*sin(T*9.+r*40.));
  float k=1.-smoothstep(.74,1.,P);I*=k;e*=k;
  // couleur du corps noir : rouge sombre, orange, jaune, presque blanc au plus chaud
  vec3 c=clamp(vec3(I*1.55,pow(I,1.9)*1.25,pow(I,4.)*1.),0.,1.);
  c+=vec3(1.,.5,.12)*e;
  float al=clamp(I*1.35+e,0.,1.);
  gl_FragColor=vec4(c,al);
}`;
  let cv, gl, U, raf = 0, maskUrl = '';
  function init() {
    cv = document.createElement('canvas'); cv.id = 'edFire';
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:6;display:none;mix-blend-mode:screen';
    document.body.appendChild(cv);
    gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = { R: gl.getUniformLocation(pr, 'R'), T: gl.getUniformLocation(pr, 'T'), P: gl.getUniformLocation(pr, 'P') };
    // le masque de la phrase qui brûle : moitié haute pleine, moitié basse vide, bord rongé et charbonneux
    const m = document.createElement('canvas'); m.width = 256; m.height = 512; const x = m.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i++) { const y = 256 + 10 * Math.sin(i * .09) + 7 * Math.sin(i * .23 + 1) + 4 * Math.sin(i * .61 + 2); const gr = x.createLinearGradient(0, y - 22, 0, y); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(i, 240, 1, y - 240); }
    maskUrl = 'url(' + m.toDataURL() + ')';
    return true;
  }
  function size(lite) { const s = lite ? .3 : .45, w = Math.round(innerWidth * s), hh = Math.round(innerHeight * s); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } gl.viewport(0, 0, w, hh); gl.uniform2f(U.R, w, hh); }
  // le front, à la même hauteur que dans le shader (sans le bruit), pour que la phrase brûle là où sont les flammes
  const frontY = (p) => innerHeight * (1 - (p * 1.55 - .3));
  function draw(p, t, out) {
    gl.uniform1f(U.T, t); gl.uniform1f(U.P, p); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (out) { const r = out.getBoundingClientRect(); if (r.height) { const e = (frontY(p) - r.top) / r.height - .02; out.style.webkitMaskPosition = out.style.maskPosition = '0 ' + ((e - 1) * r.height * 2 / 2).toFixed(1) + 'px'; } }
  }
  window.EdFire = {
    ok: () => !!(gl || (cv ? false : init())),
    play({ out, dur = 1500, lite = false, onBurnt } = {}) {
      if (!gl && (cv || !init())) return false;
      size(lite); cancelAnimationFrame(raf); cv.style.display = 'block';
      if (out) { const s = out.style; s.webkitMaskImage = s.maskImage = maskUrl; s.webkitMaskSize = s.maskSize = '100% 200%'; s.webkitMaskRepeat = s.maskRepeat = 'no-repeat'; }
      const t0 = performance.now(), seed = Math.random() * 50, tok = String(t0); let burnt = false; if (out) out.dataset.burn = tok;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const mine = out && out.dataset.burn === tok;
        draw(p, seed + (now - t0) / 1000, mine ? out : null);
        if (!burnt && frontY(p) < innerHeight * .2) { burnt = true; onBurnt && onBurnt(); }
        if (p < 1) raf = requestAnimationFrame(step); else { cv.style.display = 'none'; if (mine) out.style.webkitMaskImage = out.style.maskImage = ''; }
      };
      raf = requestAnimationFrame(step); return true;
    },
    frame(p, t = 3) { if (!gl && (cv || !init())) return; size(false); cv.style.display = 'block'; const out = document.getElementById('kinOut'); const s = out.style; s.webkitMaskImage = s.maskImage = maskUrl; s.webkitMaskSize = s.maskSize = '100% 200%'; s.webkitMaskRepeat = s.maskRepeat = 'no-repeat'; draw(p, t, out); },
  };
})();
