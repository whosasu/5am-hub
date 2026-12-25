/* Make Esc reliably reach the page.
   1. In fullscreen the browser normally eats Esc (it just leaves fullscreen). Where Keyboard
      Lock works, a short press is delivered to the page and holding Esc leaves fullscreen.
   2. Where it doesn't (blocked, unsupported, or an embedded player had focus), the page sees
      fullscreen end with no key press: that is treated as the Esc press, so one press still
      closes the Theater / goes back.
   3. Embedded players (iframes) swallow every key once clicked, so focus is handed back. */
(() => {
  let lastEsc = -1e9, lastTheaterClick = -1e9;
  let previous = document.fullscreenElement;
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && e.isTrusted) lastEsc = performance.now(); }, true);
  const modal = document.getElementById('theaterModal');
  // Clicks on the Fullscreen button or a video's own controls must not count as Esc.
  modal?.addEventListener('pointerdown', () => { lastTheaterClick = performance.now(); }, true);
  modal?.addEventListener('click', () => { lastTheaterClick = performance.now(); }, true);

  function syncLock() {
    const kb = navigator.keyboard;
    if (!kb || !kb.lock) return;
    if (document.fullscreenElement) kb.lock(['Escape']).catch(() => {});
    else kb.unlock();
  }
  document.addEventListener('fullscreenchange', () => {
    const before = previous;
    previous = document.fullscreenElement;
    syncLock();
    if (previous || !before) return;                       // only when fullscreen ended completely
    const now = performance.now();
    if (now - lastEsc < 2500 || now - lastTheaterClick < 1200) return;
    // A shuffle swap or fullscreen hand-off inside the Theater is not an Esc press
    try { if (folderShuffleSwapping || theaterFullscreenHandoffPending) return; } catch (e) {}
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  });
  syncLock();

  /* Short press on Home → back to the intro (decided on release, so holding doesn't flash it).
     PANIC: hold Esc for 3 seconds anywhere → everything closes and you're on the Home page. */
  const PANIC_MS = 3000;
  let holdTimer = 0, downAt = 0;
  function endHold() { clearTimeout(holdTimer); holdTimer = 0; downAt = 0; }
  function panic() {
    holdTimer = 0;
    window.asuHomeEsc = false;
    const quiet = fn => { try { fn(); } catch (e) { console.warn('panic step failed', e); } };
    const open = id => { const el = document.getElementById(id); return el && !el.classList.contains('hidden'); };
    quiet(() => { if (document.getElementById('nameIntro')) window.skipAsuIntro(); });
    quiet(() => closeTheater(false));
    quiet(() => { if (open('dupWarnModal')) resolveDupWarn(false); });
    quiet(() => { if (open('imageLightbox')) closeLightbox(); });
    quiet(() => { closeAddModal(); closeEditStorageLinkModal(); closeCreateFolderModal(); closeStorageLinkModal(); });
    quiet(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    quiet(() => { const c = document.getElementById('storageCode'); if (c) { c.classList.remove('on'); c.hidden = true; } });
    quiet(() => { if (isSelectModeActive) exitSelectMode(); });
    quiet(() => { for (const k in currentCatFolder) currentCatFolder[k] = null; });
    quiet(() => { window.hubStorageAllowed = false; navigateTo('home'); });
    quiet(() => {   // Journal card back in the centre
      const i = [...wiiCovers()].findIndex(c => c.dataset.channel === 'journal');
      if (i >= 0) { wiiActiveIndex = i; layoutWiiCoverflow(); }
    });
  }
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !e.isTrusted) return;
    if (e.repeat && downAt) return;
    endHold();
    downAt = performance.now();
    holdTimer = setTimeout(panic, PANIC_MS);
  }, true);
  window.addEventListener('keyup', e => {
    if (e.key !== 'Escape') return;
    const short = downAt && performance.now() - downAt < 800;
    const fromHome = window.asuHomeEsc;
    window.asuHomeEsc = false;
    endHold();
    if (short && fromHome && !document.getElementById('nameIntro')) window.replayAsuIntro?.();
  }, true);
  window.addEventListener('blur', () => { endHold(); window.asuHomeEsc = false; });

  function reclaimFocus() {
    const a = document.activeElement;
    if (!a || a.tagName !== 'IFRAME') return;
    if (!modal || modal.classList.contains('hidden') || !modal.contains(a)) return;
    modal.tabIndex = -1;
    modal.style.outline = 'none';
    a.blur();
    window.focus();
    modal.focus({ preventScroll: true });
  }
  // Focus moving into an iframe fires 'blur' on our window. Wait a moment so the player gets its click.
  window.addEventListener('blur', () => setTimeout(reclaimFocus, 250));
  // Later clicks inside an already-focused player don't re-fire blur, so also poll lightly.
  setInterval(reclaimFocus, 600);
})();
