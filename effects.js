/* Inner-menu interaction effects, home-deck hover intent, link edit actions,
   and "Export defaults" (button lives in the black-hole settings menu).
   - Pointer-tracked 3D tilt and specular sheen on channel tiles
   - Soft ripple on button/tile press
   - Staggered tile entrance when a menu opens
   - Export defaults: writes hub-defaults.js (links + covers + order) that,
     once placed next to index.html, becomes the default set for new browsers. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  const TILE = '.view-panel:not(#view-home) .channel-box';

  /* Tilt + sheen (one rAF-batched update per frame) */
  let tiltEl = null, tiltEv = null, tiltRaf = 0;
  function applyTilt() {
    tiltRaf = 0;
    if (!tiltEl || !tiltEv) return;
    const r = tiltEl.getBoundingClientRect();
    const px = (tiltEv.clientX - r.left) / r.width, py = (tiltEv.clientY - r.top) / r.height;
    tiltEl.style.setProperty('--ry', ((px - .5) * 9).toFixed(2) + 'deg');
    tiltEl.style.setProperty('--rx', ((.5 - py) * 7).toFixed(2) + 'deg');
    tiltEl.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    tiltEl.style.setProperty('--my', (py * 100).toFixed(1) + '%');
  }
  function resetTilt(el) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
  document.addEventListener('pointermove', e => {
    if (reduce.matches || !finePointer.matches || e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest(TILE);
    if (el !== tiltEl) { if (tiltEl) resetTilt(tiltEl); tiltEl = el; }
    if (!el) return;
    tiltEv = e;
    if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
  }, { passive: true });
  document.addEventListener('dragstart', () => { if (tiltEl) resetTilt(tiltEl); tiltEl = null; }, true);

  /* Ripple */
  document.addEventListener('pointerdown', e => {
    if (reduce.matches || e.button > 0) return;
    const host = e.target.closest && e.target.closest('.view-panel:not(#view-home) :is(button:not(.channel-box button):not(.domain-card button), .channel-box), .hub-dialog button, body>[id$=Modal] button');
    if (!host) return;
    const r = host.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const s = document.createElement('span');
    s.className = 'fx-ripple';
    s.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${size}px;height:${size}px`;
    host.appendChild(s);
    s.addEventListener('animationend', () => s.remove(), { once: true });
    setTimeout(() => s.remove(), 900);
  }, true);

  /* Staggered entrance when a view becomes visible */
  function stagger(panel) {
    if (reduce.matches) return;
    requestAnimationFrame(() => {
      const tiles = [...panel.querySelectorAll('.channel-box')].slice(0, 40);
      tiles.forEach((t, i) => {
        t.style.setProperty('--i', i);
        t.classList.remove('fx-enter'); void t.offsetWidth; t.classList.add('fx-enter');
        setTimeout(() => t.classList.remove('fx-enter'), 760 + i * 38);
      });
    });
  }
  document.querySelectorAll('.view-panel:not(#view-home)').forEach(panel => {
    let wasHidden = panel.classList.contains('hidden');
    new MutationObserver(() => {
      const hidden = panel.classList.contains('hidden');
      if (wasHidden && !hidden) stagger(panel);
      wasHidden = hidden;
    }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  });

  /* ── Export defaults ─────────────────────────────────────────────── */
  const CATS = ['movies', 'sports', 'anime', 'games', 'downloads'];
  function readCovers() {
    return new Promise(res => {
      let rq;
      try { rq = indexedDB.open('DomainAsuDB'); } catch (e) { res({}); return; }
      rq.onerror = () => res({});
      rq.onsuccess = () => {
        const db = rq.result;
        if (!db.objectStoreNames.contains('covers')) { db.close(); res({}); return; }
        const out = {}, st = db.transaction('covers', 'readonly').objectStore('covers');
        const cur = st.openCursor();
        cur.onsuccess = () => { const c = cur.result; if (c) { if (c.value && c.value.dataUrl) out[c.value.id] = c.value.dataUrl; c.continue(); } else { db.close(); res(out); } };
        cur.onerror = () => { db.close(); res(out); };
      };
    });
  }
  async function exportDefaults() {
    try {
      if (typeof buildCategoryItems !== 'function') throw new Error('app not ready');
      const categories = {}, order = {}, ids = new Set();
      for (const cat of CATS) {
        categories[cat] = buildCategoryItems(cat).map(it => {
          ids.add(it.id);
          const o = { id: it.id, title: it.title || '', url: it.url || '' };
          for (const k of ['desc', 'domain', 'badge']) if (it[k]) o[k] = it[k];
          return o;
        });
        order[cat] = categories[cat].map(it => it.id);
      }
      const allCovers = await readCovers(), covers = {};
      for (const id of Object.keys(allCovers)) if (ids.has(id)) covers[id] = allCovers[id];
      const data = { version: 1, exportedAt: new Date().toISOString(), categories, order, covers };
      const text = '/* ASÜ Hub defaults — generated by "Export defaults".\n   Place this file next to index.html (replacing the old one) to make these\n   links and cover photos the default set for every new browser/visitor.\n   Existing browsers keep their own edits on top. */\nwindow.HUB_DEFAULTS = ' + JSON.stringify(data) + ';\n';
      const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'hub-defaults.js';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      const n = Object.values(categories).reduce((s, l) => s + l.length, 0);
      (window.showToast || alert)(`Defaults exported — ${n} links, ${Object.keys(covers).length} covers. Put hub-defaults.js next to index.html.`);
    } catch (err) {
      console.error('Export defaults failed:', err);
      (window.showToast || alert)('Export defaults failed');
    }
  }
  window.exportHubDefaults = exportDefaults;
  /* ── Home deck hover lift with hysteresis ───────────────────────────
     The lifted card rises 34px; with plain :hover a pointer near its lower
     edge falls off, the card drops, re-hovers, and flickers. The lift now
     sticks while the pointer stays within the card's ORIGINAL footprint. */
  const LIFT = 40;
  let lifted = null;
  function setLifted(card) {
    if (card === lifted) return;
    if (lifted) lifted.classList.remove('is-lifted');
    lifted = card;
    if (card) card.classList.add('is-lifted');
  }
  // The lift (z-index above every card) only updates on pointer moves. Scrolling the deck
  // with the wheel moved a lifted card away while it kept its lift, so an edge card wrapping
  // to the other side slid across IN FRONT of the whole deck. Any deck move now drops the
  // lift; once the cards settle, the card under the pointer lifts again.
  let lastPt = null, relift = 0;
  window.hubDeckShifted = () => {
    setLifted(null);
    clearTimeout(relift);
    relift = setTimeout(() => {
      if (!lastPt) return;
      const el = document.elementFromPoint(lastPt.x, lastPt.y);
      const card = el && el.closest && el.closest('#wiiCoverStage .domain-card');
      if (card) setLifted(card);
    }, 380);
  };
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    lastPt = { x: e.clientX, y: e.clientY };
    const hit = e.target.closest && e.target.closest('#wiiCoverStage .domain-card');
    if (lifted && lifted !== hit && lifted.isConnected) {
      const r = lifted.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom + LIFT;
      // Stay lifted over its own footprint, unless the pointer is clearly on another card.
      if (inside && (!hit || e.clientY > r.bottom)) return;
    }
    setLifted(hit || null);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => setLifted(null));
  window.addEventListener('blur', () => setLifted(null));

  /* ── Link edit panel: cover / move / delete live here now ──────────── */
  const editCat = () => document.getElementById('modalTargetCategory').value;
  window.asuEditChangeCover = () => {
    if (typeof editingLinkId === 'undefined' || !editingLinkId) return;
    coverPickTarget = { itemId: editingLinkId, cat: editCat() };
    document.getElementById('coverFileInput').click();
  };
  // Ctrl+V an image while editing a link → it becomes that link's cover
  window.addEventListener('paste', e => {
    const modal = document.getElementById('addLinkModal');
    if (!modal || modal.classList.contains('hidden') || typeof editingLinkId === 'undefined' || !editingLinkId) return;
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) {
      if (!it.type || it.type.indexOf('image/') !== 0) continue;
      const f = it.getAsFile(); if (!f) continue;
      e.preventDefault(); e.stopImmediatePropagation();
      applyCoverFile(editingLinkId, editCat(), f);
      document.getElementById('modalRemoveCoverBtn')?.classList.remove('hidden');
      return;
    }
  }, true);
  window.asuEditMoveOut = () => {
    if (!editingLinkId) return;
    setCatItemFolder(editCat(), editingLinkId, null);
    closeAddModal();
  };
  window.asuEditDelete = () => {
    if (!editingLinkId) return;
    const id = editingLinkId, cat = editCat();
    closeAddModal();
    deleteLink(id, cat);
  };
  if (typeof window.openEditModal === 'function') {
    const origEdit = window.openEditModal, origAdd = window.openAddModal;
    window.openEditModal = function (id, cat, event) {
      origEdit.apply(this, arguments);
      document.getElementById('modalEditActions')?.classList.remove('hidden');
      const tile = document.getElementById(`catCard_${cat}_${id}`);
      document.getElementById('modalMoveOutBtn')?.classList.toggle('hidden', !(tile && tile.dataset.folderView === '1'));
    };
    window.openAddModal = function () {
      origAdd.apply(this, arguments);
      document.getElementById('modalEditActions')?.classList.add('hidden');
    };
  }})();
