/* ASÜ deep-space background — WebGL.
   • ~16k real 3D stars drifting slowly toward the camera in an endless loop
     (each star wraps from near back to far, fading at both ends).
   • A baked layer (rendered once per resize) of faint neutral filament nebula
     and tens of thousands of micro "dust" stars for density, like a long exposure.
   • Rare diffraction-spike glints that flare and fade here and there.
   • Slow mouse parallax (near stars move more than far ones).
   Pure black between stars, neutral white light only. Pauses while hidden and
   during the intro; reduced motion / "Background motion: off" → still frame.
   API: window.AsuSky = { snapshot() → 2D canvas of frame t=0 (for the intro), wake() } */
(() => {
  const canvas = document.getElementById('domainCanvas');
  if (!canvas) return;
  const html = document.documentElement;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const MOTION_KEY = 'domain_asu_sky_motion';
  const motionOn = () => { if (reduceMQ.matches) return false; try { return localStorage.getItem(MOTION_KEY) !== '0'; } catch (e) { return true; } };
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) { canvas.style.background = '#000'; window.AsuSky = { snapshot: () => null, wake() {} }; return; }

  const weak = (navigator.hardwareConcurrency || 8) <= 4 || Math.min(screen.width, screen.height) < 700;
  const COUNT = weak ? 12000 : 24000;

  function compile(vs, fs) {
    const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  /* ── Baked layer: filaments + micro dust ─────────────────────────── */
  const BAKE_FS = `precision highp float;
uniform vec2 uRes;uniform float uSeed;
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+uSeed);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes.y;
 // domain-warped ridged noise -> thin wispy filaments, masked into sparse clouds
 vec2 q=vec2(fbm(uv*2.2),fbm(uv*2.2+vec2(5.2,1.3)));
 vec2 w=uv*3.+q*2.4;
 float r=1.-abs(fbm(w)*2.-1.);
 float fil=pow(r,5.2);
 float cloud=smoothstep(.40,.74,fbm(uv*1.15+vec2(9.1,3.7)));
 cloud=max(cloud,.85*smoothstep(.47,.78,fbm(uv*.8+vec2(2.3,7.7))));   // second smoke field elsewhere on screen
 float body=fbm(uv*3.4+q*1.6);                                       // soft billowing smoke under the filaments
 float neb=fil*cloud*.46+cloud*cloud*body*.17+cloud*.025;
 // micro dust stars (hash per device pixel), brighter where clouds are denser
 vec2 px=floor(gl_FragCoord.xy);
 float s=h(px*.731);
 float dust=step(.981-cloud*.012,s)*(.25+.95*pow(h(px+17.3),2.2));            // dense micro dust
 float c=neb+dust;
 gl_FragColor=vec4(vec3(c),1.);
}`;
  const QUAD_VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const BAKE_VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const BG_FS = `precision mediump float;uniform sampler2D uTex;uniform vec2 uOff;uniform float uScale;varying vec2 v;
void main(){vec2 uv=(v-.5)/uScale+.5+uOff;gl_FragColor=vec4(texture2D(uTex,uv).rgb,1.);}`;

  /* ── 3D stars ─────────────────────────────────────────────────────── */
  const STAR_VS = `attribute vec3 aPos;attribute vec2 aMag;
uniform float uT,uAspect,uDpr,uPh;uniform vec2 uPar;
varying float vA,vGlint,vSize;
void main(){
 float z=fract(aPos.z-uT);                 // 0 = near camera, 1 = far; endless loop
 float d=mix(.12,1.,z);
 // uniform in clip space => same star density per pixel at any aspect ratio
 vec2 sp=aPos.xy*1.08/d+uPar*vec2(1./uAspect,1.)*(.06/d);
 gl_Position=vec4(sp,0.,1.);
 float m=aMag.x;
 float fade=smoothstep(1.,.82,z)*smoothstep(.0,.1,z);
 float tw=1.+.07*sin(uPh*(.6+aMag.y*1.3)+aMag.y*40.);
 float g=0.;
 if(aMag.y>.955){g=pow(max(0.,sin(uPh*(.09+fract(aMag.y*97.)*.12)+aMag.y*300.)),60.);}  // rare flare
 vGlint=g;
 float base=(.55+m*2.1)*pow(1./d,.55);
 vSize=base*uDpr;
 gl_PointSize=vSize*(1.+g*9.)+1.;
 vA=(.17+.83*pow(m,1.3))*pow(1./d,.35)*fade*tw;
}`;
  const STAR_FS2 = `precision mediump float;varying float vA,vGlint,vSize;
void main(){
 vec2 c=(gl_PointCoord-.5);
 float scale=1.+vGlint*9.;                  // point is enlarged for glint stars
 vec2 q=c*scale*2.;                         // q in units of the star core radius
 float r2=dot(q,q);
 float core=exp(-r2*2.2);
 float spikes=vGlint*(exp(-abs(q.x)*14.)*exp(-abs(q.y)*.55)+exp(-abs(q.y)*14.)*exp(-abs(q.x)*.55))*.9;
 float halo=vGlint*exp(-r2*.35)*.25;
 float a=vA*core+spikes+halo;
 gl_FragColor=vec4(vec3(a),1.);
}`;

  let bakeProg, bgProg, starProg;
  try { bakeProg = compile(BAKE_VS, BAKE_FS); bgProg = compile(QUAD_VS, BG_FS); starProg = compile(STAR_VS, STAR_FS2); }
  catch (e) { console.warn('Sky shader failed', e); window.AsuSky = { snapshot: () => null, wake() {} }; return; }

  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // deterministic star data
  let seed = 0x51A7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pos = new Float32Array(COUNT * 3), mag = new Float32Array(COUNT * 2);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (rnd() * 2 - 1) * 1.05;
    pos[i * 3 + 1] = (rnd() * 2 - 1) * 1.05;
    pos[i * 3 + 2] = rnd();
    mag[i * 2] = Math.pow(rnd(), 3.6);       // apparent magnitude: many faint, very few bright
    mag[i * 2 + 1] = rnd();                  // per-star random (twinkle phase / glint selection)
  }
  const posBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
  const magBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, magBuf); gl.bufferData(gl.ARRAY_BUFFER, mag, gl.STATIC_DRAW);

  const U = (p, n) => gl.getUniformLocation(p, n);
  const su = { t: U(starProg, 'uT'), aspect: U(starProg, 'uAspect'), dpr: U(starProg, 'uDpr'), ph: U(starProg, 'uPh'), par: U(starProg, 'uPar') };
  const bu = { tex: U(bgProg, 'uTex'), off: U(bgProg, 'uOff'), scale: U(bgProg, 'uScale') };
  const aStarPos = gl.getAttribLocation(starProg, 'aPos'), aStarMag = gl.getAttribLocation(starProg, 'aMag');
  const aBgP = gl.getAttribLocation(bgProg, 'p'), aBakeP = gl.getAttribLocation(bakeProg, 'p');

  let bakeTex = null, fbo = null, dpr = 1, W = 0, H = 0;
  function bake() {
    if (!bakeTex) { bakeTex = gl.createTexture(); fbo = gl.createFramebuffer(); }
    gl.bindTexture(gl.TEXTURE_2D, bakeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bakeTex, 0);
    gl.viewport(0, 0, W, H);
    gl.useProgram(bakeProg);
    gl.uniform2f(U(bakeProg, 'uRes'), W, H); gl.uniform1f(U(bakeProg, 'uSeed'), .37);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(aBakeP); gl.vertexAttribPointer(aBakeP, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(aBakeP);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, weak ? 1.25 : 2);
    W = Math.max(1, Math.round(innerWidth * dpr)); H = Math.max(1, Math.round(innerHeight * dpr));
    canvas.width = W; canvas.height = H;
    canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
    bake();
    draw(clock, par.x, par.y);
  }

  const par = { tx: 0, ty: 0, x: 0, y: 0 };
  let clock = 0;                       // seconds of drift (starts after the intro)
  const DRIFT = .0055;                 // depth units per second → ~3 min per loop
  function draw(t, px, py) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(bgProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bakeTex); gl.uniform1i(bu.tex, 0);
    gl.uniform1f(bu.scale, 1.04);
    gl.uniform2f(bu.off, -px * .006, py * .006 * (W / H));
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(aBgP); gl.vertexAttribPointer(aBgP, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(aBgP);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(starProg);
    gl.uniform1f(su.t, t * DRIFT); gl.uniform1f(su.ph, t);
    gl.uniform1f(su.aspect, W / H); gl.uniform1f(su.dpr, dpr);
    gl.uniform2f(su.par, px, -py);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.enableVertexAttribArray(aStarPos); gl.vertexAttribPointer(aStarPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, magBuf); gl.enableVertexAttribArray(aStarMag); gl.vertexAttribPointer(aStarMag, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, COUNT);
    gl.disableVertexAttribArray(aStarPos); gl.disableVertexAttribArray(aStarMag);
  }

  const introBlocking = () => html.classList.contains('ni-intro') && !html.classList.contains('ni-reveal');
  const home = () => document.getElementById('view-home');
  let raf = 0, last = 0, lastPaint = 0;
  function frame(now) {
    raf = 0;
    // Theater / video lightbox open: the sky is covered, give the video the GPU and CPU
    if (document.hidden || introBlocking() || window.__asuHeavyPaused) return;
    const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
    const moving = motionOn();
    if (moving) clock += dt;
    const k = 1 - Math.exp(-dt * 1.6);
    par.x += (par.tx - par.x) * k; par.y += (par.ty - par.y) * k;
    const settling = Math.abs(par.tx - par.x) + Math.abs(par.ty - par.y) > .002;
    const h = home();
    const minGap = h && h.classList.contains('hidden') ? 32 : 15;   // ~30fps inside menus (glass blur is costly)
    if (now - lastPaint >= minGap) { lastPaint = now; draw(clock, par.x, par.y); }
    if (moving || settling) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && !document.hidden && !introBlocking() && !window.__asuHeavyPaused) { last = 0; raf = requestAnimationFrame(frame); } }

  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || reduceMQ.matches) return;
    par.tx = (e.clientX / innerWidth - .5) * 2; par.ty = (e.clientY / innerHeight - .5) * 2; wake();
  }, { passive: true });
  html.addEventListener('pointerleave', () => { par.tx = par.ty = 0; wake(); });
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('hub-intro-reveal', wake);
  window.addEventListener('hub-intro-finished', wake);
  window.addEventListener('asu-sky-motion', wake);
  reduceMQ.addEventListener?.('change', wake);
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());

  window.AsuSky = {
    // Frame at t=0, no parallax — what the Hub shows the instant the intro ends.
    snapshot() {
      draw(0, 0, 0);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.getContext('2d').drawImage(canvas, 0, 0);
      draw(clock, par.x, par.y);
      return c;
    },
    wake
  };
  window.asuSkySnapshot = () => window.AsuSky.snapshot();
  resize();
  wake();
})();
