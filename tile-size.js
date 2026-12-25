/* Dynamic link-tile size inside category hubs: few links → big tiles, many → smaller.
   Aims for about two rows, clamped between MIN and MAX px per tile. */
(() => {
  const MIN = 150, MAX = 250, GAP = 20;
  function size(grid) {
    const tiles = grid.querySelectorAll(':scope > .channel-box').length;
    const W = grid.clientWidth;
    if (!W) return;
    if (!tiles) { grid.style.removeProperty('grid-template-columns'); return; }
    let cols = Math.ceil(tiles / 2);
    cols = Math.max(cols, Math.floor((W + GAP) / (MAX + GAP)));   // never bigger than MAX
    cols = Math.min(cols, Math.max(1, Math.floor((W + GAP) / (MIN + GAP)))); // never smaller than MIN
    const px = Math.floor((W - GAP * (cols - 1)) / cols);
    grid.style.setProperty('grid-template-columns', `repeat(${cols}, ${px}px)`, 'important');
    grid.style.setProperty('column-gap', GAP + 'px', 'important');
  }
  const all = () => document.querySelectorAll('.private-category [id$=Grid]').forEach(size);
  let q = 0; const sched = () => { cancelAnimationFrame(q); q = requestAnimationFrame(all); };
  function init() {
    const mo = new MutationObserver(sched);
    document.querySelectorAll('.private-category').forEach(v => mo.observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }));
    window.addEventListener('resize', sched);
    sched();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
