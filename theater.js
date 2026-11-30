/* Theater extras: auto-hiding controls and A/D keys.
   D = next item, A = previous item (same as → / ←). */
(() => {
  const modal = document.getElementById('theaterModal');
  if (!modal) return;
  const isOpen = () => !modal.classList.contains('hidden');


  let idleTimer = 0;
  function setIdle(on) { if (modal.classList.contains('idle') !== on) modal.classList.toggle('idle', on); }  // only touch the class when it really changes
  function wake() {
    setIdle(false);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (isOpen()) setIdle(true); }, 2600);
  }
  modal.addEventListener('pointermove', wake, { passive: true });
  modal.addEventListener('pointerdown', wake, { passive: true });
  // React only to the Theater opening/closing — never to our own idle toggling (avoids a feedback loop).
  let wasOpen = isOpen();
  new MutationObserver(() => {
    const open = isOpen();
    if (open === wasOpen) return;
    wasOpen = open;
    if (open) wake(); else { clearTimeout(idleTimer); setIdle(false); }
  }).observe(modal, { attributes: true, attributeFilter: ['class'] });

  window.addEventListener('keydown', e => {
    if (!isOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k !== 'a' && k !== 'd') return;
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
    e.preventDefault();
    if (typeof theaterStep === 'function') theaterStep(k === 'd' ? 1 : -1, false);
    wake();
  }, true);
})();
