/* Black-hole settings: a small animated black hole in the top-right of Home opens
   a black-hole themed settings panel.
   - Journal audio volume (0–100 %, default 5 %) → localStorage domain_asu_journal_volume
   - Background motion on/off               → localStorage domain_asu_sky_motion
   - Export / import everything (the existing full vault backup)
   - Export defaults (hub-defaults.js)
   - Replay intro */
(() => {
  const HUB_VERSION = '1.0.33';   // bump on every update (shown at the bottom of Settings)
  const VOLUME_KEY = 'domain_asu_journal_volume', MOTION_KEY = 'domain_asu_sky_motion';
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  const btn = document.createElement('button');
  btn.id = 'bhSettingsBtn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Settings');
  btn.title = 'Settings';
  btn.innerHTML = '<span class="bh-glow"></span><span class="bh-disk back"></span><span class="bh-lens"></span><span class="bh-core"></span><span class="bh-disk front"></span>';
  document.body.appendChild(btn);

  const dlg = document.createElement('dialog');
  dlg.id = 'bhSettings';
  dlg.setAttribute('aria-labelledby', 'bhSettingsTitle');
  dlg.innerHTML = `
    <div class="bh-bg" aria-hidden="true"><span class="bh-swirl"></span><span class="bh-hole"></span></div>
    <div class="bh-panel">
      <header class="bh-head">
        <div><p class="bh-kicker">Event horizon</p><h2 id="bhSettingsTitle">Settings</h2>
          <button type="button" class="bh-btn primary" id="bhReplay">▶ Replay intro</button></div>
        <button type="button" class="bh-close" aria-label="Close settings">✕</button>
      </header>

      <section class="bh-sec">
        <h3>Journal audio</h3>
        <div class="bh-row">
          <label for="bhVolume">Volume</label>
          <input id="bhVolume" type="range" min="0" max="100" step="1">
          <output id="bhVolumeOut" for="bhVolume"></output>
        </div>
        <p class="bh-note">Plays only on the focused Home page, after the intro, once you've clicked or pressed a key.</p>
      </section>

      <section class="bh-sec">
        <h3>Space</h3>
        <label class="bh-toggle"><input id="bhMotion" type="checkbox"><span class="bh-switch"></span><span>Background motion</span></label>
        <label class="bh-toggle"><input id="bhSfx" type="checkbox"><span class="bh-switch"></span><span>Intro sound effects</span></label>
        <label class="bh-toggle"><input id="bhFullscreen" type="checkbox"><span class="bh-switch"></span><span>Open in fullscreen</span></label>
        <label class="bh-toggle"><input id="bhHideCursor" type="checkbox"><span class="bh-switch"></span><span>Hide cursor during intro</span></label>
      </section>

      <section class="bh-sec">
        <details class="bh-details" id="bhPrivacy"><summary>Privacy</summary><div class="bh-body">
          <label class="bh-toggle"><input id="bhLock" type="checkbox"><span class="bh-switch"></span><span>Lock Storage with a code</span></label>
          <p class="bh-note">When on, click Storage and simply type your code. No box appears; it opens the moment the code matches. A convenience lock on this browser only, not encryption.</p>
          <div class="bh-fields" id="bhCodeFields" hidden><input id="bhCode1" type="password" placeholder="New code (3+ characters)" autocomplete="new-password"><input id="bhCode2" type="password" placeholder="Repeat code" autocomplete="new-password"></div>
          <div class="bh-actions"><button type="button" class="bh-btn primary bh-hide" id="bhCodeSave">Save code</button><button type="button" class="bh-btn bh-hide" id="bhCodeChange">Change code</button></div>
          <p class="bh-msg" id="bhCodeMsg" role="status"></p>
        </div></details>
      </section>

      <section class="bh-sec">
        <h3>Your data</h3>
        <p class="bh-note">Everything: links, folders, favourites, covers, Storage images, music and settings, in one file. Importing merges; it never deletes what's already here.</p>
        <div class="bh-actions">
          <button type="button" class="bh-btn primary" id="bhExport">Export everything</button>
          <button type="button" class="bh-btn" id="bhImport">Import from file</button>
        </div>
        <p class="bh-note">Default set for new browsers: all category links + cover photos as <code>hub-defaults.js</code> (place it next to index.html).</p>
        <div class="bh-actions"><button type="button" class="bh-btn" id="bhDefaults">Export defaults</button></div>
      </section>

      <section class="bh-sec bh-danger">
        <h3>Danger zone</h3>
        <p class="bh-note">Nuke: deletes the whole Storage (links, folders, images, videos, music), every custom link, cover, favourite, the Storage code and all settings, then reloads with the defaults. Export first if you might want it back. This can't be undone.</p>
        <div class="bh-actions"><button type="button" class="bh-btn bh-nuke" id="bhNuke">☢ Nuke everything</button></div>
      </section>
      <p class="bh-version">5am HUB v${HUB_VERSION}</p>
    </div>`;
  document.body.appendChild(dlg);

  const vol = dlg.querySelector('#bhVolume'), volOut = dlg.querySelector('#bhVolumeOut'), motion = dlg.querySelector('#bhMotion'), sfx = dlg.querySelector('#bhSfx');
  const lock = dlg.querySelector('#bhLock'), fields = dlg.querySelector('#bhCodeFields'), c1 = dlg.querySelector('#bhCode1'), c2 = dlg.querySelector('#bhCode2');
  const saveBtn = dlg.querySelector('#bhCodeSave'), changeBtn = dlg.querySelector('#bhCodeChange'), msg = dlg.querySelector('#bhCodeMsg');
  const SFX_KEY = 'domain_asu_intro_sfx';
  const lockEnabled = () => !!(window.hubStorageLockInfo && hubStorageLockInfo().enabled);
  function showFields(on) { fields.hidden = !on; saveBtn.classList.toggle('bh-hide', !on); if (on) { c1.value = c2.value = ''; setTimeout(() => c1.focus(), 30); } }
  function syncLock() { const en = lockEnabled(); lock.checked = en; showFields(false); changeBtn.classList.toggle('bh-hide', !en); }
  function say(text, err) { msg.textContent = text; msg.classList.toggle('err', !!err); }
  sfx.addEventListener('change', () => set(SFX_KEY, sfx.checked ? '1' : '0'));
  // Open in fullscreen: OFF by default (fullscreen.js reads the same key)
  const FS_KEY = 'domain_asu_open_fullscreen', fsToggle = dlg.querySelector('#bhFullscreen');
  fsToggle.addEventListener('change', () => set(FS_KEY, fsToggle.checked ? '1' : '0'));
  // Hide cursor during intro: OFF by default (index.html <head> + intro.js read the same key)
  const CURSOR_KEY = 'domain_asu_hide_intro_cursor', cursorToggle = dlg.querySelector('#bhHideCursor');
  cursorToggle.addEventListener('change', () => set(CURSOR_KEY, cursorToggle.checked ? '1' : '0'));
  lock.addEventListener('change', () => {
    if (lock.checked) { if (!lockEnabled()) { showFields(true); say('Choose your code, then Save.'); } }
    else { if (lockEnabled() && window.hubStorageDisableLock) hubStorageDisableLock(); syncLock(); say('Storage lock is off. Storage opens straight away.'); }
  });
  changeBtn.addEventListener('click', () => { showFields(true); changeBtn.classList.add('bh-hide'); say('Type a new code twice. You don\'t need the old one.'); });
  async function saveCode() {
    if (c1.value !== c2.value) { say('The two codes don\'t match.', true); return; }
    try { await hubStorageSetCode(c1.value); syncLock(); say('Saved. Click Storage and just type your code.'); }
    catch (e) { say(e.message || 'Could not save the code.', true); }
  }
  saveBtn.addEventListener('click', saveCode);
  [c1, c2].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveCode(); } }));
  function syncUI() {
    const v = Math.round(Math.min(1, Math.max(0, parseFloat(get(VOLUME_KEY, '0.05')) || 0)) * 100);
    vol.value = v; volOut.textContent = v + '%';
    vol.style.setProperty('--fill', v + '%');
    motion.checked = get(MOTION_KEY, '1') !== '0';
    sfx.checked = get(SFX_KEY, '1') !== '0';
    fsToggle.checked = get(FS_KEY, '0') === '1';
    cursorToggle.checked = get(CURSOR_KEY, '0') === '1';
    syncLock(); say('');
  }
  vol.addEventListener('input', () => {
    const v = Number(vol.value);
    volOut.textContent = v + '%'; vol.style.setProperty('--fill', v + '%');
    set(VOLUME_KEY, String(v / 100));
    window.dispatchEvent(new Event('asu-journal-volume'));
  });
  motion.addEventListener('change', () => { set(MOTION_KEY, motion.checked ? '1' : '0'); window.dispatchEvent(new Event('asu-sky-motion')); });

  const announce = () => window.dispatchEvent(new Event('asu-settings-toggle'));   // background audio mutes while Settings is open
  function open() { syncUI(); if (!dlg.open) dlg.showModal(); announce(); }
  function close() {
    if (!dlg.open) return;
    dlg.classList.add('closing'); announce();
    setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 260);
  }
  dlg.addEventListener('close', announce);   // Esc, Replay intro, and any other way the dialog closes
  btn.addEventListener('click', e => { e.stopPropagation(); open(); });
  dlg.querySelector('.bh-close').addEventListener('click', close);
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.querySelector('#bhExport').addEventListener('click', () => window.exportVaultBackup && exportVaultBackup());
  dlg.querySelector('#bhImport').addEventListener('click', () => document.getElementById('restoreBackupInput')?.click());
  dlg.querySelector('#bhDefaults').addEventListener('click', () => window.exportHubDefaults && exportHubDefaults());
  /* Nuke: wipe this hub's data only. localStorage is shared with other sites on the same
     github.io origin (e.g. the journal), so only the hub's own keys are removed. */
  async function nuke() {
    if (!confirm('Nuke everything? The whole Storage, all custom links, covers, favourites, the Storage code and all settings will be deleted. This cannot be undone.')) return;
    if (prompt('Type NUKE to confirm') !== 'NUKE') return;
    try {
      const db = (typeof dbInstance !== 'undefined' && dbInstance) || await initDB();
      await new Promise((res, rej) => {
        const names = [...db.objectStoreNames];
        if (!names.length) return res();
        const tx = db.transaction(names, 'readwrite');
        names.forEach(n => tx.objectStore(n).clear());
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    } catch (e) { alert('Could not clear the Storage database: ' + (e && e.message || e)); return; }
    const mine = k => k && (k.startsWith('domain_asu_') || k.startsWith('asu_'));
    for (const store of [localStorage, sessionStorage]) {
      try { for (let i = store.length - 1; i >= 0; i--) { const k = store.key(i); if (mine(k)) store.removeItem(k); } } catch (e) {}
    }
    location.reload();
  }
  dlg.querySelector('#bhNuke').addEventListener('click', nuke);
  dlg.querySelector('#bhReplay').addEventListener('click', () => { dlg.close(); document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.replayAsuIntro && replayAsuIntro(); });
})();
