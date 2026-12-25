/* Asü — black-hole intro (WebGL, rendered live; the black hole is ray-traced through curved space).
   1. The Hub's own deep-space sky fades in; a black hole forms and lenses it.
   2. "A", "s", "ü" — a custom geometric space typeface, extruded into true 3D
      polished chrome (raymarched signed-distance solids with rounded bevels,
      studio strip-light reflections and accretion-disk light) — fly OUT of the
      event horizon one by one, spaghettified at first, then settle facing you.
   3. Exit: the letters are pulled back in and the horizon becomes a window onto
      the live Hub ("green screen"); it expands past the screen edges as the Hub
      zooms toward you, so you enter the site through the black hole.
   Interfaces kept: html.ni-intro / html.ni-reveal, body.hub-ready,
   'hub-intro-reveal' + 'hub-intro-finished' (once per run),
   window.skipAsuIntro / window.replayAsuIntro. Click / Esc / Enter / Space skips
   straight to the portal exit. Reduced motion or no WebGL → straight to the Hub. */
(() => {
  const html = document.documentElement;
  let generation = 0, raf = 0, timers = [], intro = document.getElementById('nameIntro'), gl = null;
  const template = intro ? intro.outerHTML : '';
  let domDone = false; const domReady = new Promise(r => document.addEventListener('DOMContentLoaded', () => { domDone = true; r(); }, { once: true }));

  const T = { stars: [0, 1.0], form: [.1, 1.25], letters: [1.0, 1.32, 1.64], fly: 2.15, shrink: [3.6, 4.4], sweep: [3.3, 5.0], exit: 5.2, exitLen: 1.8, fastExitLen: 1.15 };
  const clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
  const easeOut = t => 1 - Math.pow(1 - clamp01(t), 3);
  const easeInOut = t => { t = clamp01(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeOutExpo = t => { t = clamp01(t); return t === 1 ? 1 : 1 - Math.pow(2, -9 * t); };
  const span = (t, [a, b], f = easeOut) => f((t - a) / (b - a));

  /* ── Cinematic sound design (synthesized live with Web Audio; no audio files) ──
     Sub-bass drone as the hole forms → a whoosh per letter flying out, landing on a
     metallic shing + thump → a big low "braam" impact when the word settles →
     shimmer under the light sweep → riser, implosion and a deep boom through the
     portal. Browsers only allow sound after the visitor interacts (or if they've
     granted the site autoplay); a click during the intro unlocks it. Toggle in
     Settings → "Intro sound effects". */
  let sfx = null;
  function createIntroSfx() {
    try { if (localStorage.getItem('domain_asu_intro_sfx') === '0') return null; } catch (e) {}
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    let ctx; try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
    const master = ctx.createGain(); master.gain.value = .6;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .3;
    master.connect(comp); comp.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 3.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    const rev = ctx.createConvolver(); rev.buffer = ir; const revOut = ctx.createGain(); revOut.gain.value = .42; rev.connect(revOut); revOut.connect(master);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const now = () => ctx.currentTime;
    function route(node, dry, wet, pan) {
      let n = node;
      if (pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
      const g1 = ctx.createGain(); g1.gain.value = dry; n.connect(g1); g1.connect(master);
      const g2 = ctx.createGain(); g2.gain.value = wet; n.connect(g2); g2.connect(rev);
      return n;
    }
    function env(g, t, a, peak, d, end) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, end || (t + a + d)); }
    function noise(t, dur) { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(t); s.stop(t + dur + .05); return s; }
    function osc(type, f, t, dur) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(t + dur + .05); return o; }
    let drone = null;
    const S = {
      ctx,
      drone() {
        const t = now(), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.42, t + 1.6);
        [34, 51, 68.5].forEach((f, i) => { const o = osc('sine', f, t, 30); o.detune.value = (i - 1) * 6; const og = ctx.createGain(); og.gain.value = i === 2 ? .25 : .6; o.connect(og); og.connect(g); });
        const n = noise(t, 30), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110; const ng = ctx.createGain(); ng.gain.value = .5; n.connect(lp); lp.connect(ng); ng.connect(g);
        route(g, .9, .35); drone = g;
      },
      stopDrone(fade) { if (!drone) return; const t = now(); drone.gain.cancelScheduledValues(t); drone.gain.setValueAtTime(Math.max(drone.gain.value, .0002), t); drone.gain.exponentialRampToValueAtTime(0.0001, t + fade); drone = null; },
      whoosh(pan) {
        const t = now(), dur = .75, n = noise(t, dur), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(220, t); bp.frequency.exponentialRampToValueAtTime(3200, t + dur * .8);
        const g = ctx.createGain(); env(g, t, dur * .7, .55, 0, t + dur); n.connect(bp); bp.connect(g);
        const out = route(g, .8, .35, pan);
        if (out.pan) { out.pan.setValueAtTime(-pan, t); out.pan.linearRampToValueAtTime(pan, t + dur); }
      },
      shing(pan) {
        const t = now(), g = ctx.createGain(); g.gain.value = 1;
        [1568, 2349, 3136, 4186, 5274].forEach((f, i) => { const o = osc('sine', f * (0.985 + Math.random() * .03), t, 1.6); const og = ctx.createGain(); env(og, t, .004, .07 / (1 + i * .4), 1.4); o.connect(og); og.connect(g); });
        const n = noise(t, .12), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; const ng = ctx.createGain(); env(ng, t, .002, .18, .1); n.connect(hp); hp.connect(ng); ng.connect(g);
        route(g, .7, .6, pan);
      },
      thump() {
        const t = now(), o = osc('sine', 130, t, .7); o.frequency.exponentialRampToValueAtTime(42, t + .28);
        const g = ctx.createGain(); env(g, t, .006, .75, .6); o.connect(g); route(g, 1, .2);
      },
      impact() {
        const t = now();
        const sub = osc('sine', 96, t, 2.6); sub.frequency.exponentialRampToValueAtTime(31, t + 1.1);
        const sg = ctx.createGain(); env(sg, t, .01, 1, 2.4); sub.connect(sg); route(sg, 1, .3);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
        lp.frequency.setValueAtTime(180, t); lp.frequency.exponentialRampToValueAtTime(1500, t + .35); lp.frequency.exponentialRampToValueAtTime(260, t + 2.2);
        const bg = ctx.createGain(); env(bg, t, .03, .26, 2.6); lp.connect(bg); route(bg, .85, .7);
        [55, 55.7, 82.4, 110.3].forEach(f => { const o = osc('sawtooth', f, t, 3); o.connect(lp); });
        const n = noise(t, .6), nl = ctx.createBiquadFilter(); nl.type = 'lowpass'; nl.frequency.value = 1100; const ng = ctx.createGain(); env(ng, t, .004, .55, .5); n.connect(nl); nl.connect(ng); route(ng, .8, .8);
      },
      sparkle(dur) {
        const t0 = now();
        for (let i = 0; i < 14; i++) { const t = t0 + Math.random() * dur, f = 2600 + Math.random() * 3600, o = osc('sine', f, t, .4); const g = ctx.createGain(); env(g, t, .003, .03, .35); o.connect(g); route(g, .4, .9, Math.random() * 1.6 - .8); }
      },
      riser(dur) {
        const t = now(), n = noise(t, dur), hp = ctx.createBiquadFilter(); hp.type = 'highpass';
        hp.frequency.setValueAtTime(180, t); hp.frequency.exponentialRampToValueAtTime(5200, t + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.38, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + .08);
        n.connect(hp); hp.connect(g); route(g, .8, .4);
        const o = osc('sawtooth', 70, t, dur); o.frequency.exponentialRampToValueAtTime(420, t + dur);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(.09, t + dur); og.gain.exponentialRampToValueAtTime(0.0001, t + dur + .08);
        o.connect(lp); lp.connect(og); route(og, .8, .3);
      },
      suck() {
        const t = now(), n = noise(t, .55), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
        lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(160, t + .5);
        const g = ctx.createGain(); env(g, t, .02, .5, .5); n.connect(lp); lp.connect(g); route(g, .9, .5);
      },
      boom() {
        const t = now(), o = osc('sine', 74, t, 3); o.frequency.exponentialRampToValueAtTime(27, t + 1.8);
        const g = ctx.createGain(); env(g, t, .01, 1, 2.8); o.connect(g); route(g, 1, .45);
        const n = noise(t, .9), nl = ctx.createBiquadFilter(); nl.type = 'lowpass'; nl.frequency.value = 420; const ng = ctx.createGain(); env(ng, t, .005, .5, .8); n.connect(nl); nl.connect(ng); route(ng, .8, .9);
      },
      running: () => ctx.state === 'running',
      resume() { if (ctx.state !== 'running') ctx.resume().then(() => { window.__asuAudioCtxRunning = true; }).catch(() => {}); },
      finish() {               // let tails ring out, then release the audio device
        const t = now(); master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 3);
        setTimeout(() => { try { ctx.close(); } catch (e) {} }, 3300);
      }
    };
    if (ctx.state === 'running') window.__asuAudioCtxRunning = true;
    return S;
  }

  function clearRun() {
    cancelAnimationFrame(raf); raf = 0;
    if (gateOff) gateOff();
    timers.forEach(clearTimeout); timers = [];
    window.removeEventListener('keydown', skipKey, true);
    document.removeEventListener('pointerdown', skipClick, true);
  }
  function releaseGL() { try { gl && gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) {} gl = null; }
  let revealed = false;
  function reveal(dur) {
    if (revealed) return; revealed = true;
    html.style.setProperty('--portal-dur', (dur || 1.8) + 's');
    html.classList.add('ni-reveal');
    window.dispatchEvent(new Event('hub-intro-reveal'));
  }
  function complete(token) {
    if (token !== generation) return;
    generation++; clearRun(); releaseGL();
    if (sfx) { sfx.finish(); sfx = null; }
    intro?.remove(); intro = null;
    html.classList.remove('ni-intro', 'ni-reveal', 'ni-prime', 'ni-audio', 'ni-nocursor');
    document.body.classList.add('hub-ready');
    window.dispatchEvent(new Event('hub-intro-finished'));
  }
  function fadeOut(token, fast) {           // used only when there's no live timeline
    if (!intro) { complete(token); return; }
    reveal(fast ? .4 : .9);
    intro.style.transition = `opacity ${fast ? .35 : .8}s ease`;
    intro.style.opacity = '0';
    timers.push(setTimeout(() => complete(token), fast ? 420 : 900));
  }
  let skipRequest = null;
  function skip() { if (skipRequest) skipRequest(); else if (intro) fadeOut(generation, true); }
  function skipKey(e) { if (!['Escape', 'Enter', ' '].includes(e.key)) return; e.preventDefault(); if (e.repeat) return; sfx && sfx.resume(); skip(); }
  function skipClick() { sfx && sfx.resume(); skip(); }
  function armSkip(token) {
    window.addEventListener('keydown', skipKey, true);
    document.addEventListener('pointerdown', skipClick, true);
    timers.push(setTimeout(() => { if (token === generation) fadeOut(token, false); }, 13000)); // hard ceiling
  }
  /* Enter gate: the black hole idles until the visitor clicks or presses Enter / Space. That
     gesture is what lets the browser play sound. Esc goes straight on without sound. */
  const HOLD = .95;                       // timeline position held while waiting (letters not yet born)
  let gateOff = null;
  function showGate(onEnter) {
    const el = document.createElement('div');
    el.className = 'ni-gate';
    // No visible HUD: the gate is an invisible layer — click, Enter or Space still start the intro.
    el.setAttribute('aria-label', 'Click, Enter or Space to start');
    intro.appendChild(el);
    const key = e => {
      if (!['Enter', ' ', 'Escape'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (e.repeat) return;
      onEnter(e.key !== 'Escape');
    };
    const click = e => { e.preventDefault(); onEnter(true); };
    window.addEventListener('keydown', key, true);
    intro.addEventListener('click', click);
    const host = intro;
    gateOff = () => {
      window.removeEventListener('keydown', key, true);
      host.removeEventListener('click', click);
      el.classList.add('gone'); setTimeout(() => el.remove(), 500);
      gateOff = null;
    };
  }
  /* ── Custom typeface → signed distance field atlas ───────────────────
     Design units: cap height 100 (y down, baseline 100). Each glyph sits in
     its own square tile covering design box [BX0..BX0+BS] × [BY0..BY0+BS]. */
  const TILE = 384, RANGE = 26, BX0 = -18, BY0 = -22, BS = 136;
  const GLYPHS = [
    { x: 0, cx: 50, draw(c) {                                    // A — sharp apex, flat feet, floating bar
      c.save(); c.beginPath(); c.rect(-40, -60, 200, 160); c.clip();
      c.lineWidth = 16.5; c.lineJoin = 'miter'; c.miterLimit = 6; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(1, 108); c.lineTo(50, 1); c.lineTo(99, 108); c.stroke(); c.restore();
      c.lineWidth = 10.5; c.lineCap = 'butt'; c.beginPath(); c.moveTo(31, 67); c.lineTo(69, 67); c.stroke();
    } },
    { x: 114, cx: 39, draw(c) {                                  // s — squared geometric
      c.lineWidth = 15; c.lineCap = 'butt'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(76, 38); c.lineTo(21, 38); c.quadraticCurveTo(6, 38, 6, 51.5); c.quadraticCurveTo(6, 65, 21, 65);
      c.lineTo(57, 65); c.quadraticCurveTo(72, 65, 72, 78.5); c.quadraticCurveTo(72, 92, 57, 92); c.lineTo(2, 92); c.stroke();
    } },
    { x: 202, cx: 38, draw(c) {                                  // ü — u + diamond umlaut
      c.lineWidth = 15; c.lineCap = 'butt'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(6, 30); c.lineTo(6, 73); c.quadraticCurveTo(6, 92, 25, 92); c.lineTo(70, 92); c.stroke();
      c.beginPath(); c.moveTo(70, 30); c.lineTo(70, 100); c.stroke();
      for (const dx of [21, 55]) { c.beginPath(); c.moveTo(dx, 2); c.lineTo(dx + 8.5, 11); c.lineTo(dx, 20); c.lineTo(dx - 8.5, 11); c.closePath(); c.fill(); }
    } }
  ];
  const WORD_CX = 140, WORD_CY = 58;   // design-space centre of the whole word

  function edt1d(f, n, d, v, z) {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function edt2d(grid, w, h) {
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1d(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1d(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
  }
  function buildAtlas() {
    const W = TILE * 3, atlas = document.createElement('canvas'); atlas.width = W; atlas.height = TILE;
    const actx = atlas.getContext('2d'), out = actx.createImageData(W, TILE);
    const k = TILE / BS, N = TILE * TILE, INF = 1e20;
    GLYPHS.forEach((g, gi) => {
      const c = document.createElement('canvas'); c.width = c.height = TILE;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.setTransform(k, 0, 0, k, -BX0 * k, -BY0 * k);
      x.strokeStyle = x.fillStyle = '#fff'; g.draw(x);
      const px = x.getImageData(0, 0, TILE, TILE).data;
      const outside = new Float64Array(N), inside = new Float64Array(N);
      for (let i = 0; i < N; i++) { const a = px[i * 4 + 3] / 255; outside[i] = a > .5 ? 0 : INF; inside[i] = a > .5 ? INF : 0; }
      edt2d(outside, TILE, TILE); edt2d(inside, TILE, TILE);
      for (let y = 0; y < TILE; y++) for (let xx = 0; xx < TILE; xx++) {
        const i = y * TILE + xx;
        const sd = Math.sqrt(outside[i]) - Math.sqrt(inside[i]);        // px, negative inside
        const val = Math.max(0, Math.min(255, Math.round((.5 + sd / (2 * RANGE)) * 255)));
        const o = (y * W + gi * TILE + xx) * 4; out.data[o] = out.data[o + 1] = out.data[o + 2] = val; out.data[o + 3] = 255;
      }
    });
    actx.putImageData(out, 0, 0);
    return atlas;
  }
  function fallbackSky(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff';
    for (let i = 0; i < 9000; i++) { const m = Math.pow(Math.random(), 4); x.globalAlpha = .12 + m * .88; const r = .5 + m * 1.6; x.fillRect(Math.random() * w, Math.random() * h, r, r); }
    return c;
  }

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  // FS (below) = shared library //@@BH black-hole pass //@@MAIN full-resolution pass; programs are built from the pieces.
  const fsParts = () => FS.split(/\/\/@@(?:BH|MAIN)\n/);
  const FS_MAIN = () => { const [lib, , main] = fsParts(); return lib + main; };
  const FS_BH_MRT = () => { const [lib, bh] = fsParts(); return '#extension GL_EXT_draw_buffers : require\n' + lib + bh + '\nvoid main(){vec4 a,b;bhMain(a,b);gl_FragData[0]=a;gl_FragData[1]=b;}'; };
  const FS_BH_ONE = () => { const [lib, bh] = fsParts(); return lib + bh + '\nuniform float uOut;void main(){vec4 a,b;bhMain(a,b);gl_FragColor=uOut<.5?a:b;}'; };
  const FS = `precision highp float;
uniform sampler2D uSky,uSdf;uniform vec2 uRes;
uniform float uT,uRs,uDisk,uStars,uFlash,uPortal,uCamD,uSweep;
uniform float uBhD,uIncl,uAz,uRoll,uFall;
uniform sampler2D uBH0,uBH1;uniform vec2 uBHRes;      // black-hole camera: distance (Rs=1), inclination, azimuth, roll, fall speed
uniform mat3 uR0,uR1,uR2;uniform vec4 uP0,uP1,uP2;uniform vec3 uX0,uX1,uX2;
const float TILEN=3.,BX0=${BX0}.,BY0=${BY0}.,BS=${BS}.,RANGE=${RANGE}.,TILE=${TILE}.;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 sky(vec2 q){vec2 uv=(q*uRes.y+.5*uRes)/uRes;uv=clamp(uv,0.,1.);return texture2D(uSky,uv).rgb*uStars;}
// 2D glyph distance (world units) from the atlas; local design coords d (y down)
float glyph2D(vec2 d,float tile){
 vec2 bmin=vec2(BX0,BY0),bmax=bmin+BS;
 vec2 cd=clamp(d,bmin+.5,bmax-.5);
 vec2 uv=vec2((tile+(cd.x-BX0)/BS)/TILEN,1.-(cd.y-BY0)/BS);
 float v=texture2D(uSdf,uv).r;
 float dd=(v-.5)*2.*RANGE*(BS/TILE);        // design units
 dd+=length(d-cd);
 return dd*.01;                            // world units (cap height = 1)
}
// rounded extrusion of the glyph in the letter's local frame
float letter(vec3 p,mat3 R,vec4 P,vec3 X,float tile,float cx){
 vec3 q=R*(p-P.xyz)/P.w;                   // P.w = uniform scale
 q.z/=X.x;                                 // X.x = spaghetti stretch along z
 vec2 d=vec2(cx+q.x*100.,${WORD_CY}.-q.y*100.);
 float d2=glyph2D(d,tile);
 const float h=.105,r=.032;
 vec2 w=vec2(d2+r,abs(q.z)-h+r);
 float sd=min(max(w.x,w.y),0.)+length(max(w,0.))-r;
 return sd*P.w*min(1.,X.x);
}
float gA=1.,gB=1.,gC=1.;    // per-ray: only letters whose bounds this ray crosses are evaluated
float scene(vec3 p,out float id){
 float a=gA>.5?letter(p,uR0,uP0,uX0,0.,${GLYPHS[0].cx}.):1e3;
 float b=gB>.5?letter(p,uR1,uP1,uX1,1.,${GLYPHS[1].cx}.):1e3;
 float c=gC>.5?letter(p,uR2,uP2,uX2,2.,${GLYPHS[2].cx}.):1e3;
 float m=a;id=0.;if(b<m){m=b;id=1.;}if(c<m){m=c;id=2.;}return m;}
float sceneD(vec3 p){float i;return scene(p,i);}
vec3 nrm(vec3 p){const vec2 k=vec2(1.,-1.)*.0015;
 return normalize(k.xyy*sceneD(p+k.xyy)+k.yyx*sceneD(p+k.yyx)+k.yxy*sceneD(p+k.yxy)+k.xxx*sceneD(p+k.xxx));}
vec2 sph(vec3 ro,vec3 rd,vec3 c,float r){vec3 oc=ro-c;float b=dot(oc,rd),cc=dot(oc,oc)-r*r,h=b*b-cc;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
// studio + space environment for the chrome
vec3 env(vec3 R){
 float sw=uSweep;
 vec3 c=vec3(.015);
 float face=smoothstep(-.15,.45,R.z);                                        // camera-side hemisphere (what faces see)
 c+=face*mix(vec3(.06),vec3(1.35),smoothstep(-.38,.42,R.y));                 // big graded softbox: bright top, dark floor
 c+=face*vec3(.9)*exp(-pow((R.y+.04)/.022,2.))*.35;                          // thin horizon glint
 c+=face*vec3(1.)*exp(-pow((R.x+.28)/.16,2.))*smoothstep(-.25,.6,R.y)*.85;   // vertical key band
 c+=vec3(1.)*smoothstep(.2,.95,R.y)*1.2;                                     // overhead
 c+=vec3(1.)*exp(-pow((R.x+.62-sw*.3)/.06,2.))*smoothstep(-.35,.55,R.y)*2.6;  // tall strip light (L)
 c+=vec3(1.)*exp(-pow((R.x-.66+sw*.2)/.045,2.))*smoothstep(-.55,.35,R.y)*1.8; // strip light (R)
 c+=vec3(1.)*exp(-pow((R.x-1.1+sw*2.3)/.07,2.))*face*2.4*step(.001,sw)*(1.-sw); // travelling glint sweep
 c+=vec3(1.,.86,.66)*uDisk*exp(-pow((R.y+.02)/.1,2.))*smoothstep(.25,-.6,R.z)*2.4; // accretion-disk light (bevels)
 c+=texture2D(uSky,R.xy*.45+.5).rgb*.45;                                     // star sparkle
 return c;}
// ================= 3D black hole (traced through curved space) =================
float hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
// procedural stars for directions the screen snapshot doesn't cover (strongly bent rays)
vec3 starsProc(vec3 d){
 vec3 c=vec3(0.);
 for(int i=0;i<2;i++){
  float sc=i==0?90.:210.;vec3 q=d*sc;vec3 id=floor(q);float h=hash3(id);
  if(h>.982){vec3 f=fract(q)-.5-(vec3(hash3(id+1.),hash3(id+2.),hash3(id+3.))-.5)*.6;c+=vec3(1.,.97,.92)*exp(-dot(f,f)*(i==0?60.:110.))*(h-.982)*70.;}
 }
 c+=vec3(.5,.5,.55)*pow(noise(d.xy*3.+d.z*2.)*noise(d.yz*5.1),3.)*.25;   // faint dust
 return c*uStars;}
// camera basis of the black-hole camera
vec3 CU,CV,CW;const float FOC=1.6;
// sky for a direction: the Hub's own star snapshot where it maps on screen, procedural elsewhere
vec3 skyDir(vec3 d,float blur){
 float z=dot(d,CW);
 vec3 proc=starsProc(d);
 if(z<.05)return proc;
 vec2 q=vec2(dot(d,CU),dot(d,CV))/z*FOC;   // back onto the screen plane: an unbent ray lands on its own pixel
 vec2 uv=(q*uRes.y+.5*uRes)/uRes;
 float inside=smoothstep(0.,.04,uv.x)*smoothstep(1.,.96,uv.x)*smoothstep(0.,.04,uv.y)*smoothstep(1.,.96,uv.y);
 vec3 tc=texture2D(uSky,clamp(uv,0.,1.)).rgb;
 if(blur>.001){   // falling in: stars streak radially (motion blur), with a touch of chromatic split
  vec2 c0=(q*(1.-blur*.06)*uRes.y+.5*uRes)/uRes,c1=(q*(1.-blur*.12)*uRes.y+.5*uRes)/uRes,c2=(q*(1.-blur*.18)*uRes.y+.5*uRes)/uRes;
  vec3 a=texture2D(uSky,clamp(c0,0.,1.)).rgb,b=texture2D(uSky,clamp(c1,0.,1.)).rgb,e=texture2D(uSky,clamp(c2,0.,1.)).rgb;
  tc=vec3(tc.r*.4+a.r*.3+b.r*.2+e.r*.1, tc.g*.25+a.g*.35+b.g*.25+e.g*.15, tc.b*.15+a.b*.3+b.b*.3+e.b*.25)*(1.+blur*.6);
 }
 return mix(proc,tc*uStars,inside);}
const float RIN=3.,ROUT=15.;   // disk: innermost stable orbit (3 Rs) out to 15 Rs
// accretion disk emission where a ray crosses the disk plane (rgb = light, a = opacity)
vec4 disk(vec3 hp,vec3 v){
 float r=length(hp.xz);
 float edge=smoothstep(RIN,RIN+.35,r)*smoothstep(ROUT,ROUT-6.,r);
 if(edge<=0.)return vec4(0.);
 float ang=atan(hp.z,hp.x);
 float om=pow(r,-1.5)*2.2;                                   // Keplerian: inner gas laps the outer gas
 float a=ang+uT*om;
 float streak=noise(vec2(r*3.1,a*2.)) *.6+noise(vec2(r*9.,a*5.+3.))*.4;                     // spiral lanes
 float clump=noise(vec2(a*6.,r*1.7))*noise(vec2(a*13.+1.7,r*4.3));
 float fil=noise(vec2(r*22.,a*11.+uT*.3))*noise(vec2(r*41.+5.,a*23.));          // fine filaments: show up close
 float near=smoothstep(12.,3.,uBhD);
 float tex=.35+.65*mix(streak,clump,.35);tex*=mix(1.,.55+.9*fil,.55*near+.15);
 float x=RIN/r;float prof=pow(x,2.2)*pow(max(1.-sqrt(x*.98),0.),.35)*3.2;                 // thin-disk temperature falloff
 vec3 vel=normalize(vec3(hp.z,0.,-hp.x))*sqrt(.5/r);          // orbital velocity (fraction of c)
 vec3 toObs=-normalize(v);
 float b2=dot(vel,vel),gam=1./sqrt(1.-b2);
 float g=sqrt(max(1.-1./r,.02))/(gam*(1.-dot(vel,toObs)));   // Doppler + gravitational shift
 float I=prof*tex*pow(g,3.)*edge;
 vec3 hot=mix(vec3(1.,.8,.6),vec3(1.,.97,.92),smoothstep(.12,.8,prof*g));   // cream-white like the original disk, warmer outside
 hot=mix(hot,vec3(.86,.92,1.),smoothstep(1.15,1.6,g)*.5);     // approaching side runs slightly blue-white
 float alpha=clamp(prof*tex*1.6,0.,.92)*edge;
 return vec4(hot*I*1.7,alpha);}
// trace one pixel: returns disk/ring light; writes captured (fell in), the outgoing ray and how much sky shows through
vec3 blackHole(vec2 p,out float captured,out vec3 dirOut,out float transOut){
 float ci=cos(uIncl);
 vec3 ro=uBhD*vec3(sin(uAz)*ci,sin(uIncl),-cos(uAz)*ci);
 CW=normalize(-ro);vec3 up=vec3(sin(uRoll),cos(uRoll),0.);
 CU=normalize(cross(CW,up));CV=cross(CU,CW);
 vec3 rd=normalize(p.x*CU+p.y*CV+FOC*CW);
 vec3 pos=ro,v=rd;captured=0.;
 vec3 col=vec3(0.),glow=vec3(0.);float trans=1.,minR=1e3;
 float b=length(cross(pos,v));
 const float RMAX=19.;
 if(b>RMAX){
  // far from the hole: no visible bending, keep the sky exactly as the Hub shows it
 }else{
  float tb=-dot(pos,v),d2=dot(pos,pos)-tb*tb;
  if(dot(pos,pos)>RMAX*RMAX){pos+=v*(tb-sqrt(max(RMAX*RMAX-d2,0.)));}
  float h2=dot(cross(pos,v),cross(pos,v));
  for(int i=0;i<110;i++){
   float r=length(pos);minR=min(minR,r);
   if(r<1.){captured=1.;break;}
   float dt=clamp(.12*r,.03,2.);
   vec3 acc=-1.5*h2*pos/pow(r,5.);
   vec3 np=pos+v*dt+.5*acc*dt*dt;
   vec3 nacc=-1.5*h2*np/pow(length(np),5.);
   v+=.5*(acc+nacc)*dt;
   if(pos.y*np.y<0.){
    vec3 hp=mix(pos,np,pos.y/(pos.y-np.y));
    vec4 dc=disk(hp,v);col+=trans*dc.rgb*uDisk;trans*=1.-dc.a*uDisk;
   }
   float rr=length(np.xz);
   glow+=trans*vec3(1.,.8,.6)*exp(-abs(np.y)*2.2)*smoothstep(ROUT,RIN,rr)*smoothstep(RIN*.7,RIN*1.4,rr)*dt*.012;   // haze above/below the disk
   pos=np;
   if(trans<.03)break;
   if(dot(pos,pos)>RMAX*RMAX&&dot(pos,v)>0.)break;
  }
  if(captured<.5&&length(pos)<RMAX*.98&&trans>.03){captured=step(length(pos),1.6);}   // ran out of steps while spiralling = inside
 }
 float ring=exp(-pow((minR-1.52)*5.,2.))*(1.-captured);                                // photon ring
 glow+=vec3(1.,.9,.78)*(ring*.9+exp(-(minR-1.5)*1.6)*.12*(1.-captured))*uDisk;
 dirOut=normalize(v);transOut=captured>.5?0.:trans;
 return col+glow;}
//@@BH
// ---- pass A (half resolution): trace the hole. out0 = where the ray lands in the star image
// (16-bit x/y), out1 = disk + ring light (compressed HDR) and sky transmittance / captured flag.
vec2 pack16(float v){v=clamp(v,0.,1.)*65535.;float hi=floor(v/256.);return vec2(hi,v-hi*256.)/255.;}
void bhMain(out vec4 o0,out vec4 o1){
 vec2 p=(gl_FragCoord.xy-.5*uBHRes)/uBHRes.y;
 float cap,tr;vec3 d;vec3 L=blackHole(p,cap,d,tr);
 // Anti-alias the razor-thin photon ring and the shadow edge: rays that skim the critical
 // impact parameter (b = 2.6 Rs) get 4 sub-samples; everywhere else one ray is plenty.
 vec3 ro=uBhD*vec3(sin(uAz)*cos(uIncl),sin(uIncl),-cos(uAz)*cos(uIncl));
 vec3 rd0=normalize(p.x*CU+p.y*CV+FOC*CW);
 float b0=length(cross(ro,rd0)),db=uBhD/(uBHRes.y*FOC);
 if(abs(b0-2.598)<db*2.5+.06){
  vec3 Ls=L;float cs=cap,ts=tr;float c2,t2;vec3 d2;
  Ls+=blackHole(p+vec2(.35,.15)/uBHRes.y,c2,d2,t2);cs+=c2;ts+=t2;
  Ls+=blackHole(p+vec2(-.15,.35)/uBHRes.y,c2,d2,t2);cs+=c2;ts+=t2;
  Ls+=blackHole(p+vec2(-.35,-.15)/uBHRes.y,c2,d2,t2);cs+=c2;ts+=t2;
  L=Ls*.25;cap=cs*.25;tr=ts*.25;
 }
 float z=dot(d,CW);
 vec2 uv=vec2(-1.);
 if(z>.05){vec2 q=vec2(dot(d,CU),dot(d,CV))/z*FOC;uv=(q*uRes.y+.5*uRes)/uRes;}
 float inside=smoothstep(0.,.04,uv.x)*smoothstep(1.,.96,uv.x)*smoothstep(0.,.04,uv.y)*smoothstep(1.,.96,uv.y);
 L+=starsProc(d)*(1.-inside)*tr;                     // strongly bent rays: procedural stars (no screen pixel to borrow)
 vec2 e=clamp((uv+.5)*.5,0.,1.);                     // uv in [-.5,1.5] → [0,1]
 o0=vec4(pack16(e.x),pack16(e.y));
 o1=vec4(L/(1.+L),mix(.5+.5*tr,0.,cap));             // a: 0 = fell in … .5 = opaque disk … 1 = clear sky (filters smoothly)
}
//@@MAIN
// ---- pass B (full resolution): sharp lensed stars from pass A's ray map, letters, finish.
float unpack16(vec2 b){return (b.x*255.*256.+b.y*255.)/65535.;}
vec2 rayUV(vec2 t){vec4 c=texture2D(uBH0,t);return vec2(unpack16(c.rg),unpack16(c.ba))*2.-.5;}
vec3 starsAt(vec2 uv){
 vec3 c=texture2D(uSky,clamp(uv,0.,1.)).rgb;
 if(uFall>.001){                                     // falling in: radial streaks + a touch of chromatic split
  vec2 q=uv-.5;
  vec3 a=texture2D(uSky,clamp(.5+q*(1.-uFall*.06),0.,1.)).rgb,b=texture2D(uSky,clamp(.5+q*(1.-uFall*.12),0.,1.)).rgb,e=texture2D(uSky,clamp(.5+q*(1.-uFall*.18),0.,1.)).rgb;
  c=vec3(c.r*.4+a.r*.3+b.r*.2+e.r*.1,c.g*.25+a.g*.35+b.g*.25+e.g*.15,c.b*.15+a.b*.3+b.b*.3+e.b*.25)*(1.+uFall*.6);
 }
 return c*uStars;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
 float r=length(p);
 vec3 col;float alpha=1.;
 if(uRs>1e-4){
  // ray map: manual bilinear (packed values can't be filtered), nearest across sharp edges
  vec2 tc=gl_FragCoord.xy/uRes*uBHRes-.5;vec2 f=fract(tc),i0=floor(tc);
  vec2 px=1./uBHRes;
  vec2 u00=rayUV((i0+vec2(.5,.5))*px),u10=rayUV((i0+vec2(1.5,.5))*px),u01=rayUV((i0+vec2(.5,1.5))*px),u11=rayUV((i0+vec2(1.5,1.5))*px);
  float spread=max(max(distance(u00,u10),distance(u00,u01)),distance(u00,u11));
  vec2 uv=mix(mix(u00,u10,f.x),mix(u01,u11,f.x),f.y);
  if(spread>.03){vec2 n=f.x<.5?(f.y<.5?u00:u01):(f.y<.5?u10:u11);uv=n;}
  vec4 l=texture2D(uBH1,gl_FragCoord.xy/uRes);
  vec3 L=l.rgb/max(1.-l.rgb,.004);
  float cap=clamp(1.-l.a*2.,0.,1.),tr=clamp((l.a-.5)*2.,0.,1.);
  float inside=smoothstep(0.,.04,uv.x)*smoothstep(1.,.96,uv.x)*smoothstep(0.,.04,uv.y)*smoothstep(1.,.96,uv.y);
  col=L+starsAt(uv)*inside*tr*(1.-cap);
  alpha=mix(1.,1.-cap,uPortal);              // portal: the shadow becomes a window onto the live Hub
  col*=alpha;
 }else{
  col=sky(p);
 }
 col+=vec3(1.,.96,.9)*uFlash*(exp(-r*18.)*1.4+exp(-r*4.)*.12);
 // ---------- 3D chrome letters ----------
 vec3 ro=vec3(sin(uT*.21)*.12,.04+sin(uT*.17)*.05,uCamD);
 vec3 ta=vec3(0.,0.,0.);
 vec3 ww=normalize(ta-ro),uu=normalize(cross(ww,vec3(0,1,0))),vv=cross(uu,ww);
 vec3 rd=normalize(p.x*uu+p.y*vv+1.6*ww);
 float t0=1e9,t1=-1e9;vec2 s;
 s=sph(ro,rd,uP0.xyz,uP0.w*(.85+.11*uX0.x));gA=step(-1e8,s.y)*step(.001,uX0.y);if(gA>.5){t0=min(t0,s.x);t1=max(t1,s.y);}
 s=sph(ro,rd,uP1.xyz,uP1.w*(.85+.11*uX1.x));gB=step(-1e8,s.y)*step(.001,uX1.y);if(gB>.5){t0=min(t0,s.x);t1=max(t1,s.y);}
 s=sph(ro,rd,uP2.xyz,uP2.w*(.85+.11*uX2.x));gC=step(-1e8,s.y)*step(.001,uX2.y);if(gC>.5){t0=min(t0,s.x);t1=max(t1,s.y);}
 if(t1>0.&&t0<1e8){
  float t=max(t0,0.),best=1e9,bestT=t,id=0.;bool hit=false;
  for(int i=0;i<96;i++){
   vec3 q=ro+rd*t;float d=scene(q,id);
   if(d<best){best=d;bestT=t;}
   if(d<.0006*t){hit=true;bestT=t;break;}
   t+=d*.92;if(t>t1)break;
  }
  float pix=1.8/(uRes.y*1.6);
  float cov=hit?1.:1.-smoothstep(0.,pix*bestT,best);
  if(cov>0.){
   vec3 q=ro+rd*bestT;float lid;scene(q,lid);
   vec3 n=nrm(q);
   vec3 R=reflect(rd,n);
   float fres=pow(1.-max(dot(n,-rd),0.),5.);
   vec3 F0=vec3(.96,.95,.92);
   vec3 c=env(R)*mix(F0,vec3(1.),fres);
   vec3 L=normalize(vec3(-.5,.8,.6));
   c+=pow(max(dot(R,L),0.),160.)*2.5;
   float ao=clamp(sceneD(q+n*.05)/.05,0.,1.);c*=.55+.45*ao;
   float br=lid<.5?uX0.y:(lid<1.5?uX1.y:uX2.y);
   cov*=br;                                // unborn letters are fully invisible (no black blob)
   c=c/(1.+c*.35);                         // gentle highlight roll-off
   col=mix(col,c,cov);alpha=mix(alpha,1.,cov);
  }
 }
 col*=1.-.22*pow(r*.9,2.2);                                          // lens vignette
 col+=(hash(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018*alpha;          // fine film grain
 vec3 hi=max(col-.78,0.);col=min(col,.78)+.22*(1.-exp(-hi*2.6));   // linear up to .78, soft shoulder above
 gl_FragColor=vec4(col,alpha);              // premultiplied (col already carries alpha)
}`;

  function setupGL(canvas) {
    const g = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!g) return null;
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
    const vs = sh(g.VERTEX_SHADER, VS);
    const link = fs => { const pr = g.createProgram(); g.attachShader(pr, vs); g.attachShader(pr, sh(g.FRAGMENT_SHADER, fs)); g.bindAttribLocation(pr, 0, 'p'); g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr)); return pr; };
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    // Two passes: the black hole is traced at reduced resolution into two offscreen images
    // (one pass with WEBGL_draw_buffers, else two), then the full-resolution pass reads them.
    const mrt = g.getExtension('WEBGL_draw_buffers');
    const main = link(FS_MAIN());
    let bh = null, multi = false;
    try { if (mrt) { bh = link(FS_BH_MRT()); multi = true; } } catch (e) { bh = null; }
    if (!bh) bh = link(FS_BH_ONE());
    const NAMES = ['uSky', 'uSdf', 'uRes', 'uT', 'uRs', 'uDisk', 'uStars', 'uFlash', 'uPortal', 'uCamD', 'uSweep', 'uR0', 'uR1', 'uR2', 'uP0', 'uP1', 'uP2', 'uX0', 'uX1', 'uX2', 'uBhD', 'uIncl', 'uAz', 'uRoll', 'uFall', 'uBH0', 'uBH1', 'uBHRes', 'uOut'];
    const locs = new Map([[main, {}], [bh, {}]]);
    for (const [pr, L] of locs) for (const n of NAMES) L[n] = g.getUniformLocation(pr, n);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    const tex = (unit, img) => {
      const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
    };
    // offscreen targets: unit 2 = ray map (NEAREST: packed values), unit 3 = disk light (LINEAR)
    const rt = { w: 0, h: 0, t0: g.createTexture(), t1: g.createTexture(), fb: g.createFramebuffer(), fb1: g.createFramebuffer() };
    function sizeRT(w, h) {
      rt.w = Math.max(2, w); rt.h = Math.max(2, h);
      [[rt.t0, 2, g.NEAREST], [rt.t1, 3, g.LINEAR]].forEach(([t, unit, filt]) => {
        g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, filt); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, filt);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, rt.w, rt.h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      });
      g.bindFramebuffer(g.FRAMEBUFFER, rt.fb);
      if (multi) {
        g.framebufferTexture2D(g.FRAMEBUFFER, mrt.COLOR_ATTACHMENT0_WEBGL, g.TEXTURE_2D, rt.t0, 0);
        g.framebufferTexture2D(g.FRAMEBUFFER, mrt.COLOR_ATTACHMENT1_WEBGL, g.TEXTURE_2D, rt.t1, 0);
        mrt.drawBuffersWEBGL([mrt.COLOR_ATTACHMENT0_WEBGL, mrt.COLOR_ATTACHMENT1_WEBGL]);
      } else {
        g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, rt.t0, 0);
        g.bindFramebuffer(g.FRAMEBUFFER, rt.fb1);
        g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, rt.t1, 0);
      }
      g.bindFramebuffer(g.FRAMEBUFFER, null);
    }
    // per-frame uniform values, applied to whichever program draws next
    const V = {};
    const U = new Proxy({}, { get: (_, n) => n });
    const G = {
      uniform1f: (n, a) => { V[n] = ['1f', a]; }, uniform1i: (n, a) => { V[n] = ['1i', a]; },
      uniform2f: (n, a, b) => { V[n] = ['2f', a, b]; }, uniform3f: (n, a, b, c) => { V[n] = ['3f', a, b, c]; },
      uniform4f: (n, a, b, c, d) => { V[n] = ['4f', a, b, c, d]; }, uniformMatrix3fv: (n, _t, m) => { V[n] = ['m3', m]; }
    };
    function apply(pr) {
      const L = locs.get(pr);
      for (const n in V) {
        const l = L[n]; if (!l) continue; const v = V[n];
        if (v[0] === '1f') g.uniform1f(l, v[1]); else if (v[0] === '1i') g.uniform1i(l, v[1]);
        else if (v[0] === '2f') g.uniform2f(l, v[1], v[2]); else if (v[0] === '3f') g.uniform3f(l, v[1], v[2], v[3]);
        else if (v[0] === '4f') g.uniform4f(l, v[1], v[2], v[3], v[4]); else g.uniformMatrix3fv(l, false, v[1]);
      }
    }
    function draw(bhOn, canvasW, canvasH) {
      G.uniform1i('uSky', 0); G.uniform1i('uSdf', 1); G.uniform1i('uBH0', 2); G.uniform1i('uBH1', 3);
      G.uniform2f('uBHRes', rt.w, rt.h);
      if (bhOn) {
        g.useProgram(bh); apply(bh); g.viewport(0, 0, rt.w, rt.h);
        if (multi) { g.bindFramebuffer(g.FRAMEBUFFER, rt.fb); g.drawArrays(g.TRIANGLES, 0, 3); }
        else {
          g.bindFramebuffer(g.FRAMEBUFFER, rt.fb); g.uniform1f(locs.get(bh).uOut, 0); g.drawArrays(g.TRIANGLES, 0, 3);
          g.bindFramebuffer(g.FRAMEBUFFER, rt.fb1); g.uniform1f(locs.get(bh).uOut, 1); g.drawArrays(g.TRIANGLES, 0, 3);
        }
        g.bindFramebuffer(g.FRAMEBUFFER, null);
      }
      g.useProgram(main); apply(main); g.viewport(0, 0, canvasW, canvasH);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    return { g, U, G, tex, sizeRT, draw, multi };
  }

  // rotation matrix (world → local) from Euler angles, column-major for uniformMatrix3fv
  function rotInv(ax, ay, az) {
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    // M = Rz*Ry*Rx (local → world); inverse = transpose
    const m = [
      cz * cy, sz * cy, -sy,
      cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx,
      cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx
    ]; // columns of M
    // transpose → column-major of M^T
    return new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
  }

  // Black-hole camera distance (Rs = 1) that makes the shadow's on-screen radius equal s
  // (screen units, height = 1). Schwarzschild shadow: sin(theta) = (3*sqrt(3)/2)/D * sqrt(1 - 1/D).
  const FOC = 1.6;
  function shadowScreen(D) { const sn = Math.min(.9999, 2.598 / D * Math.sqrt(Math.max(0, 1 - 1 / D))); return FOC * Math.tan(Math.asin(sn)); }
  function camDistFor(s) {
    if (s <= 1e-5) return 1e6;
    let lo = Math.log(1.62), hi = Math.log(1e6);              // shadowScreen falls as D grows (D > 1.5)
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (shadowScreen(Math.exp(m)) > s) lo = m; else hi = m; }
    return Math.exp((lo + hi) / 2);
  }

  async function run(gated) {
    const token = ++generation; revealed = false; skipRequest = null;
    html.classList.add('ni-intro'); html.classList.remove('ni-reveal', 'ni-prime', 'ni-audio');
    // Settings → "Hide cursor during intro" (off by default): no cursor until the intro is done
    // and the background audio is on. The <head> snippet in index.html applies it from frame 1.
    try { if (localStorage.getItem('domain_asu_hide_intro_cursor') === '1') html.classList.add('ni-nocursor'); } catch (e) {}
    document.body.classList.remove('hub-ready');
    if (!intro || matchMedia('(prefers-reduced-motion: reduce)').matches) { complete(token); return; }
    if (!gated) armSkip(token);
    await Promise.race([domDone || domReady, new Promise(r => setTimeout(r, 1500))]);
    if (token !== generation || !intro || intro.style.opacity === '0') return;
    const canvas = intro.querySelector('canvas');
    let scale = Math.min(window.devicePixelRatio || 1, 1.35);
    // Quality safety net: the black hole is ray-traced per pixel. If frames run slow on this
    // machine, render fewer pixels (the intro already has a slight pixel look, so it suits it).
    const perf = { n: 0, sum: 0, last: 0, floor: .5 };
    function perfTick(now) {
      if (perf.last) { const dt = now - perf.last; if (dt < 250) { perf.sum += dt; perf.n++; } }
      perf.last = now;
      if (perf.n >= 24) {
        const avg = perf.sum / perf.n; perf.n = 0; perf.sum = 0;
        if (avg > 23 && scale > perf.floor) { scale = Math.max(perf.floor, scale * .8); rescale(); }
      }
    }
    let ctx;
    try {
      canvas.width = Math.round(innerWidth * scale); canvas.height = Math.round(innerHeight * scale);
      ctx = setupGL(canvas);
      if (!ctx) throw new Error('no webgl');
      gl = ctx.g;
      let skyImg = window.AsuSky && window.AsuSky.snapshot ? window.AsuSky.snapshot() : null;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (!skyImg || skyImg.width > max || skyImg.height > max) skyImg = fallbackSky(Math.min(max, canvas.width), Math.min(max, canvas.height));
      ctx.tex(0, skyImg); ctx.tex(1, buildAtlas());
    } catch (e) { console.warn('Intro fallback:', e); fadeOut(token, false); return; }
    const { U, G } = ctx;
    G.uniform1i(U.uSky, 0); G.uniform1i(U.uSdf, 1);
    const BH_SCALE = .45;
    ctx.sizeRT(Math.round(canvas.width * BH_SCALE), Math.round(canvas.height * BH_SCALE));
    G.uniform2f(U.uRes, canvas.width, canvas.height);
    let aspect, camD, R, vw = innerWidth, vh = innerHeight;
    function fit() {
      aspect = canvas.width / canvas.height;
      camD = Math.max(4.4, 1.48 * 1.6 / (.4 * aspect));          // keep the word inside narrow screens
      G.uniform1f(U.uCamD, camD);
      R = .118 * 4.4 / camD;
    }
    function rescale() {          // quality step-down: resize only (no sky re-capture, which stalls a frame)
      canvas.width = Math.round(vw * scale); canvas.height = Math.round(vh * scale);
      ctx.sizeRT(Math.round(canvas.width * BH_SCALE), Math.round(canvas.height * BH_SCALE));
      G.uniform2f(U.uRes, canvas.width, canvas.height);
      fit();
    }
    function refit() {            // window changed (e.g. fullscreen on entering): resize canvas and sky
      vw = innerWidth; vh = innerHeight;
      canvas.width = Math.round(vw * scale); canvas.height = Math.round(vh * scale);
      ctx.sizeRT(Math.round(canvas.width * BH_SCALE), Math.round(canvas.height * BH_SCALE));
      G.uniform2f(U.uRes, canvas.width, canvas.height);
      const sky = window.AsuSky && window.AsuSky.snapshot ? window.AsuSky.snapshot() : null;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (sky && sky.width <= max && sky.height <= max) ctx.tex(0, sky);
      fit();
    }
    fit();
    canvas.classList.add('on');

    // final resting position of each letter (world units; word centred on origin)
    const finals = GLYPHS.map(g => [(g.x + g.cx - WORD_CX) / 100, 0, 0]);
    const spins = [[.9, -5.2, 1.1], [-.8, 4.6, -1.3], [1.1, -4.1, .9]];
    let t0 = performance.now(), exitAt = T.exit, exitLen = T.exitLen, primed = false;
    if (sfx) { sfx.finish(); sfx = null; }
    if (!gated) sfx = createIntroSfx();
    let waiting = !!gated, audioCued = false;
    const started = performance.now();
    // [time, sound] — main timeline events are dropped if the visitor skips past them;
    // exit events are relative to the (possibly earlier) exit time.
    const cues = [[gated ? HOLD : .05, s => s.drone()]];
    T.letters.forEach((lt, i) => { const pan = (i - 1) * .6; cues.push([lt, s => s.whoosh(pan)], [lt + .42, s => { s.thump(); s.shing(pan * .6); }]); });
    cues.push([2.95, s => s.impact()], [T.sweep[0] + .3, s => s.sparkle(1.4)]);
    const exitCues = [[0, s => { s.stopDrone(.5); s.riser(exitLen * .45); }], [.45, s => s.suck()], [.6, s => s.boom()]];   // offsets = fraction of exit length
    const fired = new Set();
    // Fire once; if audio is still resuming after a click, retry for up to .35s instead of dropping it.
    const cue = (id, fn, late) => { if (fired.has(id)) return; if (sfx && sfx.running()) { fired.add(id); try { fn(sfx); } catch (e) {} } else if (late > .35) fired.add(id); };
    function leaveGate(withSound) {
      if (!waiting || token !== generation) return;
      waiting = false;
      const now = performance.now();
      t0 = now - Math.min((now - started) / 1000, HOLD) * 1000;   // continue from the held pose
      if (withSound) { sfx = createIntroSfx(); sfx && sfx.resume(); }   // created inside the gesture
      if (gateOff) gateOff();
      setTimeout(() => { if (token === generation && intro) armSkip(token); }, 0);  // the entering press must not also skip
      if (!withSound) skipRequest();
    }
    skipRequest = () => {
      if (waiting) leaveGate(false);
      const t = (performance.now() - t0) / 1000;
      if (t < exitAt) { exitAt = t; exitLen = T.fastExitLen; }
    };
    if (gated) showGate(leaveGate);
    const frame = now => {
      if (token !== generation || !intro || !gl) return;
      if (innerWidth !== vw || innerHeight !== vh) refit();
      const t = typeof window.__asuIntroFreeze === 'number' ? window.__asuIntroFreeze : waiting ? Math.max(0, Math.min((now - started) / 1000, HOLD)) : (now - t0) / 1000; // test hook
      const formK = span(t, T.form, easeInOut);
      const shrinkK = span(Math.min(t, exitAt), T.shrink, easeInOut);
      const ex = clamp01((t - exitAt) / exitLen);
      const maxR = Math.hypot(aspect, 1) / 2 + .08;
      let rs = R * formK * (1 - .45 * shrinkK);
      let portal = 0;
      if (!primed && t >= exitAt - .9) { primed = true; html.classList.add('ni-prime'); window.dispatchEvent(new Event('hub-intro-prime')); }
      if (t >= exitAt) {
        if (!primed) { primed = true; html.classList.add('ni-prime'); window.dispatchEvent(new Event('hub-intro-prime')); }
        reveal(exitLen);
        intro.classList.add('ni-open');
        const g = Math.pow(clamp01((ex - .12) / .88), 2.1);          // hole grows after the letters are swallowed
        rs = rs + (Math.max(maxR * 2.3, 2.2) - rs) * g;               // fall through the horizon: the shadow passes the screen edges
        portal = clamp01(ex / .25);
      }
      // 3D camera: a slow drift around the hole before the exit (parallax in the lensing);
      // on the exit it tips up over the disk, rolls a little and falls into the shadow.
      const fallK = t >= exitAt ? ex : 0;
      const tw = Math.max(0, (now - started) / 1000);
      G.uniform1f(U.uBhD, camDistFor(rs));
      G.uniform1f(U.uIncl, .17 + .025 * Math.sin(tw * .23) + .78 * easeInOut(clamp01((fallK - .05) / .8)));
      G.uniform1f(U.uAz, -.32 + Math.sin(tw * .09) * .1 + .55 * easeInOut(fallK));
      G.uniform1f(U.uRoll, .015 * Math.sin(tw * .31) + .16 * Math.sin(Math.PI * clamp01(fallK * 1.15)));
      G.uniform1f(U.uFall, Math.pow(clamp01((fallK - .25) / .6), 1.6));
      if (!waiting && !window.__asuIntroFixedScale) perfTick(now);   // test hook: pin resolution
      G.uniform1f(U.uT, Math.max(0, (now - started) / 1000));   // disk keeps turning while waiting
      G.uniform1f(U.uStars, span(t, T.stars));
      G.uniform1f(U.uRs, rs);
      G.uniform1f(U.uDisk, formK * (1 - ex * ex * .6));
      G.uniform1f(U.uPortal, portal);
      const fl = t < exitAt ? clamp01(1 - Math.abs(t - T.form[1]) / .5) * .35 : 0;
      G.uniform1f(U.uFlash, fl * fl);
      G.uniform1f(U.uSweep, clamp01((t - T.sweep[0]) / (T.sweep[1] - T.sweep[0])));
      GLYPHS.forEach((g, i) => {
        const tt = Math.min(t, exitAt);
        // Emergence: a short ease-in (~.25 s) before the long exponential glide, so a letter
        // gathers speed from rest instead of leaping out at full speed on its first frame.
        const k = clamp01((tt - T.letters[i]) / T.fly), RAMP = .12;
        const e = easeOutExpo(k < RAMP ? k * k / (2 * RAMP) : k - RAMP / 2) / easeOutExpo(1 - RAMP / 2);
        const born = k > 0 ? 1 : 0;
        // emerge: from deep inside the hole, toward the viewer, then settle
        let px = finals[i][0] * e, py = finals[i][1] * e, pz = -2.6 * (1 - e) + Math.sin(e * Math.PI) * .55;
        let sc = .04 + .96 * e;
        let stretch = 1 + 7 * Math.pow(1 - e, 2.2);
        let ax = spins[i][0] * Math.pow(1 - e, 1.6), ay = spins[i][1] * Math.pow(1 - e, 1.6) + Math.sin(t * .5 + i) * .05 * e, az = spins[i][2] * Math.pow(1 - e, 1.6);
        let bright = born * clamp01(k / .18);
        // exit: swallowed back into the horizon, staggered
        if (t > exitAt) {
          const sk = easeInOut(clamp01((t - exitAt - i * .06) / (exitLen * .45)));
          px *= 1 - sk; py *= 1 - sk; pz = pz * (1 - sk) - 2.2 * sk;
          sc *= 1 - sk * .97; stretch = 1 + 6 * sk * sk;
          ay += sk * (i - 1 || 1) * 3.2; az += sk * 1.6;
          bright *= 1 - sk * sk;
        }
        G.uniformMatrix3fv(U['uR' + i], false, rotInv(ax, ay, az));
        G.uniform4f(U['uP' + i], px, py, pz, Math.max(sc, .001));
        G.uniform3f(U['uX' + i], stretch, bright, 0);
      });
      if (sfx && !waiting) {
        cues.forEach(([at, fn], i) => { if (t >= at && at < exitAt) cue('m' + i, fn, t - at); });
        if (t >= exitAt) exitCues.forEach(([f, fn], i) => { const at = exitAt + f * exitLen; if (t >= at) cue('x' + i, fn, t - at); });
      }
      // Journal audio starts as soon as the final portal/reveal animation begins
      if (!audioCued && !waiting && t >= exitAt) { audioCued = true; html.classList.add('ni-audio'); window.dispatchEvent(new Event('hub-intro-audio')); }
      ctx.draw(rs > 1e-4, canvas.width, canvas.height);
      window.__asuIntroRedraw = () => ctx.draw(rs > 1e-4, canvas.width, canvas.height);   // test hook (timing)
      if (ex >= 1) { complete(token); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  window.skipAsuIntro = skip;
  window.replayAsuIntro = () => {
    if (document.getElementById('nameIntro') || !template) return;
    document.body.insertAdjacentHTML('afterbegin', template);
    intro = document.getElementById('nameIntro');
    run(true);    // replay also waits on the Enter screen
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => run(true), { once: true }); else run(true);
})();
