/* Journal card player — two <video> layers, gapless shuffled hand-off, self-healing.

   Hand-off: the next clip is preloaded on the hidden layer; the visible layer keeps
   its last frame until the next clip has a decoded frame, so there is never a flash
   of artwork or black.

   Why it used to freeze (fixed here):
   • The waiting layer was `visibility:hidden`. Browsers may stop presenting frames
     for invisible video, so requestVideoFrameCallback sometimes never fired and the
     new clip played unseen while the old one sat frozen on its last frame.
     → Waiting layer is now opacity:0 (still composited) + a timeout fallback.
   • Hand-off relied only on the 'ended' event. If it didn't fire (rounding at the
     end of some encodes, decoder hiccup, tab switch at the wrong moment), nothing
     advanced. → A 250 ms heartbeat (independent of animation frames) checks every
     condition: unexpected pause, reached-the-end, stalled playback, load errors,
     next clip never presented — and repairs it.
   • Errors could permanently stop the playlist. → Failed clips are skipped and the
     player always retries.

   Visual playback vs audio are gated separately:
   - visualAllowed(): page visible, Home shown, intro done (or in its portal reveal).
   - audioAllowed(): additionally window focus and the intro fully finished.
   Audio is muted instantly on blur/hidden/pagehide; volume comes from Settings. */
(() => {
  const sources = window.JOURNAL_VIDEOS || [];
  const card = document.querySelector('.domain-card[data-channel=journal]');
  const home = document.getElementById('view-home');
  if (!card || !sources.length) return;
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  let audioUnlocked = false;
  // Can we play sound without a click? True after any interaction (e.g. clicking to skip the
  // intro), when the browser reports autoplay is allowed, or when the intro's audio engine is
  // already running. Otherwise the first click/key unlocks it (browser rule, can't be bypassed).
  function canAutoplaySound() {
    try {
      if (navigator.userActivation && navigator.userActivation.hasBeenActive) return true;
      if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('mediaelement') === 'allowed') return true;
      if (window.__asuAudioCtxRunning) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { const c = new AC(); const ok = c.state === 'running'; c.close(); return ok; }
    } catch (e) {}
    return false;
  }
  function tryAutoUnlock() { if (!audioUnlocked && canAutoplaySound()) { audioUnlocked = true; sync(); } }
  let windowFocused = document.hasFocus(), pageActive = true;
  const FADE_SECONDS = 0.25;
  const VOLUME_KEY = 'domain_asu_journal_volume';
  const readVolume = () => { try { const v = parseFloat(localStorage.getItem(VOLUME_KEY)); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.05; } catch (e) { return 0.05; } };
  let AUDIO_LEVEL = readVolume();
  window.addEventListener('asu-journal-volume', () => { AUDIO_LEVEL = readVolume(); });

  let active = null, pending = null, index = -1, failures = 0;
  let bag = [];
  function nextIndex() {                       // shuffle: every clip once per pass, fresh order each pass
    if (sources.length < 2) return 0;
    if (!bag.length) {
      bag = sources.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === index) bag.push(bag.shift());
    }
    return bag.shift();
  }
  const introBlocking = () => html.classList.contains('ni-intro') && !html.classList.contains('ni-reveal');
  function visualAllowed() {
    return pageActive && !document.hidden && !home.classList.contains('hidden') && !introBlocking() && !reduce.matches;
  }
  // Settings open (the black-hole dialog) = background audio silent; it fades back on close.
  const settingsOpen = () => { const d = document.getElementById('bhSettings'); return !!(d && d.open && !d.classList.contains('closing')); };
  function audioAllowed() {
    return visualAllowed() && windowFocused && document.hasFocus() && !settingsOpen() && (!html.classList.contains('ni-intro') || html.classList.contains('ni-audio'));
  }
  const artwork = card.querySelector('.hub-journal-art');
  const viewport = document.createElement('div');
  viewport.className = 'journal-video-viewport';
  viewport.setAttribute('aria-hidden', 'true');
  card.insertBefore(viewport, card.querySelector('h2'));

  /* Instant first frame: a small still of the first clip (media/journal/posters/,
     cropped like the player) shows right away while the clip itself downloads. */
  let posterImg = null;
  function posterFor(src) { return String(src).replace(/([^/]+)\.mp4$/i, 'posters/$1.jpg'); }
  function showPoster(src) {
    if (active) return;
    if (!posterImg) {
      posterImg = document.createElement('img');
      posterImg.alt = ''; posterImg.decoding = 'async'; posterImg.fetchPriority = 'high';
      posterImg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:0;pointer-events:none';
      posterImg.onload = () => { if (!active && artwork) artwork.style.visibility = 'hidden'; };
      posterImg.onerror = () => { if (posterImg) posterImg.style.display = 'none'; };
      viewport.prepend(posterImg);
    }
    posterImg.style.display = '';
    posterImg.src = posterFor(src);
  }
  function dropPoster() {
    const p = posterImg; posterImg = null;
    if (p) setTimeout(() => p.remove(), 400);
  }

  function setMuted(v, m) { if (v.muted !== m) v.muted = m; }
  function showLayer(v, on) {
    v.style.opacity = on ? '1' : '0';
    v.style.zIndex = on ? '2' : '1';
    v.classList.toggle('playing', on);
  }

  function present(v) {
    if (v === active) return;
    const old = active;
    showLayer(v, true);
    active = v; pending = null; failures = 0;
    v.__presentedAt = performance.now();
    v.__lastT = -1; v.__lastProgress = performance.now();
    if (old) { old.volume = 0; setMuted(old, true); old.pause(); showLayer(old, false); }
    if (artwork) artwork.style.visibility = 'hidden';
    dropPoster();
    card.classList.add('journal-has-video');
    // The next clip is fetched only near the end of this one (see the heartbeat), so
    // it doesn't fight the home cards and the playing clip for bandwidth.
  }
  const PREFETCH_LEAD = 7;                     // seconds before the end to start the next clip
  function abortPending() {                    // stop downloading a clip that isn't on screen
    const v = pending; pending = null;
    if (!v) return;
    v.dataset.loadToken = String(Number(v.dataset.loadToken || 0) + 1);
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
  }
  // Present `v` as soon as it has a real decoded frame; never wait forever.
  function presentWhenReady(v) {
    const token = v.dataset.loadToken;
    let done = false;
    const go = () => { if (done) return; if (v === pending && v.dataset.loadToken === token && v.readyState >= 2) { done = true; present(v); } };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go);
    else requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 180);                       // fallback if frame callbacks are throttled
  }

  const players = [0, 1].map(() => {
    const v = document.createElement('video');
    v.className = 'journal-local-video';
    v.muted = v.defaultMuted = true;
    v.volume = 0;
    v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.disableRemotePlayback = true;
    v.tabIndex = -1;
    v.setAttribute('aria-hidden', 'true');
    v.setAttribute('playsinline', '');
    v.style.display = 'block';
    v.style.visibility = 'visible';
    showLayer(v, false);
    viewport.append(v);
    v.addEventListener('loadedmetadata', () => {
      const ratio = v.videoWidth / v.videoHeight;
      // Landscape exports often contain a centered portrait image plus baked bars.
      // Crop those exports to a central 9:16 region before filling the card.
      const width = Number.isFinite(ratio) && ratio > .8 ? ratio / (9 / 16) * 100 : 100;
      v.style.width = width + '%';
      v.dataset.crop = width > 100 ? String(100 / width) : '1';
    });
    // Very first clip: show its first frame (paused) during the intro so the card
    // is already alive when the portal opens.
    v.addEventListener('loadeddata', () => {
      if (!active && v === pending && v.readyState >= 2) {
        if (v.requestVideoFrameCallback) v.currentTime = 0.001;
        presentWhenReady(v);
        setTimeout(sync, 0);
      }
    });
    v.addEventListener('playing', () => {
      if (!visualAllowed()) { v.pause(); return; }
      if (v === pending) presentWhenReady(v);
    });
    v.addEventListener('ended', () => { if (v === active) advance(); });
    v.addEventListener('error', () => onError(v));
    return v;
  });

  function onError(v) {
    if (v === pending) {
      failures++;
      // Skip the broken clip; after a full pass of failures, back off and keep trying.
      setTimeout(() => { if (v === pending) { prepare(nextIndex()); if (failures < sources.length) sync(); } }, failures < sources.length ? 200 : 5000);
    } else if (v === active) {
      advance(true);
    }
  }
  function prepare(nextIdx) {
    index = nextIdx;
    const v = players.find(p => p !== active);
    pending = v;
    v.pause();
    v.volume = 0; setMuted(v, true);
    showLayer(v, false);
    v.dataset.loadToken = String(Number(v.dataset.loadToken || 0) + 1);
    v.__preparedAt = performance.now();
    v.loop = sources.length === 1;
    if (!active) showPoster(sources[index]);
    v.src = sources[index];
    v.load();
  }
  // Move to the next clip now (end of clip, stall, or error).
  function advance(force) {
    if (!visualAllowed()) return;
    if (!pending) { if (sources.length > 1 || force) prepare(nextIndex()); else if (active) { active.currentTime = 0; playSafely(active); return; } }
    if (pending) playSafely(pending);          // presented on its first decoded frame; old frame holds meanwhile
  }
  function muteNow() { players.forEach(v => { setMuted(v, true); v.volume = 0; }); }
  function pauseNow() { players.forEach(v => { setMuted(v, true); v.volume = 0; v.pause(); }); }
  function playSafely(v) {
    if (!visualAllowed()) { pauseNow(); return; }
    setMuted(v, !(audioUnlocked && audioAllowed()));
    const p = v.play();
    if (p && p.catch) p.catch(error => {
      if (error && error.name === 'NotAllowedError') {
        audioUnlocked = false; muteNow();
        if (visualAllowed()) v.play().catch(() => {});
      }
    });
  }
  function sync() {
    if (!audioAllowed()) muteNow();
    if (!visualAllowed()) {
      if (document.hidden || !pageActive) pauseNow();
      if (active && home.classList.contains('hidden')) abortPending();   // Storage/Theater get the network
      return;
    }
    if (active && !active.ended) playSafely(active);
    else if (active && active.ended) advance();
    else if (pending) playSafely(pending);
  }

  /* Heartbeat: repairs every stuck state, regardless of events or animation frames. */
  setInterval(() => {
    if (document.hidden || !pageActive) { pauseNow(); return; }
    if (!document.hasFocus() || !windowFocused) muteNow();
    if (!visualAllowed()) return;
    const now = performance.now();
    if (active) {
      const v = active, dur = v.duration;
      const atEnd = v.ended || (Number.isFinite(dur) && dur > 0 && v.currentTime >= dur - 0.06);
      if (!pending && sources.length > 1 && !atEnd && Number.isFinite(dur) && dur - v.currentTime < PREFETCH_LEAD) {
        prepare(nextIndex());
      }
      if (atEnd && sources.length > 1) {
        if (!pending || pending.paused) advance();
      } else if (v.paused) {
        playSafely(v);                                         // something paused it unexpectedly
        v.__lastProgress = now;
      } else if (v.currentTime !== v.__lastT) {
        v.__lastT = v.currentTime; v.__lastProgress = now;     // healthy
      } else if (now - v.__lastProgress > 1600) {
        // Stalled: frames stopped although we're "playing".
        if (pending && pending.readyState >= 3) advance();
        else if (now - v.__lastProgress > 4000) { advance(true); v.__lastProgress = now; }
        else { try { v.currentTime = Math.min((dur || 1e9) - .1, v.currentTime + .04); } catch (e) {} playSafely(v); }
      }
    } else if (!pending) {
      prepare(nextIndex());
    }
    if (pending) {
      const p = pending;
      // Playing but never presented (frame callback lost) → present it.
      if (!p.paused && p.readyState >= 2 && p.currentTime > 0.05) present(p);
      // Stuck loading for too long → skip to another clip.
      else if (p.readyState < 2 && now - (p.__preparedAt || now) > 8000) prepare(nextIndex());
      // First clip ready but nothing on screen yet.
      else if (!active && p.readyState >= 2) { present(p); sync(); }
    }
  }, 250);

  let lastAudioTick = performance.now();
  function audioTick(now) {
    const step = AUDIO_LEVEL * Math.min((now - lastAudioTick) / 1000, .05) / FADE_SECONDS;
    lastAudioTick = now;
    const sound = audioAllowed(), show = visualAllowed();
    for (const v of players) {
      const target = sound && audioUnlocked && v === active && !v.paused && !v.ended ? AUDIO_LEVEL : 0;
      let gain = target > v.volume ? Math.min(target, v.volume + step) : Math.max(target, v.volume - step);
      if (v === active && Number.isFinite(v.duration)) {        // fade the last/first 250ms of each clip
        const tail = Math.max(0, (v.duration - v.currentTime) / FADE_SECONDS);
        const head = Math.max(0, v.currentTime / FADE_SECONDS);
        gain = Math.min(gain, AUDIO_LEVEL * Math.min(1, tail, head));
      }
      v.volume = Math.max(0, Math.min(1, gain));
      if (!sound && v.volume === 0) setMuted(v, true);
      else if (sound && audioUnlocked && v === active) setMuted(v, false);
      if (!show && v.volume === 0 && !v.paused) v.pause();
    }
    requestAnimationFrame(audioTick);
  }
  requestAnimationFrame(audioTick);
  function unlockAudio(event) {
    if (!event.isTrusted || (event.type === 'keydown' && event.repeat)) return;
    if (!audioUnlocked) { audioUnlocked = true; sync(); }
  }
  document.addEventListener('pointerdown', unlockAudio, true);
  document.addEventListener('keydown', unlockAudio, true);
  new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('blur', () => { windowFocused = false; muteNow(); });
  window.addEventListener('focus', () => { windowFocused = document.hasFocus(); sync(); });
  window.addEventListener('pagehide', () => { pageActive = false; pauseNow(); });
  window.addEventListener('pageshow', () => { pageActive = true; windowFocused = document.hasFocus(); sync(); });
  document.addEventListener('freeze', pauseNow);
  document.addEventListener('resume', sync);
  window.addEventListener('hub-intro-finished', () => { tryAutoUnlock(); sync(); });
  window.addEventListener('hub-intro-reveal', sync);
  window.addEventListener('asu-settings-toggle', sync);
  window.addEventListener('hub-intro-audio', () => { tryAutoUnlock(); sync(); });
  reduce.addEventListener('change', sync);

  /* Ambient light: the playing clip softly lights the sky around the card.
     Drawn into a tiny canvas that is only displayed (never read back). */
  const layer = document.getElementById('bgEngineLayer');
  const glow = document.createElement('canvas');
  glow.id = 'journalAmbient';
  glow.width = 18; glow.height = 24;
  glow.setAttribute('aria-hidden', 'true');
  const gctx = glow.getContext('2d', { alpha: false });
  if (layer && gctx) layer.appendChild(glow);
  let lastDraw = 0;
  function ambient(now) {
    requestAnimationFrame(ambient);
    if (!gctx || !glow.isConnected) return;
    const on = visualAllowed() && active && active.readyState >= 2 && !active.paused;
    glow.classList.toggle('on', !!on);
    if (!on) return;
    const r = card.getBoundingClientRect();
    glow.style.transform = `translate(${(r.left + r.width / 2).toFixed(1)}px,${(r.top + r.height / 2).toFixed(1)}px) translate(-50%,-50%)`;
    glow.style.width = (r.width * 1.35).toFixed(1) + 'px';
    glow.style.height = (r.height * 1.2).toFixed(1) + 'px';
    if (now - lastDraw < 120) return;
    lastDraw = now;
    try {
      const crop = Number(active.dataset.crop || 1), vw = active.videoWidth, vh = active.videoHeight;
      const sw = vw * crop;
      gctx.drawImage(active, (vw - sw) / 2, 0, sw, vh, 0, 0, glow.width, glow.height);
    } catch (e) { /* decoder not ready */ }
  }
  requestAnimationFrame(ambient);

  prepare(nextIndex());
  if (!html.classList.contains('ni-intro')) tryAutoUnlock();
  sync();
})();
