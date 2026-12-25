


/* ========================================================== */
    /* 0. GLOBAL STATE — DECLARED FIRST (BUG "A" SAFEGUARD)       */
    /* The render templates (renderFolders, renderStorageLinks,   */
    /* loadImagesFromDB) reference these identifiers. They MUST   */
    /* exist in global scope before ANY render code can run, so   */
    /* they are declared at the very top of this script block.    */
    /* ========================================================== */
    // Host table for the supported video sites (kept encoded in the source).
    const TUBE = JSON.parse(atob('eyJhMSI6InBvcm5odWIuY29tIiwiYTIiOiJwb3JuaHViLm9yZyIsImEzIjoicG9ybmh1Yi5uZXQiLCJiIjoiaGFtc3RlciIsImJtIjoieGhtYXN0ZXIiLCJidyI6InhoLndlYnNpdGUiLCJibyI6Inhob3Blbi5jb20iLCJieCI6InhoYWNjZXNzLmNvbSIsImJjZG4iOiJ4aGNkbi5jb20iLCJibWlyIjpbInhoYW1zdGVyMTkuY29tIiwieGhhbXN0ZXIyMC5jb20iLCJ4aGFtc3Rlci5kZXNpIiwibmwueGhhbXN0ZXIuY29tIl0sImMiOiJydWxlMzQudHViZSIsImsxIjoicnVsZTM0dmlkZW8uY29tIiwiazFwIjoicnVsZTM0dmlkZW8ucGFydHkiLCJrMiI6IjNkcG9ybmR1ZGUuY29tIiwiZCI6Inh2aWRlb3MuY29tIiwiZDIiOiJ4bnh4LmNvbSIsImUiOiJyMzR0dWJlLmNvbSIsImYiOiJlcG9ybmVyLmNvbSIsImZoZCI6ImhkLXBvcm4iLCJnIjoicmVkdHViZS5jb20iLCJoIjoieW91cG9ybi5jb20iLCJpIjoic3BhbmtiYW5nLmNvbSIsInAiOiJydWxlMzQueHl6IiwicGNkbiI6InJ1bGUzNHh5ei5iLWNkbi5uZXQifQ=='));
    function onHost(h, d) { h = String(h || '').replace(/^www\./i, '').toLowerCase(); return h === d || h.endsWith('.' + d); }
    let isSelectModeActive = false;      // Batch Select Mode toggle (TASK 1)
    const selectedItemKeys = new Set();  // Members: 'image:<id>' | 'link:<id>' | 'folder:<id>'
    let undoToastState = null;           // Active floating 60s undo toast { timer, onUserAction, action } (TASK 2)
    let theaterState = null;             // Active Theater Mode context
    let theaterFullscreenWanted = false; // Fullscreen belongs to the persistent Theater shell during Shuffle
    let theaterFullscreenHandoffPending = false;
    var theaterListCtx = null;           // { category } when the theater nav list came from a hub section (null = Storage)
    let currentDraggedCatLinkId = null;      // Drag-reorder state for category grids (Movies/Sports/...)
    let currentDraggedCatLinkCategory = null;
    const genericPreviewAttempted = new Set(); // One og-scrape attempt per link per session (no fetch spam)
    const genericPreviewQueue = [];            // Pending generic preview resolutions
    let genericPreviewActive = 0;              // Active proxy fetches (concurrency-limited)
    let currentLightboxList = [];              // Ordered visible image/video ids (lightbox arrow nav)
    let lightboxIndex = -1;                    // Position inside currentLightboxList
    let lightboxSplit = null;                  // Ctrl+Click side-by-side state {a,b}; null = single view
    let lightboxAnimating = false;             // Swipe animation lock
    let currentTheaterList = [];               // Playable link ids currently visible (theater arrow nav)
    let theaterIndex = -1;                     // Position inside currentTheaterList
    let theaterSplit = null;                   // Ctrl+Click side-by-side state {a,b}; null = single view
    let theaterAnimating = false;              // Swipe animation lock
    let dupWarnResolver = null;                // Pending Proceed/Cancel decision for the duplicate warning modal
    let pointerDrag = null;                    // Active pointer-based card drag state (image/link/catlink)
    let pdSuppressClick = false;               // Swallow the first click right after an active drag

    /* ========================================================== */
    /* 1. OFFLINE ANIME AURA FX CANVAS ENGINE                     */
    /* (Unlimited Void, Godspeed Lightning, Mob 100%, Saitama)    */
    /* ========================================================== */

    // #domainCanvas is owned by stars.js (WebGL). Legacy aura code below draws to an offscreen dummy.
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    let particles = [];
    let lightningBolts = [];
    let auraTheme = 'void'; // 'void' | 'godspeed' | 'mob' | 'saitama'
    let animationFrameId = null;

    // (canvas sizing is handled by the DPR-aware resizeCanvas in the star-field block below)

    class AuraParticle {
      constructor() {
        this.reset();
      }

      reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2.5 + 0.8;
        this.speedX = (Math.random() - 0.5) * 1.5;
        this.speedY = (Math.random() - 0.5) * 1.5;
        this.life = Math.random() * 200 + 100;
        this.maxLife = this.life;
        this.alpha = Math.random() * 0.6 + 0.2;
      }

      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life--;

        if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height || this.life <= 0) {
          this.reset();
        }
      }

      draw() {
        const progress = this.life / this.maxLife;
        const currentAlpha = this.alpha * progress;

        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);

        if (auraTheme === 'void') {
          // Gojo Unlimited Void: Cyan & Cosmic Violet Orbs
          ctx.fillStyle = `rgba(56, 189, 248, ${currentAlpha})`;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 10;
        } else if (auraTheme === 'godspeed') {
          // Killua Godspeed: Electric Blue & White Sparkles
          ctx.fillStyle = `rgba(147, 197, 253, ${currentAlpha * 1.2})`;
          ctx.shadowColor = '#60a5fa';
          ctx.shadowBlur = 14;
        } else if (auraTheme === 'mob') {
          // Mob Psycho: Swirling Magenta & Psychic Purple
          ctx.fillStyle = `rgba(232, 121, 249, ${currentAlpha})`;
          ctx.shadowColor = '#d946ef';
          ctx.shadowBlur = 12;
        } else {
          // Saitama: Kinetic Amber & Serious Punch Energy
          ctx.fillStyle = `rgba(251, 146, 60, ${currentAlpha})`;
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 12;
        }

        ctx.fill();
        ctx.restore();
      }
    }

    for (let i = 0; i < 45; i++) {
      particles.push(new AuraParticle());
    }

    function createLightning() {
      if (Math.random() > 0.08) return;
      const startX = Math.random() * canvas.width;
      const startY = Math.random() * (canvas.height * 0.4);
      const points = [{ x: startX, y: startY }];
      let curX = startX;
      let curY = startY;

      for (let j = 0; j < 8; j++) {
        curX += (Math.random() - 0.5) * 60;
        curY += Math.random() * 50 + 10;
        points.push({ x: curX, y: curY });
      }

      lightningBolts.push({
        points,
        alpha: 1,
        color: auraTheme === 'void' ? '#38bdf8' : '#93c5fd'
      });
    }

    // Render loop for the Domain Canvas
    /* Star field lives in stars.js (WebGL). These keep legacy pause/resume hooks working. */
    function renderDomainCanvas(){ animationFrameId = null; window.AsuSky && window.AsuSky.wake(); }

    const PRESET_DATA = {
      movies: [
        {
          id: 'mov_1',
          title: 'MovieWeb / Flixtor',
          url: 'https://movie-web.app',
          desc: 'Ad-free multi-source streaming engine with HD movies, subs & resume playback.',
          domain: 'movie-web.app',
          badge: '4K/1080p'
        },
        {
          id: 'mov_2',
          title: 'Braflix Portal',
          url: 'https://braflix.gd',
          desc: 'Clean, minimal media hub with automated multi-server fallback.',
          domain: 'braflix.gd',
          badge: 'Fast'
        },
        {
          id: 'mov_6',
          title: 'YTS MX Movie Torrents',
          url: 'https://yts.mx',
          desc: 'High-efficiency 720p/1080p lightweight direct movie magnet repository.',
          domain: 'yts.mx',
          badge: 'Rips'
        },
        {
          id: 'mov_7',
          title: 'FMovies HD',
          url: 'https://fmovies.ps',
          desc: 'Vast streaming index with auto-updating seasons and films.',
          domain: 'fmovies.ps',
          badge: 'Catalog'
        }
      ],
      sports: [
        {
          id: 'spo_1',
          title: 'StreamEast Sports',
          url: 'https://thestreameast.to/v8',
          desc: 'Live sports aggregator covering NFL, NBA, UFC, Premier League, F1, & NHL.',
          domain: 'thestreameast.to',
          badge: 'Live Sports'
        },
        {
          id: 'spo_2',
          title: 'VIPRow Sports',
          url: 'https://viprow.nu',
          desc: 'Reliable live sports schedule with multiple server streams per event.',
          domain: 'viprow.nu',
          badge: 'Multi-Feed'
        },
        {
          id: 'spo_3',
          title: 'Totalsportek',
          url: 'https://totalsportek.to',
          desc: 'Top links for European Football, Champions League, Formula 1, and Boxing.',
          domain: 'totalsportek.to',
          badge: 'Global'
        },
        {
          id: 'spo_4',
          title: 'Crackstreams 2.0',
          url: 'https://crackstreams.biz',
          desc: 'MMA, UFC pay-per-view, NBA and NFL live feeds with chat.',
          domain: 'crackstreams.biz',
          badge: 'Combat/Ball'
        }
      ],
      anime: [
        {
          id: 'ani_1',
          title: 'HiAnime (AniWatch)',
          url: 'https://hianime.to',
          desc: 'Massive anime library with instant sub/dub toggles and episode markers.',
          domain: 'hianime.to',
          badge: 'Top Tier'
        },
        {
          id: 'ani_2',
          title: 'Aniwave / 9Anime',
          url: 'https://aniwave.to',
          desc: 'Ultra-fast anime portal with custom playlists, auto-play, and skip-intro.',
          domain: 'aniwave.to',
          badge: 'Fast Player'
        },
        {
          id: 'ani_3',
          title: 'AnimePahe',
          url: 'https://animepahe.ru',
          desc: 'Minimalist, highly-compressed HD anime streaming and downloads.',
          domain: 'animepahe.ru',
          badge: 'Lightweight'
        },
        {
          id: 'ani_4',
          title: 'GogoAnime HD',
          url: 'https://anitaku.to',
          desc: 'Classic source for newly airing simulcasts and complete season archives.',
          domain: 'anitaku.to',
          badge: 'Archive'
        }
      ],
      games: [
        {
          id: 'gam_1',
          title: 'FitGirl Repacks',
          url: 'https://fitgirl-repacks.site',
          desc: 'The gold standard for ultra-compressed, safe PC game downloads.',
          domain: 'fitgirl-repacks.site',
          badge: 'PC Games'
        },
        {
          id: 'gam_2',
          title: 'EmulatorGames Web',
          url: 'https://www.emulatorgames.net',
          desc: 'Direct in-browser emulation for GBA, SNES, N64, PS1 & Genesis without downloads.',
          domain: 'emulatorgames.net',
          badge: 'Emulators'
        },
        {
          id: 'gam_3',
          title: 'Webrcade Cloud Emulator',
          url: 'https://play.webrcade.com',
          desc: 'Gamepad-compatible multi-console browser emulator with cloud state saves.',
          domain: 'webrcade.com',
          badge: 'Emulators'
        },
        {
          id: 'gam_4',
          title: 'NYT Wordle',
          url: 'https://www.nytimes.com/games/wordle/index.html',
          desc: 'The official daily 5-letter word puzzle. Guess the mystery word in 6 attempts.',
          domain: 'nytimes.com',
          badge: 'Daily Puzzle'
        },
        {
          id: 'gam_5',
          title: 'Globle (World Geography)',
          url: 'https://globle-game.com',
          desc: 'Daily world mystery country guesser with hot/cold geographic temperature sphere.',
          domain: 'globle-game.com',
          badge: 'Geography'
        },
        {
          id: 'gam_6',
          title: 'Worldle Country Silhouettes',
          url: 'https://worldle.teuteuf.fr',
          desc: 'Guess the mystery country by its border outline, direction and distance.',
          domain: 'worldle.teuteuf.fr',
          badge: 'Daily Puzzle'
        },
        {
          id: 'gam_7',
          title: 'CrazyGames & Poki',
          url: 'https://www.crazygames.com',
          desc: 'Instant free HTML5 browser titles playable with zero lag.',
          domain: 'crazygames.com',
          badge: 'Browser'
        }
      ],
      downloads: [
        {
          id: 'dwn_1',
          title: 'Cobalt Tools',
          url: 'https://cobalt.tools',
          desc: 'The cleanest, ad-free downloader for YouTube (MP3/MP4), Instagram, X.com, TikTok.',
          domain: 'cobalt.tools',
          badge: 'Universal'
        },
        {
          id: 'dwn_2',
          title: 'YT to MP3 Converter (YMP4)',
          url: 'https://ymp4.download',
          desc: 'Instant YouTube to high-bitrate 320kbps MP3 audio & full HD 1080p MP4 ripper.',
          domain: 'ymp4.download',
          badge: 'YouTube'
        },
        {
          id: 'dwn_3',
          title: 'SnapInsta (Instagram Reels/Posts)',
          url: 'https://snapinsta.app',
          desc: 'Extract Reels, carousel photos, videos and stories directly into MP4/MP3.',
          domain: 'snapinsta.app',
          badge: 'Instagram'
        },
        {
          id: 'dwn_4',
          title: 'Twitter / X.com Video Downloader',
          url: 'https://twdown.net',
          desc: 'Save videos and GIFs directly from any X / Twitter post URL in seconds.',
          domain: 'twdown.net',
          badge: 'X.com'
        },
        {
          id: 'dwn_5',
          title: '1337x Media Portal',
          url: 'https://1337x.to',
          desc: 'Verified uploads for Movies, TV seasons, Linux ISOs, and software packages.',
          domain: '1337x.to',
          badge: 'Torrents'
        },
        {
          id: 'dwn_6',
          title: 'Online Audio & Video Converter',
          url: 'https://online-audio-converter.com',
          desc: 'Browser-based media converter and cutter supporting over 300 audio/video formats.',
          domain: 'online-audio-converter.com',
          badge: 'Converter'
        }
      ]
    };

    function navigateTo(viewName) {
      if(viewName==='storage'&&!window.hubStorageAllowed){window.hubStorageOpen?.();return}
      if(viewName!=='home')pauseArtCycling();else if(!document.documentElement.classList.contains('ni-intro'))setTimeout(resumeArtCycling,0); // after Home is unhidden below, or the restart is skipped
      closeTheater(); // Never carry Theater Mode playback across view switches
      document.querySelectorAll('.view-panel').forEach(panel => panel.classList.add('hidden'));
      // Storage and every category view get the full-screen treatment; Home keeps its own layout
      const mainWrap = document.getElementById('mainContentWrap');
      if (mainWrap) mainWrap.classList.toggle('full-bleed', viewName !== 'home');
      const target = document.getElementById('view-' + viewName);
      if (target) {
        target.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      if (viewName === 'storage') {
        requestAnimationFrame(syncStorageFloatBarOffset);
        loadStorageView();
      } else if (['movies', 'sports', 'anime', 'games', 'downloads'].includes(viewName)) {
        renderCategoryCards(viewName);
      }

      // Wii GX chrome: cover wall is steered by wheel + clicks only (no edge arrows)
      const wiiHome = viewName === 'home';
      document.body.classList.toggle('gx-full', wiiHome);
      if (wiiHome) requestAnimationFrame(() => layoutWiiCoverflow());
      updateWiiInfoBar();
    }

    // GX segment clock under the cover wall
    function updateWiiClock() {
      const el = document.getElementById('wiiClock');
      if (!el) return;
      const d = new Date();
      el.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }

    // Toolbar magnifier: jump straight to a saved link by title/URL
    function wiiQuickFind() {
      const q = (prompt('Jump to a saved link (title or URL):') || '').trim().toLowerCase();
      if (!q) return;
      const hit = getStorageLinks().find(l => ((l.title || '') + ' ' + (l.url || '')).toLowerCase().includes(q));
      if (hit) {
        showToast('Found: ' + (hit.title || hit.url));
        openStoredLinkById(hit.id);
      } else {
        showToast('No link matches "' + q + '"');
      }
    }

    /* ========================================================== */
    /* Wii GX COVERFLOW ENGINE (scroll-wheel steerable on hover)  */
    /* ========================================================== */

    let wiiActiveIndex = 2;

    function wiiCovers() {
      return [...document.querySelectorAll('#wiiCoverStage .domain-card')];
    }

    let wiiLastLaidIndex = null;
    function layoutWiiCoverflow() {
      const covers = wiiCovers();
      if (!covers.length) return;
      const n = covers.length;
      wiiActiveIndex = ((wiiActiveIndex % n) + n) % n;
      const deckMoved = wiiLastLaidIndex !== null && wiiLastLaidIndex !== wiiActiveIndex;
      wiiLastLaidIndex = wiiActiveIndex;
      if (deckMoved && window.hubDeckShifted) window.hubDeckShifted();
      const now = performance.now();
      // Size the deck so the outermost cards reach the left/right edges of the page.
      const maxOff = Math.max(1, Math.floor(n / 2));
      const stageEl = document.getElementById('wiiCoverStage');
      const wide = innerWidth >= 700;
      const deckW = wide ? Math.round(Math.min(innerWidth * .21, (innerHeight - 180) * .75)) : 0;
      if (stageEl && wide) stageEl.style.setProperty('--deck-width', deckW + 'px', 'important');
      else if (stageEl) stageEl.style.removeProperty('--deck-width');
      const edgeScale = .95;   // on-screen width of an outer card ÷ deck width (scale, 32° turn and perspective, measured)
      const fillStep = wide ? (innerWidth / 2 - 10 - deckW * edgeScale / 2) / maxOff : 155;
      covers.forEach((el, i) => {
        // circular offset: the wall loops in both directions
        let rel = (i - wiiActiveIndex) % n;
        if (rel < 0) rel += n;
        const off = rel > n / 2 ? rel - n : rel;
        const abs = Math.abs(off);
        const step=fillStep;const x=off*step;
        const ry=off===0?0:(off>0?-32:32);
        const sc = off === 0 ? 1.08 : .94 * Math.pow(.965, abs - 1);
        const op=1;el.dataset.active=String(off===0);document.querySelectorAll('#hubCategories button').forEach((b,k)=>b.setAttribute('aria-current',String(k===wiiActiveIndex)));
        // A card that wraps to the opposite edge travels across the whole deck: keep it
        // BEHIND every other card until it has arrived (also through fast repeated scrolls,
        // which retarget it mid-flight), then give it its normal depth.
        const prevOff = el._deckOff;
        el._deckOff = off;
        if (prevOff !== undefined && Math.abs(off - prevOff) > 1) el._wrapUntil = now + 360;
        else if (el._wrapUntil && now < el._wrapUntil && off !== prevOff) el._wrapUntil = now + 360;
        const z = String(100 - abs);
        if (el._wrapUntil && now < el._wrapUntil) {
          el.style.zIndex = '1';
          clearTimeout(el._wrapTimer);
          el._wrapTimer = setTimeout(() => { el._wrapUntil = 0; el.style.zIndex = String(100 - Math.abs(el._deckOff)); }, el._wrapUntil - now);
        } else {
          el.style.zIndex = z;
        }
        el.style.opacity = String(op);
        const transform=`translateX(${x}px) rotateY(${ry}deg) scale(${sc})`;el.style.setProperty('--deck-transform',transform);el.style.transform=transform;
        el.style.pointerEvents = op === 0 ? 'none' : '';
      });
      const active = covers[wiiActiveIndex];
      const h2 = active && active.querySelector('h2');
      const titleEl = document.getElementById('wiiCoverTitle');
      if (titleEl) titleEl.textContent = h2 ? h2.textContent.trim() : '';
      const cnt = document.getElementById('wiiCoverCount');
      if (cnt) cnt.textContent = (wiiActiveIndex + 1) + ' / ' + covers.length;
    }

    function wiiShift(delta) {
      const n = wiiCovers().length;
      if (!n) return;
      // wrap around: the wall is a loop in both directions
      wiiActiveIndex = ((wiiActiveIndex + delta) % n + n) % n;
      layoutWiiCoverflow();
    }

    function updateWiiInfoBar() {
      const gb = document.getElementById('wiiGbLine');
      const items = document.getElementById('wiiItemsLine');
      if (!gb && !items) return;
      let links = 0;
      try { links = getStorageLinks().length; } catch (e) {}
      Promise.all([
        (async () => { try { return (await getAllImagesDB()).length; } catch (e) { return 0; } })(),
        (async () => { try { return (await getAllAudioFromDB()).length; } catch (e) { return 0; } })()
      ]).then(([imgs, tracks]) => {
        if (items) items.textContent = 'Items: ' + (links + imgs + tracks);
        if (!gb) return;
        const fallback = () => { gb.textContent = 'Vault: ' + links + ' links · ' + imgs + ' images'; };
        try {
          if (navigator.storage && navigator.storage.estimate) {
            navigator.storage.estimate().then(est => {
              const used = ((est.usage || 0) / 1e9).toFixed(2);
              const free = Math.max(0, ((est.quota || 0) - (est.usage || 0)) / 1e9).toFixed(2);
              gb.textContent = used + 'GB of ' + free + 'GB free';
            }).catch(fallback);
          } else fallback();
        } catch (e) { fallback(); }
      });
    }

    // ---- Media perf: freeze the aura canvas and gif cycling while video plays ----
    let heavyLoopsPaused = false;
    const heavyLoopPauseReasons = new Set();
    function pauseHeavyLoops(reason) {
      heavyLoopPauseReasons.add(reason || 'default');
      if (heavyLoopsPaused) return;
      heavyLoopsPaused = true;
      window.__asuHeavyPaused = true;          // stars.js stops the WebGL sky too
      if (animationFrameId) { cancelAnimationFrame(animationFrameId); animationFrameId = null; }
      pauseArtCycling();
    }
    function resumeHeavyLoops(reason) {
      heavyLoopPauseReasons.delete(reason || 'default');
      if (heavyLoopPauseReasons.size > 0 || !heavyLoopsPaused) return;
      heavyLoopsPaused = false;
      window.__asuHeavyPaused = false;
      try { window.AsuSky && window.AsuSky.wake(); } catch (e) {}
      if (animationFrameId == null) renderDomainCanvas();
      resumeArtCycling();
    }

    /* ── Card art player ─────────────────────────────────────────────────
       Shuffled playlist per card; each animation plays EXACTLY one full cycle
       (data-cycle-ms = sum of its frame delays) from frame 0, then crossfades.
       Browsers share one animation clock per image URL, so every play gets a
       fresh URL (a blob: URL over http, a ?r= cache-buster on file://) — that
       forces a true restart instead of resuming mid-loop (the old "1.5×" bug).
       Re-entering (intro end, tab return, back to Home) never extends a cycle. */
    const ART = new WeakMap(), artBlobs = new Map();
    const artCanFetch = /^https?:$/.test(location.protocol);
    let artNonce = 0;
    function artBlob(src) {
      if (!artCanFetch) return Promise.resolve(null);
      if (!artBlobs.has(src)) artBlobs.set(src, fetch(src).then(r => r.ok ? r.blob() : null).catch(() => null));
      return artBlobs.get(src);
    }
    async function freshArtUrl(src) {
      const b = await artBlob(src);
      if (b) return { url: URL.createObjectURL(b), blob: true };
      return { url: src + (src.includes('?') ? '&' : '?') + 'r=' + (++artNonce), blob: false };
    }
    function artCards() { return document.querySelectorAll('#wiiCoverStage .domain-card'); }
    function artState(card) {
      let s = ART.get(card);
      if (!s) {
        const arts = [...card.querySelectorAll('.domain-art')].filter(a => !a.hidden);
        s = { arts, idx: Math.floor(Math.random() * Math.max(1, arts.length)), bag: [], timer: 0, running: false, token: 0 };
        ART.set(card, s);
      }
      return s;
    }
    function nextArt(s) {
      if (s.arts.length < 2) return 0;
      if (!s.bag.length) {
        const b = s.arts.map((_, i) => i);
        for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
        if (b[0] === s.idx) b.push(b.shift());
        s.bag = b;
      }
      return s.bag.shift();
    }
    function releaseArt(img) {
      if (img.dataset.liveUrl) { try { URL.revokeObjectURL(img.dataset.liveUrl); } catch (e) {} img.dataset.liveUrl = ''; }
      img.removeAttribute('src');
    }
    async function playArt(s, idx) {
      const token = ++s.token, img = s.arts[idx];
      if (!img) return;
      const fresh = await freshArtUrl(img.dataset.src);
      if (token !== s.token || !s.running) { if (fresh.blob) URL.revokeObjectURL(fresh.url); return; }
      const prevUrl = img.dataset.liveUrl;
      img.decoding = 'async';
      img.src = fresh.url;
      img.dataset.liveUrl = fresh.blob ? fresh.url : '';
      if (prevUrl) { try { URL.revokeObjectURL(prevUrl); } catch (e) {} }
      try { await img.decode(); } catch (e) {}
      if (token !== s.token || !s.running) return;
      s.idx = idx;
      // First image of a card appears instantly (no crossfade from empty).
      const first = !s.shown; s.shown = true;
      if (first) dropCardPoster(img.closest('.domain-card'));
      if (first) { img.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => { img.style.transition = ''; })); }
      s.arts.forEach((a, i) => a.classList.toggle('art-on', i === idx));
      setTimeout(() => { if (token === s.token) s.arts.forEach((a, i) => { if (i !== s.idx && a.getAttribute('src')) releaseArt(a); }); }, 1300);
      clearTimeout(s.timer);
      if (s.arts.length > 1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
        const ms = Math.max(900, parseInt(img.dataset.cycleMs || '5000', 10));
        s.timer = setTimeout(() => { if (token === s.token && s.running) playArt(s, nextArt(s)); }, ms);
      }
    }
    function pauseArtCycling() {
      artCards().forEach(card => { const s = ART.get(card); if (!s) return; s.running = false; s.token++; clearTimeout(s.timer); });
    }
    function resumeArtCycling() { initArtCycling(); }
    // Start every card that isn't already running (idempotent — never restarts a live cycle).
    function initArtCycling() {
      const h = document.documentElement.classList;
      if ((h.contains('ni-intro') && !h.contains('ni-reveal') && !h.contains('ni-prime')) || document.hidden) return;
      const home = document.getElementById('view-home');
      if (home && home.classList.contains('hidden')) return;
      artCards().forEach(card => {
        const s = artState(card);
        if (!s.arts.length || s.running) return;
        s.running = true;
        playArt(s, s.idx);
      });
    }
    // Warm the first art of every card during the intro so it's ready the
    // instant the portal opens (fetched/decoded, not yet playing).
    /* Instant cover: a ~10 KB still of the card's first animation (assets/posters/)
       shows from the very first paint, so a card is never black while its
       1-2 MB animation downloads on the hosted site. Removed once that
       animation is on screen. */
    function showCardPoster(card, img) {
      const src = img && img.dataset.src;
      if (!src || !/^assets\/[^/]+\.webp$/.test(src)) return;
      const p = document.createElement('img');
      p.className = 'domain-art domain-art-poster art-on';
      p.alt = ''; p.setAttribute('aria-hidden', 'true'); p.decoding = 'async';
      p.fetchPriority = 'high';
      p.style.transition = 'none';
      p.onerror = () => p.remove();
      p.src = src.replace('assets/', 'assets/posters/');
      card.insertBefore(p, card.firstChild);
    }
    function dropCardPoster(card) {
      const p = card && card.querySelector('.domain-art-poster');
      if (p) setTimeout(() => p.remove(), 1300);   // after the first art's fade-in
    }
    function preloadCardArt() {
      artCards().forEach(card => {
        const s = artState(card), img = s.arts[s.idx];
        if (!img) return;
        showCardPoster(card, img);
        if (artCanFetch) artBlob(img.dataset.src); else { const pre = new Image(); pre.src = img.dataset.src; }
      });
    }
    preloadCardArt();
    window.addEventListener('hub-intro-prime', () => initArtCycling());   // ~1s before the portal opens
    window.addEventListener('hub-intro-reveal', () => initArtCycling());

    (function initWiiChrome() {
      window.addEventListener('resize', () => layoutWiiCoverflow());
      
      updateWiiClock();
      setInterval(() => { if(!document.hidden)updateWiiClock() }, 15000);
      layoutWiiCoverflow();
      initArtCycling();
    })();

    /* ========================================================== */
    /* STORAGE SECURITY LOCK SYSTEM (KEY "5" AUTHENTICATOR)       */
    /* ========================================================== */

    function handleStorageClick(){window.hubStorageOpen()}
    function lockStorageNow(){window.hubStorageLock()}
    function resetUnlockSequence(){}
    function updateUnlockProgressDots(){}
    function advanceUnlockSequence(){window.hubStorageOpen()}
    function unlockStorage(){window.hubStorageOpen()}
    /* Custom links storage */
    const STORAGE_CUSTOM_KEY = 'domain_asu_custom_links';
    const STORAGE_DELETED_KEY = 'domain_asu_deleted_preset_ids';

    function getCustomLinks() {
      try {
        const d = localStorage.getItem(STORAGE_CUSTOM_KEY);
        return d ? JSON.parse(d) : [];
      } catch {
        return [];
      }
    }
    // ---- Storage favourites: starred imgs/links/vids pin to the top of their location ----
    const STORAGE_FAVS_KEY = 'domain_asu_storage_favs';
    function getStorageFavs() {
      try { return JSON.parse(localStorage.getItem(STORAGE_FAVS_KEY) || '[]'); } catch (e) { return []; }
    }
    function toggleStorageFav(id, event) {
      if (event && event.stopPropagation) event.stopPropagation();
      let favs = getStorageFavs();
      const nowFav = !favs.includes(id);
      favs = nowFav ? [id, ...favs.filter(x => x !== id)] : favs.filter(x => x !== id);
      localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify(favs));
      loadStorageView();
      showToast(nowFav ? '★ Favourited — pinned to the top here' : 'Star removed');
    }
    function favPartition(list) {
      const favs = new Set(getStorageFavs());
      return [...list.filter(i => favs.has(i.id)), ...list.filter(i => !favs.has(i.id))];
    }
    function starButton(id) {
      const fav = getStorageFavs().includes(id);
      return `<button onclick="toggleStorageFav('${id}', event)" class="storage-fav-star absolute top-1.5 left-1.5 z-20 p-1 rounded-md bg-black/70 border border-white/10 transition-all ${fav ? 'text-amber-300 opacity-100' : 'text-slate-200 opacity-0 group-hover:opacity-100'}" title="${fav ? 'Unfavourite' : 'Favourite — pin to top of this location'}"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" ${fav ? 'fill="currentColor"' : 'fill="none"'}><path stroke-linecap="round" stroke-linejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.563.563 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"></path></svg></button>`;
    }

    function saveCustomLinks(links) {
      try {
        localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(links));
      } catch (e) {
        console.error(e);
      }
    }

    function getDeletedPresetIds() {
      try {
        const d = localStorage.getItem(STORAGE_DELETED_KEY);
        return d ? JSON.parse(d) : [];
      } catch {
        return [];
      }
    }
    function saveDeletedPresetIds(ids) {
      try {
        localStorage.setItem(STORAGE_DELETED_KEY, JSON.stringify(ids));
      } catch (e) {
        console.error(e);
      }
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      const toastMsg = document.getElementById('toastMsg');
      toastMsg.textContent = msg;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 2800);
    }

    function copyToClipboard(text, e) {
      if (e) e.stopPropagation();
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Link copied to clipboard!');
    }

    function deleteLink(id, cat, e) {
      if (e) e.stopPropagation();
      // Remove EVERY stored copy of this link: the custom record and/or the preset
      // (hub-defaults) entry with this id, plus any url+title twin hidden as a duplicate.
      // Otherwise deleting one copy lets a hidden copy come back on the next load.
      const target = rawCategoryItems(cat).find(it => it.id === id);
      const key = target && target.url ? catLinkKey(target) : null;
      const matches = it => it.id === id || (key && it.url && catLinkKey(it) === key);
      const twinIds = new Set(rawCategoryItems(cat).filter(matches).map(it => it.id));
      twinIds.add(id);
      const customsBefore = getCustomLinks();
      const deletedBefore = getDeletedPresetIds();
      const customsAfter = customsBefore.filter(l => !(twinIds.has(l.id) && (l.category === cat || l.id === id)));
      const presetIds = new Set((PRESET_DATA[cat] || []).map(p => p.id));
      const deletedAfter = [...deletedBefore];
      for (const tid of twinIds) if (presetIds.has(tid) && !deletedAfter.includes(tid)) deletedAfter.push(tid);
      saveCustomLinks(customsAfter);
      saveDeletedPresetIds(deletedAfter);
      pushUndo({
        type: 'DELETE_CATEGORY_LINK',
        description: `Deleted "${(target && target.title) || 'link'}"`,
        undo: async () => {
          const removed = customsBefore.filter(l => !customsAfter.includes(l));
          const cur = getCustomLinks();
          const have = new Set(cur.map(l => l.id));
          saveCustomLinks([...removed.filter(l => !have.has(l.id)), ...cur]);
          const added = new Set(deletedAfter.filter(x => !deletedBefore.includes(x)));
          saveDeletedPresetIds(getDeletedPresetIds().filter(x => !added.has(x)));
          renderCategoryCards(cat);
        }
      });
      renderCategoryCards(cat);
      showToast('Link removed (Ctrl+Z to Undo)');
    }

    /* ========================================================== */
    /* CATEGORY GRID DRAG-REORDER (Movies/Sports/Anime/Games/     */
    /* Downloads) — same interaction pattern as Storage links.    */
    /* Order persists per category in localStorage.               */
    /* ========================================================== */
    const CATEGORY_ORDER_KEY = 'domain_asu_category_order';

    function getCategoryOrders() {
      try {
        const raw = localStorage.getItem(CATEGORY_ORDER_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }

    /* Optional site-wide defaults from hub-defaults.js (made by "Export defaults").
       Replaces the built-in preset lists; each browser's own edits still apply on top. */
    /* hub-defaults.js is ~70KB; on a flaky connection it can fail to load, and the hub
       used to fall back to the ORIGINAL built-in presets (old links coming back, doubled
       lineup). Keep a small local copy of the last good defaults (links + order, no
       covers) and use it whenever the file doesn't arrive. */
    const HUB_DEFAULTS_CACHE_KEY = 'domain_asu_hub_defaults_cache';
    const HUB_DEFAULTS = (() => {
      const live = (window.HUB_DEFAULTS && typeof window.HUB_DEFAULTS === 'object') ? window.HUB_DEFAULTS : null;
      if (live && live.categories) {
        try {
          const slim = JSON.stringify({ version: live.version, exportedAt: live.exportedAt, categories: live.categories, order: live.order || {} });
          if (localStorage.getItem(HUB_DEFAULTS_CACHE_KEY) !== slim) localStorage.setItem(HUB_DEFAULTS_CACHE_KEY, slim);
        } catch (e) {}
        return live;
      }
      try {
        const cached = JSON.parse(localStorage.getItem(HUB_DEFAULTS_CACHE_KEY) || 'null');
        if (cached && cached.categories) { console.warn('hub-defaults.js missing — using the cached defaults'); return cached; }
      } catch (e) {}
      return live;
    })();
    if (HUB_DEFAULTS && HUB_DEFAULTS.categories) {
      for (const [cat, list] of Object.entries(HUB_DEFAULTS.categories)) {
        if (Array.isArray(list)) PRESET_DATA[cat] = list.map(it => ({ ...it }));
      }
    }
    function getCategoryOrder(category) {
      const orders = getCategoryOrders();
      if (Array.isArray(orders[category])) return orders[category];
      const def = HUB_DEFAULTS && HUB_DEFAULTS.order && HUB_DEFAULTS.order[category];
      return Array.isArray(def) ? def : [];
    }

    function saveCategoryOrder(category, orderList) {
      try {
        const orders = getCategoryOrders();
        orders[category] = orderList;
        localStorage.setItem(CATEGORY_ORDER_KEY, JSON.stringify(orders));
      } catch (e) {
        console.error(e);
      }
    }

    // Builds the FULL visible item list for a category (presets minus deleted + customs),
    // sorted by the saved drag order. Items not present in the saved order (e.g. freshly
    // added links, or presets restored later) float to the TOP so they're easy to spot.
    // A link's identity for duplicate detection: same address + same name = same link,
    // whatever id it ended up with (preset vs. custom copy, re-imported backup, ...).
    function catLinkKey(it) {
      const url = String(it.url || '').trim().toLowerCase()
        .replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/#?]+$/, '');
      return url + '|' + String(it.title || '').trim().toLowerCase();
    }
    // Every stored copy (presets not deleted + customs) for a category, overrides applied.
    function rawCategoryItems(category) {
      const deletedPresets = new Set(getDeletedPresetIds());
      const presets = (PRESET_DATA[category] || []).filter(item => !deletedPresets.has(item.id));
      const customs = getCustomLinks().filter(item => item && item.category === category);
      const ovr = getLinkOverrides();
      return [...presets, ...customs].map(it => (ovr[it.id] ? { ...it, ...ovr[it.id] } : it));
    }
    function buildCategoryItems(category) {
      // Drop repeats: same id (a link exported into hub-defaults.js keeps its id) or the
      // same url+title under another id. The first copy (the preset) wins.
      const seenIds = new Set(), seenKeys = new Set();
      const allItems = [];
      for (const it of rawCategoryItems(category)) {
        const k = catLinkKey(it);
        if (seenIds.has(it.id) || (it.url && seenKeys.has(k))) continue;
        seenIds.add(it.id); if (it.url) seenKeys.add(k);
        allItems.push(it);
      }
      const order = getCategoryOrder(category);
      if (order.length > 0) {
        allItems.sort((a, b) => {
          const ia = order.indexOf(a.id);
          const ib = order.indexOf(b.id);
          return (ia === -1 ? -1 : ia) - (ib === -1 ? -1 : ib);
        });
      }
      return allItems;
    }

    function handleCatLinkDragStart(e, itemId, category) {
      currentDraggedCatLinkId = itemId;
      currentDraggedCatLinkCategory = category;
      e.dataTransfer.setData('text/plain', JSON.stringify({ id: itemId, type: 'catlink', category }));
      e.dataTransfer.effectAllowed = 'move';
      const card = document.getElementById(`catCard_${category}_${itemId}`);
      if (card) card.classList.add('opacity-50', 'scale-95');
    }

    function handleCatLinkDragEnd(e) {
      document.querySelectorAll('[id^="catCard_"]').forEach(c => {
        c.classList.remove('opacity-50', 'scale-95', 'ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      });
      currentDraggedCatLinkId = null;
      currentDraggedCatLinkCategory = null;
      stopAutoScroll();
    }

    function handleCatLinkCardDragOver(e, targetId, category) {
      if (!currentDraggedCatLinkId || currentDraggedCatLinkId === targetId) return;
      if (currentDraggedCatLinkCategory !== category) return; // never mix across categories
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const targetCard = document.getElementById(`catCard_${category}_${targetId}`);
      if (targetCard) {
        targetCard.classList.add('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      }
    }

    function handleCatLinkCardDragLeave(e, targetId, category) {
      const targetCard = document.getElementById(`catCard_${category}_${targetId}`);
      if (targetCard) {
        targetCard.classList.remove('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      }
    }

    function handleCatLinkCardDrop(e, targetId, category) {
      e.preventDefault();
      e.stopPropagation();

      const targetCard = document.getElementById(`catCard_${category}_${targetId}`);
      if (targetCard) {
        targetCard.classList.remove('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      }

      let draggedId = null;
      try {
        const payload = JSON.parse(e.dataTransfer.getData('text/plain'));
        if (payload.type === 'catlink' && payload.category === category) draggedId = payload.id;
      } catch {
        draggedId = currentDraggedCatLinkId;
      }

      if (!draggedId || draggedId === targetId) return;

      // Reorder within the FULL item list (search filter independent), then persist
      const ids = buildCategoryItems(category).map(i => i.id);
      const fromIdx = ids.indexOf(draggedId);
      const toIdx = ids.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return;

      const previousOrder = getCategoryOrder(category);
      const nextIds = applyReorderRule(ids, [draggedId], targetId); // R85 one rule
      if (!nextIds) return;
      saveCategoryOrder(category, nextIds);
      renderCategoryCards(category);

      pushUndo({
        type: 'REORDER_CATEGORY_LINKS',
        description: 'Re-arranged links',
        undo: async () => {
          saveCategoryOrder(category, previousOrder);
          renderCategoryCards(category);
        }
      });

      showToast('Link re-arranged (Ctrl+Z to Undo)');

      currentDraggedCatLinkId = null;
      currentDraggedCatLinkCategory = null;
      stopAutoScroll();
    }

    // ---- Favourites (pinned to the top rows, Wii-homescreen style) ----
    function getFavIds() {
      try { return JSON.parse(localStorage.getItem('domain_asu_favs') || '[]'); } catch (e) { return []; }
    }
    function toggleFav(id, category, event) {
      if (event && event.stopPropagation) event.stopPropagation();
      let favs = getFavIds();
      favs = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id];
      try { localStorage.setItem('domain_asu_favs', JSON.stringify(favs)); } catch (e) {}
      renderCategoryCards(category);
      showToast(favs.includes(id) ? 'Pinned to favourites' : 'Removed from favourites');
    }

    // Site logo URLs, best quality first: the site's own apple-touch-icon (180px, square,
    // full-bleed), then Google's favicon service at 256px. A lettermark is the last resort.
    function tileLogoChain(domain) {
      if (!domain) return [];
      return ['https://' + domain + '/apple-touch-icon.png',
        'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(domain) + '&sz=256'];
    }
    function tileLogoFallback(img) {
      const chain = (img.dataset.chain || '').split('|').filter(Boolean);
      const next = chain.shift();
      img.dataset.chain = chain.join('|');
      if (next) { img.src = next; return; }
      const wrap = img.closest('.tile-art');
      if (wrap) { wrap.classList.add('tile-letter'); img.remove(); }
    }
    // Tiny results (Google's 16px default globe, 1px placeholders) count as misses.
    function tileLogoLoaded(img) {
      if (!img.naturalWidth || img.naturalWidth < 48) tileLogoFallback(img);
      else img.classList.add('ok');
    }
    function channelTile(category, item, isFav, inFolderView) {
      const domain = item.domain || (() => {
        try { return new URL(item.url).hostname.replace('www.', ''); } catch { return ''; }
      })();
      // Media links keep a real poster (YouTube thumbnail / resolved stream poster);
      // everything else shows the site's square logo filling the tile.
      const ytPrevId = extractYouTubeVideoId(item.url || '');
      const autoPrev = ytPrevId ? 'https://img.youtube.com/vi/' + ytPrevId + '/hqdefault.jpg' : (siteOf(item.url || '') && item.previewImg ? item.previewImg : '');
      let sitePrevAttrs = '';
      if (siteOf(item.url || '') && (siteStreamStale(item) || !item.previewImg || tubeBNeedsThumb(item))) {
        sitePrevAttrs = ' data-siteprev="1" data-siteprev-id="' + item.id + '" data-siteprev-scope="cat" data-siteprev-cat="' + category + '"';
      }
      const chain = tileLogoChain(domain);
      const letter = hubEscape(((item.title || domain || '?').trim()[0] || '?').toUpperCase());
      const starIcon = `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" ${isFav ? 'fill="currentColor"' : 'fill="none"'}><path stroke-linecap="round" stroke-linejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.563.563 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"/></svg>`;
      return `
        <div id="catCard_${category}_${item.id}"${sitePrevAttrs}
          onclick="handleCatTileClick('${category}','${item.id}',event)"
          data-cov="${item.id}" data-folder-view="${inFolderView ? '1' : ''}"
          class="channel-box asu-tile group relative overflow-hidden cursor-grab active:cursor-grabbing select-none"
          title="${hubEscape(item.title)} — click to open · drag to re-arrange · Ctrl+click to multi-select">
          <div class="tile-art" data-letter="${letter}">${chain.length ? `<img class="tile-logo" draggable="false" src="${chain[0]}" data-chain="${chain.slice(1).join('|')}" onload="tileLogoLoaded(this)" onerror="tileLogoFallback(this)" loading="lazy" referrerpolicy="no-referrer" alt="">` : ''}</div>
          ${autoPrev ? `<img src="${autoPrev}" class="cat-auto-prev tile-poster" draggable="false" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" alt="">` : ''}
          <div class="tile-shade"></div>
          <button type="button" onclick="toggleFav('${item.id}', '${category}', event)" class="tile-btn tile-fav${isFav ? ' on' : ''}" title="${isFav ? 'Unpin from favourites' : 'Pin to favourites'}" aria-label="${isFav ? 'Unpin from favourites' : 'Pin to favourites'}">${starIcon}</button>
          <button type="button" onclick="openEditModal('${item.id}', '${category}', event)" class="tile-btn tile-edit" title="Edit, cover, delete" aria-label="Edit ${hubEscape(item.title)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125"/></svg>
          </button>
          <div class="tile-meta">
            <span class="tile-title">${hubEscape(item.title)}</span>
          </div>
        </div>
      `;
    }
    /* Persistent Storage dock: keep playback, navigation, create/upload, and
       filter/sort controls reachable without returning to the top of the list. */
    function syncStorageFloatBarOffset() {
      const bar = document.getElementById('storageFloatBar');
      const view = document.getElementById('view-storage');
      if (!bar || !view) return;
      const height = bar.getBoundingClientRect().height;
      // Hidden Storage has a zero layout box. The ResizeObserver and the
      // Storage navigation hook will measure it again when it becomes visible.
      if (height > 0) view.style.setProperty('--storage-float-offset', Math.ceil(height + 18) + 'px');
    }
    (function assembleStorageFloatBar() {
      const view = document.getElementById('view-storage');
      if (!view) return;
      let bar = document.getElementById('storageFloatBar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'storageFloatBar';
        bar.setAttribute('aria-label', 'Storage controls');
        const actionRow = document.createElement('div');
        actionRow.className = 'storage-float-actions-row';
        const primary = document.createElement('div');
        primary.className = 'storage-float-group storage-float-primary';
        primary.setAttribute('aria-label', 'Navigation and playback');
        const actions = document.createElement('div');
        actions.className = 'storage-float-group storage-float-actions';
        actions.setAttribute('aria-label', 'Create and upload');
        const tools = document.createElement('div');
        tools.className = 'storage-float-tools';
        tools.setAttribute('aria-label', 'Search and sort');
        actionRow.appendChild(primary);
        actionRow.appendChild(actions);
        bar.appendChild(actionRow);
        bar.appendChild(tools);
        view.prepend(bar);
      }
      const primary = bar.querySelector('.storage-float-primary');
      const actions = bar.querySelector('.storage-float-actions');
      const tools = bar.querySelector('.storage-float-tools');
      const sortSelect = document.getElementById('storageSortSelect');
      const oldSortSearchRow = sortSelect && sortSelect.parentElement;
      const moveGroup = (ids, target) => ids.forEach(id => {
        const node = document.getElementById(id);
        if (node && target && !target.contains(node)) target.appendChild(node);
      });
      moveGroup(['storageBackBtn', 'folderShuffleBtn', 'storageLockBtn', 'selectModeBtn', 'batchGroupBtn', 'batchDeleteBtn'], primary);
      moveGroup(['storageCreateFolderBtn', 'storageCreateLinkBtn', 'storageUploadBtn'], actions);
      moveGroup(['storageSortSelect', 'search-images'], tools);
      const oldActionsRow = document.getElementById('storageActionsRow');
      if (oldActionsRow) oldActionsRow.classList.add('hidden');
      if (oldSortSearchRow && oldSortSearchRow !== tools) oldSortSearchRow.classList.add('hidden');
      window.addEventListener('resize', syncStorageFloatBarOffset, { passive: true });
      if (typeof ResizeObserver === 'function') {
        const observer = new ResizeObserver(syncStorageFloatBarOffset);
        observer.observe(bar);
        bar.__storageFloatResizeObserver = observer;
      }
      requestAnimationFrame(syncStorageFloatBarOffset);
    })();

    /* ── SECTION FOLDERS (every section, not just Storage) ──────────────
       Folder records live in the shared storage-folders list with a
       `category` field; item membership lives in the link-overrides map
       as folderIds, so presets AND custom links can both be foldered.
       Drag a tile onto a folder card to file it; drag a folder onto a
       folder to nest.                                                    */
    const SECTION_CATS = ['movies', 'sports', 'anime', 'games', 'downloads'];
    let currentCatFolder = {};          // category -> folderId | null
    let pendingCatFolderCat = null;     // create-folder modal target section (declared above)
    const coverCache = new Map();       // itemId -> dataUrl (box art)

    function catOfFolder(f) { return f.category || 'storage'; }
    function getCatFolders(cat, parentFid) {
      return getStorageFolders().filter(f => catOfFolder(f) === cat &&
        (parentFid ? (f.folderIds || []).includes(parentFid) : !(f.folderIds || []).length));
    }
    function catFolderItemCount(f) {
      const cat = catOfFolder(f);
      const items = buildCategoryItems(cat).filter(i => (i.folderIds || []).includes(f.id)).length;
      const subs = getStorageFolders().filter(x => catOfFolder(x) === cat && (x.folderIds || []).includes(f.id)).length;
      return items + subs;
    }
    function createCatFolder(cat, name) {
      const folders = getStorageFolders();
      const f = { id: 'fld_' + cat + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                  name, category: cat, createdAt: Date.now() };
      folders.push(f);
      saveStorageFolders(folders);
      return f;
    }
    function openCreateCatFolderModal(cat) {
      pendingCatFolderCat = cat;
      document.getElementById('createFolderForm').reset();
      document.getElementById('createFolderModal').classList.remove('hidden');
      const inp = document.getElementById('folderNameInput');
      if (inp) inp.focus();
    }
    /* Ctrl+click multi-select for section tiles (group drag + batch file) */
    let catSelectedKeys = new Set();   // 'category:itemId'
    function toggleCatSelection(cat, id) {
      const k = cat + ':' + id;
      const tile = document.getElementById('catCard_' + cat + '_' + id);
      if (catSelectedKeys.has(k)) { catSelectedKeys.delete(k); if (tile) tile.classList.remove('cat-sel'); }
      else { catSelectedKeys.add(k); if (tile) tile.classList.add('cat-sel'); }
    }
    function clearCatSelection() {
      catSelectedKeys.forEach(k => {
        const c = k.slice(0, k.indexOf(':')), i = k.slice(k.indexOf(':') + 1);
        const t = document.getElementById('catCard_' + c + '_' + i);
        if (t) t.classList.remove('cat-sel');
      });
      catSelectedKeys.clear();
    }
    function reapplyCatRings(category) {
      catSelectedKeys.forEach(k => {
        if (k.indexOf(category + ':') !== 0) return;
        const id = k.slice(category.length + 1);
        const t = document.getElementById('catCard_' + category + '_' + id);
        if (t) t.classList.add('cat-sel');
      });
    }
    function handleCatLinkGroupDrop(targetId, cat, ids) {
      const order = buildCategoryItems(cat).map(i => i.id);
      const moving = ids.filter(i => order.includes(i));
      if (!moving.length) return;
      const rest = applyReorderRule(order, moving, targetId); // R85 one rule
      if (!rest) return;
      saveCategoryOrder(cat, rest);
      renderCategoryCards(cat);
      showToast(moving.length + ' tiles moved');
    }
    function assignCatItemsToFolder(cat, ids, fid) {
      const ovr = getLinkOverrides();
      ids.forEach(id => { ovr[id] = Object.assign({}, ovr[id], { folderIds: fid ? [fid] : [] }); });
      saveLinkOverrides(ovr);
      renderCategoryCards(cat);
      showToast(ids.length + ' tiles ' + (fid ? 'filed into folder' : 'moved back to root'));
    }
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !catSelectedKeys.size) return;
      const open = document.querySelector('#addLinkModal:not(.hidden), #createFolderModal:not(.hidden), #imageLightbox:not(.hidden), #theaterModal:not(.hidden)');
      if (open) return;   // Esc hierarchy owns those first
      clearCatSelection();
    });

    /* Hub tiles go THEATER-FIRST: any section link with a trusted playable route
       (YouTube, supported-site embed/stream, X media, or an explicit media URL)
       opens in-app with arrow navigation across the section's playable items.
       Generic page preview streams are not treated as full videos. */
    function openCatLinkInTheater(category, id) {
      const items = buildCategoryItems(category);
      const rec = items.find(i => i.id === id);
      if (rec && siteOf(rec.url || '')) queueSiteResolve(id, 'cat', category, true);   // click = priority resolve
      const route = rec ? theaterItemRoute(rec) : null;
      if (!rec || !route) return false;
      openTheater(route.kind, route.src, route.title || rec.title || 'Video', rec.url);
      // openTheater runs closeTheater internally (which clears the context),
      // so the hub nav binding happens AFTER the stage is mounted.
      const thModal = document.getElementById('theaterModal');
      if (!thModal || thModal.classList.contains('hidden')) return false; // fail-safe opened a tab instead
      theaterListCtx = { category };
      currentTheaterList = items.filter(i => theaterItemRoute(i)).map(i => i.id);
      if (currentTheaterList.indexOf(id) === -1) currentTheaterList.push(id);
      syncTheaterIndex(id);
      return true;
    }
    function handleCatTileClick(category, id, event) {
      if (event && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        toggleCatSelection(category, id);
        return;
      }
      if (openCatLinkInTheater(category, id)) return;
      const rec = buildCategoryItems(category).find(i => i.id === id);
      if (rec && rec.url) window.open(rec.url, '_blank', 'noopener,noreferrer');
    }

    function enterCatFolder(cat, fid) { currentCatFolder[cat] = fid; renderCategoryCards(cat); }
    function exitCatFolder(cat) { currentCatFolder[cat] = null; renderCategoryCards(cat); }
    function setCatItemFolder(cat, itemId, fid, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      const ovr = getLinkOverrides();
      ovr[itemId] = Object.assign({}, ovr[itemId], { folderIds: fid ? [fid] : [] });
      saveLinkOverrides(ovr);
      renderCategoryCards(cat);
      showToast(fid ? 'Filed into folder' : 'Moved back to section root');
    }
    function setCatFolderParent(cat, folderId, parentFid) {
      const folders = getStorageFolders();
      const f = folders.find(x => x.id === folderId);
      if (!f || folderId === parentFid) return;
      f.folderIds = parentFid ? [parentFid] : [];
      saveStorageFolders(folders);
      renderCategoryCards(cat);
      showToast('Folder moved');
    }
    function renameCatFolder(fid, cat, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      const f = getStorageFolders().find(x => x.id === fid);
      if (!f) return;
      const name = prompt('Rename folder', f.name);
      if (!name || !name.trim()) return;
      f.name = name.trim();
      const folders = getStorageFolders().map(x => (x.id === fid ? f : x));
      saveStorageFolders(folders);
      renderCategoryCards(cat);
    }
    function deleteCatFolder(fid, cat, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (!confirm('Delete this folder? Its items return to the section.')) return;
      saveStorageFolders(getStorageFolders().filter(x => x.id !== fid));
      const ovr = getLinkOverrides();
      Object.keys(ovr).forEach(k => {
        if (Array.isArray(ovr[k].folderIds) && ovr[k].folderIds.includes(fid)) {
          ovr[k].folderIds = ovr[k].folderIds.filter(x => x !== fid);
        }
      });
      saveLinkOverrides(ovr);
      if (currentCatFolder[cat] === fid) currentCatFolder[cat] = null;
      renderCategoryCards(cat);
      showToast('Folder deleted');
    }
    function catFolderTile(cat, f) {
      const total = catFolderItemCount(f);
      return `
        <div id="catFolder_${cat}_${f.id}"
          onclick="enterCatFolder('${cat}','${f.id}')"
          class="channel-box group relative flex items-center gap-2.5 p-3.5 cursor-pointer select-none"
          title="Open folder • Drag tiles onto it to file them">
          <span class="text-2xl flex-shrink-0 group-hover:scale-110 transition-transform pointer-events-none">📁</span>
          <div class="min-w-0 flex-1 pointer-events-none">
            <span class="font-bold text-xs text-slate-200 group-hover:text-sky-300 transition-colors truncate block">${f.name}</span>
            <span class="text-[10px] font-mono text-slate-500">${total} ${total === 1 ? 'item' : 'items'}</span>
          </div>
          <div class="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" onclick="event.stopPropagation()">
            <button onclick="renameCatFolder('${f.id}','${cat}',event)" class="p-1.5 rounded-lg text-slate-500 hover:text-sky-400 hover:bg-slate-800/70 transition-colors" title="Rename folder">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"></path></svg>
            </button>
            <button onclick="deleteCatFolder('${f.id}','${cat}',event)" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors" title="Delete folder">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a-1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
          </div>
        </div>`;
    }

    /* ── CUSTOM BOX COVERS (per tile, any section) ──────────────────── */
    function coversTx(mode) {
      return initDB().then(db => db.transaction('covers', mode).objectStore('covers'));
    }
    function saveCoverDB(id, dataUrl, updated) {
      return coversTx('readwrite').then(st => new Promise((res, rej) => {
        st.put({ id, dataUrl, updated: updated || Date.now() });
        st.transaction.oncomplete = () => res(true);
        st.transaction.onerror = () => rej(st.transaction.error);
      }));
    }
    function getCoverDB(id) {
      return coversTx('readonly').then(st => new Promise(res => {
        const rq = st.get(id);
        const fallback = (HUB_DEFAULTS && HUB_DEFAULTS.covers && HUB_DEFAULTS.covers[id]) || null;
        rq.onsuccess = () => res(rq.result ? rq.result.dataUrl : fallback);
        rq.onerror = () => res(fallback);
      }));
    }
    function deleteCoverDB(id) {
      return coversTx('readwrite').then(st => new Promise(res => {
        st.delete(id);
        st.transaction.oncomplete = () => res(true);
        st.transaction.onerror = () => res(false);
      }));
    }
    function getAllCoversDB() {
      return coversTx('readonly').then(st => new Promise(res => {
        const rq = st.getAll();
        rq.onsuccess = () => res(rq.result || []);
        rq.onerror = () => res([]);
      }));
    }
    let coverPickTarget = null;   // browse-flow target (file input onchange)
    let coverArmed = null;        // paste-flow target (Ctrl+V anywhere)
    function updateCoverHint() {
      document.querySelectorAll('.cover-armed').forEach(n => n.classList.remove('cover-armed', 'ring-2', 'ring-emerald-400'));
      if (coverArmed) {
        const tile = document.getElementById('catCard_' + coverArmed.cat + '_' + coverArmed.itemId);
        if (tile) tile.classList.add('cover-armed', 'ring-2', 'ring-emerald-400');
      }
    }
    function pickCoverFor(itemId, cat, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (coverArmed && coverArmed.itemId === itemId && coverArmed.cat === cat) {
        // second click on the armed tile = classic file browse
        coverArmed = null;
        updateCoverHint();
        coverPickTarget = { itemId, cat };
        document.getElementById('coverFileInput').click();
        return;
      }
      coverArmed = { itemId, cat };
      updateCoverHint();
      showToast(' Cover armed — Ctrl+V to paste an image, drop a file on the tile, or click 🖼 again to browse');
    }
    function disarmCover() { coverArmed = null; updateCoverHint(); }
    const COVER_ART_WIDTH = 720, COVER_ART_HEIGHT = 720; // square 1:1 tile art
    function coverCropRect(sourceWidth, sourceHeight) {
      const sw = Number(sourceWidth), sh = Number(sourceHeight);
      if (!Number.isFinite(sw) || !Number.isFinite(sh) || sw <= 0 || sh <= 0) return null;
      const targetRatio = COVER_ART_WIDTH / COVER_ART_HEIGHT;
      const sourceRatio = sw / sh;
      if (sourceRatio > targetRatio) {
        const cropWidth = sh * targetRatio;
        return { x: (sw - cropWidth) / 2, y: 0, width: cropWidth, height: sh };
      }
      const cropHeight = sw / targetRatio;
      return { x: 0, y: (sh - cropHeight) / 2, width: sw, height: cropHeight };
    }
    // Bounding box of the real content: strips edge rows/columns that match the corner colour or are transparent.
    function coverContentBox(img, w, h) {
      const full = { x: 0, y: 0, width: w, height: h };
      try {
        const k = Math.min(1, 400 / Math.max(w, h)), sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
        const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh;
        const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, sw, sh);
        const d = cx.getImageData(0, 0, sw, sh).data;
        const px = (x, y) => { const i = (y * sw + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
        const bg = px(0, 0), TOL = 28;
        const isBg = (x, y) => { const p = px(x, y); if (p[3] < 16) return true; if (bg[3] < 16) return false; return Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) < TOL * 3 * (p[3] / 255); };
        const rowBg = y => { let n = 0; for (let x = 0; x < sw; x++) if (!isBg(x, y)) n++; return n <= sw * .01; };
        const colBg = (x, y0, y1) => { let n = 0; for (let y = y0; y <= y1; y++) if (!isBg(x, y)) n++; return n <= (y1 - y0 + 1) * .01; };
        let t = 0, b = sh - 1, l = 0, r = sw - 1;
        while (t < b && rowBg(t)) t++;
        while (b > t && rowBg(b)) b--;
        while (l < r && colBg(l, t, b)) l++;
        while (r > l && colBg(r, t, b)) r--;
        const bw = r - l + 1, bh = b - t + 1;
        if (bw < sw * .2 || bh < sh * .2 || (bw === sw && bh === sh)) return full;   // nothing (sensible) to trim
        return { x: l / k, y: t / k, width: bw / k, height: bh / k };
      } catch (e) { return full; }
    }
    function applyCoverFile(itemId, cat, file) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) { showToast('Not an image file'); return; }
      const rd = new FileReader();
      rd.onerror = () => showToast('Could not read that image');
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          const sourceWidth = img.naturalWidth || img.width;
          const sourceHeight = img.naturalHeight || img.height;
          // Trim plain/transparent borders (screenshots, letterboxing) so the art itself fills the 1:1 card
          const box = coverContentBox(img, sourceWidth, sourceHeight);
          const inner = coverCropRect(box.width, box.height);
          const crop = inner && { x: box.x + inner.x, y: box.y + inner.y, width: inner.width, height: inner.height };
          if (!crop) { showToast('Could not read that image'); return; }
          try {
            const cv = document.createElement('canvas');
            cv.width = COVER_ART_WIDTH;
            cv.height = COVER_ART_HEIGHT;
            const ctx = cv.getContext('2d');
            if (!ctx) throw new Error('Canvas is unavailable');
            // Center-crop to the tile's 3:4 frame, then down/up-sample once to
            // the same 480 × 640 source resolution used by every custom cover.
            ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, COVER_ART_WIDTH, COVER_ART_HEIGHT);
            const dataUrl = cv.toDataURL('image/jpeg', 0.82);
            if (!dataUrl || !dataUrl.startsWith('data:image/jpeg')) throw new Error('Could not encode cover');
            saveCoverDB(itemId, dataUrl).then(() => {
              coverCache.set(itemId, dataUrl);
              renderCategoryCards(cat);
              showToast('Cover set · 1:1');
            }).catch(() => showToast('Cover save failed'));
          } catch (error) { showToast('Could not prepare that cover image'); }
        };
        img.onerror = () => showToast('Could not read that image');
        img.src = String(rd.result || '');
      };
      try { rd.readAsDataURL(file); }
      catch (error) { showToast('Could not read that image'); }
    }
    function handleCoverFile(file) {
      const t = coverPickTarget;
      coverPickTarget = null;
      if (!t || !file) return;
      applyCoverFile(t.itemId, t.cat, file);
    }
    // Paste an image anywhere while a cover is armed (screenshot, copied art…)
    window.addEventListener('paste', (e) => {
      if (!coverArmed) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          const f = items[i].getAsFile();
          if (!f) continue;
          e.preventDefault();
          e.stopImmediatePropagation();   // the Storage paste-importer must NOT see cover pastes
          const t = coverArmed;
          coverArmed = null;
          updateCoverHint();
          applyCoverFile(t.itemId, t.cat, f);
          return;
        }
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && coverArmed) { disarmCover(); showToast('Cover paste cancelled'); }
    });
    // Drop an image file straight from the desktop / explorer onto a tile
    document.addEventListener('dragover', (e) => {
      if (!e.dataTransfer || !(e.dataTransfer.types || []).length) return;
      if ([...e.dataTransfer.types].indexOf('Files') === -1) return;
      if (e.target && e.target.closest && e.target.closest('[data-cov]')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    });
    document.addEventListener('drop', (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      const zone = e.target && e.target.closest ? e.target.closest('[data-cov]') : null;
      if (!zone) return;
      const id = zone.getAttribute('data-cov');
      const rootId = zone.id || '';
      const cat = SECTION_CATS.find(c => rootId.startsWith('catCard_' + c + '_'));
      if (!cat) return;
      e.preventDefault();
      e.stopPropagation();
      applyCoverFile(id, cat, e.dataTransfer.files[0]);
    });
    function removeCoverFor(itemId, cat) {
      return deleteCoverDB(itemId).then(() => {
        coverCache.delete(itemId);
        renderCategoryCards(cat);
        showToast('Cover removed');
      });
    }
    function applyCovers(category) {
      document.querySelectorAll('#view-' + category + ' [data-cov]').forEach(node => {
        const id = node.getAttribute('data-cov');
        const hit = coverCache.has(id) ? Promise.resolve(coverCache.get(id)) : getCoverDB(id).then(d => { if (d) coverCache.set(id, d); return d; });
        hit.then(d => {
          if (!d || !node.isConnected) return;
          node.querySelectorAll('.cat-auto-prev, .tile-art').forEach(el => el.remove()); // user cover wins over logo / auto preview
          node.style.setProperty('background-image', 'url("' + d + '")', 'important'); // beats the card's glass gradient
          // stretch-and-fill: both layers cover the whole box, centred, never tiled
          node.style.backgroundSize = 'cover, cover';
          node.style.backgroundPosition = 'center, center';
          node.style.backgroundRepeat = 'no-repeat, no-repeat';
          node.style.opacity = '1';
        });
      });
    }

    function renderCategoryCards(category) {
      const favGrid = document.getElementById(`${category}FavGrid`);
      const allGrid = document.getElementById(`${category}AllGrid`);
      if (!favGrid || !allGrid) return;
      const searchInput = document.getElementById(`search-${category}`);
      const q = searchInput ? searchInput.value.toLowerCase().trim() : '';

      const deletedPresets = getDeletedPresetIds();
      const allItems = buildCategoryItems(category);

      const inFolder = currentCatFolder[category] || null;
      let pool = allItems, subFolders = [];
      if (inFolder) {
        pool = allItems.filter(i => (i.folderIds || []).includes(inFolder));
        subFolders = getCatFolders(category, inFolder);
      } else {
        pool = allItems.filter(i => !(i.folderIds || []).length);
        subFolders = getCatFolders(category, null);
      }

      if (allItems.length === 0 && deletedPresets.length > 0) {
        favGrid.innerHTML = '';
        allGrid.innerHTML = `
          <div class="col-span-full py-10 text-center space-y-3">
            <p class="text-xs font-mono text-slate-500">// All links in this section have been removed //</p>
            <button onclick="restorePresets('${category}')" class="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-white/10 hover:border-sky-500/40 text-xs font-mono text-sky-400 hover:text-white transition-colors">
              Restore Default Links
            </button>
          </div>
        `;
        return;
      }

      const filtered = pool.filter(item => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          (item.badge && item.badge.toLowerCase().includes(q))
        );
      });

      const favIds = getFavIds();
      if (inFolder) {
        const fname = (getStorageFolders().find(f => f.id === inFolder) || {}).name || 'Folder';
        favGrid.innerHTML = `
          <div class="col-span-full flex items-center gap-2.5 pb-1">
            <button onclick="exitCatFolder('${category}')" class="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/10 hover:border-sky-500/40 text-slate-300 hover:text-white transition-all text-xs font-mono">← Back to ${category}</button>
            <span class="text-xs font-mono text-slate-400 truncate">📁 ${fname}</span>
            <span class="text-[10px] font-mono text-slate-600">${filtered.length + subFolders.length} inside</span>
          </div>`;
        const inner = subFolders.map(f => catFolderTile(category, f)).join('') +
          filtered.map(i => channelTile(category, i, false, true)).join('');
        allGrid.innerHTML = inner || `<div class="col-span-full py-10 text-center text-xs font-mono text-slate-500">// empty folder — drag tiles onto it back at the root //</div>`;
        applyCovers(category);
        reapplyCatRings(category);
        armSitePosterIO(document);
        return;
      }
      const favItems = filtered.filter(i => favIds.includes(i.id));
      const restItems = filtered.filter(i => !favIds.includes(i.id));

      favGrid.innerHTML = favItems.length
        ? favItems.map(i => channelTile(category, i, true)).join('')
        : `<div class="col-span-full py-3 text-center text-[11px] font-mono text-slate-600">// no favourites yet — hover a link and tap ★ to pin it here //</div>`;

      allGrid.innerHTML = (restItems.length || subFolders.length)
        ? subFolders.map(f => catFolderTile(category, f)).join('') + restItems.map(i => channelTile(category, i, false)).join('')
        : (filtered.length
            ? `<div class="col-span-full py-8 text-center text-[11px] font-mono text-slate-600">// every link here is pinned above //</div>`
            : `<div class="col-span-full py-12 text-center text-xs font-mono text-slate-500">// No links found matching "${q}" //</div>`);
      applyCovers(category);
      reapplyCatRings(category);
      armSitePosterIO(document);
    }

    function restorePresets(category) {
      const presets = PRESET_DATA[category] || [];
      const presetIds = presets.map(p => p.id);
      let deleted = getDeletedPresetIds().filter(id => !presetIds.includes(id));
      saveDeletedPresetIds(deleted);
      renderCategoryCards(category);
      showToast('Default links restored');
    }

    /* Live Search Listeners */
    ['movies', 'sports', 'anime', 'games', 'downloads'].forEach(cat => {
      const input = document.getElementById(`search-${cat}`);
      if (input) {
        input.addEventListener('input', () => renderCategoryCards(cat));
      }
    });

    /* Add Link Modal Logic */
    let editingLinkId = null;   // pen-edit mode: id of the tile being edited
    const STORAGE_OVERRIDES_KEY = 'domain_asu_link_overrides';
    function getLinkOverrides() {
      try { return JSON.parse(localStorage.getItem(STORAGE_OVERRIDES_KEY) || '{}'); } catch (e) { return {}; }
    }
    function saveLinkOverrides(ovr) {
      try { localStorage.setItem(STORAGE_OVERRIDES_KEY, JSON.stringify(ovr)); } catch (e) {}
    }

    function openAddModal(cat) {
      editingLinkId = null;
      const rcBtn2 = document.getElementById('modalRemoveCoverBtn');
      if (rcBtn2) rcBtn2.classList.add('hidden');
      document.getElementById('addModalHeadingText').textContent = 'Add Portal / Tool Link';
      document.getElementById('modalTargetCategory').value = cat;
      document.getElementById('addLinkForm').reset();
      document.getElementById('addLinkModal').classList.remove('hidden');
      document.getElementById('linkUrlInput').focus();
    }
    function openEditModal(id, cat, event) {
      if (event && event.stopPropagation) event.stopPropagation();
      const item = buildCategoryItems(cat).find(it => it.id === id);
      if (!item) return;
      editingLinkId = id;
      const rcBtn = document.getElementById('modalRemoveCoverBtn');
      if (rcBtn) {
        rcBtn.classList.add('hidden');
        getCoverDB(id).then(d => { if (d && editingLinkId === id) rcBtn.classList.remove('hidden'); });
      }
      document.getElementById('addModalHeadingText').textContent = 'Edit Portal / Tool Link';
      document.getElementById('modalTargetCategory').value = cat;
      const form = document.getElementById('addLinkForm');
      form.reset();
      document.getElementById('linkUrlInput').value = item.url || '';
      document.getElementById('linkTitleInput').value = item.title || '';
      document.getElementById('linkDescInput').value = item.desc || '';
      document.getElementById('addLinkModal').classList.remove('hidden');
      document.getElementById('linkUrlInput').focus();
    }
    function closeAddModal() {
      editingLinkId = null;
      document.getElementById('addLinkModal').classList.add('hidden');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }

    document.getElementById('linkUrlInput').addEventListener('blur', (e) => {
      const val = e.target.value.trim();
      const titleInput = document.getElementById('linkTitleInput');
      if (val && !titleInput.value) {
        try {
          const u = new URL(val);
          const domain = u.hostname.replace('www.', '').split('.')[0];
          titleInput.value = domain.charAt(0).toUpperCase() + domain.slice(1);
        } catch {}
      }
    });

    document.getElementById('addLinkForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const cat = document.getElementById('modalTargetCategory').value;
      const url = document.getElementById('linkUrlInput').value.trim();
      const title = document.getElementById('linkTitleInput').value.trim();
      const desc = document.getElementById('linkDescInput').value.trim();

      // Duplicate gate: same URL already visible in this category grid?
      if (url) {
        const dupItem = buildCategoryItems(cat).find(it => (it.url || '') === url && it.id !== editingLinkId);
        if (dupItem) {
          const proceed = await askDuplicateWarning(`"${dupItem.title || url}" already exists in ${String(cat).toUpperCase()}. Proceed = add it again anyway • Cancel = go back and edit.`);
          if (!proceed) return; // keep the Add modal open so the URL can be edited
        }
      }

      const newLink = {
        id: 'cust_' + Date.now(),
        category: cat,
        title,
        url,
        desc,
        badge: 'Custom'
      };

      if (editingLinkId) {
        const linksNow = getCustomLinks();
        const idx = linksNow.findIndex(l => l.id === editingLinkId);
        if (idx !== -1) {
          linksNow[idx] = { ...linksNow[idx], title, url, desc };
          saveCustomLinks(linksNow);
        } else {
          const ovr = getLinkOverrides();
          ovr[editingLinkId] = { ...(ovr[editingLinkId] || {}), title, url, desc };
          saveLinkOverrides(ovr);
        }
        closeAddModal();
        renderCategoryCards(cat);
        showToast('Link updated');
        return;
      }

      const links = getCustomLinks();
      links.unshift(newLink);
      saveCustomLinks(links);
      closeAddModal();
      renderCategoryCards(cat);

      pushUndo({
        type: 'ADD_CATEGORY_LINK',
        description: `Added "${title}"`,
        undo: async () => {
          const cur = getCustomLinks().filter(l => l.id !== newLink.id);
          saveCustomLinks(cur);
          renderCategoryCards(cat);
        }
      });

      showToast('Link saved to ' + cat.toUpperCase() + ' (Ctrl+Z to Undo)');
    });

    /* ========================================================== */
    /* 4. STORAGE / IMAGE & LINK GALLERY WITH FOLDERS & INDEXEDDB */
    /* ========================================================== */

    const DB_NAME = 'DomainAsuDB';
    const DB_VERSION = 4; // v3 adds 'covers' (custom box art); v4 adds 'thumbs' (small Storage grid previews)
    const STORE_NAME = 'images';
    const STORAGE_FOLDERS_KEY = 'domain_asu_storage_folders';
    const STORAGE_LINKS_KEY = 'domain_asu_storage_links';
    const STORAGE_IMG_ORDER_KEY = 'domain_asu_images_order';
    const STORAGE_SORT_KEY = 'domain_asu_img_sort';
    let dbInstance = null;
    // Keep the media record list hot after the first IndexedDB read. Folder
    // navigation was doing multiple full getAll()s (including video Blobs) per
    // click; writes invalidate this cache so backup/edit semantics stay current.
    let imageRecordsCache = null;
    let imageRecordsCachePromise = null;
    let imageRecordsCacheVersion = 0;
    let storageViewLoadVersion = 0;
    let imageGalleryRenderVersion = 0;
    let currentStorageVideoRecords = []; // imported video files visible in the active Storage view
    let lastSeenStorageItemKey = null;   // last Theater item, highlighted when Theater closes
    const STORAGE_VIDEO_SHUFFLE_PREFIX = 'storage-video::';
    const STORAGE_LINK_LAST_SEEN_PREFIX = 'storage-link::';
    let currentFolderId = null; // null represents Root
    let currentImageSort = localStorage.getItem(STORAGE_SORT_KEY) || 'newest';

    /* ========================================================== */
    /* UNIVERSAL UNDO ENGINE (CTRL + Z)                           */
    /* ========================================================== */
    const undoStack = [];

    /* ========================================================== */
    /* DUPLICATE WARNING GATE (Proceed / Cancel)                   */
    /* Every add flow (storage links, category links, images,      */
    /* TXT imports) asks through this modal when the item being    */
    /* added already exists in the same place.                     */
    /* ========================================================== */

    function askDuplicateWarning(message) {
      return new Promise((resolve) => {
        const modal = document.getElementById('dupWarnModal');
        const textEl = document.getElementById('dupWarnText');
        if (!modal || !textEl) { resolve(true); return; } // fail-safe: never block an add
        if (dupWarnResolver) { try { dupWarnResolver(false); } catch {} } // abandon any stale prompt
        textEl.textContent = message;
        dupWarnResolver = resolve;
        modal.classList.remove('hidden');
      });
    }

    function resolveDupWarn(proceed) {
      const modal = document.getElementById('dupWarnModal');
      if (modal) modal.classList.add('hidden');
      const r = dupWarnResolver;
      dupWarnResolver = null;
      if (r) r(!!proceed);
    }

    function pushUndo(action) {
      if (!action || typeof action.undo !== 'function') return null;
      undoStack.push(action);
      if (undoStack.length > 50) undoStack.shift();
      return action; // Returned so callers (e.g. the 60s undo toast) can reference this exact entry
    }

    async function performUndo() {
      if (undoStack.length === 0) {
        showToast('Nothing to undo');
        return;
      }
      const action = undoStack.pop();
      try {
        await action.undo();
        showToast(`Undid: ${action.description || 'action'}`);
      } catch (err) {
        console.error('Undo execution failed:', err);
        showToast('Could not undo action');
      }
    }

    // Universal keyboard hook for Ctrl + Z and Cmd + Z
    window.addEventListener('keydown', async (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
          return; // Allow standard text editing undo inside form fields
        }
        e.preventDefault();
        await performUndo();
      }
    });

    function getStorageFolders() {
      try {
        const raw = localStorage.getItem(STORAGE_FOLDERS_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    function saveStorageFolders(folders, opts) {
      try {
        if (!(opts && opts.noStamp)) folders = stampChangedItems(getStorageFolders(), folders);
        localStorage.setItem(STORAGE_FOLDERS_KEY, JSON.stringify(folders));
      } catch (e) {
        console.error(e);
      }
    }

    function getCustomImageOrder() {
      try {
        const raw = localStorage.getItem(STORAGE_IMG_ORDER_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    function saveCustomImageOrder(orderList) {
      try {
        localStorage.setItem(STORAGE_IMG_ORDER_KEY, JSON.stringify(orderList));
      } catch (e) {
        console.error(e);
      }
    }

    function handleSortChange(sortVal) {
      currentImageSort = sortVal;
      localStorage.setItem(STORAGE_SORT_KEY, sortVal);
      Promise.resolve(loadImagesFromDB()).then(() => updateShuffleBtn());
      showToast(`Sorted by ${document.querySelector(`#storageSortSelect option[value="${sortVal}"]`).textContent.replace(/^[^\w]+/, '')}`);
    }

    function getStorageLinks() {
      try {
        const raw = localStorage.getItem(STORAGE_LINKS_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    /* Stamp `updated` only when an item changes. Manual JSON backup merges use
       these dates to keep newer destination records when ids collide. */
    function stampChangedItems(prevArr, nextArr) {
      try {
        const strip = o => JSON.stringify(Object.keys(o).sort().filter(k => k !== 'updated').reduce((a, k) => (a[k] = o[k], a), {}));
        const prev = new Map((prevArr || []).map(o => [o && o.id, o]));
        const now = Date.now();
        return (nextArr || []).map(o => {
          if (!o || !o.id) return o;
          const p = prev.get(o.id);
          if (p) {
            if (strip(p) === strip(o)) return p.updated ? Object.assign({}, o, { updated: p.updated }) : o;
            return Object.assign({}, o, { updated: now });
          }
          return Object.assign({}, o, { updated: now });
        });
      } catch (e) { return nextArr; }
    }

    function saveStorageLinks(links, opts) {
      try {
        if (!(opts && opts.noStamp)) links = stampChangedItems(getStorageLinks(), links);
        localStorage.setItem(STORAGE_LINKS_KEY, JSON.stringify(links));
      } catch (e) {
        console.error(e);
      }
    }

    function extractYouTubeVideoId(url) {
      try {
        const parsed = new URL(url);
        if (parsed.hostname.includes('youtube.com')) {
          return parsed.searchParams.get('v');
        } else if (parsed.hostname === 'youtu.be') {
          return parsed.pathname.slice(1).split('?')[0];
        }
      } catch {}
      return null;
    }

    function isDirectVideoUrl(url) {
      // Optional trailing slash: KVS-engine sites (the KVS site) serve signed
      // mp4s as ".../153289_720p.mp4/" — still a direct video URL.
      return /\.(mp4|webm|ogg|mov)\/?(\?.*)?$/i.test(url);
    }

    // v1.0.14 remembered hosts to open framed; those sites refuse frames, so forget them
    try { localStorage.removeItem('domain_asu_framed_video_hosts'); } catch (e) {}

    function isHlsUrl(url) {
      return /\.m3u8(\?.*)?$/i.test(url || '');
    }

    /* Theater-capable media check: progressive files AND HLS manifests.
       Many tube sites (TheHub and friends) only expose .m3u8 — refusing
       those left their links with no theater route at all. */
    function playableMediaUrl(u) {
      if (!u || typeof u !== 'string') return null;
      if (isDirectVideoUrl(u)) return { kind: 'video', src: u };
      if (isHlsUrl(u)) return { kind: 'hls', src: u };
      return null;
    }

    // A CDN URL scraped from arbitrary page metadata may be only a short teaser.
    // Trust stored page-derived streams only for supported site resolvers and X's
    // media API; explicit direct URLs are routed from the link URL itself.
    function trustedStoredMediaRoute(item) {
      if (!item || !item.url) return null;
      if (!siteOf(item.url) && !extractXPostInfo(item.url)) return null;
      return playableMediaUrl(item.directVideoUrl);
    }

    function extractXPostInfo(url) {
      try {
        const parsed = new URL(url);
        const host = parsed.hostname.toLowerCase();
        if (
          host.includes('x.com') ||
          host.includes('twitter.com') ||
          host.includes('fxtwitter.com') ||
          host.includes('fixupx.com') ||
          host.includes('vxtwitter.com')
        ) {
          const match = parsed.pathname.match(/(?:status|statuses)\/(\d+)/i);
          if (match) {
            const statusId = match[1];
            const userMatch = parsed.pathname.match(/^\/([^\/]+)\/status/i);
            const username = userMatch ? userMatch[1] : 'i';
            return { statusId, username };
          }
        }
      } catch {}
      return null;
    }

    /* Every MP4 X offers for a video, most compatible first: H.264 (avc1) before
       other codecs, then highest quality up to 1080p. The Theater walks this list
       when one fails before falling back to the tweet widget. */
    function xVideoVariants(video) {
      const list = [];
      (Array.isArray(video && video.variants) ? video.variants : []).forEach(v => {
        const url = v && (v.url || v.src);
        const type = String(v && (v.content_type || v.type) || '');
        if (url && /^https?:/i.test(url) && (/mp4/i.test(type) || /\.mp4(\?|$)/i.test(url))) list.push({ url, bitrate: +v.bitrate || 0 });
      });
      if (video && video.url && !list.some(v => v.url === video.url)) list.push({ url: video.url, bitrate: 0 });
      const height = (u) => { const m = u.match(/\/(\d+)x(\d+)\//); return m ? Math.min(+m[1], +m[2]) : 0; };
      const score = (v) => (/\/avc1\//i.test(v.url) ? 0 : /\/(hevc|hvc1|av01|vp09)\//i.test(v.url) ? 2 : 1) * 1e9
        - (height(v.url) > 1080 ? 0 : (v.bitrate || height(v.url) * 1000));
      return list.sort((a, b) => score(a) - score(b)).map(v => v.url);
    }

    async function resolveXPostMedia(item) {
      const xInfo = extractXPostInfo(item.url);
      if (!xInfo) return;
      try {
        const res = await fetch(`https://api.fxtwitter.com/${xInfo.username}/status/${xInfo.statusId}`);
        if (res.ok) {
          const data = await res.json();
          const tweet = data.tweet;
          if (tweet) {
            let thumb = null;
            let videoUrl = null;
            let variants = null;
            if (tweet.media?.videos && tweet.media.videos.length > 0) {
              thumb = tweet.media.videos[0].thumbnail_url;
              variants = xVideoVariants(tweet.media.videos[0]);
              videoUrl = variants[0] || tweet.media.videos[0].url;
            } else if (tweet.media?.photos && tweet.media.photos.length > 0) {
              thumb = tweet.media.photos[0].url;
            }

            if (thumb) {
              item.previewImg = thumb;
              if (videoUrl) item.directVideoUrl = videoUrl;
              if (variants && variants.length) item.xVariants = variants;

              // Persist thumbnail in storage
              const allLinks = getStorageLinks();
              const target = allLinks.find(l => l.id === item.id);
              if (target) {
                target.previewImg = thumb;
                if (videoUrl) target.directVideoUrl = videoUrl;
                if (variants && variants.length) target.xVariants = variants;
                saveStorageLinks(allLinks);
              }

              // Update image element live if mounted
              const imgEl = document.querySelector(`#xPreviewImg_${item.id}`);
              if (imgEl) {
                imgEl.src = thumb;
              }
            }
          }
        }
      } catch (err) {
        console.debug('X media fetch note:', err);
      }
    }

    /* ========================================================== */
    /* UNIVERSAL SITE PREVIEWS + SITE EMBED DETECTION              */
    /* Known video sites (tube B, tube D, tube A, ...) play    */
    /* their official embed in Theater Mode. EVERY other http(s)   */
    /* link gets a poster preview scraped from its og:image meta   */
    /* via public CORS proxies (100% client-side, cached onto the  */
    /* link record, attempted once per session per link).          */
    /* ========================================================== */

    /* Tube-B-family host detection: the main domain, numbered mirrors and
       country subdomains all get the same treatment. */
    function isTubeBHost(h) {
      h = String(h || '').replace(/^www\./i, '').toLowerCase();
      return h.includes(TUBE.b) || h.includes(TUBE.bm) || onHost(h, TUBE.bw)
        || h === TUBE.bo || h === TUBE.bx || /^xh\d+\./i.test(h);
    }
    /* tube B video ids: legacy = 6+ digits, modern (since ~2024) = case-
       sensitive base62 starting with "xh" (…-some-title-xh50ZdS). The old
       numeric-only regex missed every modern link → they escaped Theater
       into a new tab. /xembed/<id> pages carry the id directly. */
    function tubeBVideoIdFromPath(pathname) {
      const p = String(pathname || '');
      let m = p.match(/^\/xembed\/([A-Za-z0-9]{4,})\/?$/i);
      if (m) return m[1];
      m = p.match(/^\/videos\/(?:.+?-)?([A-Za-z0-9]+)\/?$/);
      if (m && /^(xh[A-Za-z0-9]{3,}|\d{6,})$/.test(m[1])) return m[1];
      return null;
    }
    function isTubeBWatchUrl(url) {
      try {
        const u = new URL(url);
        return isTubeBHost(u.hostname) && /^\/videos\//i.test(u.pathname) && !!tubeBVideoIdFromPath(u.pathname);
      } catch (e) { return false; }
    }

    // Detects known video sites and returns their official embeddable player URL
    function extractSiteEmbedInfo(url) {
      try {
        const u = new URL(url);
        const h = u.hostname.replace(/^www\./i, '').toLowerCase();
        let m;

        // tube D: /video<ID>/<slug> AND the newer /video.<ID>/<slug> format
        if (h.includes(TUBE.d)) {
          m = u.pathname.match(/^\/video[.-]?([a-z0-9]+)(?:[/?#]|$)/i);
          if (m) return { src: 'https://www.' + TUBE.d + '/embedframe/' + m[1], label: 'Video' };
        }
        // tube D2 (same engine as tube D): /video<ID>/, /video-<ID>/, /video.<ID>/
        if (h.includes(TUBE.d2)) {
          m = u.pathname.match(/^\/video[.-]?([a-z0-9]+)(?:[/?#]|$)/i);
          if (m) return { src: 'https://www.' + TUBE.d2 + '/embedframe/' + m[1], label: 'Video' };
        }
        // tube B + every mirror: /videos/<slug>-<ID> (ID = case-sensitive
        // base62 like "xh50ZdS", or legacy digits) or /xembed/<ID>. The embed is
        // served by the SAME host the user saved — mirrors exist precisely
        // because the main domain gets blocked in some regions, so never
        // rewrite them to mirror.
        if (isTubeBHost(h)) {
          const tubeBId = tubeBVideoIdFromPath(u.pathname);
          if (tubeBId) return { src: 'https://' + u.hostname + '/embed/' + tubeBId, label: 'Video' };
        }
        // the KVS site (KVS engine): /embed/<numeric id>. The id exists ONLY
        // inside the watch page (slugs carry no id) → watch links are
        // resolver-fed (siteEmbedUrl); this branch covers directly-saved
        // embed URLs. Trailing slash avoids the 301.
        if (onHost(h, TUBE.c)) {
          m = u.pathname.match(/^\/embed\/(\d+)\/?$/i);
          if (m) return { src: 'https://' + u.hostname + '/embed/' + m[1] + '/', label: 'Video' };
        }
        // a KVS site (KVS engine): /video/<numeric id>/<slug>/ → /embed/<id>
        // (the id IS in the watch URL here, unlike the KVS site)
        if (onHost(h, TUBE.k1) || onHost(h, TUBE.k1p)) {
          m = u.pathname.match(/^\/(?:video|videos|embed)\/(\d+)/i);
          if (m) return { src: 'https://' + u.hostname + '/embed/' + m[1], label: 'Video' };
        }
        // a KVS site (same KVS engine): /video/<id>/<slug>/ → /embed/<id>
        if (onHost(h, TUBE.k2)) {
          m = u.pathname.match(/^\/(?:video|videos|embed)\/(\d+)/i);
          if (m) return { src: 'https://' + u.hostname + '/embed/' + m[1], label: 'Video' };
        }
        // Tube F: /video-<id>/<slug>/ (also /hd/<id>/ and /embed/<id>/) → /embed/<id>/
        { const tubeFId = tubeFVideoId(url); if (tubeFId) return { src: 'https://www.' + TUBE.f + '/embed/' + tubeFId + '/', label: 'Video' }; }
        // tube A: viewkey param or /view/<key>
        if (onHost(h, TUBE.a1) || onHost(h, TUBE.a2) || onHost(h, TUBE.a3)) {
          const vk = u.searchParams.get('viewkey');
          if (vk) return { src: 'https://www.' + TUBE.a1 + '/embed/' + vk, label: 'Video' };
          m = u.pathname.match(/^\/view\/([a-z0-9]+)/i);
          if (m) return { src: 'https://www.' + TUBE.a1 + '/embed/' + m[1], label: 'Video' };
        }
        // tube G: ?id=<ID> or /<ID>
        if (h.includes(TUBE.g)) {
          const rid = u.searchParams.get('id') || (u.pathname.match(/^\/(\d{4,})/) || [])[1];
          if (rid) return { src: 'https://embed.' + TUBE.g + '/?id=' + rid, label: 'Video' };
        }
        // tube H: /watch/<ID>/<slug>
        if (h.includes(TUBE.h)) {
          m = u.pathname.match(/^\/watch\/(\d+)/i);
          if (m) return { src: 'https://www.' + TUBE.h + '/embed/' + m[1], label: 'Video' };
        }
        // tube I: /<ID>/<slug>
        if (h.includes(TUBE.i)) {
          m = u.pathname.match(/^\/([a-z0-9]{3,})\//i);
          if (m) return { src: 'https://' + TUBE.i + '/' + m[1] + '/embed/', label: 'Video' };
        }
        // tube F: /video-<x>/<ID>/<slug> or /embed/<ID>
        if (h.includes(TUBE.f)) {
          m = u.pathname.match(/^\/embed\/([a-z0-9]+)/i);
          if (m) return { src: 'https://www.' + TUBE.f + '/embed/' + m[1] + '/', label: 'Video' };
          m = u.pathname.match(/\/([a-z0-9]{8,})(?:[/?#]|$)/i);
          if (m) return { src: 'https://www.' + TUBE.f + '/embed/' + m[1] + '/', label: 'Video' };
        }
        // Streamtape: /<id>, /e/<id> or /v/<id>
        if (h.includes('streamtape')) {
          m = u.pathname.match(/^\/(?:[ev]\/)?([a-z0-9]{6,})(?:[/?#]|$)/i);
          if (m) return { src: 'https://streamtape.com/e/' + m[1] + '/', label: 'Streamtape' };
        }
        // Doodstream family: /d/<id> or /e/<id>
        if (/^dood\./i.test(h) || h.includes('doodstream')) {
          m = u.pathname.match(/^\/(?:[de]\/)?([a-z0-9]{8,})(?:[/?#]|$)/i);
          if (m) return { src: 'https://dood.to/e/' + m[1], label: 'Doodstream' };
        }
        // Mixdrop: /<id> or /e/<id>
        if (h.includes('mixdrop.')) {
          m = u.pathname.match(/^\/(?:e\/)?([a-z0-9]{6,})(?:[/?#]|$)/i);
          if (m) return { src: 'https://mixdrop.co/e/' + m[1], label: 'Mixdrop' };
        }
        // Vidoza: /<id> or /<id>.html
        if (h.includes('vidoza.')) {
          m = u.pathname.match(/^\/([a-z0-9]{8,})(?:\.html)?(?:[/?#]|$)/i);
          if (m) return { src: 'https://vidoza.net/embed-' + m[1] + '.html', label: 'Vidoza' };
        }
      } catch {}
      return null;
    }

    function fetchWithTimeout(url, ms, opts) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
      const init = Object.assign({ redirect: 'follow' }, opts || {});
      if (controller) init.signal = controller.signal;
      return fetch(url, init).finally(() => { if (timer) clearTimeout(timer); });
    }

    /* ---- oEmbed fast path ----------------------------------------------
       CORS-enabled JSON endpoints — no proxy needed, instant, and immune to
       the anti-bot walls that block scraper proxies on some video hosts. */
    function oEmbedEndpointFor(url) {
      try {
        const h = new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
        const e = encodeURIComponent(url);
        if (h === 'vimeo.com' || h.endsWith('.vimeo.com')) return 'https://vimeo.com/api/oembed.json?url=' + e;
        if (h === 'tiktok.com' || h.endsWith('.tiktok.com')) return 'https://www.tiktok.com/oembed?url=' + e;
        if (h === 'dailymotion.com' || h.endsWith('.dailymotion.com') || h === 'dai.ly') return 'https://www.dailymotion.com/services/oembed?url=' + e;
        if (h === 'streamable.com') return 'https://api.streamable.com/oembed?url=' + e;
        if (h === 'giphy.com' || h.endsWith('.giphy.com')) return 'https://giphy.com/services/oembed?url=' + e;
        if (h === 'soundcloud.com' || h.endsWith('.soundcloud.com')) return 'https://soundcloud.com/oembed?url=' + e + '&format=json';
      } catch {}
      return null;
    }

    async function fetchOEmbedInfo(url) {
      const endpoint = oEmbedEndpointFor(url);
      if (!endpoint) return null;
      try {
        const res = await fetchWithTimeout(endpoint, 12000);
        if (!res || !res.ok) return null;
        const data = await res.json();
        if (!data) return null;
        let thumb = data.thumbnail_url || data.thumbnail || null;
        // Giphy-style responses carry the media itself in `url` instead of a thumbnail
        if (!thumb && typeof data.url === 'string' && /\.(gif|png|jpe?g|webp)(\?|#|$)/i.test(data.url)) thumb = data.url;
        if (!thumb || !/^https?:/i.test(thumb)) return null;
        return { thumbnailUrl: thumb, title: data.title || null };
      } catch { return null; }
    }

    // Fetches a page's HTML through layered public CORS relays — the only
    // client-side way to read og: tags / player bootstraps cross-origin.
    //   • tube A + tube B hosts hard-block allorigins (522 every time) → Jina
    //     Reader goes FIRST for them (saves a 15 s dead timeout on every try).
    //   • Jina free tier = 20 req/min per IP. A global 3.2 s gate serializes all
    //     Jina calls (preview queue + stream resolver share it) and a 429 backs
    //     off 7 s for one retry. Before this, one wall render full of tube links
    //     burned the whole minute's budget and every later click found the proxy
    //     dead — that is why resolved streams and posters silently never landed.
    //   • Single-flight + 10-min cache: two subsystems asking for the same page
    //     share ONE fetch.
    //   • opts.liveOnly = never accept a Wayback snapshot (archived pages carry
    //     EXPIRED signed stream tokens — fine for posters, poison for playback).
    //   Layers: [allorigins unless jina-first] → Jina (x-respond-with: html —
    //   CORS preflight verified for null origins) → Wayback id_ (unless liveOnly).
    var HUB_PAGE_RELAY = 'https://jykjcrvefcjohhisgjuo.supabase.co/functions/v1/xh-page?url=';
    var pageFetchInflight = new Map();
    var pageFetchCache = new Map();
    var pageFetchLastJina = 0;
    var pageFetchJinaGateMs = 3200;   // min spacing between Jina calls (free tier = 20 req/min); the smoke harness sets 0
    function proxySleepMs(ms) { return new Promise(r => setTimeout(r, ms)); }
    function hostPrefersJina(targetUrl) {
      try {
        const h = new URL(targetUrl).hostname.replace(/^www\./i, '').toLowerCase();
        return isTubeBHost(h) || onHost(h, TUBE.a1) || onHost(h, TUBE.a2) || onHost(h, TUBE.a3) || onHost(h, TUBE.c);
      } catch (e) { return false; }
    }
    // ---- Field diagnostics (R77): a ring buffer of resolve/playback events
    // the user can copy-paste back when something fails on THEIR network.
    // Four rounds of blind patching across differing networks end here. ----
    var APP_BUILD_TAG = 'R100';
    var embedStallMs = 15000;   // no onload within this = challenge/stall overlay
    var embedLoopWindowMs = 25000;   // ≥3 onloads inside this = challenge reload loop
    var wallRetryMs = 8000;          // backoff before the wall-page relay retry
    // R82: the diagnostics report UI was removed at the user's request. This
    // no-op stub keeps the (harmless, invisible) log call-sites valid.
    function diagLog(msg) { void msg; }
    function iframeSandboxFor(src) {
      // One strict policy for ALL embed hosts: popups stay blocked (R80's
      // relaxation let the tube B player escape into a new tab), modals stay
      // allowed, and storage-access-by-user-activation lets cookie-partitioned
      // players ask the browser for storage when the user clicks play.
      const base = 'allow-scripts allow-same-origin allow-presentation allow-forms allow-pointer-lock allow-modals allow-storage-access-by-user-activation';
      return base;
    }
    function showEmbedStallOverlay(layer, src, isLoop) {
      if (!layer || layer.querySelector('.th-embed-stall')) return;
      const ov = document.createElement('div');
      ov.className = 'th-embed-stall';
      ov.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(2,6,23,.86);z-index:6;padding:16px;text-align:center;';
      ov.innerHTML = '<div style="font:700 13px ui-monospace,monospace;color:#fca5a5;max-width:80%;">' + (isLoop ? 'The site keeps reload-looping the embed (bot challenge)' : 'The site embed is not loading (bot challenge or age gate?)') + '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">' +
        '<button data-stall="retry" style="cursor:pointer;background:#1e293b;border:1px solid rgba(255,255,255,.2);color:#e2e8f0;border-radius:10px;padding:7px 12px;font:12px ui-monospace,monospace;">⟳ Retry embed</button>' +
        '<button data-stall="native" style="cursor:pointer;background:#1e293b;border:1px solid rgba(255,255,255,.2);color:#e2e8f0;border-radius:10px;padding:7px 12px;font:12px ui-monospace,monospace;">▶ Try native stream</button>' +
        '<button data-stall="tab" style="cursor:pointer;background:#4c1d95;border:1px solid rgba(167,139,250,.5);color:#fff;border-radius:10px;padding:7px 12px;font:700 12px ui-monospace,monospace;">▶ Watch on site (new tab)</button>' +
        '</div>';
      ov.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('button[data-stall]') : null;
        if (!b || !theaterState) return;
        const ou = theaterState.originalUrl || '';
        const tEl = document.getElementById('theaterTitle');
        const title = (tEl && tEl.textContent) || 'Video';
        if (b.dataset.stall === 'retry') openTheater('iframe', src, title, ou);
        else if (b.dataset.stall === 'native') {
          let route = null;
          try {
            const l = getStorageLinks().find(x => x.url === ou);
            route = l && trustedStoredMediaRoute(l);
          } catch (err) {}
          if (route) openTheater(route.kind, route.src, title, ou);
          else showToast('No native stream stored for this link yet');
        }
        else if (b.dataset.stall === 'tab') window.open(ou, '_blank', 'noopener,noreferrer');
      });
      layer.appendChild(ov);
    }
    async function fetchPageHtmlViaProxy(targetUrl, opts) {
      const liveOnly = !!(opts && opts.liveOnly);
      const keyL = targetUrl + '|L', keyA = targetUrl + '|A';
      const nowMs = Date.now();
      const noCache = !!(opts && opts.noCache);   // wall-retry ladder bypasses cached walls
      const cL = pageFetchCache.get(keyL), cA = pageFetchCache.get(keyA);
      if (!noCache && cL && nowMs - cL.t < 600000) return cL.html;   // live HTML satisfies both modes
      if (!noCache && !liveOnly && cA && nowMs - cA.t < 600000) return cA.html;
      const key = liveOnly ? keyL : keyA;
      if (pageFetchInflight.has(key)) return pageFetchInflight.get(key);
      const run = (async () => {
        const enc = encodeURIComponent(targetUrl);
        const readHtml = async (res) => {
          if (!res || !res.ok) return null;
          const text = await res.text();
          return (text && text.length > 200 && /<meta/i.test(text)) ? text : null;
        };
        const jinaAttempt = async () => {
          for (let t = 0; t < 2; t++) {
            const wait = pageFetchLastJina + pageFetchJinaGateMs - Date.now();
            if (wait > 0) await proxySleepMs(wait);
            pageFetchLastJina = Date.now();
            let res = null;
            try {
              res = await fetchWithTimeout('https://r.jina.ai/' + targetUrl, 25000, { headers: { 'x-respond-with': 'html' } });
            } catch (e) { return null; }
            if (res && res.status === 429) { await proxySleepMs(7000); continue; }   // rate-limited: back off, one retry
            return readHtml(res);
          }
          return null;
        };
        const aoAttempt = () => fetchWithTimeout('https://api.allorigins.win/raw?url=' + enc, 12000).then(readHtml);
        const waybackAttempt = async () => {
          const avail = await fetchWithTimeout('https://archive.org/wayback/available?url=' + enc, 10000);
          if (!avail || !avail.ok) return null;
          const info = await avail.json();
          let snap = info && info.archived_snapshots && info.archived_snapshots.closest && info.archived_snapshots.closest.url;
          if (!snap) return null;
          snap = String(snap).replace(/^http:\/\//i, 'https://').replace(/(\/web\/\d{1,14})\//, '$1id_/'); // id_ = raw archived HTML
          const res = await fetchWithTimeout('https://api.allorigins.win/raw?url=' + encodeURIComponent(snap), 20000);
          return readHtml(res);
        };
        // tube B: the hub's own Supabase relay (xh-page) fetches the watch page
        // server-side — public relays get walled/rate-limited, this one doesn't.
        const hubRelayAttempt = () => fetchWithTimeout(HUB_PAGE_RELAY + enc, 20000).then(readHtml);
        let isTubeB = false; try { isTubeB = isTubeBHost(new URL(targetUrl).hostname); } catch (e) {}
        const attempts = hostPrefersJina(targetUrl) ? [jinaAttempt] : [aoAttempt, jinaAttempt];
        const names = hostPrefersJina(targetUrl) ? ['jina'] : ['allorigins', 'jina'];
        if (isTubeB) { attempts.unshift(hubRelayAttempt); names.unshift('hub-relay'); }
        if (!liveOnly) { attempts.push(waybackAttempt); names.push('wayback'); }
        let ni = 0;
        for (const attempt of attempts) {
          const nm = names[ni++] || '?';
          try {
            const text = await attempt();
            if (text) { diagLog('page fetch OK via ' + nm + ': ' + targetUrl.slice(0, 60)); pageFetchCache.set(key, { t: Date.now(), html: text }); return text; }
            diagLog('page fetch EMPTY via ' + nm + ': ' + targetUrl.slice(0, 60));
          } catch (e) { diagLog('page fetch ERR via ' + nm + ': ' + targetUrl.slice(0, 60)); }
        }
        diagLog('page fetch FAILED (all layers): ' + targetUrl.slice(0, 60));
        return null;
      })();
      pageFetchInflight.set(key, run);
      try { return await run; } finally { pageFetchInflight.delete(key); }
    }

    // tube A stripped every og:image tag; the real poster rides in the player's
    // lazy-load attribute: <video poster="data:gif" data-poster="https://ei…jpg">
    function extractTubeAPoster(html) {
      const m = html && html.match(/data-poster="(https?:[^"]+)"/i);
      if (m && m[1]) return m[1];
      // Embed page variant: "image_url":"https:\/\/ei.its CDN\/...original\/...jpg"
      const j = html && html.match(/"image_url":"(https?:[^"]+)"/i);
      if (j && j[1]) return j[1].replace(/\\\//g, '/');
      return null;
    }
    function extractMetaContent(html, propNames, baseUrl) {
      for (const prop of propNames) {
        const p = String(prop).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const m = html.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + p + '["\'][^>]+content=["\']([^"\']+)["\']', 'i'))
          || html.match(new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']' + p + '["\']', 'i'));
        if (m && m[1]) {
          try { return new URL(m[1], baseUrl || undefined).href; } catch { return m[1]; }
        }
      }
      return null;
    }

    // Generic page HTML is used for poster extraction only. Open Graph video
    // tags, player bootstrap URLs, and the first <source> often point to a short,
    // low-resolution preview rather than the full video. Playback routes come
    // only from an explicit media URL, X's media API, or a site-specific resolver.

    // Queues ONE preview resolution attempt per link per session
    /* ── Extra Theater sources ───────────────────────────────────────────
       the post site: files live on its CDN by post id — video {id}.mov.mp4 (720p),
                   image {id}.pic.jpg. Played natively (autoplay), no page fetch.
       tube D:    the watch page's contentUrl is a directly playable full-length
                   MP4 (360p). Resolved on demand through the page fetcher, cached
                   ~50 min; until it arrives the official embed shows, then the
                   Theater swaps to the native, autoplaying player. */
    function postSiteId(url) {
      try { const u = new URL(url); if (!onHost(u.hostname, TUBE.p)) return 0; const m = u.pathname.match(/\/post\/(\d+)/); return m ? Number(m[1]) : 0; } catch (e) { return 0; }
    }
    function postSiteBase(id) { return 'https://' + TUBE.pcdn + '/posts/' + Math.floor(id / 1000) + '/' + id + '/' + id; }
    function isTubeDVideoUrl(url) {
      try { const u = new URL(url); return onHost(u.hostname, TUBE.d) && /^\/video[.-]?[a-z0-9]+/i.test(u.pathname); } catch (e) { return false; }
    }
    /* On-demand streams (resolved when opened or when a neighbour is shown; cached until the
       signed link expires). Always the best quality the site serves:
       - tube D: embed page → setVideoHLS (adaptive master playlist up to 1080p; hls.js is
         locked to the top level) → MP4 fallback.
       - tube E: /v/<key>/stream-urls → signed MP4s (480/720/1080p) → highest. Its embed
         can't be framed from a local file (Cloudflare), so it always plays natively. */
    function tubeEKey(url) {
      try { const u = new URL(url); if (!onHost(u.hostname, TUBE.e)) return ''; const m = u.pathname.match(/^\/(?:[a-z]{2}\/)?(?:v|embed)\/([a-z0-9]+)/i); return m ? m[1] : ''; } catch (e) { return ''; }
    }
    function odSite(url) { return isTubeDVideoUrl(url) ? 'tubeD' : (tubeEKey(url) ? 'tubeE' : null); }
    const odStreams = new Map(), odInflight = new Map();
    function odFresh(url) { const s = odStreams.get(url); return s && Date.now() < s.exp ? s : null; }
    const proxyText = (u, ms) => Promise.race([fetchPageHtmlViaProxy(u), new Promise(r => setTimeout(() => r(null), ms || 12000))]);
    function resolveOnDemand(url) {
      if (odInflight.has(url)) return odInflight.get(url);
      const site = odSite(url);
      const p = (async () => {
        if (site === 'tubeD') {
          const id = (new URL(url).pathname.match(/^\/video[.-]?([a-z0-9]+)/i) || [])[1];
          let html = id ? await proxyText('https://www.' + TUBE.d + '/embedframe/' + id) : null;
          let hls = html && (html.match(/setVideoHLS\('([^']+)'/) || [])[1];
          let mp4 = html && ((html.match(/setVideoUrlHigh\('([^']+)'/) || [])[1] || (html.match(/setVideoUrlLow\('([^']+)'/) || [])[1]);
          if (!hls && !mp4) {
            html = await proxyText(url);
            const m = html && html.match(/"contentUrl"\s*:\s*"([^"]+)"/);
            mp4 = m && m[1].replace(/\\\//g, '/');
          }
          const exp = Date.now() + 50 * 60 * 1000;
          if (hls && /^https?:/i.test(hls)) return { kind: 'hls', src: hls, exp };
          if (mp4 && /^https?:/i.test(mp4)) return { kind: 'video', src: mp4, exp };
          return null;
        }
        if (site === 'tubeE') {
          const txt = await proxyText('https://' + TUBE.e + '/v/' + tubeEKey(url) + '/stream-urls');
          if (!txt) return null;
          let data = null;
          try { data = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1).replace(/&amp;/g, '&')); } catch (e) {}
          const src = data && data.sources;
          if (!src) return null;
          const best = Object.keys(src).sort((a, b) => (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0))[0];
          const u = best && src[best];
          if (!u) return null;
          const e = Number((u.match(/[?&]e=(\d{9,11})/) || [])[1]);
          return { kind: 'video', src: u, exp: e ? e * 1000 - 5 * 60 * 1000 : Date.now() + 50 * 60 * 1000 };
        }
        return null;
      })().then(s => { if (s) odStreams.set(url, s); return s; }).catch(() => null).finally(() => odInflight.delete(url));
      odInflight.set(url, p);
      return p;
    }
    function upgradeTheaterOnDemand(item) {
      resolveOnDemand(item.url).then(s => {
        if (!s || !theaterState || theaterState.originalUrl !== item.url || theaterState.src === s.src) return;
        openTheater(s.kind, s.src, item.title || 'Video', item.url);
        syncTheaterIndex(item.id);
      });
    }
    // the post site is a JavaScript app with no preview tags; its CDN thumbnails follow the post id.
    /* KVS sites keep a poster per video at a path built from its id:
       /contents/videos_screenshots/<id rounded down to 1000>/<id>/preview.jpg.
       Best guess: the card's <img> drops itself on error and the logo shows. */
    function kvsSiteThumb(url) {
      try {
        const u = new URL(url);
        if (!(onHost(u.hostname, TUBE.k1) || onHost(u.hostname, TUBE.k1p))) return '';
        const m = u.pathname.match(/^\/(?:video|videos|embed)\/(\d+)/i);
        if (!m) return '';
        const id = Number(m[1]);
        return 'https://' + u.hostname + '/contents/videos_screenshots/' + (Math.floor(id / 1000) * 1000) + '/' + id + '/preview.jpg';
      } catch (e) { return ''; }
    }
    function tubeFVideoId(url) {
      try {
        const u = new URL(url);
        if (!onHost(u.hostname, TUBE.f)) return '';
        const m = u.pathname.match(new RegExp('^/(?:video-|' + TUBE.fhd + '/|embed/)([A-Za-z0-9]{6,})'));
        return m ? m[1] : '';
      } catch (e) { return ''; }
    }
    // Tube F publishes a public JSON API with each video's poster (default_thumb)
    async function tubeFThumb(url) {
      const id = tubeFVideoId(url);
      if (!id) return '';
      const api = 'https://www.' + TUBE.f + '/api/v2/video/id/?id=' + encodeURIComponent(id) + '&thumbsize=big&format=json';
      let txt = '';
      try { const r = await fetch(api); if (r.ok) txt = await r.text(); } catch (e) {}
      if (!txt) { try { txt = await proxyText(api) || ''; } catch (e) {} }   // no CORS → public relay
      try {
        const j = JSON.parse(txt.slice(txt.indexOf('{')));
        const src = j && j.default_thumb && j.default_thumb.src;
        return src && /^https?:/i.test(src) ? src : '';
      } catch (e) { return ''; }
    }
    function postSiteThumb(url) {
      try {
        const u = new URL(url);
        if (!onHost(u.hostname, TUBE.p)) return '';
        const m = u.pathname.match(/\/post\/(\d+)/);
        if (!m) return '';
        return postSiteBase(Number(m[1])) + '.pic256.jpg';
      } catch (e) { return ''; }
    }
    function queueGenericPreview(item, scope, category) {
      if (item && !item.previewImg && postSiteThumb(item.url || '')) return;   // computed directly, no fetch needed
      const url = (item && item.url) || '';
      if (!/^https?:/i.test(url)) return;
      if (item.previewImg) return;
      if (extractYouTubeVideoId(url) || extractXPostInfo(url) || isDirectVideoUrl(url)) return; // dedicated handlers exist
      if (isTubeAWatchUrl(url) || isTubeBWatchUrl(url) || isTubeCWatchUrl(url)) return; // native site resolver fetches poster + stream in ONE pass
      try {   // Google Drive/Docs pages have no og posters — pure relay-budget waste
        const gh = new URL(url).hostname.toLowerCase();
        if (gh.endsWith('drive.google.com') || gh.endsWith('docs.google.com')) return;
      } catch (e) {}

      const key = item.id + '|' + url;
      if (genericPreviewAttempted.has(key)) return;
      genericPreviewAttempted.add(key);
      genericPreviewQueue.push({ id: item.id, url, scope: scope || 'storage', category: category || null });
      pumpGenericPreviewQueue();
    }

    function pumpGenericPreviewQueue() {
      const CONCURRENCY = 2; // gentle on free proxies even for huge .txt imports
      while (genericPreviewActive < CONCURRENCY && genericPreviewQueue.length > 0) {
        const job = genericPreviewQueue.shift();
        genericPreviewActive++;
        resolveGenericPreview(job)
          .catch(() => {})
          .finally(() => {
            genericPreviewActive--;
            pumpGenericPreviewQueue();
          });
      }
    }

    async function resolveGenericPreview(job) {
      let ogImage = null;

      // Tube F: poster straight from its public API (no page scrape)
      if (tubeFVideoId(job.url)) ogImage = await tubeFThumb(job.url) || null;

      // Fast path: oEmbed hosts answer with CORS-enabled JSON — no proxy, no bot walls
      const oEmbed = ogImage ? null : await fetchOEmbedInfo(job.url);
      if (oEmbed && oEmbed.thumbnailUrl) ogImage = oEmbed.thumbnailUrl;

      if (!ogImage) {
        const html = await fetchPageHtmlViaProxy(job.url);
        if (!html) return;
        ogImage = extractMetaContent(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'thumbnail'], job.url);
      }

      if (job.scope === 'cat') {
        // Hub/section item: persist only the poster override. A page's og:video
        // is not trusted as a full-length stream; site-specific routes handle playback.
        const catItems = buildCategoryItems(job.category);
        const catTarget = catItems.find(i => i.id === job.id);
        if (!catTarget || catTarget.url !== job.url) return; // deleted or edited meanwhile
        const patch = {};
        if (ogImage && /^https?:/i.test(ogImage)) patch.previewImg = ogImage;
        if (!Object.keys(patch).length) return;
        const ovr = getLinkOverrides();
        ovr[job.id] = Object.assign({}, ovr[job.id], patch);
        saveLinkOverrides(ovr);
        const card = document.getElementById('catCard_' + job.category + '_' + job.id);
        if (card && patch.previewImg && !card.querySelector('img.cat-auto-prev')) {
          const im = document.createElement('img');
          im.className = 'cat-auto-prev absolute inset-0 w-full h-full object-cover pointer-events-none';
          im.loading = 'lazy';
          im.referrerPolicy = 'no-referrer';
          im.onerror = function () { this.remove(); };
          im.src = patch.previewImg;
          card.prepend(im);
        }
        return;
      }

      const links = getStorageLinks();
      const target = links.find(l => l.id === job.id);
      if (!target || target.url !== job.url) return; // deleted or edited meanwhile

      let changed = false;
      if (ogImage && /^https?:/i.test(ogImage)) {
        target.previewImg = ogImage;
        changed = true;
      }
      if (!changed) return;

      saveStorageLinks(links);

      // Update the mounted poster live if possible (no full-grid re-render churn
      // while a big .txt batch resolves); fall back to a re-render otherwise.
      const imgEl = document.getElementById('genPreviewImg_' + job.id);
      if (imgEl && target.previewImg) {
        imgEl.src = target.previewImg;
        imgEl.style.display = '';
        const fallback = imgEl.nextElementSibling;
        if (fallback) fallback.classList.add('hidden');
      } else if (target.previewImg) {
        renderStorageLinks(); // swap the favicon card for the poster card
      }
    }

    function initDB() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('audio')) {
            db.createObjectStore('audio', { keyPath: 'id' }); // Music Box MP3 vault
          }
          if (!db.objectStoreNames.contains('covers')) {
            db.createObjectStore('covers', { keyPath: 'id' }); // custom box cover art
          }
          if (!db.objectStoreNames.contains('thumbs')) {
            db.createObjectStore('thumbs', { keyPath: 'id' }); // Storage grid thumbnails (rebuildable cache)
          }
        };
        req.onsuccess = (e) => {
          const db = e.target.result;
          // Another tab upgrading the database must not be blocked by this connection
          db.onversionchange = () => { try { db.close(); } catch (err) {} };
          dbInstance = db;
          resolve(dbInstance);
        };
        req.onerror = (e) => reject(e);
      });
    }

    /* ── VIDEO STORAGE v2: native Blobs instead of base64 dataURLs ─────────
       Hundreds of videos as dataURL strings = gigabytes in memory on every
       render or JSON backup — the tab dies. Blobs are stored by
       reference: listing them costs nothing and playback runs off object
       URLs. Legacy dataURL video records are converted automatically, one
       at a time, the first time the DB is read after this update. */
    var videoMigrationDone = false;
    var videoMigrationRunning = null;
    var videoUrlCache = new Map();   // record id -> object URL

    function ensureVideoUrl(rec) {
      if (!rec) return '';
      if (rec.dataUrl) return rec.dataUrl;              // legacy, not yet converted
      if (!rec.videoBlob) return '';
      let u = videoUrlCache.get(rec.id);
      if (!u) {
        try { u = URL.createObjectURL(rec.videoBlob); } catch (e) { return ''; }
        if (u) videoUrlCache.set(rec.id, u);
      }
      return u || '';
    }
    function releaseVideoUrl(id) {
      const u = videoUrlCache.get(id);
      if (u) { try { URL.revokeObjectURL(u); } catch (e) {} videoUrlCache.delete(id); }
    }

    async function migrateVideoRecordsToBlobs() {
      if (videoMigrationDone) return;
      if (!dbInstance) return;                          // DB not open yet — retry later
      if (videoMigrationRunning) return videoMigrationRunning;
      videoMigrationRunning = (async () => {
        let keys = [];
        try {
          keys = await new Promise((resolve) => {
            const tx = dbInstance.transaction(STORE_NAME, 'readonly');
            const rq = tx.objectStore(STORE_NAME).getAllKeys();
            rq.onsuccess = () => resolve(rq.result || []);
            rq.onerror = () => resolve([]);
          });
        } catch (e) { keys = []; }
        let count = 0, announced = false;
        for (const key of keys) {
          let rec = null;
          try {
            rec = await new Promise((resolve) => {
              const tx = dbInstance.transaction(STORE_NAME, 'readonly');
              const rq = tx.objectStore(STORE_NAME).get(key);
              rq.onsuccess = () => resolve(rq.result || null);
              rq.onerror = () => resolve(null);
            });
          } catch (e) { continue; }
          if (!rec || rec.kind !== 'video' || !rec.dataUrl || rec.videoBlob) continue;
          if (!announced) { announced = true; showToast('One-time video conversion running — keep this tab open…'); }
          const blob = dataUrlToBlob(rec.dataUrl, rec.mime || 'video/mp4');
          if (!blob) continue;
          rec.videoBlob = blob;
          rec.size = blob.size;
          if (!rec.mime) rec.mime = blob.type || 'video/mp4';
          delete rec.dataUrl;
          try { await saveImageDB(rec); } catch (e) {}
          count++;
          if (count % 10 === 0) {
            showToast('Converted ' + count + ' videos…');
            await new Promise(r => setTimeout(r, 0));    // let the UI breathe
          }
        }
        if (count) showToast(count + ' videos converted — Storage is fast again');
      })();
      try { await videoMigrationRunning; } catch (e) {}
      videoMigrationRunning = null;
      videoMigrationDone = true;
    }

    function getAllImagesDB() {
      if (!videoMigrationDone) {
        return migrateVideoRecordsToBlobs().then(() => getAllImagesDBRaw());
      }
      return getAllImagesDBRaw();
    }

    function invalidateImageRecordsCache() {
      imageRecordsCacheVersion++;
      imageRecordsCache = null;
      imageRecordsCachePromise = null;
    }

    function getAllImagesDBRaw() {
      if (imageRecordsCache) return Promise.resolve(imageRecordsCache.slice());
      if (imageRecordsCachePromise) return imageRecordsCachePromise.then(records => records.slice());
      if (!dbInstance) return Promise.resolve([]);

      const versionAtRead = imageRecordsCacheVersion;
      const pending = new Promise((resolve) => {
        try {
          const tx = dbInstance.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.getAll();
          req.onsuccess = () => {
            const all = req.result || [];
            // Filter out internal system blobs (like background videos)
            resolve(all.filter(item => !item.id?.startsWith('__system_')));
          };
          req.onerror = () => resolve([]);
        } catch (e) { resolve([]); }
      }).then(records => {
        // A write may invalidate this read while it is in flight. Never let that
        // older result repopulate the cache after the write has started.
        if (versionAtRead === imageRecordsCacheVersion) {
          imageRecordsCache = records;
          imageRecordsCachePromise = null;
        }
        return records;
      });
      imageRecordsCachePromise = pending;
      return pending.then(records => records.slice());
    }

    function saveSystemBlobDB(id, blob, extraData = {}) {
      return new Promise((resolve) => {
        if (!dbInstance) return resolve(false);
        try {
          const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put({ id: '__system_' + id, blob, ...extraData });
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }

    function getSystemBlobDB(id) {
      return new Promise((resolve) => {
        if (!dbInstance) return resolve(null);
        try {
          const tx = dbInstance.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get('__system_' + id);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }

    /* Keep the in-memory record list in step with a write instead of throwing it
       away: re-reading every record (each image a multi-MB string) after every
       paste/save was the main source of Storage stutter and out-of-memory crashes. */
    function patchImageRecordsCache(id, rec) {
      if (imageRecordsCachePromise || !imageRecordsCache) { invalidateImageRecordsCache(); return; }
      imageRecordsCacheVersion++;
      if (!id || String(id).startsWith('__system_')) return;
      const i = imageRecordsCache.findIndex(r => r && r.id === id);
      if (rec) { if (i >= 0) imageRecordsCache[i] = rec; else imageRecordsCache.push(rec); }
      else if (i >= 0) imageRecordsCache.splice(i, 1);
    }

    function saveImageDB(imageObj, noStamp) {
      if (imageObj && !noStamp) imageObj = Object.assign({}, imageObj, { updated: Date.now() });
      patchImageRecordsCache(imageObj && imageObj.id, imageObj);
      return new Promise((resolve) => {
        if (!dbInstance) return resolve(false);
        const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(imageObj);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    }

    function deleteImageDB(id) {
      patchImageRecordsCache(id, null);
      releaseVideoUrl(id);
      forgetStorageThumb(id);
      return new Promise((resolve) => {
        if (!dbInstance) return resolve(false);
        const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    }

    /* ── STORAGE THUMBNAILS ──────────────────────────────────────────────
       The grid used to inline every full-size image (as a data: URL) into one
       giant HTML string and decode them all at once. Now each card loads only
       when it comes near the screen, and shows a small WebP preview that is
       made once and kept in the 'thumbs' store (opening the image still shows
       the full original). GIF / WebP keep their animation: they get a Blob
       URL of the original instead of a still preview. */
    var storageThumbUrls = new Map();          // id -> { key, url }
    var storageThumbQueue = [];
    var storageThumbActive = 0;
    var STORAGE_THUMB_WIDTH = 480;

    function storageThumbKey(rec) {
      const d = rec && rec.dataUrl || '';
      return d.length + ':' + d.slice(-24);
    }
    function storageThumbIsAnimated(rec) {
      const d = rec && rec.dataUrl || '';
      return /^data:image\/(gif|webp|apng)/i.test(d) || /gif|webp|apng/i.test(rec && rec.mime || '');
    }
    function cachedStorageThumbUrl(rec) {
      const hit = rec && storageThumbUrls.get(rec.id);
      return hit && hit.key === storageThumbKey(rec) ? hit.url : '';
    }
    function rememberStorageThumb(id, key, blob) {
      const old = storageThumbUrls.get(id);
      if (old) { try { URL.revokeObjectURL(old.url); } catch (e) {} }
      const url = URL.createObjectURL(blob);
      storageThumbUrls.set(id, { key, url });
      return url;
    }
    function forgetStorageThumb(id) {
      const old = storageThumbUrls.get(id);
      if (old) { try { URL.revokeObjectURL(old.url); } catch (e) {} storageThumbUrls.delete(id); }
      try {
        if (dbInstance && dbInstance.objectStoreNames.contains('thumbs')) {
          dbInstance.transaction('thumbs', 'readwrite').objectStore('thumbs').delete(id);
        }
      } catch (e) {}
    }
    function thumbsStoreGet(id) {
      return new Promise(res => {
        try {
          if (!dbInstance || !dbInstance.objectStoreNames.contains('thumbs')) return res(null);
          const rq = dbInstance.transaction('thumbs', 'readonly').objectStore('thumbs').get(id);
          rq.onsuccess = () => res(rq.result || null);
          rq.onerror = () => res(null);
        } catch (e) { res(null); }
      });
    }
    function thumbsStorePut(id, key, blob) {
      try {
        if (dbInstance && dbInstance.objectStoreNames.contains('thumbs')) {
          dbInstance.transaction('thumbs', 'readwrite').objectStore('thumbs').put({ id, key, blob });
        }
      } catch (e) {}
    }
    async function makeStorageThumbBlob(rec) {
      const src = await (await fetch(rec.dataUrl)).blob();
      if (storageThumbIsAnimated(rec) || !window.createImageBitmap) return { blob: src, keep: false };
      let bmp;
      try { bmp = await createImageBitmap(src); } catch (e) { return { blob: src, keep: false }; }
      if (bmp.width <= STORAGE_THUMB_WIDTH) { bmp.close && bmp.close(); return { blob: src, keep: false }; }
      const w = STORAGE_THUMB_WIDTH, h = Math.max(1, Math.round(bmp.height * w / bmp.width));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close && bmp.close();
      const out = await new Promise(r => canvas.toBlob(r, 'image/webp', 0.82));
      canvas.width = canvas.height = 0;
      return out ? { blob: out, keep: true } : { blob: src, keep: false };
    }
    async function resolveStorageThumbUrl(rec) {
      const key = storageThumbKey(rec);
      const cached = cachedStorageThumbUrl(rec);
      if (cached) return cached;
      const stored = await thumbsStoreGet(rec.id);
      if (stored && stored.key === key && stored.blob) return rememberStorageThumb(rec.id, key, stored.blob);
      const made = await makeStorageThumbBlob(rec);
      if (made.keep) thumbsStorePut(rec.id, key, made.blob);
      return rememberStorageThumb(rec.id, key, made.blob);
    }
    function pumpStorageThumbs() {
      while (storageThumbActive < 3 && storageThumbQueue.length) {
        const job = storageThumbQueue.shift();
        if (!job.img.isConnected) continue;
        storageThumbActive++;
        resolveStorageThumbUrl(job.rec)
          .then(url => { if (job.img.isConnected && url) job.img.src = url; })
          .catch(() => { if (job.img.isConnected && job.rec.dataUrl) job.img.src = job.rec.dataUrl; })
          .finally(() => { storageThumbActive--; pumpStorageThumbs(); });
      }
    }
    var storageThumbObserver = null;
    var storageThumbRecords = new Map();       // id -> record for the cards currently on screen
    function observeStorageThumbs(container, records) {
      if (!container) return;
      records.forEach(r => storageThumbRecords.set(r.id, r));
      const imgs = container.querySelectorAll('img[data-thumb-id]:not([src])');
      if (!window.IntersectionObserver) {
        imgs.forEach(img => { const r = storageThumbRecords.get(img.dataset.thumbId); if (r) { storageThumbQueue.push({ img, rec: r }); } });
        pumpStorageThumbs();
        return;
      }
      if (!storageThumbObserver) {
        storageThumbObserver = new IntersectionObserver((entries) => {
          entries.forEach(en => {
            if (!en.isIntersecting) return;
            const img = en.target;
            storageThumbObserver.unobserve(img);
            const r = storageThumbRecords.get(img.dataset.thumbId);
            if (r && !img.getAttribute('src')) storageThumbQueue.push({ img, rec: r });
          });
          pumpStorageThumbs();
        }, { rootMargin: '900px 0px' });
      }
      imgs.forEach(img => storageThumbObserver.observe(img));
    }

    async function loadStorageView() {
      const viewVersion = ++storageViewLoadVersion;
      const folderAtStart = currentFolderId;
      // Do not let a just-left folder's imported videos leak into Shuffle while
      // this view's gallery records are being fetched.
      currentStorageVideoRecords = [];

      // Update the breadcrumb/visibility immediately so folder entry and Esc/back
      // feel instant while the view data is being resolved.
      updateBreadcrumbs();
      renderStorageLinks();
      updateShuffleBtn();

      // One image-record read per view at most. The same list feeds folder counts
      // and the gallery; inside a folder the hidden folder grid is not rendered.
      const allImages = await getAllImagesDB();
      if (viewVersion !== storageViewLoadVersion || folderAtStart !== currentFolderId) return;
      if (folderAtStart === null) await renderFolders(allImages);
      if (viewVersion !== storageViewLoadVersion || folderAtStart !== currentFolderId) return;
      await loadImagesFromDB(allImages, viewVersion);
      if (viewVersion !== storageViewLoadVersion || folderAtStart !== currentFolderId) return;
      updateSelectionToolbar();
      updateShuffleBtn();
    }

    /* ========================================================== */
    /* SELECT MODE / BATCH ENGINE (TASK 1)                         */
    /* SAFETY: isSelectModeActive + selectedItemKeys are declared  */
    /* at the very TOP of this script block, before any render     */
    /* function can possibly execute (Bug "A" safeguard).          */
    /* ========================================================== */

    function updateSelectionToolbar() {
      const selBtn = document.getElementById('selectModeBtn');
      const selLabel = document.getElementById('selectModeBtnLabel');
      const delBtn = document.getElementById('batchDeleteBtn');
      const countEl = document.getElementById('batchDeleteCount');

      if (countEl) countEl.textContent = String(selectedItemKeys.size);
      if (delBtn) delBtn.classList.toggle('hidden', !isSelectModeActive);
      const groupBtn = document.getElementById('batchGroupBtn');
      if (groupBtn) groupBtn.classList.toggle('hidden', !isSelectModeActive);
      if (selLabel) selLabel.textContent = isSelectModeActive ? 'Exit Select' : 'Select';
      if (selBtn) {
        selBtn.classList.toggle('bg-violet-500/25', isSelectModeActive);
        selBtn.classList.toggle('border-violet-400/60', isSelectModeActive);
        selBtn.classList.toggle('text-violet-200', isSelectModeActive);
        selBtn.classList.toggle('bg-slate-900/80', !isSelectModeActive);
        selBtn.classList.toggle('border-white/10', !isSelectModeActive);
        selBtn.classList.toggle('text-slate-300', !isSelectModeActive);
      }
    }

    /* GROUP: pull every selected card together. The group takes the spot of
       the first (topmost) selected card of its kind; the rest follow right
       behind it, in their current on-screen order. Links, images and videos
       each group within their own section. Selection stays so it's visible. */
    function groupIdsAtFirst(orderIds, selectedVisibleIds) {
      if (selectedVisibleIds.length < 2) return null;
      const sel = new Set(selectedVisibleIds);
      const out = [];
      for (const id of orderIds) {
        if (!sel.has(id)) out.push(id);
        else if (id === selectedVisibleIds[0]) out.push(...selectedVisibleIds);
      }
      return out;
    }

    async function groupSelectedItems() {
      const isSel = (type, id) => selectedItemKeys.has(type + ':' + id);
      let grouped = 0;

      // Links (array order = card order)
      const links = getStorageLinks();
      const prevLinks = [...links];
      const linkView = [...document.querySelectorAll('#storageLinksGrid [id^="linkCard_"]')].map(c => c.id.slice('linkCard_'.length));
      const selLinks = linkView.filter(id => isSel('link', id));
      const newLinkIds = groupIdsAtFirst(links.map(l => l.id), selLinks);
      if (newLinkIds) {
        const byId = new Map(links.map(l => [l.id, l]));
        saveStorageLinks(newLinkIds.map(id => byId.get(id)));
        grouped += selLinks.length;
      }

      // Images and videos share one custom order; freeze the visible order first (like a drag does)
      const prevOrder = [...getCustomImageOrder()];
      const prevSort = currentImageSort;
      const viewIds = visibleStorageMediaIds();
      let order = viewIds.concat(prevOrder.filter(id => !viewIds.includes(id)));
      let mediaChanged = false;
      for (const cid of ['imagesGalleryContainer', 'storageVideosContainer']) {
        const selMedia = storageMediaCardIds(cid).filter(id => isSel('image', id));
        const next = groupIdsAtFirst(order, selMedia);
        if (next) { order = next; mediaChanged = true; grouped += selMedia.length; }
      }
      if (mediaChanged) {
        saveCustomImageOrder(order);
        currentImageSort = 'custom';
        try { localStorage.setItem(STORAGE_SORT_KEY, 'custom'); } catch (e) {}
        const ss = document.getElementById('storageSortSelect');
        if (ss) ss.value = 'custom';
      }

      if (!grouped) { showToast('Select at least 2 links, images or videos to group'); return; }
      await loadStorageView();
      pushUndo({
        type: 'GROUP_SELECTED',
        description: 'Grouped ' + grouped + ' selected items',
        undo: async () => {
          if (newLinkIds) saveStorageLinks(prevLinks);
          if (mediaChanged) {
            saveCustomImageOrder(prevOrder);
            currentImageSort = prevSort;
            try { localStorage.setItem(STORAGE_SORT_KEY, prevSort); } catch (e) {}
            const ss = document.getElementById('storageSortSelect');
            if (ss) ss.value = prevSort;
          }
          await loadStorageView();
        }
      });
      showToast('Grouped ' + grouped + ' items (Ctrl+Z to Undo)');
    }

    function toggleSelectMode() {
      if (isSelectModeActive) exitSelectMode();
      else enterSelectMode();
    }

    function enterSelectMode() {
      isSelectModeActive = true;
      selectedItemKeys.clear();
      updateSelectionToolbar();
      loadStorageView();
      showToast('Select Mode ON — click items to select');
    }

    function exitSelectMode() {
      isSelectModeActive = false;
      selectedItemKeys.clear();
      updateSelectionToolbar();
      loadStorageView();
    }

    // Referenced by handleStorageLinkClick(): drops the current selection without leaving Select Mode
    function clearSelection() {
      selectedItemKeys.clear();
      refreshAllSelectionVisuals();
      updateSelectionToolbar();
    }

    function selectionCardPrefix(type) {
      if (type === 'image') return 'imgCard_';
      if (type === 'link') return 'linkCard_';
      return 'folderCard_';
    }

    /* ========================================================== */
    /* INDEPENDENCE MODEL HELPERS (Rule [6])                       */
    /* Folder items are independent COPIES of Root items. Deleting */
    /* one never touches the other.                                */
    /* ========================================================== */

    function folderListOf(item) {
      if (!item) return [];
      if (Array.isArray(item.folderIds)) return item.folderIds;
      return item.folderId ? [item.folderId] : [];
    }

    function newImageId() {
      return 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    }

    function newLinkId() {
      return 'stglink_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    }

    // Creates an independent copy of an image inside the target folder.
    // Returns the new record id, or null if an equivalent copy already lives there.
    async function copyImageIntoFolder(srcImg, targetFolderId) {
      if (!srcImg || !targetFolderId) return null;
      const existing = await getAllImagesDB();
      const alreadyThere = existing.some(o =>
        o.id !== srcImg.id &&
        folderListOf(o).includes(targetFolderId) &&
        o.name === srcImg.name &&
        o.dataUrl === srcImg.dataUrl
      );
      if (alreadyThere) return null;

      const copyId = newImageId();
      await saveImageDB({
        id: copyId,
        name: srcImg.name,
        dataUrl: srcImg.dataUrl,
        timestamp: Date.now(),
        folderId: targetFolderId,
        folderIds: [targetFolderId]
      });
      const order = getCustomImageOrder();
      order.unshift(copyId);
      saveCustomImageOrder(order);
      return copyId;
    }

    // Creates an independent copy of a link inside the target folder.
    function copyLinkIntoFolder(srcLink, targetFolderId) {
      if (!srcLink || !targetFolderId) return null;
      const links = getStorageLinks();
      const alreadyThere = links.some(o =>
        o.id !== srcLink.id &&
        folderListOf(o).includes(targetFolderId) &&
        o.url === srcLink.url &&
        (o.title || '') === (srcLink.title || '')
      );
      if (alreadyThere) return null;

      const copyId = newLinkId();
      links.unshift({
        ...srcLink,
        id: copyId,
        timestamp: Date.now(),
        folderId: targetFolderId,
        folderIds: [targetFolderId]
      });
      saveStorageLinks(links);
      return copyId;
    }

    // Highlights/un-highlights ONE card in place (no re-render → keeps scroll position, fast on huge galleries)
    function applyCardSelectionVisual(card, type, id) {
      if (!card) return;
      const selected = selectedItemKeys.has(type + ':' + id);
      const badge = card.querySelector('.selection-check-badge');
      if (badge) badge.classList.toggle('hidden', !selected);

      let selClasses;
      if (type === 'link') {
        selClasses = ['ring-2', 'ring-violet-400', 'border-violet-400', 'scale-[0.97]', 'shadow-lg', 'shadow-violet-500/20'];
      } else if (type === 'folder') {
        selClasses = ['ring-2', 'ring-sky-400', 'border-sky-400', 'shadow-lg', 'shadow-sky-500/20'];
      } else {
        selClasses = ['ring-2', 'ring-sky-400', 'border-sky-400', 'scale-[0.97]', 'shadow-lg', 'shadow-sky-500/20'];
      }
      const baseClasses = type === 'link'
        ? ['border-white/10', 'hover:border-violet-500/50']
        : ['border-white/10', type === 'folder' ? 'hover:border-sky-500/40' : 'hover:border-sky-500/50'];

      const allSel = ['ring-2', 'ring-violet-400', 'border-violet-400', 'shadow-violet-500/20', 'ring-sky-400', 'border-sky-400', 'shadow-sky-500/20', 'scale-[0.97]', 'shadow-lg'];
      const allBase = ['border-white/10', 'hover:border-violet-500/50', 'hover:border-sky-500/50', 'hover:border-sky-500/40'];
      card.classList.remove(...allSel, ...allBase);
      card.classList.add(...(selected ? selClasses : baseClasses));
    }

    function refreshAllSelectionVisuals() {
      document.querySelectorAll('[id^="imgCard_"], [id^="linkCard_"], [id^="folderCard_"]').forEach(card => {
        if (card.id.startsWith('imgCard_')) applyCardSelectionVisual(card, 'image', card.id.slice('imgCard_'.length));
        else if (card.id.startsWith('linkCard_')) applyCardSelectionVisual(card, 'link', card.id.slice('linkCard_'.length));
        else if (card.id.startsWith('folderCard_')) applyCardSelectionVisual(card, 'folder', card.id.slice('folderCard_'.length));
      });
    }

    // Called from card templates: plain click toggles selection — NO CTRL KEY REQUIRED
    function toggleItemSelection(type, id) {
      const key = type + ':' + id;
      if (selectedItemKeys.has(key)) selectedItemKeys.delete(key);
      else selectedItemKeys.add(key);
      applyCardSelectionVisual(document.getElementById(selectionCardPrefix(type) + id), type, id);
      updateSelectionToolbar();
      // Deselecting the last item leaves select mode automatically
      if (isSelectModeActive && selectedItemKeys.size === 0) exitSelectMode();
    }

    function storageMediaContainerIdForCard(card) {
      return card && card.dataset && card.dataset.mediaKind === 'video'
        ? 'storageVideosContainer'
        : 'imagesGalleryContainer';
    }

    function storageMediaCardIds(containerId) {
      const container = document.getElementById(containerId);
      return container
        ? [...container.querySelectorAll('[id^="imgCard_"]')].map(card => card.id.slice('imgCard_'.length))
        : [];
    }

    function visibleStorageMediaIds() {
      return storageMediaCardIds('imagesGalleryContainer').concat(storageMediaCardIds('storageVideosContainer'));
    }

    // The anchor for range selection = the FIRST image or video selected in the current session.
    // selectedItemKeys is a Set, so insertion order gives us exactly that for free.
    function getSelectionAnchorImageId() {
      for (const k of selectedItemKeys) {
        if (k.startsWith('image:')) return k.slice('image:'.length);
      }
      return null;
    }

    // Ctrl+Shift+Click (or Shift+Click while in Select Mode):
    // selects cards of the same media kind between the anchor (first selected)
    // and the clicked one, using that section's current visible order.
    function selectImageRange(targetImgId) {
      const targetCard = document.getElementById('imgCard_' + targetImgId);
      const ids = storageMediaCardIds(storageMediaContainerIdForCard(targetCard));
      const targetIdx = ids.indexOf(targetImgId);
      if (targetIdx === -1) return;

      const anchorId = getSelectionAnchorImageId();
      let anchorIdx = anchorId ? ids.indexOf(anchorId) : -1;

      if (anchorIdx === -1) {
        // No usable anchor yet → the clicked image becomes the anchor and gets selected
        if (!selectedItemKeys.has('image:' + targetImgId)) {
          toggleItemSelection('image', targetImgId);
        }
        return;
      }

      const lo = Math.min(anchorIdx, targetIdx);
      const hi = Math.max(anchorIdx, targetIdx);
      for (let i = lo; i <= hi; i++) {
        const key = 'image:' + ids[i];
        if (!selectedItemKeys.has(key)) {
          selectedItemKeys.add(key);
          applyCardSelectionVisual(document.getElementById('imgCard_' + ids[i]), 'image', ids[i]);
        }
      }
      updateSelectionToolbar();
    }

    // Image card entry point (referenced by loadImagesFromDB template)
    function handleImageClick(imgId, e) {
      const isCtrl = !!(e && (e.ctrlKey || e.metaKey));
      const isShift = !!(e && e.shiftKey);

      // Ctrl/Cmd+Shift+Click → range select (enters Select Mode automatically)
      if (isCtrl && isShift) {
        e.preventDefault();
        if (!isSelectModeActive) {
          isSelectModeActive = true;
          updateSelectionToolbar();
        }
        selectImageRange(imgId);
        return;
      }

      // Ctrl/Cmd+Click is a shortcut: toggles selection even outside Select Mode
      if (isCtrl) {
        e.preventDefault();
        if (!isSelectModeActive) {
          isSelectModeActive = true;
          updateSelectionToolbar();
        }
        toggleItemSelection('image', imgId);
        return;
      }

      // Select Mode ON: Shift+Click extends a range, plain click toggles — NO ctrl key required
      if (isSelectModeActive) {
        if (isShift) {
          e.preventDefault();
          selectImageRange(imgId);
        } else {
          toggleItemSelection('image', imgId);
        }
        return;
      }

      // Normal mode: open the lightbox
      openLightbox(imgId);
    }

    // Folder card entry point (referenced by renderFolders template)
    function handleFolderCardClick(folderId) {
      if (!isSelectModeActive) {
        navigateToFolder(folderId);
        return;
      }
      // While items are selected, clicking a folder files ALL of them into it and exits Select Mode
      const hasMovableItems = [...selectedItemKeys].some(k => k.startsWith('image:') || k.startsWith('link:'));
      if (hasMovableItems) {
        assignSelectedItemsToFolder(folderId);
      } else {
        // Nothing movable selected → the folder itself toggles its own selection (for batch delete)
        toggleItemSelection('folder', folderId);
      }
    }

    async function assignSelectedItemsToFolder(folderId) {
      const folders = getStorageFolders();
      const folder = folders.find(f => f.id === folderId);
      const folderName = folder ? folder.name : 'folder';

      const imageIds = [...selectedItemKeys].filter(k => k.startsWith('image:')).map(k => k.slice('image:'.length));
      const linkIds = [...selectedItemKeys].filter(k => k.startsWith('link:')).map(k => k.slice('link:'.length));
      const total = imageIds.length + linkIds.length;
      if (total === 0) return;

      /* INDEPENDENCE MODEL: filing creates independent COPIES inside the folder.
         The Root originals stay exactly as they are — folder items live their own life. */
      const allImages = await getAllImagesDB();
      const allLinks = getStorageLinks();

      const createdImageIds = [];
      const createdLinkIds = [];
      let skipped = 0;

      for (const id of imageIds) {
        const src = allImages.find(i => i.id === id);
        if (!src) { skipped++; continue; }
        const copyId = await copyImageIntoFolder(src, folderId);
        if (copyId) createdImageIds.push(copyId);
        else skipped++;
      }

      for (const id of linkIds) {
        const src = allLinks.find(l => l.id === id);
        if (!src) { skipped++; continue; }
        const copyId = copyLinkIntoFolder(src, folderId);
        if (copyId) createdLinkIds.push(copyId);
        else skipped++;
      }

      const created = createdImageIds.length + createdLinkIds.length;
      exitSelectMode(); // Clears selection + re-renders

      if (created === 0) {
        showToast(`Already inside "${folderName}"`);
        return;
      }

      pushUndo({
        type: 'BATCH_COPY_TO_FOLDER',
        description: `Filed ${created} item${created > 1 ? 's' : ''} into "${folderName}"`,
        undo: async () => {
          for (const id of createdImageIds) await deleteImageDB(id);
          if (createdImageIds.length > 0) {
            saveCustomImageOrder(getCustomImageOrder().filter(x => !createdImageIds.includes(x)));
          }
          if (createdLinkIds.length > 0) {
            saveStorageLinks(getStorageLinks().filter(l => !createdLinkIds.includes(l.id)));
          }
          await loadStorageView();
        }
      });

      const skippedNote = skipped > 0 ? ` (${skipped} already there)` : '';
      showToast(`Filed ${created} item${created > 1 ? 's' : ''} into "${folderName}"${skippedNote} (Ctrl+Z to Undo)`);
    }

    // Batch delete for everything currently selected (images + links + folders at once)
    async function deleteSelectedItems() {
      if (selectedItemKeys.size === 0) {
        showToast('No items selected');
        return;
      }

      const imageIds = [...selectedItemKeys].filter(k => k.startsWith('image:')).map(k => k.slice('image:'.length));
      const linkIds = [...selectedItemKeys].filter(k => k.startsWith('link:')).map(k => k.slice('link:'.length));
      const folderIds = [...selectedItemKeys].filter(k => k.startsWith('folder:')).map(k => k.slice('folder:'.length));
      const insideFolder = currentFolderId !== null;

      /* ---- Snapshot BEFORE any mutation (one combined undo entry) ---- */
      const allImages = await getAllImagesDB();
      const imageSnapshots = allImages
        .filter(i => imageIds.includes(i.id))
        .map(i => ({ ...i, folderIds: [...(i.folderIds || [])] }));
      const orderSnapshot = getCustomImageOrder();

      const linksSnapshot = getStorageLinks().map(l => ({ ...l, folderIds: [...(l.folderIds || [])] }));
      const foldersSnapshot = getStorageFolders();

      // Items associated with folders being deleted. INDEPENDENCE MODEL: records that live
      // ONLY in the deleted folder(s) die with them (their Root twins are separate records
      // and stay untouched); records with memberships elsewhere just lose the tag.
      const folderAffectedImages = allImages
        .filter(img => folderIds.some(fid => folderListOf(img).includes(fid)))
        .map(img => ({ ...img, folderIds: [...(img.folderIds || [])] }));
      const folderAffectedLinks = linksSnapshot
        .filter(l => folderIds.some(fid => folderListOf(l).includes(fid)))
        .map(l => ({ ...l, folderIds: [...(l.folderIds || [])] }));

      /* ---- Execute ---- */
      // Images: at Root → delete the Root-owned record (folder copies are separate records
      //         and survive — this is exactly the independence the user expects).
      //         Inside a folder → remove from this folder; the folder-owned record dies
      //         with its last membership (its Root twin is untouched).
      if (imageIds.length > 0) {
        if (insideFolder) {
          for (const img of allImages) {
            if (!imageIds.includes(img.id)) continue;
            const remaining = (img.folderIds || []).filter(fid => fid !== currentFolderId);
            const hadLegacyTag = !img.folderIds && img.folderId === currentFolderId;
            if (remaining.length === 0 && ((img.folderIds || []).length > 0 || hadLegacyTag)) {
              await deleteImageDB(img.id);
            } else {
              img.folderIds = remaining;
              if (img.folderId === currentFolderId) img.folderId = remaining[0] || null;
              await saveImageDB(img);
            }
          }
        } else {
          for (const id of imageIds) await deleteImageDB(id);
          saveCustomImageOrder(orderSnapshot.filter(id => !imageIds.includes(id)));
        }
      }

      // Links: same independence semantics as images
      if (linkIds.length > 0) {
        if (insideFolder) {
          const updated = [];
          linksSnapshot.forEach(l => {
            if (!linkIds.includes(l.id)) { updated.push(l); return; }
            const remaining = (l.folderIds || []).filter(fid => fid !== currentFolderId);
            const hadLegacyTag = !l.folderIds && l.folderId === currentFolderId;
            if (remaining.length === 0 && ((l.folderIds || []).length > 0 || hadLegacyTag)) return; // record dies with its last folder
            updated.push({ ...l, folderIds: remaining, folderId: l.folderId === currentFolderId ? (remaining[0] || null) : l.folderId });
          });
          saveStorageLinks(updated);
        } else {
          saveStorageLinks(linksSnapshot.filter(l => !linkIds.includes(l.id)));
        }
      }

      // Folders: deleting a folder deletes the records that live ONLY in it
      //        (Root twins are independent records and survive)
      if (folderIds.length > 0) {
        const imgsNow = await getAllImagesDB();
        for (const img of imgsNow) {
          if (!folderIds.some(fid => folderListOf(img).includes(fid))) continue;
          const remaining = (img.folderIds || []).filter(fid => !folderIds.includes(fid));
          const hadLegacyTag = !img.folderIds && img.folderId && folderIds.includes(img.folderId);
          if (remaining.length === 0 && ((img.folderIds || []).length > 0 || hadLegacyTag)) {
            await deleteImageDB(img.id);
          } else {
            img.folderIds = remaining;
            if (img.folderId && folderIds.includes(img.folderId)) img.folderId = remaining[0] || null;
            await saveImageDB(img);
          }
        }
        const lnksNow = getStorageLinks();
        const survivingLinks = [];
        let lnksChanged = false;
        lnksNow.forEach(l => {
          if (!folderIds.some(fid => folderListOf(l).includes(fid))) { survivingLinks.push(l); return; }
          const remaining = (l.folderIds || []).filter(fid => !folderIds.includes(fid));
          const hadLegacyTag = !l.folderIds && l.folderId && folderIds.includes(l.folderId);
          lnksChanged = true;
          if (remaining.length === 0 && ((l.folderIds || []).length > 0 || hadLegacyTag)) return; // dies with its last folder
          l.folderIds = remaining;
          if (l.folderId && folderIds.includes(l.folderId)) l.folderId = remaining[0] || null;
          survivingLinks.push(l);
        });
        if (lnksChanged) saveStorageLinks(survivingLinks);
        saveStorageFolders(foldersSnapshot.filter(f => !folderIds.includes(f.id)));
        if (folderIds.includes(currentFolderId)) currentFolderId = null;
      }

      const totalItems = imageIds.length + linkIds.length + folderIds.length;
      const verb = insideFolder ? 'Removed' : 'Deleted';
      const singleName = imageSnapshots[0]?.name
        || linksSnapshot.find(l => linkIds.includes(l.id))?.title
        || foldersSnapshot.find(f => folderIds.includes(f.id))?.name
        || 'item';
      const summary = totalItems === 1 ? `${verb} "${singleName}"` : `${verb} ${totalItems} items`;

      exitSelectMode(); // Clears selection + re-renders

      const action = pushUndo({
        type: 'BATCH_DELETE',
        description: summary,
        undo: async () => {
          // Restore selected images (re-inserts deleted records, overwrites unlinked ones)
          if (insideFolder) {
            for (const snap of imageSnapshots) await saveImageDB(snap);
          } else {
            for (const rec of imageSnapshots) await saveImageDB(rec);
            if (imageSnapshots.length > 0) saveCustomImageOrder(orderSnapshot);
          }

          // Restore selected links (re-inserts removed records, overwrites unlinked ones)
          if (linkIds.length > 0) {
            const cur = getStorageLinks();
            linksSnapshot.forEach((snap, origIdx) => {
              if (!linkIds.includes(snap.id)) return;
              const t = cur.find(l => l.id === snap.id);
              if (t) {
                t.folderId = snap.folderId;
                t.folderIds = [...snap.folderIds];
              } else {
                cur.splice(Math.max(0, Math.min(origIdx, cur.length)), 0, snap);
              }
            });
            saveStorageLinks(cur);
          }

          // Restore deleted folders + every record that died with them
          if (folderIds.length > 0) {
            saveStorageFolders(foldersSnapshot);
            for (const snap of folderAffectedImages) await saveImageDB(snap);
            const lnks = getStorageLinks();
            folderAffectedLinks.forEach(snap => {
              const t = lnks.find(l => l.id === snap.id);
              if (t) {
                t.folderId = snap.folderId;
                t.folderIds = [...snap.folderIds];
              } else {
                const origIdx = linksSnapshot.findIndex(x => x.id === snap.id);
                lnks.splice(Math.max(0, Math.min(origIdx === -1 ? lnks.length : origIdx, lnks.length)), 0, snap);
              }
            });
            saveStorageLinks(lnks);
          }

          await loadStorageView();
        }
      });

      // TASK 2: floating 60-second undo toast for the whole batch
      showUndoToast(summary, action);
    }

    /* ========================================================== */
    /* FLOATING 60-SECOND DELETE UNDO TOAST (TASK 2)               */
    /* - Visible for up to 60 seconds (with countdown bar)         */
    /* - Dismisses IMMEDIATELY on ANY click or keystroke anywhere  */
    /* - "Undo" restores the deleted item(s) and re-renders        */
    /* ========================================================== */

    function showUndoToast(message, action) {
      dismissUndoToast(); // Clear any previous toast state first

      const toast = document.getElementById('undoToast');
      const msgEl = document.getElementById('undoToastMsg');
      const bar = document.getElementById('undoToastBar');
      if (!toast || !msgEl) return;

      msgEl.textContent = message;
      toast.classList.remove('hidden');

      // Countdown bar animates 100% → 0 across the 60s lifetime
      if (bar) {
        bar.style.transition = 'none';
        bar.style.width = '100%';
        void bar.offsetWidth; // Force reflow so the transition restarts cleanly
        bar.style.transition = 'width 60s linear';
        bar.style.width = '0%';
      }

      const timer = setTimeout(() => dismissUndoToast(), 60000);

      // ANY click or user keystroke anywhere on the page dismisses the toast instantly.
      // Exception: pressing the Undo button itself — that performs the restore instead.
      const onUserAction = (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('#undoToastBtn')) return;
        dismissUndoToast();
      };

      undoToastState = { timer, onUserAction, action: action || null };
      document.addEventListener('pointerdown', onUserAction, true);
      document.addEventListener('keydown', onUserAction, true);
    }

    function dismissUndoToast() {
      if (undoToastState) {
        clearTimeout(undoToastState.timer);
        document.removeEventListener('pointerdown', undoToastState.onUserAction, true);
        document.removeEventListener('keydown', undoToastState.onUserAction, true);
        undoToastState = null;
      }
      const toast = document.getElementById('undoToast');
      if (toast) toast.classList.add('hidden');
      const bar = document.getElementById('undoToastBar');
      if (bar) {
        bar.style.transition = 'none';
        bar.style.width = '100%';
      }
    }

    function handleUndoToastClick(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      const state = undoToastState;
      dismissUndoToast();
      if (state && state.action && typeof state.action.undo === 'function') {
        // Remove this exact entry from the global stack so Ctrl+Z does not undo it twice
        const idx = undoStack.indexOf(state.action);
        if (idx !== -1) undoStack.splice(idx, 1);
        Promise.resolve(state.action.undo())
          .then(() => showToast('Restored'))
          .catch((err) => {
            console.error('Undo toast restore failed:', err);
            showToast('Could not undo delete');
          });
      }
    }

    /* ========================================================== */
    /* THEATER MODE — IN-APP VIEWER, SCOPED TO STORAGE ONLY (TASK 3) */
    /* Only links/videos INSIDE Storage may play in-app. Category  */
    /* links (Movies/Sports/Anime/Games/Downloads) are untouched   */
    /* and keep launching externally via window.open(url,'_blank').*/
    /* ========================================================== */

    /* Builds one media element via DOM API (src set as a property, never
       interpolated into HTML) so odd URLs can't break the markup. */
    function buildTheaterMediaEl(kind, src, options) {
      const prefetchOnly = !!(options && options.prefetchOnly);
      if (kind === 'youtube') {
        const iframe = document.createElement('iframe');
        const ytId = encodeURIComponent(src);
        // YouTube refuses to play without a referrer (error 153): embeds opt back in to sending the origin
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        // Always muted + autoplaying + looping (YouTube's loop requires playlist=<same id>)
        iframe.src = 'https://www.youtube.com/embed/' + ytId + '?autoplay=1&mute=1&loop=1&playlist=' + ytId + '&rel=0';
        iframe.className = 'absolute inset-0 w-full h-full';
        iframe.setAttribute('frameborder', '0');
        iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
        iframe.setAttribute('allowfullscreen', '');
        // Click-under shield: the embed can play but never open tabs or navigate us
        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-forms allow-pointer-lock');
        return iframe;
      }
      if (kind === 'iframe') {
        // Official site embed player (tube B/tube D/tube A/...) — src is a vetted embed URL
        const iframe = document.createElement('iframe');
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';   // overrides the page's no-referrer
        // Best-effort player flags: muted autoplay + loop (players that ignore them are harmless)
        // A framed raw video file plays in the browser's own viewer: no player flags to add
        iframe.src = isDirectVideoUrl(src) ? src : src + (src.indexOf('?') === -1 ? '?' : '&') + 'autoplay=1&mute=1&loop=1';
        iframe.className = 'absolute inset-0 w-full h-full bg-black';
        if (/platform\.twitter\.com\/embed\//i.test(src)) {
          // The tweet widget is a ~550px card: centre it instead of pinning it top-left on a white page
          iframe.className = 'absolute inset-y-0 h-full';
          iframe.style.cssText = 'left:50%;transform:translateX(-50%);background:transparent;color-scheme:dark;';
          iframe.style.setProperty('width', 'min(560px, 100%)', 'important');   // beats theater.css's 100% !important
        }
        iframe.setAttribute('frameborder', '0');
        iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen');
        iframe.setAttribute('allowfullscreen', '');
        // Embeds DO send a referrer (R81): tube B/KVS CDNs enforce Referer
        // checks regionally — with no-referrer their players spin forever in
        // the user's network while plain tabs (real referer) play fine.
        // Click-under shield: embed players may run scripts but can NEVER open tabs/windows
        // or navigate us — the only way out is the ↗ New Tab button in the header.
        // EXCEPTION (R80): tube B + KVS(tube) players hard-fail (spin forever)
        // when window.open/modals are blocked by the sandbox — their ad-gated
        // play flow needs popups. For those two hosts only, relax the shield.
        iframe.setAttribute('sandbox', iframeSandboxFor(src));
        // Stall watchdog (R77): bot-challenge / age-gate iframes spin forever.
        // No onload within embedStallMs → overlay with escapes (retry embed,
        // native stream, diagnostics report, new tab).
        iframe.dataset.embedLoads = '0';
        iframe._t0 = Date.now();
        iframe.addEventListener('load', () => {
          const n = (parseInt(iframe.dataset.embedLoads, 10) || 0) + 1;
          iframe.dataset.embedLoads = String(n);
          if (n === 1) {
            iframe.dataset.embedLoaded = '1';
            diagLog('embed onload OK: ' + String(src).slice(0, 60));
            const st = iframe.parentElement && iframe.parentElement.querySelector('.th-embed-stall');
            if (st) st.remove();
          } else if (n >= 3 && !iframe.dataset.loopFlagged && (Date.now() - iframe._t0) < embedLoopWindowMs) {
            // Bot challenges reload the iframe in a loop: several loads in a few
            // seconds with nothing playable behind them.
            iframe.dataset.loopFlagged = '1';
            diagLog('embed CHALLENGE LOOP (' + n + ' loads): ' + String(src).slice(0, 60));
            showEmbedStallOverlay(iframe.parentElement, src, true);
          }
        });
        setTimeout(() => {
          if (!iframe.isConnected || iframe.dataset.embedLoaded) return;
          diagLog('embed STALL (no onload in ' + embedStallMs + 'ms): ' + String(src).slice(0, 60));
          showEmbedStallOverlay(iframe.parentElement, src);
        }, embedStallMs);
        return iframe;
      }
      if (kind === 'image') {
        const img = document.createElement('img');
        img.src = src; img.alt = ''; img.decoding = 'async';
        img.className = 'absolute inset-0 w-full h-full object-contain bg-black';
        img.referrerPolicy = 'no-referrer';
        return img;
      }
      if (kind === 'post') {
        const base = postSiteBase(Number(src));
        const v = buildTheaterMediaEl('video', base + '.mov.mp4', options);
        v.addEventListener('error', () => { if (v.isConnected) v.replaceWith(buildTheaterMediaEl('image', base + '.pic.jpg')); }, { once: true });
        return v;
      }
      const video = document.createElement('video');
      video.controls = !prefetchOnly;
      // Playback is started explicitly below after the element is mounted.
      // Leaving the native autoplay flag off prevents a late media-ready event
      // from restarting a clip the user has already paused.
      video.autoplay = false;
      video.removeAttribute('autoplay');
      const savedVolume = Number(theaterUserVolume);
      video.volume = Number.isFinite(savedVolume) ? Math.max(0, Math.min(1, savedVolume)) : 1;
      // ZERO-PRESS AUTOPLAY: always mount muted — that is the only form browsers
      // allow to auto-start without a user gesture. The sticky mute state and
      // exact slider volume are restored after playback actually starts.
      video.muted = true;
      video.setAttribute('muted', '');
      // Track expected values so asynchronous `volumechange` events caused by
      // our own initial mute/restore do not overwrite the user's preference.
      video.__asuExpectedVolume = video.volume;
      video.__asuExpectedMuted = video.muted;
      video.loop = folderShuffleActive ? false : true; // shuffle clips must END so the next one can start
      video.playsInline = true;
      video.preload = 'auto';
      video.__asuPrefetching = prefetchOnly;
      video.__asuPrefetchFailed = false;
      video.__asuUserPaused = prefetchOnly;
      video.__asuProgrammaticPause = false;
      video.__asuPlayRequested = false;
      video.__asuPlayPending = false;
      video.__asuPlaybackStarted = false;
      video.__asuAutoplayRejected = false;
      video.__asuRememberAudio = () => {
        const level = Number(video.volume);
        const expectedVolume = Number(video.__asuExpectedVolume);
        if (Number.isFinite(level) && (!Number.isFinite(expectedVolume) || Math.abs(level - expectedVolume) > 0.0001)) {
          theaterUserVolume = Math.max(0, Math.min(1, level));
          video.__asuExpectedVolume = theaterUserVolume;
        }
        if (video.muted !== video.__asuExpectedMuted) {
          theaterUserUnmuted = !video.muted;
          video.__asuExpectedMuted = video.muted;
        }
      };
      video.addEventListener('volumechange', video.__asuRememberAudio);
      video.addEventListener('play', () => { video.__asuPlayRequested = true; video.__asuUserPaused = false; });
      video.addEventListener('playing', () => { video.__asuPlaybackStarted = true; });
      video.addEventListener('pause', () => {
        if (!video.__asuProgrammaticPause && video.__asuPlayRequested) video.__asuUserPaused = true;
      });
      if (folderShuffleActive) video.addEventListener('ended', shuffleAdvance);
      video.addEventListener('webkitbeginfullscreen', handleTheaterFullscreenChange);
      video.addEventListener('webkitendfullscreen', handleTheaterFullscreenChange);
      video.addEventListener('webkitpresentationmodechanged', handleTheaterFullscreenChange);
      video.className = 'absolute inset-0 w-full h-full object-contain bg-black';
      attachTheaterVideoGuard(video);
      // A blocked/expired stream must never leave a frozen poster with no
      // explanation — surface it as the ▶ overlay (with the New Tab hint).
      video.addEventListener('error', () => {
        if (video.__asuPrefetching) { video.__asuPrefetchFailed = true; return; }
        diagLog('video ERROR code=' + (video.error && video.error.code) + ' src=' + String(video.src || src).slice(0, 70));
        if (tryNextXVariant(video)) return;
        // Some hosts (WordPress hotlink rules) refuse requests WITHOUT a referrer, which
        // is what this page sends by default. Retry a direct remote file once with the
        // page's origin as referrer before giving up.
        const rawSrc = String(src || '');
        if (!video.__asuRefRetry && /^https?:/i.test(rawSrc) && !/twimg\.com|fxtwitter|fixupx|vxtwitter/i.test(rawSrc)) {
          video.__asuRefRetry = true;
          // The failed first load rejected the autoplay attempt: start again once data arrives
          video.addEventListener('loadeddata', () => {
            const ov = video.parentElement && video.parentElement.querySelector('.th-play-overlay');
            if (ov) ov.remove();
            video.__asuAutoplayRejected = false; video.__asuPlayPending = false;
            if (!video.__asuUserPaused) tryPlay();
          }, { once: true });
          if (withReferrerForMedia(() => { video.src = rawSrc; video.load(); })) {
            // A retry that never answers must not leave a silent frozen player
            setTimeout(() => {
              if (video.isConnected && video.readyState < 2 && !video.error) {
                theaterFallbackOrOverlay(video, 'This site only lets its own pages play the file — use ↗ New Tab');
              }
            }, 10000);
            return;
          }
        }
        theaterFallbackOrOverlay(video, /^https?:/i.test(String(src || ''))
          ? 'This site only plays its videos on its own pages — use ↗ New Tab, or download the video into Storage'
          : 'Media failed to load (blocked or expired) — use ↗ New Tab');
      });

      // Start only after the new layer is attached. Every retry checks the
      // per-video pause intent, so a late loadeddata/HLS callback cannot undo
      // an intentional pause. Native controls remain the source of truth.
      const tryPlay = () => {
        if (video.__asuUserPaused || video.__asuPlayPending || video.__asuAutoplayRejected) return;
        video.__asuPlayRequested = true;
        try {
          const p = video.play();
          if (p && typeof p.then === 'function') {
            video.__asuPlayPending = true;
            p.then(() => {
              video.__asuPlayPending = false;
              if (video.__asuUserPaused) {
                try { if (!video.paused) video.pause(); } catch (e) {}
                return;
              }
              video.__asuAutoplayRejected = false;
              if (theaterUserUnmuted && video.isConnected && video.muted) {
                try { video.__asuExpectedMuted = false; video.muted = false; video.removeAttribute('muted'); } catch (e) {}
              }
            }, () => {
              video.__asuPlayPending = false;
              if (video.__asuUserPaused) return;
              video.__asuAutoplayRejected = true;
              showTheaterPlayOverlay(video);
            });
          } else if (!video.__asuUserPaused) {
            video.__asuAutoplayRejected = false;
            if (theaterUserUnmuted && video.isConnected && video.muted) {
              try { video.__asuExpectedMuted = false; video.muted = false; video.removeAttribute('muted'); } catch (e) {}
            }
          }
        } catch (e) {
          if (video.__asuUserPaused) return;
          video.__asuAutoplayRejected = true;
          showTheaterPlayOverlay(video);
        }
      };
      const startAfterMount = () => {
        const start = () => { if (video.isConnected && !video.__asuUserPaused) tryPlay(); };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(start);
        else setTimeout(start, 0);
      };
      video.__asuStartAfterMount = startAfterMount;
      video.addEventListener('loadeddata', () => {
        if (video.paused && !video.__asuUserPaused && !video.__asuPlayPending &&
            !video.__asuAutoplayRejected && !video.__asuPlaybackStarted) tryPlay();
      });

      if (kind === 'hls') {
        // HLS (.m3u8): Safari/iOS play it natively; Chrome/Edge/Firefox via
        // hls.js, lazy-loaded from CDN only when an HLS route mounts.
        video.dataset.hlsSrc = src;
        // Native HLS only where hls.js can't run (iOS). Newer Chrome also plays HLS natively,
        // but its built-in player starts low and can't be pinned to the top quality.
        if (video.canPlayType && video.canPlayType('application/vnd.apple.mpegurl') && !window.MediaSource && !window.ManagedMediaSource) {
          video.src = src;
          if (!prefetchOnly) startAfterMount();
        } else {
          ensureHlsJs((ok) => {
            if (!video.isConnected) return;
            if (!ok || !window.Hls) { diagLog('hls.js LOAD FAILED (CDN script blocked?)'); theaterFallbackOrOverlay(video, 'HLS player could not load — use ↗ New Tab'); return; }
            try {
              const hls = new window.Hls({ capLevelToPlayerSize: false, startLevel: -1, maxBufferLength: 40 });
              video._hls = hls;
              hls.loadSource(src);
              hls.attachMedia(video);
              hls.on(window.Hls.Events.MANIFEST_PARSED, (evt, data) => {
                // Always the highest quality the stream offers (no adaptive low-res start)
                const levels = (data && data.levels) || hls.levels || [];
                let top = -1, best = -1;
                levels.forEach((lv, i) => { const score = (lv.height || 0) * 1e7 + (lv.bitrate || 0); if (score > best) { best = score; top = i; } });
                if (top >= 0) { hls.startLevel = top; hls.currentLevel = top; }
                tryPlay();
              });
              hls.on(window.Hls.Events.ERROR, (evt, data) => {
                if (data && data.fatal) {
                  diagLog('hls FATAL type=' + (data && data.type) + ' details=' + (data && data.details) + ' src=' + String(src).slice(0, 60));
                  try { hls.destroy(); } catch (e) {}
                  video._hls = null;
                  theaterFallbackOrOverlay(video, 'Stream error — use ↗ New Tab');
                }
              });
            } catch (e) { theaterFallbackOrOverlay(video, 'HLS player failed — use ↗ New Tab'); }
          });
        }
      } else {
        video.src = src;
        if (!prefetchOnly) startAfterMount();
      }
      return video;
    }

    /* Lazy hls.js loader — CDN script only fetched the first time an HLS
       route mounts; state machine keeps concurrent mounts from double-loading. */
    var hlsJsState = null;   // null | 'loading' | 'ok' | 'fail'
    var hlsJsWaiters = [];
    function ensureHlsJs(cb) {
      // Always answer on a later tick: the caller mounts the video AFTER this returns, so an immediate
      // callback saw a detached element and gave up (every HLS video after the first stayed black).
      if (hlsJsState === 'ok' && window.Hls) { setTimeout(() => cb(true), 0); return; }
      if (hlsJsState === 'fail') return cb(false);
      if (hlsJsState === 'loading') { hlsJsWaiters.push(cb); return; }
      hlsJsState = 'loading';
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js';
      const finish = (okState) => {
        hlsJsState = okState;
        const ws = hlsJsWaiters.slice(); hlsJsWaiters = [];
        ws.forEach(w => { try { w(okState === 'ok'); } catch (e) {} });
        try { cb(okState === 'ok'); } catch (e) {}
      };
      s.onload = () => finish(typeof window.Hls === 'function' ? 'ok' : 'fail');
      s.onerror = () => finish('fail');
      document.head.appendChild(s);
    }

    // Native stream died inside the player (geo-blocked CDN, expired token,
    // HLS failure): heal the session by remounting the site's own embed ONCE;
    // only when no embed exists, show the ▶ overlay. No more silent freezes.
    function theaterEmbedFallback() {
      if (!theaterState || theaterState.triedEmbedFallback) return null;
      theaterState.triedEmbedFallback = true;
      const ou = theaterState.originalUrl || '';
      let emb = extractSiteEmbedInfo(ou);
      if (!(emb && /^https?:/i.test(emb.src || ''))) {
        emb = null;
        try {
          const l = getStorageLinks().find(x => x.url === ou);
          if (l && l.siteEmbedUrl && /^https?:/i.test(l.siteEmbedUrl)) emb = { src: l.siteEmbedUrl, label: 'Video' };
        } catch (e) {}
      }
      // X/Twitter: the official tweet embed plays even when the raw twimg stream is refused
      if (!emb) { const xi = extractXPostInfo(ou); if (xi) emb = { src: 'https://platform.twitter.com/embed/Tweet.html?dnt=true&theme=dark&id=' + xi.statusId, label: 'X' }; }
      return emb;
    }
    function tryNextXVariant(video) {
      const ou = theaterState && theaterState.originalUrl;
      if (!ou || !extractXPostInfo(ou)) return false;
      const link = getStorageLinks().find(l => l.url === ou);
      if (!link) return false;
      video.__asuTriedSrc = video.__asuTriedSrc || new Set([String(video.currentSrc || video.src)]);
      const resume = () => {
        video.addEventListener('loadeddata', () => {
          const ov = video.parentElement && video.parentElement.querySelector('.th-play-overlay');
          if (ov) ov.remove();
          video.__asuAutoplayRejected = false; video.__asuPlayPending = false;
          if (!video.__asuUserPaused) { try { video.play().catch(() => {}); } catch (e) {} }
        }, { once: true });
      };
      const next = (link.xVariants || []).find(u => !video.__asuTriedSrc.has(u));
      if (next) {
        video.__asuTriedSrc.add(next); resume();
        video.src = next; video.load();
        return true;
      }
      if (!video.__asuXRefreshed) {                    // old record or stale URLs: ask the API again
        video.__asuXRefreshed = true;
        const copy = Object.assign({}, link);
        resolveXPostMedia(copy).then(() => {
          if (!video.isConnected) return;
          const fresh = [copy.directVideoUrl].concat(copy.xVariants || []).find(u => u && !video.__asuTriedSrc.has(u));
          if (fresh) { video.__asuTriedSrc.add(fresh); resume(); video.src = fresh; video.load(); }
          else theaterFallbackOrOverlay(video, 'X refused this video — use ↗ New Tab');
        });
        return true;
      }
      return false;
    }
    /* Run `start` (which must create a media request) while the page sends its
       origin as referrer, then return to the default no-referrer. */
    function withReferrerForMedia(start) {
      const meta = document.querySelector('meta[name="referrer"]');
      if (!meta) return false;
      const prev = meta.getAttribute('content');
      meta.setAttribute('content', 'strict-origin-when-cross-origin');
      try { start(); } catch (e) { meta.setAttribute('content', prev); return false; }
      setTimeout(() => meta.setAttribute('content', prev), 1500);   // request is issued well within this
      return true;
    }
    function theaterFallbackOrOverlay(video, overlayMsg) {
      const emb = theaterEmbedFallback();
      diagLog(emb ? 'self-heal → embed ' + String(emb.src).slice(0, 60) : 'self-heal: NO embed available for ' + String(theaterState && theaterState.originalUrl).slice(0, 60));
      if (emb && theaterState) {
        const keepCtx = theaterListCtx, keepList = currentTheaterList.slice(), keepIdx = theaterIndex;
        const originalUrl = theaterState.originalUrl;
        const storageItemKey = theaterState.storageItemKey || null;
        const titleEl = document.getElementById('theaterTitle');
        mountTheaterPlayer('iframe', emb.src, (titleEl && titleEl.textContent) || 'Video', originalUrl, storageItemKey);
        theaterListCtx = keepCtx; currentTheaterList = keepList; theaterIndex = keepIdx;
        updateTheaterNavUI();
        showToast('Native stream blocked — switched to the site embed');
      } else if (video) {
        showTheaterPlayOverlay(video, overlayMsg);
      }
    }
    function showTheaterPlayOverlay(video, msg) {
      if (!video || !video.isConnected) return;
      const layer = video.parentElement;
      if (!layer) return;
      const existing = layer.querySelector('.th-play-overlay');
      if (existing) {
        if (!msg || existing.dataset.msg) return;
        existing.remove();                 // a plain ▶ (autoplay refused) gives way to an explanation
      }
      const ov = document.createElement('div');
      ov.className = 'th-play-overlay';
      if (msg) ov.dataset.msg = '1';
      ov.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;cursor:pointer;background:rgba(0,0,0,.35);z-index:5;';
      ov.innerHTML = '<div style="width:84px;height:84px;border-radius:9999px;background:rgba(15,23,42,.85);border:2px solid rgba(255,255,255,.65);display:flex;align-items:center;justify-content:center;box-shadow:0 10px 40px rgba(0,0,0,.6);"><svg width="34" height="34" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg></div>' +
        (msg ? '<div style="font:600 12px ui-monospace,monospace;color:#fca5a5;background:rgba(15,23,42,.85);padding:6px 12px;border-radius:10px;border:1px solid rgba(248,113,113,.35);max-width:80%;text-align:center;">' + msg + '</div>' : '');
      ov.addEventListener('click', (e) => {
        e.stopPropagation();
        video.__asuUserPaused = false;
        video.__asuAutoplayRejected = false;
        video.__asuPlayRequested = true;
        if (video.error || video.readyState === 0) {
          // Failed load: fetch it again (e.g. after passing the site's check in a New Tab)
          const again = video.getAttribute('src') || video.src;
          video.addEventListener('loadeddata', () => { try { video.play().catch(() => {}); } catch (err) {} }, { once: true });
          try { video.src = again; video.load(); } catch (err) {}
          try { ov.remove(); } catch (err) {}
          return;
        }
        try {
          const p = video.play();
          if (p && p.catch) p.catch(() => { video.__asuAutoplayRejected = true; showTheaterPlayOverlay(video, msg); });
        } catch (err) { video.__asuAutoplayRejected = true; }
        try { ov.remove(); } catch (e) {}
      });
      video.addEventListener('play', () => { try { ov.remove(); } catch (e) {} }, { once: true });
      layer.appendChild(ov);
    }

    function updateTheaterShuffleControls() {
      const nextBtn = document.getElementById('theaterShuffleNextBtn');
      const prevBtn = document.getElementById('theaterShufflePrevBtn');
      const modal = document.getElementById('theaterModal');
      const visible = folderShuffleActive && !!modal && !modal.classList.contains('hidden');
      if (nextBtn) {
        nextBtn.style.display = visible ? 'inline-flex' : 'none';
        nextBtn.disabled = !visible || folderShufflePtr < 0 || folderShufflePtr >= folderShuffleQueue.length - 1;
      }
      if (prevBtn) {
        prevBtn.style.display = visible ? 'inline-flex' : 'none';
        prevBtn.disabled = !visible || folderShufflePtr <= 0;
      }
    }

    function theaterFullscreenShell() {
      const modal = document.getElementById('theaterModal');
      return modal ? modal.querySelector('.theater-fit') : null;
    }

    function isTheaterFullscreen() {
      const modal = document.getElementById('theaterModal');
      const fs = document.fullscreenElement || document.webkitFullscreenElement || null;
      if (fs && modal && (fs === modal || modal.contains(fs))) return true;
      const video = theaterVideoEl();
      return !!(video && (video.webkitDisplayingFullscreen || video.webkitPresentationMode === 'fullscreen'));
    }

    function updateTheaterFullscreenButton() {
      const btn = document.getElementById('theaterFullscreenBtn');
      if (!btn) return;
      const active = isTheaterFullscreen() || theaterFullscreenWanted;
      const label = btn.querySelector('.theater-control-label');
      if (label) label.textContent = active ? 'Exit Fullscreen' : 'Fullscreen';
      else btn.textContent = active ? '⛶ Exit Fullscreen' : '⛶ Fullscreen';
      btn.setAttribute('aria-label', active ? 'Exit Fullscreen' : 'Fullscreen');
      btn.title = active
        ? 'Exit Theater fullscreen'
        : 'Fullscreen stays on the Theater shell while Shuffle changes videos';
    }

    async function toggleTheaterFullscreen() {
      const shell = theaterFullscreenShell();
      if (!shell) return;
      if (isTheaterFullscreen()) {
        theaterFullscreenWanted = false;
        try {
          if (document.exitFullscreen) { const p = document.exitFullscreen(); if (p && p.catch) await p.catch(() => {}); }
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          else {
            const video = theaterVideoEl();
            if (video && video.webkitExitFullscreen) video.webkitExitFullscreen();
          }
        } catch (e) {}
        updateTheaterFullscreenButton();
        return;
      }
      const request = shell.requestFullscreen || shell.webkitRequestFullscreen;
      if (!request) {
        showToast('Fullscreen is not supported by this browser');
        return;
      }
      theaterFullscreenWanted = true;
      try {
        const p = request.call(shell);
        if (p && p.then) await p;
      } catch (e) {
        theaterFullscreenWanted = false;
        showToast('The browser could not enter fullscreen');
      }
      updateTheaterFullscreenButton();
    }

    function handoffTheaterFullscreenToShell() {
      const shell = theaterFullscreenShell();
      if (!folderShuffleActive || !shell || theaterFullscreenHandoffPending) return;
      const request = shell.requestFullscreen || shell.webkitRequestFullscreen;
      if (!request) return;
      theaterFullscreenHandoffPending = true;
      try {
        const p = request.call(shell);
        Promise.resolve(p).then(() => {
          theaterFullscreenHandoffPending = false;
          theaterFullscreenWanted = true;
          updateTheaterFullscreenButton();
        }, () => {
          theaterFullscreenHandoffPending = false;
          theaterFullscreenWanted = false;
          updateTheaterFullscreenButton();
        });
      } catch (e) {
        theaterFullscreenHandoffPending = false;
        theaterFullscreenWanted = false;
      }
    }

    function handleTheaterFullscreenChange() {
      const modal = document.getElementById('theaterModal');
      const shell = theaterFullscreenShell();
      const fs = document.fullscreenElement || document.webkitFullscreenElement || null;
      const video = theaterVideoEl();
      if (fs && modal && modal.contains(fs)) {
        theaterFullscreenWanted = true;
        // If a native video control entered fullscreen, hand the session to the
        // stable shell while the user gesture is still fresh. Shuffle then only
        // replaces the stage contents, never the fullscreen element.
        if (fs.tagName === 'VIDEO') handoffTheaterFullscreenToShell();
        else if (fs === shell) theaterFullscreenHandoffPending = false;
      } else if (video && (video.webkitDisplayingFullscreen || video.webkitPresentationMode === 'fullscreen')) {
        theaterFullscreenWanted = true;
        handoffTheaterFullscreenToShell();
      } else if (!theaterFullscreenHandoffPending) {
        theaterFullscreenWanted = false;
      }
      updateTheaterFullscreenButton();
    }
    document.addEventListener('fullscreenchange', handleTheaterFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleTheaterFullscreenChange);

    /* Mount media inside the persistent Theater shell. Shuffle uses this
       directly so fullscreen, header controls and the modal never get torn down. */
    function mountTheaterPlayer(kind, src, title, originalUrl, storageItemKey, preloadedMediaEl) {
      const modal = document.getElementById('theaterModal');
      const stage = document.getElementById('theaterStage');
      const titleEl = document.getElementById('theaterTitle');
      if (!modal || !stage) return false;
      theaterPauseStage(stage);
      stage.innerHTML = '';
      theaterState = { kind, src, originalUrl: originalUrl || src, storageItemKey: storageItemKey || null };
      if (titleEl) titleEl.textContent = title || '';
      diagLog('theater open ' + kind + ' → ' + String(src).slice(0, 80));
      modal.classList.remove('hidden'); // show first: autoplay policies are kinder to visible media
      const layer = document.createElement('div');
      layer.className = 'th-layer';
      const mediaEl = preloadedMediaEl || buildTheaterMediaEl(kind, src);
      if (preloadedMediaEl && mediaEl.tagName === 'VIDEO') {
        mediaEl.style.cssText = '';
        mediaEl.controls = true;
        mediaEl.removeAttribute('aria-hidden');
        mediaEl.removeAttribute('tabindex');
        mediaEl.removeAttribute('data-shuffle-prefetch');
        mediaEl.__asuPrefetching = false;
        mediaEl.__asuPrefetchFailed = false;
        mediaEl.__asuUserPaused = false;
        mediaEl.__asuProgrammaticPause = false;
        mediaEl.__asuPlayRequested = false;
        mediaEl.__asuPlayPending = false;
        mediaEl.__asuPlaybackStarted = false;
        mediaEl.__asuAutoplayRejected = false;
        const savedVolume = Number(theaterUserVolume);
        if (Number.isFinite(savedVolume)) {
          mediaEl.__asuExpectedVolume = Math.max(0, Math.min(1, savedVolume));
          try { mediaEl.volume = mediaEl.__asuExpectedVolume; } catch (e) {}
        }
        mediaEl.__asuExpectedMuted = true;
        try { mediaEl.muted = true; mediaEl.setAttribute('muted', ''); } catch (e) {}
      }
      layer.appendChild(mediaEl);
      stage.appendChild(layer);
      if (preloadedMediaEl && typeof mediaEl.__asuStartAfterMount === 'function') mediaEl.__asuStartAfterMount();
      // Embeds can swallow Escape, so provide a narrow click-to-refocus strip.
      if (kind === 'iframe' || kind === 'youtube') {
        const escStrip = document.createElement('div');
        escStrip.id = 'theaterEscStrip';
        escStrip.title = 'Player swallowed your keys? Click here once — then Esc exits Theater';
        escStrip.style.cssText = 'position:absolute;top:0;left:0;right:0;height:18px;z-index:9;';
        stage.appendChild(escStrip);
      }
      updateTheaterShuffleControls();
      updateTheaterFullscreenButton();
      updateTheaterNavUI();
      return true;
    }

    function openTheater(kind, src, title, originalUrl, storageItemKey) {
      const modal = document.getElementById('theaterModal');
      const stage = document.getElementById('theaterStage');
      if (!modal || !stage) {
        // Fail-safe: never trap the user — fall back to a new tab
        window.open(originalUrl || src, '_blank', 'noopener,noreferrer');
        return;
      }
      closeTheater(false); // Stop any previous playback before mounting new media
      pauseHeavyLoops('theater'); // video gets the whole machine: canvas and gif decoding pause
      mountTheaterPlayer(kind, src, title, originalUrl, storageItemKey);
    }

    /* Decides how (and IF) a link record can play inside Theater Mode.
       Single source of truth for both openStoredLinkById routing and the
       theater arrow-navigation list. Returns {kind, src, title} or null. */
    /* ── NATIVE STREAM RESOLVER — tube A + tube B (& all mirrors) ────
       Both sites' embed players ignore every autoplay flag, so Theater could
       never auto-start them. Their watch pages expose signed HLS streams:
       • tube A: flashvars mediaDefinitions → ev-h.its CDN master.m3u8
         (validfrom/validto query, ~2 h life; CORS echoes the caller origin,
         so file:// works).
       • tube B: <link rel="preload" …m3u8> in the watch page → video-nss.
         its CDN.com master (",<end-epoch>/" token, ~3 h life, CORS *). Their
         mp4s are IP-bound to whoever fetched the HTML (data=<ip> component)
         and UNUSABLE through a proxy — HLS only. When the CDN also serves an
         H264 master (same URL, .h264. instead of .av1.) it is preferred for
         universal decoder support.
       The same fetch also yields the og:image poster — that is why the
       generic preview scraper skips these hosts (one page = one Jina hit,
       and the Jina free tier is 20 req/min). Results persist with a
       freshness stamp + exact expiry; stale streams re-resolve in the
       background and fall back to the site embed (never a dead player). */
    // tube A real token life observed ≈46 min (HEAD 410 on recheck) → 50-min
    // fallback when no exact validto is present. KVS re-signs its CDN
    // redirect per request (hash stable) → long TTL is safe.
    var SITE_STREAM_TTL_MS = { tubeA: 50 * 60 * 1000, tubeB: 150 * 60 * 1000, tubeC: 12 * 60 * 60 * 1000 };
    function isTubeAWatchUrl(url) {
      try {
        const u = new URL(url);
        const host = u.hostname.replace(/^www\./i, '').toLowerCase();
        const isPH = onHost(host, TUBE.a1) || host === TUBE.a2 || host === TUBE.a3;
        return isPH && /view_video\.php/i.test(u.pathname) && !!u.searchParams.get('viewkey');
      } catch (e) { return false; }
    }
    function isTubeCWatchUrl(url) {
      try {
        const u = new URL(url);
        const host = u.hostname.replace(/^www\./i, '').toLowerCase();
        return onHost(host, TUBE.c) && /^\/video\//i.test(u.pathname);
      } catch (e) { return false; }
    }
    function siteOf(url) {
      if (isTubeAWatchUrl(url)) return 'tubeA';
      if (isTubeBWatchUrl(url)) return 'tubeB';
      if (isTubeCWatchUrl(url)) return 'tubeC';
      return null;
    }
    function siteStreamStale(item) {
      if (!item) return false;
      const site = siteOf(item.url || '');
      if (!site) return false;
      if (!item.directVideoUrl || !item.directVideoResolvedAt) return true;
      if (item.directVideoExpiresAt && Date.now() > item.directVideoExpiresAt - 10 * 60 * 1000) return true;
      return Date.now() - item.directVideoResolvedAt > SITE_STREAM_TTL_MS[site];
    }
    function extractMediaDefinitions(html) {
      const i = html.indexOf('mediaDefinitions');
      if (i === -1) return null;
      const j = html.indexOf('[', i);
      if (j === -1) return null;
      let depth = 0;
      for (let k = j; k < Math.min(j + 40000, html.length); k++) {
        const c = html[k];
        if (c === '[') depth++;
        else if (c === ']') {
          depth--;
          if (depth === 0) { try { return JSON.parse(html.slice(j, k + 1)); } catch (e) { return null; } }
        }
      }
      return null;
    }
    function extractTubeBStream(html) {
      const m = html.match(/href="(https:\/\/[^"]+?\.m3u8[^"]*)"/i)
        || html.match(new RegExp('"(https://[^"\\\\\\s]*' + TUBE.bcdn.replace('.', '\\.') + '[^"\\\\\\s]*?\\.m3u8[^"\\\\\\s]*)"', 'i'));
      if (!m || !m[1]) return null;
      const u = m[1].replace(/\\\//g, '/');
      if (!/^https?:\/\//i.test(u)) return null;
      let expiresAt = 0;
      const e = u.match(/,(\d{10})(?:[/,])/);
      if (e) {
        expiresAt = parseInt(e[1], 10) * 1000;
        if (expiresAt < Date.now() + 60000) return null; // token already dead
      }
      return { url: u, expiresAt };
    }
    // KVS-engine license transform (the KVS site & friends — ported from
    // yt-dlp generic.py _kvs_get_real_url/_kvs_get_license_token). The flashvars
    // video_url is a TEMPLATE: "function/0/<url>" whose 40-hex get_file path
    // segment must be permuted with a token derived from license_code. The raw
    // URL 404s forever; the transformed URL 302s to a freshly-signed CDN file
    // (re-signed per request → the transformed URL itself never expires).
    function kvsLicenseToken(licenseCode) {
      const code = String(licenseCode || '').replace(/\$/g, '');
      if (!/^\d+$/.test(code) || code.length < 12) return null;
      const vals = code.split('').map(Number);
      const mod0 = code.replace(/0/g, '1');
      const center = Math.floor(mod0.length / 2);
      const front = BigInt(mod0.slice(0, center + 1));
      const back = BigInt(mod0.slice(center));
      const diff = front > back ? front - back : back - front;
      const modlicense = String(4n * diff).slice(0, center + 1);
      const token = [];
      for (let i = 0; i < modlicense.length; i++) {
        const cur = parseInt(modlicense[i], 10);
        for (let o = 0; o < 4; o++) token.push(((vals[i + o] || 0) + cur) % 10);
      }
      return token;
    }
    function kvsRealUrl(videoUrl, licenseCode) {
      if (!/^function\/0\//.test(videoUrl)) return videoUrl;   // not obfuscated
      try {
        const u = new URL(videoUrl.slice('function/0/'.length));
        const token = kvsLicenseToken(licenseCode);
        const parts = u.pathname.split('/');
        const HASH = 32;
        if (!token || token.length < HASH || !parts[3] || parts[3].length < HASH) return null;
        const hash = parts[3].slice(0, HASH);
        const idx = []; for (let i = 0; i < HASH; i++) idx.push(i);
        let acc = 0;
        for (let src = HASH - 1; src >= 0; src--) {
          acc += token[src];
          const dest = (src + acc) % HASH;
          const t = idx[src]; idx[src] = idx[dest]; idx[dest] = t;
        }
        let nh = ''; for (let i = 0; i < HASH; i++) nh += hash[idx[i]];
        parts[3] = nh + parts[3].slice(HASH);
        u.pathname = parts.join('/');
        return u.href;
      } catch (e) { return null; }
    }
    function extractKvsStreams(html) {
      const licM = html.match(/license_code\s*:\s*['"]([^'"]+)['"]/);
      if (!licM) return null;
      const out = [];
      const re = /video_(alt_url\d*|url)\s*:\s*(?:'([^']+)'|"([^"]+)")/g;
      let m;
      while ((m = re.exec(html)) !== null) {
        const raw = m[2] || m[3];
        if (!raw || raw.indexOf('/get_file/') === -1) continue;   // skip tracking beacons
        const real = kvsRealUrl(raw, licM[1]);
        if (!real || !/^https?:/i.test(real)) continue;
        const labelM = html.match(new RegExp('video_' + m[1] + "_text\\s*:\\s*(?:'([^']+)'|\"([^\"]+)\")"));
        out.push({ url: real, label: (labelM && (labelM[1] || labelM[2])) || (raw.match(/_(\d+p)\.mp4/) || [])[1] || '' });
      }
      return out.length ? out : null;
    }
    // Probes a candidate stream with a 1-byte Range GET (some CDNs block HEAD;
    // GET follows redirects exactly like the video element does):
    // true/false = verified alive/dead (403/404/410/451), null = could not
    // verify (CORS/opaque redirect chain/network) → caller may still use it.
    async function streamHeadOk(u) {
      try {
        const r = await fetchWithTimeout(u, 9000, { method: 'GET', headers: { Range: 'bytes=0-0' } });
        if (!r) return null;
        if (r.ok) { try { r.body && r.body.cancel && r.body.cancel(); } catch (e) {} return true; }
        if (r.status === 403 || r.status === 404 || r.status === 410 || r.status === 451) return false;
        return null;
      } catch (e) { return null; }
    }
    var siteResolveQueue = [];
    var siteResolveActive = 0;
    var siteResolveAttempted = new Map();   // id -> { ok: ts } | { fail: ts }
    var siteResolvePromises = new Map();    // id -> { p, res }: lets a click WAIT for its own resolve
    function siteResolveDeferred(id) {
      let d = siteResolvePromises.get(id);
      if (!d) {
        let res; const p = new Promise(r => { res = r; });
        d = { p: p, res: res };
        siteResolvePromises.set(id, d);
      }
      return d;
    }
    function siteLabelFor(id) {
      try {
        const l = getStorageLinks().find(x => x.id === id);
        const s = siteOf((l && l.url) || '');
        return 'Video site';
      } catch (e) { return 'Video site'; }
    }
    // Poster/stream resolves consume the relay budget (≈20 req/min). Queueing
    // every site link at render time (200+ stored links) caused 429 storms and
    // poster-less hubs/walls. Arm a resolve only when the card scrolls into
    // view; clicks keep priority-interactive resolves. No IO → queue at once.
    var sitePosterIO = null;
    function armSitePosterIO(root) {
      try {
        const scope = root || document;
        const els = scope.querySelectorAll ? scope.querySelectorAll('[data-siteprev]:not([data-siteprev-armed])') : [];
        if (!els || !els.length) return;
        const fire = (el) => {
          el.setAttribute('data-siteprev-armed', '1');
          queueSiteResolve(el.getAttribute('data-siteprev-id'), el.getAttribute('data-siteprev-scope') || 'storage', el.getAttribute('data-siteprev-cat') || null);
        };
        if (!window.IntersectionObserver) { els.forEach(fire); return; }
        if (!sitePosterIO) {
          sitePosterIO = new IntersectionObserver((entries) => {
            entries.forEach(en => {
              if (!en.isIntersecting) return;
              sitePosterIO.unobserve(en.target);
              fire(en.target);
            });
          }, { rootMargin: '600px' });
        }
        els.forEach(el => sitePosterIO.observe(el));
      } catch (e) {}
    }
    function queueSiteResolve(id, scope, category, interactive) {
      if (interactive) siteResolveDeferred(id);   // waiter handle ready BEFORE the job runs
      const now = Date.now();
      const prev = siteResolveAttempted.get(id);
      if (prev && !interactive) {
        if (prev.ok && now - prev.ok < 30 * 60 * 1000) return;    // resolved recently
        if (prev.fail && now - prev.fail < 5 * 60 * 1000) return; // failed recently: retry after 5 min
      }
      const qi = siteResolveQueue.findIndex(j => j.id === id);
      if (qi !== -1) {
        if (interactive) { const j = siteResolveQueue.splice(qi, 1)[0]; j.interactive = true; siteResolveQueue.unshift(j); }
        return;
      }
      const job = { id, scope: scope || 'storage', category: category || null, interactive: !!interactive };
      if (interactive) siteResolveQueue.unshift(job);   // clicks jump the render-time queue
      else siteResolveQueue.push(job);
      pumpSiteResolve();
    }
    function pumpSiteResolve() {
      while (siteResolveActive < 1 && siteResolveQueue.length > 0) {
        const job = siteResolveQueue.shift();
        siteResolveActive++;
        const mark = (res) => {
          const ok = !!(res && res.ok);
          diagLog('resolve ' + (ok ? 'OK  ' : 'FAIL ') + job.id + ' [' + job.scope + ']' + (ok ? '' : ' — ' + ((res && res.note) || 'unknown')));
          if (ok) siteResolveAttempted.set(job.id, { ok: Date.now() });
          else siteResolveAttempted.set(job.id, { fail: Date.now() });
          if (!ok) {
            // Stage diagnostics: the note says WHICH step failed (page fetch,
            // extraction, or the stream probe) so field reports are actionable.
            const note = (res && res.note) || 'unknown stage failure';
            console.warn('[site-resolve]', job.id, note);
            if (job.interactive) showToast(siteLabelFor(job.id) + ': ' + note);
          }
          const d = siteResolvePromises.get(job.id);
          if (d) { d.res(); siteResolvePromises.delete(job.id); }
        };
        resolveSiteStream(job)
          .then(res => mark(res))
          .catch(() => mark(null))
          .finally(() => { siteResolveActive--; pumpSiteResolve(); });
      }
    }
    // A relay can return a bot-wall / age-gate / challenge page that still looks
    // like HTML (has <meta>) but carries none of the player data. Detect it and
    // climb a retry ladder instead of persisting "no stream" against the link.
    function isWallPage(site, html) {
      if (!html) return true;
      if (site === 'tubeA') return !extractMediaDefinitions(html) && !extractTubeAPoster(html);
      if (site === 'tubeB') return !extractTubeBStream(html) && !extractMetaContent(html, ['og:image:secure_url', 'og:image'], null);
      if (site === 'tubeC') return !extractKvsStreams(html);
      return false;
    }
    // A real per-video tube B thumbnail lives on its CDN under the video's
    // numeric path (…/031/691/505/…). Older resolves stored the site logo or a
    // censored/blurred placeholder instead — those get replaced once.
    function isRealTubeBThumb(u) { return String(u || '').toLowerCase().includes(TUBE.bcdn + '/') && /\/\d{3}\/\d{3}\/\d{3}\//.test(u || ''); }
    function tubeBNeedsThumb(item) {
      return !!item && siteOf(item.url || '') === 'tubeB' && item.previewFrom !== 'xh-page';
    }
    function tubeBMirrorVariant(url) {
      try {
        const u = new URL(url);
        const cands = TUBE.bmir;
        const pick = cands.find(c => c !== u.hostname.toLowerCase());
        return pick ? 'https://' + pick + u.pathname + u.search : null;
      } catch (e) { return null; }
    }
    async function resolveSiteStream(job) {
      const locate = () => {
        if (job.scope === 'cat') {
          const it = buildCategoryItems(job.category).find(x => x.id === job.id);
          return it && it.url ? it : null;
        }
        const l = getStorageLinks().find(x => x.id === job.id);
        return l && l.url ? l : null;
      };
      const rec0 = locate();
      if (!rec0) return { ok: false, note: 'link not found' };
      const site = siteOf(rec0.url);
      if (!site) return { ok: false, note: 'unsupported url' };
      const url = rec0.url;
      // liveOnly: a Wayback snapshot carries EXPIRED signed tokens — poison for
      // playback (fine for posters, handled below).
      let html = await fetchPageHtmlViaProxy(url, { liveOnly: true });
      if (html && isWallPage(site, html)) {
        // Wall/challenge page: retry once after a backoff (the relay's egress IP
        // rotates), then — for tube B — via a mirror host that shares slugs.
        diagLog('wall/challenge page detected for ' + site + ' — climbing retry ladder');
        await proxySleepMs(wallRetryMs);
        const h2 = await fetchPageHtmlViaProxy(url, { liveOnly: true, noCache: true });
        if (h2 && !isWallPage(site, h2)) html = h2;
        else if (site === 'tubeB') {
          const mu = tubeBMirrorVariant(url);
          if (mu) {
            const h3 = await fetchPageHtmlViaProxy(mu, { liveOnly: true, noCache: true });
            if (h3 && !isWallPage(site, h3)) html = h3;
          }
        }
        if (isWallPage(site, html)) diagLog('retry ladder exhausted — still a wall page for ' + site);
      }
      let stream = null, expiresAt = 0, thumb = null, embedUrl = null;
      let embHtml = null;   // tube A embed-page html (stream + poster source when the watch page is walled)
      let note = html ? null : 'page fetch failed (proxy busy or blocked)';
      if (html && site === 'tubeA') {
        let defs = extractMediaDefinitions(html);
        if (!defs || !defs.length) {
          // The WATCH page was walled, but tube A's EMBED page is built for
          // third-party contexts and carries the same signed mediaDefinitions.
          const vk = (url.match(/[?&]viewkey=([a-z0-9]+)/i) || [])[1] || (url.match(/\/view\/([a-z0-9]+)/i) || [])[1];
          if (vk) {
            embHtml = await fetchPageHtmlViaProxy('https://www.' + TUBE.a1 + '/embed/' + vk, { liveOnly: true, noCache: true });
            defs = extractMediaDefinitions(embHtml || '');
            if (defs && defs.length) diagLog('hub stream recovered from the embed page');
          }
        }
        if (!defs || !defs.length) note = 'no mediaDefinitions in page (age wall?)';
        else {
          const cands = defs
            .filter(d => d && String(d.format || '').toLowerCase() === 'hls' && /\.m3u8(\?|$)/i.test(d.videoUrl || ''))
            .sort((a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));
          if (!cands.length) note = 'no HLS entries in mediaDefinitions';
          else {
            let unverified = null;
            for (const c of cands) {
              const alive = await streamHeadOk(c.videoUrl);
              if (alive === true) { stream = c.videoUrl; break; }
              if (alive === null && !unverified) unverified = c.videoUrl;
            }
            stream = stream || unverified;
            if (!stream) note = 'all HLS streams probe-dead (HTTP 403/410 — CDN may block your network)';
            const vt = stream && stream.match(/[?&]validto=(\d{9,11})/);
            if (vt) expiresAt = parseInt(vt[1], 10) * 1000;
          }
        }
      } else if (html && site === 'tubeB') {
        const x = extractTubeBStream(html);
        if (!x) note = 'no preload m3u8 in page (age wall?)';
        else {
          const h264 = x.url.replace(/\.av1\.mp4\.m3u8/i, '.h264.mp4.m3u8');
          let pick = x.url;
          if (h264 !== x.url && (await streamHeadOk(h264)) === true) pick = h264;   // universal codec wins when served
          if ((await streamHeadOk(pick)) !== false) { stream = pick; expiresAt = x.expiresAt; }
          else note = 'm3u8 probe-dead (HTTP 403/410 — CDN may block your network)';
        }
      } else if (html && site === 'tubeC') {
        const kvs = extractKvsStreams(html);
        if (!kvs) note = 'no KVS streams in page (flashvars missing)';
        else {
          kvs.sort((a, b) => (parseInt(b.label, 10) || 0) - (parseInt(a.label, 10) || 0));
          let unverified = null;
          for (const c of kvs) {
            const alive = await streamHeadOk(c.url);
            if (alive === true) { stream = c.url; break; }
            if (alive === null && !unverified) unverified = c.url;   // the 302 chain is CORS-opaque to fetch — normal for the KVS site
          }
          stream = stream || unverified;
        }
        const em = extractMetaContent(html, ['og:video:secure_url', 'og:video:url', 'og:video'], url);
        if (em && /\/embed\/\d+/.test(em)) embedUrl = em.replace(/\/?$/, '/');   // KVS embed 301s without the trailing slash
      }
      if (html) {
        thumb = extractMetaContent(html, ['og:image:secure_url', 'og:image', 'twitter:image'], url);
        if (!thumb && site === 'tubeA') thumb = extractTubeAPoster(html);
        if (!thumb && site === 'tubeA' && embHtml) thumb = extractTubeAPoster(embHtml);
      }
      if (!stream && !thumb && !embedUrl) {
        // Nothing usable from the live fetch (rate limit / bot wall): a Wayback
        // snapshot can still carry the og:image poster (thumb CDNs don't expire).
        const recW = locate();
        if (recW && !recW.previewImg) {
          const wb = await fetchPageHtmlViaProxy(url);
          thumb = wb && extractMetaContent(wb, ['og:image:secure_url', 'og:image', 'twitter:image'], url);
        }
      }
      const rec = locate();   // re-check: link may have been deleted/edited during the fetch
      if (!rec || rec.url !== url) return { ok: false, note: 'link changed during resolve' };
      const patch = {};
      if (stream && /^https?:/i.test(stream)) {
        patch.directVideoUrl = stream;
        patch.directVideoResolvedAt = Date.now();
        if (expiresAt) patch.directVideoExpiresAt = expiresAt;
      }
      if (embedUrl && /^https?:/i.test(embedUrl) && !rec.siteEmbedUrl) patch.siteEmbedUrl = embedUrl;
      if (thumb && /^https?:/i.test(thumb) && !rec.previewImg) patch.previewImg = thumb;
      if (site === 'tubeB' && isRealTubeBThumb(thumb) && rec.previewFrom !== 'xh-page') {
        patch.previewImg = thumb; patch.previewFrom = 'xh-page';
      }
      if (!Object.keys(patch).length) return { ok: false, note: note || 'nothing usable in page' };
      if (job.scope === 'cat') {
        const ovr = getLinkOverrides();
        ovr[job.id] = Object.assign({}, ovr[job.id], patch);
        saveLinkOverrides(ovr);
      } else {
        const links = getStorageLinks();
        const t = links.find(x => x.id === job.id);
        if (!t) return { ok: false, note: 'link not found' };
        Object.assign(t, patch);
        saveStorageLinks(links);
      }
      if (patch.previewImg) applyResolvedThumb(job.scope, job.category, job.id, patch.previewImg);
      // Live upgrade: Theater currently showing this link via the dead-autoplay
      // embed (or an expired stream) → remount it on the native player.
      if (patch.directVideoUrl && siteOf(url) !== 'tubeC' && theaterState && theaterState.originalUrl === url && theaterState.kind !== 'youtube') {
        const keepCtx = theaterListCtx, keepList = currentTheaterList.slice(), keepIdx = theaterIndex;
        const titleEl = document.getElementById('theaterTitle');
        openTheater(isHlsUrl(stream) ? 'hls' : 'video', stream, (titleEl && titleEl.textContent) || 'Video', url);
        theaterListCtx = keepCtx; currentTheaterList = keepList; theaterIndex = keepIdx;
        updateTheaterNavUI();
        showToast('Stream resolved — now playing natively');
      } else if (patch.directVideoUrl && theaterState) {
        diagLog('live-upgrade skip: theater shows ' + theaterState.kind + ' origMatch=' + (theaterState.originalUrl === url) + ' url=' + url.slice(0, 50));
      } else if (!patch.directVideoUrl && patch.siteEmbedUrl && theaterState && theaterState.originalUrl === url) {
        // Resolver-only site (the KVS site): Theater opened with NO media (the watch
        // slug carries no route) → upgrade to the freshly discovered embed.
        const keepCtx = theaterListCtx, keepList = currentTheaterList.slice(), keepIdx = theaterIndex;
        const titleEl = document.getElementById('theaterTitle');
        openTheater('iframe', patch.siteEmbedUrl, (titleEl && titleEl.textContent) || 'Video', url);
        theaterListCtx = keepCtx; currentTheaterList = keepList; theaterIndex = keepIdx;
        updateTheaterNavUI();
      }
      return { ok: true, note: stream ? '' : (note || 'poster/embed only') };
    }
    function applyResolvedThumb(scope, category, id, thumb) {
      if (!thumb) return;
      if (scope === 'cat') {
        const card = document.getElementById('catCard_' + category + '_' + id);
        const existing = card && card.querySelector('img.cat-auto-prev');
        if (existing) { if (existing.src !== thumb) existing.src = thumb; return; }
        if (card) {
          const im = document.createElement('img');
          im.className = 'cat-auto-prev absolute inset-0 w-full h-full object-cover pointer-events-none';
          im.loading = 'lazy';
          im.referrerPolicy = 'no-referrer';
          im.onerror = function () { this.remove(); };
          im.src = thumb;
          card.prepend(im);
        }
        return;
      }
      const imgEl = document.getElementById('genPreviewImg_' + id);
      if (imgEl) {
        imgEl.src = thumb;
        imgEl.style.display = '';
        const fb = imgEl.nextElementSibling;
        if (fb) fb.classList.add('hidden');
      } else {
        try { renderStorageLinks(); } catch (e) {}   // favicon card → poster card
      }
    }

    function theaterItemRoute(l) {
      if (!l || !l.url) return null;
      const url = l.url;
      const ytId = extractYouTubeVideoId(url);
      if (ytId) return { kind: 'youtube', src: ytId, title: l.title || 'YouTube video' };
      const postId = postSiteId(url);
      if (postId) return { kind: 'post', src: String(postId), title: l.title || 'Post' };
      if (odSite(url)) {
        const od = odFresh(url);
        if (od) return { kind: od.kind, src: od.src, title: l.title || 'Video' };
        setTimeout(() => upgradeTheaterOnDemand(l), 0);   // resolve now (also prefetches neighbours); swaps in when ready
        if (odSite(url) === 'tubeE') return null;            // no frameable fallback
      }
      // the KVS site: the signed CDN chain proved geo-unreliable in the field —
      // the site's own KVS embed is the dependable route there (user-confirmed
      // embed links), so for this site ONLY the embed wins over native.
      if (siteOf(url) === 'tubeC') {
        const kvsEmb = extractSiteEmbedInfo(url) || (l.siteEmbedUrl && /^https?:/i.test(l.siteEmbedUrl) ? { src: l.siteEmbedUrl, label: 'Video' } : null);
        if (kvsEmb) return { kind: 'iframe', src: kvsEmb.src, title: l.title || 'Video' };
      }
      // Resolved direct stream first: native player = mute/loop/controls guaranteed,
      // immune to embed policy changes and embed-player ads. Signed streams EXPIRE
      // (tube A ~2 h, tube B ~3 h) — an expired token must fall through to the site
      // embed while the background resolver fetches a fresh one.
      const routeSite = siteOf(url);
      const streamExpired = !!routeSite && !!l.directVideoUrl && (
        (l.directVideoExpiresAt && Date.now() > l.directVideoExpiresAt - 60000) ||
        (l.directVideoResolvedAt && Date.now() - l.directVideoResolvedAt > SITE_STREAM_TTL_MS[routeSite])
      );
      if (routeSite && !streamExpired) {
        const dvRoute = trustedStoredMediaRoute(l); if (dvRoute) return { kind: dvRoute.kind, src: dvRoute.src, title: l.title || 'Video' };
      }
      // A generic page's og:video/player source is not proof of full content;
      // do not let an unverified teaser override the original page or its embed.
      const siteEmbed = extractSiteEmbedInfo(url);
      if (siteEmbed) return { kind: 'iframe', src: siteEmbed.src, title: l.title || (siteEmbed.label + ' video') };
      // Resolver-discovered embed (the KVS site: watch slugs carry no embed id —
      // it only exists inside the fetched page, persisted as siteEmbedUrl)
      if (l.siteEmbedUrl && /^https?:/i.test(l.siteEmbedUrl)) return { kind: 'iframe', src: l.siteEmbedUrl, title: l.title || 'Video' };
      const xInfo = extractXPostInfo(url);
      if (xInfo) {
        const xRoute = trustedStoredMediaRoute(l); if (xRoute) return { kind: xRoute.kind, src: xRoute.src, title: l.title || 'X video' };
        return null; // X post whose video hasn't resolved yet — not navigable
      }
      const urlRoute = playableMediaUrl(url);
      if (urlRoute) return { kind: urlRoute.kind, src: urlRoute.src, title: l.title || 'Video' };
      return null; // plain web links stay external-only
    }

    function syncTheaterIndex(linkId) {
      theaterIndex = currentTheaterList.indexOf(linkId);
      if (folderShuffleActive) {
        const queueIndex = folderShuffleQueue.indexOf(linkId);
        if (queueIndex !== -1) {
          folderShufflePtr = queueIndex;
          folderShuffleExhausted = false;
        }
      }
      if (theaterState) theaterState.storageItemKey = storageLastSeenKeyForTheaterItemId(linkId);
      updateTheaterNavUI();
      updateTheaterShuffleControls();
    }

    /* ========================================================== */
    /* THEATER ARROW NAV — SWIPE + CTRL-CLICK SPLIT VIEW           */
    /* ========================================================== */

    function updateTheaterNavUI() {
      updateTheaterShuffleControls();
      const modal = document.getElementById('theaterModal');
      const isOpen = !!modal && !modal.classList.contains('hidden');
      const delBtn = document.getElementById('theaterDeleteBtn');
      const currentItemId = theaterIndex >= 0 ? currentTheaterList[theaterIndex] : '';
      const isImportedVideoFile = !theaterListCtx && String(currentItemId || '').startsWith(STORAGE_VIDEO_SHUFFLE_PREFIX);
      const canDeleteCurrent = isImportedVideoFile
        ? currentStorageVideoRecords.some(record => record && record.id === String(currentItemId).slice(STORAGE_VIDEO_SHUFFLE_PREFIX.length))
        : !theaterListCtx && getStorageLinks().some(link => link.id === currentItemId);
      if (delBtn) delBtn.style.display = (isOpen && !theaterSplit && theaterIndex >= 0 && canDeleteCurrent) ? '' : 'none';
      const prevBtn = document.getElementById('theaterPrevBtn');
      const nextBtn = document.getElementById('theaterNextBtn');
      const counter = document.getElementById('theaterCounter');
      const n = currentTheaterList.length;
      const usable = isOpen && theaterIndex >= 0 && n > 1;
      if (!usable) {
        if (prevBtn) prevBtn.classList.add('nav-disabled');
        if (nextBtn) nextBtn.classList.add('nav-disabled');
        if (counter) counter.textContent = '';
        return;
      }
      const a = theaterSplit ? theaterSplit.a : theaterIndex;
      const b = theaterSplit ? theaterSplit.b : theaterIndex;
      if (prevBtn) prevBtn.classList.toggle('nav-disabled', a <= 0);
      if (nextBtn) nextBtn.classList.toggle('nav-disabled', b >= n - 1);
      if (counter) counter.textContent = theaterSplit ? (a + 1) + '–' + (b + 1) + ' / ' + n : (theaterIndex + 1) + ' / ' + n;
    }

    function theaterNav(dir, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (e && e.preventDefault) e.preventDefault();
      theaterStep(dir, !!(e && (e.ctrlKey || e.metaKey)));
    }

    function theaterStep(dir, wantSplit) {
      if (theaterAnimating) return;
      if (folderShuffleActive && !wantSplit) {
        if (dir > 0) shuffleAdvance();
        else shuffleRewind();
        return;
      }
      if (theaterIndex < 0 || currentTheaterList.length < 2) return;
      if (wantSplit) {
        if (theaterSplit) { exitTheaterSplit(); return; } // Ctrl+Click again = back to single
        const a = dir > 0 ? theaterIndex : theaterIndex - 1;
        const b = dir > 0 ? theaterIndex + 1 : theaterIndex;
        if (a < 0 || b > currentTheaterList.length - 1) { showToast('No neighboring link to compare'); return; }
        showTheaterSplit(a, b, dir);
        return;
      }
      if (theaterSplit) {
        const na = theaterSplit.a + dir;
        const nb = theaterSplit.b + dir;
        if (na < 0 || nb > currentTheaterList.length - 1) return;
        showTheaterSplit(na, nb, dir);
        return;
      }
      theaterSwipeTo(theaterIndex + dir, dir);
    }

    function theaterRouteForIndex(i) {
      const id = currentTheaterList[i];
      if (!id) return null;
      if (!theaterListCtx && String(id).startsWith(STORAGE_VIDEO_SHUFFLE_PREFIX)) {
        const videoId = String(id).slice(STORAGE_VIDEO_SHUFFLE_PREFIX.length);
        const rec = currentStorageVideoRecords.find(x => x && x.id === videoId);
        const src = ensureVideoUrl(rec);
        if (!rec || !src) return null;
        return {
          rec,
          route: { kind: 'video', src, title: rec.name || 'Imported video' },
          storageItemKey: STORAGE_VIDEO_SHUFFLE_PREFIX + rec.id
        };
      }
      const rec = (theaterListCtx && theaterListCtx.category)
        ? buildCategoryItems(theaterListCtx.category).find(x => x.id === id)
        : getStorageLinks().find(l => l.id === id);
      if (!rec) return null;
      const route = theaterItemRoute(rec);
      return route ? {
        rec,
        route,
        storageItemKey: theaterListCtx ? null : storageLastSeenKeyForTheaterItemId(id)
      } : null;
    }

    function theaterPauseStage(stage) {
      if (!stage) return;
      stage.querySelectorAll('video').forEach(v => {
        // Capture slider/mute changes even if the browser has not dispatched
        // its queued volumechange event before the user skips the item.
        try { if (typeof v.__asuRememberAudio === 'function') v.__asuRememberAudio(); } catch (e) {}
        // Internal teardown/slide transitions are not user pause commands.
        v.__asuProgrammaticPause = true;
        try { v.pause(); } catch {}
        if (v._hls) { try { v._hls.destroy(); } catch (e) {} v._hls = null; }
        // Stop the outgoing request/decoder immediately. This matters for long
        // network streams and large local Blob videos when Shuffle swaps tracks.
        try { v.removeAttribute('src'); } catch (e) {}
        try { v.srcObject = null; } catch (e) {}
        try { v.load(); } catch (e) {}
      });
    }

    function theaterSwipeTo(newIndex, dir) {
      if (newIndex < 0 || newIndex >= currentTheaterList.length) return;
      const info = theaterRouteForIndex(newIndex);
      if (!info) return;
      theaterAnimating = true;
      const stage = document.getElementById('theaterStage');
      const oldLayer = stage ? stage.firstElementChild : null;
      theaterPauseStage(oldLayer);

      const layer = document.createElement('div');
      layer.className = 'th-layer ' + (dir > 0 ? 'swipe-pose-right' : 'swipe-pose-left');
      layer.appendChild(buildTheaterMediaEl(info.route.kind, info.route.src));
      stage.appendChild(layer);
      if (oldLayer) {
        oldLayer.classList.add('swipe-anim', 'pointer-events-none');
        oldLayer.classList.add(dir > 0 ? 'swipe-out-left' : 'swipe-out-right');
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        layer.classList.add('swipe-anim');
        layer.classList.remove('swipe-pose-right', 'swipe-pose-left');
        layer.classList.add('swipe-center');
      }));

      theaterIndex = newIndex;
      if (folderShuffleActive) {
        const queueIndex = folderShuffleQueue.indexOf(currentTheaterList[newIndex]);
        if (queueIndex !== -1) { folderShufflePtr = queueIndex; folderShuffleExhausted = false; }
      }
      theaterState = { kind: info.route.kind, src: info.route.src, originalUrl: info.rec.url, storageItemKey: info.storageItemKey || null };
      const titleEl = document.getElementById('theaterTitle');
      if (titleEl) titleEl.textContent = info.route.title || '';
      updateTheaterNavUI();

      setTimeout(() => {
        if (oldLayer) oldLayer.remove();
        layer.classList.remove('swipe-anim', 'swipe-center');
        theaterAnimating = false;
      }, 0); // instant swap (no transition)
    }

    function showTheaterSplit(a, b, dir) {
      if (a < 0 || b > currentTheaterList.length - 1 || a >= b) return;
      const infoA = theaterRouteForIndex(a);
      const infoB = theaterRouteForIndex(b);
      if (!infoA || !infoB) return;
      theaterAnimating = true;
      const stage = document.getElementById('theaterStage');
      const old = stage ? stage.firstElementChild : null;
      theaterPauseStage(old);

      const wrap = document.createElement('div');
      wrap.className = 'th-split ' + (dir > 0 ? 'swipe-pose-right' : 'swipe-pose-left');
      const paneA = document.createElement('div');
      paneA.className = 'th-pane';
      const paneB = document.createElement('div');
      paneB.className = 'th-pane';
      paneA.appendChild(buildTheaterMediaEl(infoA.route.kind, infoA.route.src));
      const mediaB = buildTheaterMediaEl(infoB.route.kind, infoB.route.src);
      if (mediaB.tagName === 'VIDEO') mediaB.muted = true; // never double up audio
      paneB.appendChild(mediaB);
      wrap.appendChild(paneA);
      wrap.appendChild(paneB);
      stage.appendChild(wrap);

      if (old) {
        old.classList.add('swipe-anim', 'pointer-events-none');
        old.classList.add(dir > 0 ? 'swipe-out-left' : 'swipe-out-right');
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        wrap.classList.add('swipe-anim');
        wrap.classList.remove('swipe-pose-right', 'swipe-pose-left');
        wrap.classList.add('swipe-center');
      }));

      theaterSplit = { a, b };
      theaterIndex = a; // primary = left pane (New Tab button follows it)
      if (folderShuffleActive) { folderShufflePtr = a; folderShuffleExhausted = false; }
      theaterState = { kind: 'split', src: infoA.route.src, originalUrl: infoA.rec.url, storageItemKey: infoA.storageItemKey || null };
      const titleEl = document.getElementById('theaterTitle');
      if (titleEl) titleEl.textContent = (infoA.route.title || '') + '  ↔  ' + (infoB.route.title || '');
      updateTheaterNavUI();
      updateTheaterShuffleControls();

      setTimeout(() => {
        if (old) old.remove();
        wrap.classList.remove('swipe-anim', 'swipe-center');
        theaterAnimating = false;
      }, 0); // instant swap (no transition)
    }

    function exitTheaterSplit() {
      if (!theaterSplit) return;
      const keepIdx = theaterSplit.a;
      theaterAnimating = true;
      const stage = document.getElementById('theaterStage');
      const old = stage ? stage.firstElementChild : null;
      theaterPauseStage(old);
      theaterSplit = null;

      const info = theaterRouteForIndex(keepIdx);
      if (!info) {
        theaterIndex = keepIdx;
        if (folderShuffleActive) { folderShufflePtr = keepIdx; folderShuffleExhausted = false; }
        theaterAnimating = false;
        updateTheaterNavUI();
        updateTheaterShuffleControls();
        return;
      }
      const layer = document.createElement('div');
      layer.className = 'th-layer swipe-pose-right';
      layer.appendChild(buildTheaterMediaEl(info.route.kind, info.route.src));
      stage.appendChild(layer);
      if (old) {
        old.classList.add('swipe-anim', 'pointer-events-none');
        old.classList.add('swipe-out-left');
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        layer.classList.add('swipe-anim');
        layer.classList.remove('swipe-pose-right');
        layer.classList.add('swipe-center');
      }));

      theaterIndex = keepIdx;
      if (folderShuffleActive) { folderShufflePtr = keepIdx; folderShuffleExhausted = false; }
      theaterState = { kind: info.route.kind, src: info.route.src, originalUrl: info.rec.url, storageItemKey: info.storageItemKey || null };
      const titleEl = document.getElementById('theaterTitle');
      if (titleEl) titleEl.textContent = info.route.title || '';
      updateTheaterNavUI();
      updateTheaterShuffleControls();

      setTimeout(() => {
        if (old) old.remove();
        layer.classList.remove('swipe-anim', 'swipe-center');
        theaterAnimating = false;
      }, 0); // instant swap (no transition)
    }

    function storageLastSeenKeyForTheaterItemId(itemId) {
      if (!itemId || theaterListCtx) return null;
      const id = String(itemId);
      return id.startsWith(STORAGE_VIDEO_SHUFFLE_PREFIX)
        ? id
        : STORAGE_LINK_LAST_SEEN_PREFIX + id;
    }

    function applyLastSeenStorageHighlight() {
      document.querySelectorAll('.storage-last-seen').forEach(card => card.classList.remove('storage-last-seen'));
      if (!lastSeenStorageItemKey) return;
      let card = null;
      if (lastSeenStorageItemKey.startsWith(STORAGE_VIDEO_SHUFFLE_PREFIX)) {
        card = document.getElementById('imgCard_' + lastSeenStorageItemKey.slice(STORAGE_VIDEO_SHUFFLE_PREFIX.length));
      } else if (lastSeenStorageItemKey.startsWith(STORAGE_LINK_LAST_SEEN_PREFIX)) {
        card = document.getElementById('linkCard_' + lastSeenStorageItemKey.slice(STORAGE_LINK_LAST_SEEN_PREFIX.length));
      }
      if (card) card.classList.add('storage-last-seen');
    }

    function closeTheater(markLastSeen = true) {
      const modal = document.getElementById('theaterModal');
      const stage = document.getElementById('theaterStage');
      const wasOpen = !!modal && !modal.classList.contains('hidden');
      if (modal) modal.classList.add('hidden');   // hide first: Esc feels instant, cleanup follows
      const activeVideo = stage && stage.querySelector('video');
      const fullscreenEl = document.fullscreenElement || document.webkitFullscreenElement || null;
      if (wasOpen && markLastSeen && !theaterListCtx && theaterState && theaterState.storageItemKey) {
        lastSeenStorageItemKey = theaterState.storageItemKey;
        applyLastSeenStorageHighlight();
      }
      if (fullscreenEl && modal && modal.contains(fullscreenEl)) {
        theaterFullscreenWanted = false;
        theaterFullscreenHandoffPending = false;
        try {
          if (document.exitFullscreen) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); }
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch (e) {}
      } else if (activeVideo && activeVideo.webkitDisplayingFullscreen && activeVideo.webkitExitFullscreen) {
        try { activeVideo.webkitExitFullscreen(); } catch (e) {}
        theaterFullscreenWanted = false;
      }
      if (wasOpen) {
        theaterFullscreenWanted = false;
        theaterFullscreenHandoffPending = false;
      }
      if (stage) {
        theaterPauseStage(stage);
        const oldNodes = [...stage.childNodes];   // detach heavy media (iframes) off the critical path
        setTimeout(() => oldNodes.forEach(n => { if (n.parentNode === stage) n.remove(); }), 0);
      }
      if (modal) modal.classList.add('hidden');
      theaterState = null;
      theaterListCtx = null;
      theaterIndex = -1;
      theaterSplit = null;
      theaterAnimating = false;
      if (wasOpen && !folderShuffleSwapping) { // a shuffle swap is not an exit
        theaterUserUnmuted = false; // exiting theater (or refreshing the site) re-arms auto-mute
        if (folderShuffleActive) stopFolderShuffle(false);
      }
      updateTheaterShuffleControls();
      updateTheaterFullscreenButton();
      updateTheaterNavUI();
      resumeHeavyLoops('theater');
    }

    // ---- Pause/resume guard: playback keys & surface clicks toggle the video,
    // and NO key or stray click can ever fire the ↗ New Tab button by accident ----
    function theaterVideoEl() {
      const stage = document.getElementById('theaterStage');
      return stage ? stage.querySelector('video') : null;
    }
    function theaterTogglePlay() {
      const vid = theaterVideoEl();
      if (!vid) return false;
      if (vid.paused) {
        vid.__asuUserPaused = false;
        vid.__asuAutoplayRejected = false;
        vid.__asuPlayRequested = true;
        const p = vid.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        // Mark intent before the asynchronous native pause event arrives.
        vid.__asuUserPaused = true;
        vid.pause();
      }
      return true;
    }
    function attachTheaterVideoGuard(video) {
      // Native controls own clicks on the video surface. Do not infer play/pause
      // from click coordinates: some browsers dispatch a controls click on the
      // <video> itself, and toggling again immediately resumes a paused clip.
      video.addEventListener('click', e => e.stopPropagation());
    }
    window.addEventListener('keydown', (e) => {
      const modal = document.getElementById('theaterModal');
      if (!modal || modal.classList.contains('hidden')) return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
      // When the native video itself has focus, let its own controls consume Space;
      // the browser may already have toggled playback before this bubbles to window.
      if (ae && ae.tagName === 'VIDEO' && (e.key === ' ' || e.code === 'Space')) return;
      // Space / K / P = play-pause. preventDefault also kills the classic accident:
      // Space or Enter re-activating a focused header button (↗ New Tab / ✕ Close).
      if (e.key === ' ' || e.code === 'Space' || e.key === 'k' || e.key === 'K' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        theaterTogglePlay();
        return;
      }
      if (e.key === 'Enter') {
        if (ae && ae.tagName === 'BUTTON' && modal.contains(ae)) { e.preventDefault(); return; }
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        const vid = theaterVideoEl();
        if (vid) { e.preventDefault(); vid.muted = !vid.muted; }
      }
    });
    // Header buttons never keep focus: a later Space/Enter can't re-fire them
    document.addEventListener('click', (e) => {
      const modal = document.getElementById('theaterModal');
      if (!modal) return;
      const btn = e.target && e.target.closest ? e.target.closest('#theaterModal button') : null;
      if (btn) setTimeout(() => { try { btn.blur(); } catch (err) {} }, 0);
    });

    async function deleteStorageVideoFromCurrentView(videoId) {
      const records = await getAllImagesDB();
      const target = records.find(item => item && item.id === videoId && item.kind === 'video');
      if (!target) return false;
      const snapshot = { ...target };
      if (Array.isArray(target.folderIds)) snapshot.folderIds = [...target.folderIds];
      const displayName = target.name || 'video';

      if (currentFolderId !== null) {
        const memberships = target.folderIds || (target.folderId ? [target.folderId] : []);
        const remaining = memberships.filter(folderId => folderId !== currentFolderId);
        const hadLegacyTag = !target.folderIds && target.folderId === currentFolderId;
        let saved;
        if (remaining.length === 0 && (memberships.length > 0 || hadLegacyTag)) {
          saved = await deleteImageDB(videoId); // folder-exclusive file is deleted with its last folder
        } else {
          target.folderIds = remaining;
          if (target.folderId === currentFolderId) target.folderId = remaining[0] || null;
          saved = await saveImageDB(target);
        }
        if (!saved) return false;
        const action = pushUndo({
          type: 'REMOVE_VIDEO_FROM_FOLDER',
          description: `Removed "${displayName}" from folder`,
          undo: async () => {
            await saveImageDB(snapshot);
            await loadStorageView();
          }
        });
        await loadStorageView();
        showUndoToast('Removed video from folder', action);
        return true;
      }

      const order = getCustomImageOrder();
      const previousIndexInOrder = order.indexOf(videoId);
      if (!(await deleteImageDB(videoId))) return false;
      saveCustomImageOrder(order.filter(id => id !== videoId));
      const action = pushUndo({
        type: 'DELETE_STORAGE_VIDEO',
        description: `Deleted "${displayName}"`,
        undo: async () => {
          await saveImageDB(snapshot);
          const currentOrder = getCustomImageOrder();
          if (previousIndexInOrder !== -1) currentOrder.splice(previousIndexInOrder, 0, videoId);
          else currentOrder.unshift(videoId);
          saveCustomImageOrder(currentOrder);
          await loadStorageView();
        }
      });
      await loadStorageView();
      showUndoToast('Video deleted', action);
      return true;
    }

    /* Delete a Storage link or imported video from Theater. Folder-owned files
       follow the same remove-from-folder / Ctrl+Z behavior as Storage itself. */
    async function deleteCurrentTheaterVideo() {
      if (theaterListCtx || theaterIndex < 0 || theaterIndex >= currentTheaterList.length) return;
      const originalList = currentTheaterList.slice();
      const id = originalList[theaterIndex];
      const isImportedVideoFile = String(id || '').startsWith(STORAGE_VIDEO_SHUFFLE_PREFIX);
      const videoId = isImportedVideoFile ? String(id).slice(STORAGE_VIDEO_SHUFFLE_PREFIX.length) : null;
      if (!isImportedVideoFile && !getStorageLinks().some(link => link.id === id)) {
        showToast('Nothing to delete here');
        return;
      }

      const previousItem = theaterRouteForIndex(theaterIndex);
      const stage = document.getElementById('theaterStage');
      if (stage) {
        theaterPauseStage(stage);
        stage.innerHTML = ''; // stop the outgoing request before deleting its record/Blob URL
      }

      const deleted = isImportedVideoFile
        ? await deleteStorageVideoFromCurrentView(videoId)
        : (deleteStorageLink(id), true);
      if (!deleted) {
        showToast('Could not delete this video from Storage');
        if (previousItem && stage) {
          mountTheaterPlayer(previousItem.route.kind, previousItem.route.src,
            previousItem.route.title || 'Video', previousItem.rec.url || previousItem.route.src,
            previousItem.storageItemKey || null);
        }
        return;
      }

      if (folderShuffleActive && folderShuffleQueue.includes(id)) {
        const queueIndex = folderShuffleQueue.indexOf(id);
        folderShuffleQueue.splice(queueIndex, 1);
        if (queueIndex <= folderShufflePtr) folderShufflePtr--;
        currentTheaterList = folderShuffleQueue.slice();
        theaterIndex = -1;
        theaterState = null;
        theaterSplit = null;
        folderShuffleExhausted = false;
        const title = document.getElementById('theaterTitle');
        if (title) title.textContent = '';
        updateTheaterNavUI();
        shuffleAdvance(); // continue only with the next unplayed queue entry
        return;
      }

      currentTheaterList = originalList.filter(itemId => itemId !== id);
      if (!currentTheaterList.length) { closeTheater(); return; }
      const nextIndex = Math.min(theaterIndex, currentTheaterList.length - 1);
      const nextItem = theaterRouteForIndex(nextIndex);
      if (!nextItem || !stage) { closeTheater(); return; }
      mountTheaterPlayer(nextItem.route.kind, nextItem.route.src,
        nextItem.route.title || 'Video', nextItem.rec.url || nextItem.route.src,
        nextItem.storageItemKey || null);
      theaterIndex = nextIndex;
      updateTheaterNavUI();
    }

    function openTheaterExternal() {
      if (theaterState && theaterState.originalUrl) {
        window.open(theaterState.originalUrl, '_blank', 'noopener,noreferrer');
      }
    }

    /* Smart launcher used ONLY by Storage link/video cards (passed the record id,
       never a raw URL, so quotes inside URLs can't break the inline handler) */
    function openStoredLinkById(linkId) {
      theaterListCtx = null;
      const item = getStorageLinks().find(l => l.id === linkId);
      if (!item || !item.url) return;
      const url = item.url;
      if (siteOf(url)) queueSiteResolve(linkId, 'storage', null, true);   // click = priority resolve → live native upgrade

      // the post site post → native video (falls back to the full image)
      const postId = postSiteId(url);
      if (postId) { openTheater('post', String(postId), item.title || 'Post', url); syncTheaterIndex(linkId); return; }
      // tube D / tube E → native, best-quality stream (resolved on demand)
      if (odSite(url)) {
        const od = odFresh(url);
        if (od) { openTheater(od.kind, od.src, item.title || 'Video', url); syncTheaterIndex(linkId); return; }
        const emb = odSite(url) === 'tubeD' ? extractSiteEmbedInfo(url) : null;
        if (emb) { openTheater('iframe', emb.src, item.title || 'Video', url); syncTheaterIndex(linkId); upgradeTheaterOnDemand(item); return; }
        showToast('Loading video…');
        resolveOnDemand(url).then(s => {
          if (!s) { showToast('Could not load this video, try ↗ New Tab'); return; }
          openTheater(s.kind, s.src, item.title || 'Video', url); syncTheaterIndex(linkId);
        });
        return;
      }
      // YouTube → Theater Mode embed
      const ytId = extractYouTubeVideoId(url);
      if (ytId) {
        openTheater('youtube', ytId, item.title || 'YouTube video', url);
        syncTheaterIndex(linkId);
        return;
      }

      // the KVS site: embed-first (see theaterItemRoute). Watch slugs carry no
      // embed id — it arrives via the resolver-persisted siteEmbedUrl; until
      // then the tail wait-for-resolve branch covers the very first click.
      if (siteOf(url) === 'tubeC') {
        const kvsEmb = extractSiteEmbedInfo(url) || (item.siteEmbedUrl && /^https?:/i.test(item.siteEmbedUrl) ? { src: item.siteEmbedUrl, label: 'Video' } : null);
        if (kvsEmb) { openTheater('iframe', kvsEmb.src, item.title || 'Video', url); syncTheaterIndex(linkId); return; }
      }
      // Only site-specific resolver results are trusted as page-derived streams.
      // Generic og:video/bootstrap URLs often point at low-res short previews;
      // those now fall through to the official embed or original page instead.
      const storedSite = siteOf(url);
      const storedStale = !!storedSite && !!item.directVideoUrl && (
        (item.directVideoExpiresAt && Date.now() > item.directVideoExpiresAt - 60000) ||
        (item.directVideoResolvedAt && Date.now() - item.directVideoResolvedAt > SITE_STREAM_TTL_MS[storedSite])
      );
      const storedRoute = storedSite && !storedStale ? trustedStoredMediaRoute(item) : null;
      if (storedRoute) {
        openTheater(storedRoute.kind, storedRoute.src, item.title || 'Video', url);
        syncTheaterIndex(linkId);
        return;
      }

      // Known video sites (tube B, tube D, tube A, ...) → Theater Mode official embed
      // (siteEmbedUrl = resolver-discovered embed for sites whose watch URL carries no id)
      const siteEmbed = extractSiteEmbedInfo(url) || (item.siteEmbedUrl && /^https?:/i.test(item.siteEmbedUrl) ? { src: item.siteEmbedUrl, label: 'Video' } : null);
      if (siteEmbed) {
        openTheater('iframe', siteEmbed.src, item.title || (siteEmbed.label + ' video'), url);
        syncTheaterIndex(linkId);
        return;
      }

      // X.com / Twitter → Theater Mode with the resolved direct video (FxTwitter),
      // resolving on demand if the API hasn't answered yet; external tab as fallback
      const xInfo = extractXPostInfo(url);
      if (xInfo) {
        const xRoute = trustedStoredMediaRoute(item);
        if (xRoute) {
          openTheater(xRoute.kind, xRoute.src, item.title || 'X video', url);
          syncTheaterIndex(linkId);
          return;
        }
        resolveXPostMedia(item).then(() => {
          const fresh = getStorageLinks().find(l => l.id === linkId);
          if (fresh && fresh.directVideoUrl) {
            openTheater('video', fresh.directVideoUrl, fresh.title || 'X video', url);
            syncTheaterIndex(linkId);
          } else {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        });
        return;
      }

      // Direct MP4/WebM → Theater Mode player
      if (isDirectVideoUrl(url)) {
        openTheater('video', url, item.title || 'Video', url);
        syncTheaterIndex(linkId);
        return;
      }

      // Resolver-only sites (the KVS site): NO route exists until the resolver
      // finds the numeric embed id / signed stream inside the page. WAIT for
      // the in-flight interactive resolve (bounded at 30 s), then retry Theater
      // — fixes the first click opening a dead tab / empty Theater.
      if (siteOf(url)) {
        const d = siteResolvePromises.get(linkId);
        if (d) {
          Promise.race([d.p, proxySleepMs(30000)]).then(() => {
            let r2 = null;
            try {
              const fresh = getStorageLinks().find(l => l.id === linkId);
              r2 = fresh && theaterItemRoute(fresh);
            } catch (e) {}
            if (r2) { openTheater(r2.kind, r2.src, r2.title || 'Video', url); syncTheaterIndex(linkId); }
            else window.open(url, '_blank', 'noopener,noreferrer');
          });
          return;
        }
      }
      // Plain web links → external tab (Theater Mode is for media only)
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    function updateBreadcrumbs() {
      const bc = document.getElementById('storageBreadcrumb');
      const dropLabel = document.getElementById('dropZoneTargetLabel');
      const foldersWrapper = document.getElementById('foldersContainerWrapper');
      const backLabel = document.getElementById('storageBackBtnLabel');
      const backBtn = document.getElementById('storageBackBtn');

      // Context-aware Back button: inside a folder it returns to Storage Root,
      // at Root it goes back to the Home grid
      if (backLabel) backLabel.textContent = currentFolderId ? 'Back to Storage' : 'Back to Domain';
      if (backBtn) backBtn.title = currentFolderId ? 'Return to Storage Root' : 'Back to home grid';

      if (!bc) return;

      if (!currentFolderId) {
        bc.innerHTML = `<span class="text-sky-400 font-bold">/ Root</span>`;
        if (dropLabel) dropLabel.textContent = 'Storage Root';
        if (foldersWrapper) foldersWrapper.classList.remove('hidden');
      } else {
        const folders = getStorageFolders();
        const active = folders.find(f => f.id === currentFolderId);
        const folderName = active ? active.name : 'Folder';
        bc.innerHTML = `
          <button 
            onclick="navigateToFolder(null)" 
            ondragover="handleFolderDragOver(event, this)"
            ondragleave="handleFolderDragLeave(event, this)"
            ondrop="handleFolderDrop(event, null)"
            class="hover:text-sky-400 px-1 py-0.5 rounded transition-colors"
            title="Drop here to copy back to Storage Root"
          >/ Root</button>
          <span>/</span>
          <span class="text-sky-400 font-bold">${folderName}</span>
        `;
        if (dropLabel) dropLabel.textContent = folderName;
        if (foldersWrapper) foldersWrapper.classList.add('hidden'); // Hide folders grid while inside a specific folder
      }
    }

    // Top-left Back button: folder → Storage Root, Root → Home grid
    function handleStorageBackClick() {
      if (currentFolderId !== null) {
        navigateToFolder(null);
      } else {
        navigateTo('home');
      }
    }

    async function renderFolders(allImagesArg) {
      const grid = document.getElementById('foldersGrid');
      if (!grid) return;

      const folders = getStorageFolders();
      const allImages = Array.isArray(allImagesArg) ? allImagesArg : await getAllImagesDB();
      const allLinks = getStorageLinks();

      // Count memberships in one pass instead of filtering every record again
      // for every folder (O(items × folders) → O(items + memberships)).
      const imageCounts = new Map();
      const linkCounts = new Map();
      for (const img of allImages) {
        const fList = img.folderIds || (img.folderId ? [img.folderId] : []);
        for (const fid of new Set(fList)) imageCounts.set(fid, (imageCounts.get(fid) || 0) + 1);
      }
      for (const link of allLinks) {
        const fList = link.folderIds || (link.folderId ? [link.folderId] : []);
        for (const fid of new Set(fList)) linkCounts.set(fid, (linkCounts.get(fid) || 0) + 1);
      }

      if (folders.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full py-4 text-center text-[11px] font-mono text-slate-500 border border-dashed border-white/10 rounded-2xl">
            No folders yet. Click "+ Folder" to organize your storage.
          </div>
        `;
        return;
      }

      grid.innerHTML = folders.map(f => {
        const imgCount = imageCounts.get(f.id) || 0;
        const linkCount = linkCounts.get(f.id) || 0;
        const total = imgCount + linkCount;
        const isSelected = selectedItemKeys.has('folder:' + f.id);
        const selectedClasses = isSelected
          ? 'ring-2 ring-sky-400 border-sky-400 shadow-lg shadow-sky-500/20'
          : 'border-white/10 hover:border-sky-500/40';
        return `
          <div 
            id="folderCard_${f.id}"
            onclick="handleFolderCardClick('${f.id}')"
            ondragover="handleFolderDragOver(event, this)"
            ondragleave="handleFolderDragLeave(event, this)"
            ondrop="handleFolderDrop(event, '${f.id}')"
            class="group relative p-3.5 rounded-2xl bg-slate-900/80 hover:bg-slate-900 border transition-all cursor-pointer flex items-center justify-between ${selectedClasses}"
            title="${isSelectModeActive ? 'Click to file selected items into this folder (or select the folder itself)' : 'Open folder'}"
          >
            <!-- Checkmark Badge on Selected Folder -->
            <span class="selection-check-badge ${isSelected ? '' : 'hidden'} absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-sky-400 text-slate-950 font-bold text-[10px] flex items-center justify-center shadow-lg z-20 pointer-events-none">
              ✓
            </span>

            <div class="flex items-center gap-2.5 min-w-0 pointer-events-none">
              <span class="text-2xl flex-shrink-0 group-hover:scale-110 transition-transform">📁</span>
              <div class="min-w-0">
                <span class="font-bold text-xs text-slate-200 group-hover:text-white truncate block">${f.name}</span>
                <span class="text-[10px] font-mono text-slate-500">${total} ${total === 1 ? 'item' : 'items'}</span>
              </div>
            </div>

            <div class="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity" onclick="event.stopPropagation()">
              <button
                onclick="renameStorageFolder('${f.id}', event)"
                class="p-1 rounded-lg text-slate-500 hover:text-sky-400 hover:bg-slate-800/70 transition-colors"
                title="Rename Folder"
                aria-label="Rename folder"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"></path></svg>
              </button>
              <button
                onclick="deleteFolder('${f.id}', event)"
                class="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                title="Delete Folder"
                aria-label="Delete folder"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderStorageLinks() {
      const grid = document.getElementById('storageLinksGrid');
      const wrapper = document.getElementById('storageLinksWrapper');
      if (!grid || !wrapper) return;

      const searchInput = document.getElementById('search-images');
      const q = searchInput ? searchInput.value.toLowerCase().trim() : '';

      // INDEPENDENCE MODEL (Rule [6]): folder links are SEPARATE records from Root links.
      // - At Root: show only Root-owned links (no folder membership). Filing creates a copy,
      //   so the Root original never disappears.
      // - Inside a folder: show only links that belong to that folder.
      const links = getStorageLinks().filter(l => {
        const fList = l.folderIds || (l.folderId ? [l.folderId] : []);
        if (currentFolderId !== null) {
          if (!fList.includes(currentFolderId)) return false;
        } else {
          if (fList.length > 0) return false; // folder-owned links are hidden at Root
        }
        if (!q) return true;
        return (l.title && l.title.toLowerCase().includes(q)) || (l.url && l.url.toLowerCase().includes(q));
      });

      const orderedLinks = favPartition(links);

      if (orderedLinks.length === 0) {
        grid.innerHTML = ''; // Clear stale cards so counts/DOM never lie about a folder with no links
        wrapper.classList.add('hidden');
        if (!theaterListCtx && !folderShuffleActive) currentTheaterList = [];
        return;
      }

      // Outside Shuffle, Theater arrows follow the visible Storage links. During
      // a run the immutable shuffle order is also the Theater navigation order.
      if (!theaterListCtx && !folderShuffleActive) currentTheaterList = orderedLinks.filter(l => theaterItemRoute(l)).map(l => l.id);

      wrapper.classList.remove('hidden');
      grid.innerHTML = orderedLinks.map(item => {
        const ytId = extractYouTubeVideoId(item.url);
        const isDirectVid = isDirectVideoUrl(item.url);
        const xInfo = extractXPostInfo(item.url);
        const domain = (() => {
          try { return new URL(item.url).hostname.replace('www.', ''); } catch { return ''; }
        })();
        const displayName = (item.title && item.title.trim()) ? item.title.trim() : 'link';
        const isSelected = selectedItemKeys.has('link:' + item.id);
        const selectedClasses = isSelected ? 'ring-2 ring-violet-400 border-violet-400 scale-[0.97] shadow-lg shadow-violet-500/20' : 'border-white/10 hover:border-violet-500/50';
        const lastSeenClasses = lastSeenStorageItemKey === STORAGE_LINK_LAST_SEEN_PREFIX + item.id ? ' storage-last-seen' : '';
        const safeUrl = String(item.url || '').replace(/"/g, '&quot;'); // attribute-safe for title tooltips

        // Trigger background thumbnail fetch for X.com if missing
        if (xInfo && !item.previewImg) {
          resolveXPostMedia(item);
        }

        // Queue a generic og:image preview scrape for every OTHER web link
        // (Root and folders alike; one attempt per session per link, cached on the record)
        if (!ytId && !xInfo && !isDirectVid && !item.previewImg && /^https?:/i.test(item.url || '')) {
          queueGenericPreview(item);
        }
        // tube A/tube B/the KVS site links: poster + fresh stream resolved in the
        // background — armed when the card scrolls INTO VIEW (queueing all of
        // 200+ links at render starves the relay budget and loses posters).
        let sitePrevAttrs = '';
        if (siteOf(item.url || '') && (siteStreamStale(item) || !item.previewImg || tubeBNeedsThumb(item))) {
          sitePrevAttrs = ' data-siteprev="1" data-siteprev-id="' + item.id + '" data-siteprev-scope="storage"';
        }

        // Half-size Compact Square Preview Content
        let previewContent = '';
        if (ytId) {
          previewContent = `
            <img 
              src="https://img.youtube.com/vi/${ytId}/hqdefault.jpg" 
              alt="${displayName}" 
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none" 
            />
            <span class="storage-badge absolute px-1 py-0.2 rounded-md bg-black/80 border border-white/10 text-[8px] font-mono text-red-400 font-bold z-10 pointer-events-none">
              YouTube
            </span>
          `;
        } else if (xInfo) {
          const directXImg = item.previewImg || `https://d.fxtwitter.com/${xInfo.username}/status/${xInfo.statusId}.jpg`;
          previewContent = `
            <img 
              id="xPreviewImg_${item.id}"
              src="${directXImg}" 
              alt="${displayName}" 
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none" 
              onerror="if (!this.dataset.triedFixup) { this.dataset.triedFixup = '1'; this.src = 'https://d.fixupx.com/${xInfo.username}/status/${xInfo.statusId}.jpg'; } else { this.style.display = 'none'; this.nextElementSibling.classList.remove('hidden'); }"
            />
            <div class="hidden absolute inset-0 flex flex-col items-center justify-center p-2 bg-gradient-to-br from-slate-900 to-black pointer-events-none">
              <span class="text-xl mb-1">𝕏</span>
              <span class="text-[9px] font-mono text-slate-400 truncate max-w-full">@${xInfo.username}</span>
            </div>
            <span class="storage-badge absolute px-1.5 py-0.5 rounded-md bg-black/85 border border-white/10 text-[8px] font-mono text-slate-200 font-bold z-10 pointer-events-none flex items-center gap-0.5">
              <span>𝕏</span> Video
            </span>
          `;
        } else if (isDirectVid) {
          previewContent = `
            <video
              src="${item.url}#t=0.5"
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none" 
              muted 
              playsinline 
              preload="metadata"
              onerror="if(!this.dataset.refRetry){this.dataset.refRetry='1';const v=this;withReferrerForMedia(()=>{v.src=v.getAttribute('src');v.load();});}else{this.style.display='none';this.nextElementSibling.classList.remove('hidden');}"
            ></video>
            <div class="hidden absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 bg-gradient-to-br from-slate-900 to-black pointer-events-none">
              <span class="text-2xl text-slate-300">▶</span>
              <span class="text-[9px] font-mono text-slate-400 truncate max-w-full">${hubEscape(domain)}</span>
            </div>
            <span class="storage-badge absolute px-1 py-0.2 rounded-md bg-black/80 border border-white/10 text-[8px] font-mono text-violet-400 font-bold z-10 pointer-events-none">
              Video
            </span>
          `;
        } else {
          // Scraped preview (og:image) fills the card when we have one; the site's logo sits
          // underneath as the fallback (and is the preview while none has been found yet).
          const siteEmbedInfo = extractSiteEmbedInfo(item.url);
          const chain = tileLogoChain(domain);
          const letter = hubEscape(((item.name || item.title || domain || '?').trim()[0] || '?').toUpperCase());
          previewContent = `
            <div class="tile-art storage-logo" data-letter="${letter}">${chain.length ? `<img class="tile-logo" draggable="false" src="${chain[0]}" data-chain="${chain.slice(1).join('|')}" onload="tileLogoLoaded(this)" onerror="tileLogoFallback(this)" loading="lazy" referrerpolicy="no-referrer" alt="">` : ''}</div>
            ${(item.previewImg || postSiteThumb(item.url || '') || kvsSiteThumb(item.url || '')) ? `<img src="${hubEscape(item.previewImg || postSiteThumb(item.url || '') || kvsSiteThumb(item.url || ''))}" class="storage-prev absolute inset-0 w-full h-full object-cover pointer-events-none" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" alt="">` : ''}
            ${siteEmbedInfo ? `<span class="storage-badge absolute px-1.5 py-0.5 rounded-md bg-black/85 border border-white/15 text-[8px] font-mono text-slate-200 font-bold z-10 pointer-events-none">${siteEmbedInfo.label}</span>` : ''}
          `;
        }        return `
          <div 
            id="linkCard_${item.id}"${sitePrevAttrs}
            class="group relative rounded-xl overflow-hidden bg-slate-900 border transition-all domain-card flex flex-col cursor-grab active:cursor-grabbing select-none ${selectedClasses}${lastSeenClasses}"
          >
            ${starButton(item.id)}
            <button onclick="event.stopPropagation(); openEditStorageLinkModal('${item.id}')" class="storage-card-btn storage-edit-btn" title="Edit link" aria-label="Edit link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125"/></svg></button>
            <button onclick="event.stopPropagation(); deleteStorageLink('${item.id}', event)" class="storage-card-btn storage-linkdel-btn" title="Delete link" aria-label="Delete link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
            <!-- Checkmark Badge on Selected Link -->
            <span class="selection-check-badge ${isSelected ? '' : 'hidden'} absolute top-1.5 left-8 w-4 h-4 rounded-full bg-violet-400 text-slate-950 font-bold text-[10px] flex items-center justify-center shadow-lg z-20 pointer-events-none">
              ✓
            </span>

            <!-- Top Square: Preview Area (Clicking opens link or toggles selection in Select Mode) -->
            <div 
              onclick="handleStorageLinkClick('${item.id}', event)"
              class="relative w-full aspect-square bg-slate-950 overflow-hidden flex items-center justify-center cursor-pointer group-hover:brightness-110 transition-all"
              title="${isSelectModeActive ? 'Click to select' : 'Click preview to open: ' + safeUrl}"
            >
              ${previewContent}
            </div>
            ${item.showName ? `<span class="storage-name">${displayName}</span>` : ''}
          </div>
        `;
      }).join('');
      // Site links (tube B/tube A/the KVS site): resolve poster + stream as cards scroll into view
      armSitePosterIO(grid);
    }

    /* Handler for opening stored links reliably */
    function openStoredLink(url) {
      if (!url) return;
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    function handleStorageLinkClick(linkId, e) {
      const isCtrl = !!(e && (e.ctrlKey || e.metaKey));
      const isShift = !!(e && e.shiftKey);
      // Ctrl/Cmd+Shift+Click → range select (enters Select Mode automatically)
      if (isCtrl && isShift) {
        e.preventDefault();
        if (!isSelectModeActive) { isSelectModeActive = true; updateSelectionToolbar(); }
        selectLinkRange(linkId);
        return;
      }
      // Ctrl/Cmd+Click → toggle this link's selection (parity with images)
      if (isCtrl) {
        e.preventDefault();
        if (!isSelectModeActive) { isSelectModeActive = true; updateSelectionToolbar(); }
        toggleItemSelection('link', linkId);
        return;
      }
      // Select Mode ON: click toggles, Shift+Click ranges — no ctrl needed
      if (isSelectModeActive) {
        if (isShift) selectLinkRange(linkId);
        else toggleItemSelection('link', linkId);
        return;
      }
      if (selectedItemKeys.size > 0) { clearSelection(); return; }
      openStoredLinkById(linkId);
    }

    // Range select for link cards, visible-order aware (mirrors selectImageRange)
    function selectLinkRange(targetLinkId) {
      const ids = [...document.querySelectorAll('#storageLinksGrid [id^="linkCard_"]')].map(c => c.id.slice('linkCard_'.length));
      const targetIdx = ids.indexOf(targetLinkId);
      if (targetIdx === -1) return;
      let anchorId = null;
      for (const k of selectedItemKeys) { if (k.startsWith('link:')) { anchorId = k.slice('link:'.length); break; } }
      const anchorIdx = anchorId ? ids.indexOf(anchorId) : -1;
      if (anchorIdx === -1) {
        if (!selectedItemKeys.has('link:' + targetLinkId)) toggleItemSelection('link', targetLinkId);
        return;
      }
      const lo = Math.min(anchorIdx, targetIdx);
      const hi = Math.max(anchorIdx, targetIdx);
      for (let i = lo; i <= hi; i++) {
        const key = 'link:' + ids[i];
        if (!selectedItemKeys.has(key)) {
          selectedItemKeys.add(key);
          applyCardSelectionVisual(document.getElementById('linkCard_' + ids[i]), 'link', ids[i]);
        }
      }
      updateSelectionToolbar();
    }

    /* Storage Link Editing Functions */
    function openEditStorageLinkModal(id) {
      const links = getStorageLinks();
      const item = links.find(l => l.id === id);
      if (!item) return;

      document.getElementById('editStorageLinkId').value = item.id;
      document.getElementById('editStorageLinkUrlInput').value = item.url || '';
      document.getElementById('editStorageLinkTitleInput').value = item.title || '';
      const showNameEl = document.getElementById('editStorageLinkShowName');
      if (showNameEl) showNameEl.checked = !!item.showName;
      document.getElementById('editStorageLinkModal').classList.remove('hidden');
      document.getElementById('editStorageLinkTitleInput').focus();
    }

    function closeEditStorageLinkModal() {
      const modal = document.getElementById('editStorageLinkModal');
      if (modal) modal.classList.add('hidden');
    }

    function handleEditStorageLinkSubmit(e) {
      e.preventDefault();
      const id = document.getElementById('editStorageLinkId').value;
      const newUrl = document.getElementById('editStorageLinkUrlInput').value.trim();
      const newTitle = document.getElementById('editStorageLinkTitleInput').value.trim();
      if (!id || !newUrl) return;

      const links = getStorageLinks();
      const item = links.find(l => l.id === id);
      if (!item) return;

      const previousState = {
        title: item.title,
        url: item.url,
        previewImg: item.previewImg,
        directVideoUrl: item.directVideoUrl
      };

      const urlChanged = item.url !== newUrl;
      item.url = newUrl;
      item.title = newTitle;
      const showNameEl = document.getElementById('editStorageLinkShowName');
      if (showNameEl) item.showName = !!showNameEl.checked;

      if (urlChanged) {
        delete item.previewImg;
        delete item.directVideoUrl;
        if (extractXPostInfo(newUrl)) {
          resolveXPostMedia(item);
        }
      }

      saveStorageLinks(links);
      closeEditStorageLinkModal();
      renderStorageLinks();

      pushUndo({
        type: 'EDIT_STORAGE_LINK',
        description: `Edit "${newTitle}"`,
        undo: async () => {
          const curLinks = getStorageLinks();
          const target = curLinks.find(l => l.id === id);
          if (target) {
            target.title = previousState.title;
            target.url = previousState.url;
            target.previewImg = previousState.previewImg;
            target.directVideoUrl = previousState.directVideoUrl;
            saveStorageLinks(curLinks);
            renderStorageLinks();
          }
        }
      });

      showToast('Link updated (Ctrl+Z to Undo)');
    }

    function openStorageLinkModal() {
      document.getElementById('storageLinkForm').reset();
      document.getElementById('storageLinkModal').classList.remove('hidden');
      document.getElementById('storageLinkUrlInput').focus();
    }
    function closeStorageLinkModal() {
      document.getElementById('storageLinkModal').classList.add('hidden');
    }

    document.getElementById('storageLinkUrlInput').addEventListener('blur', (e) => {
      const val = e.target.value.trim();
      const titleInput = document.getElementById('storageLinkTitleInput');
      if (val && !titleInput.value) {
        try {
          const u = new URL(val);
          const domain = u.hostname.replace('www.', '').split('.')[0];
          titleInput.value = domain.charAt(0).toUpperCase() + domain.slice(1);
        } catch {}
      }
    });

    document.getElementById('storageLinkForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = document.getElementById('storageLinkUrlInput').value.trim();
      const title = document.getElementById('storageLinkTitleInput').value.trim();
      if (!url || !title) return;

      const links = getStorageLinks();

      // Duplicate gate: same URL already saved in this exact place (Root / open folder)?
      const dup = links.find(l => {
        if (l.url !== url) return false;
        const fl = l.folderIds || (l.folderId ? [l.folderId] : []);
        return currentFolderId !== null ? fl.includes(currentFolderId) : fl.length === 0;
      });
      if (dup) {
        const proceed = await askDuplicateWarning(`"${dup.title || url}" is already saved here with this exact URL. Proceed = add it again anyway • Cancel = go back and edit.`);
        if (!proceed) return; // keep the Add modal open so the URL can be edited
      }

      const newRecord = {
        id: 'stglink_' + Date.now(),
        url,
        title,
        folderId: currentFolderId || null,
        folderIds: currentFolderId ? [currentFolderId] : [],
        timestamp: Date.now()
      };
      links.unshift(newRecord);
      saveStorageLinks(links);
      closeStorageLinkModal();
      if (extractXPostInfo(url)) {
        resolveXPostMedia(newRecord);
      }
      loadStorageView();

      pushUndo({
        type: 'ADD_STORAGE_LINK',
        description: `Added "${title}"`,
        undo: async () => {
          const cur = getStorageLinks().filter(l => l.id !== newRecord.id);
          saveStorageLinks(cur);
          loadStorageView();
        }
      });

      showToast('Item saved to storage (Ctrl+Z to Undo)');
    });

    function deleteStorageLink(id, e) {
      if (e) e.stopPropagation();
      const links = getStorageLinks();
      const targetLink = links.find(l => l.id === id);
      if (!targetLink) return;

      if (currentFolderId !== null) {
        // Remove only from current folder. INDEPENDENCE MODEL: if this record lives ONLY
        // in this folder, it dies with the removal — its Root twin is a separate record
        // and stays untouched.
        const snapshot = { ...targetLink, folderIds: [...(targetLink.folderIds || [])] };
        const originalIndex = links.findIndex(l => l.id === id);
        const remaining = (targetLink.folderIds || []).filter(fId => fId !== currentFolderId);
        const hadLegacyTag = !targetLink.folderIds && targetLink.folderId === currentFolderId;

        let updatedLinks;
        if (remaining.length === 0 && ((targetLink.folderIds || []).length > 0 || hadLegacyTag)) {
          updatedLinks = links.filter(l => l.id !== id); // folder-exclusive record dies
        } else {
          targetLink.folderIds = remaining;
          if (targetLink.folderId === currentFolderId) {
            targetLink.folderId = remaining[0] || null;
          }
          updatedLinks = links;
        }
        saveStorageLinks(updatedLinks);
        loadStorageView();

        pushUndo({
          type: 'REMOVE_LINK_FROM_FOLDER',
          description: `Removed "${targetLink.title || 'link'}" from folder`,
          undo: async () => {
            const curLinks = getStorageLinks();
            const t = curLinks.find(l => l.id === id);
            if (t) {
              t.folderId = snapshot.folderId;
              t.folderIds = [...snapshot.folderIds];
            } else {
              curLinks.splice(Math.max(0, Math.min(originalIndex, curLinks.length)), 0, snapshot);
            }
            saveStorageLinks(curLinks);
            loadStorageView();
          }
        });

        showToast('Removed from folder (Ctrl+Z to Undo)');
        return;
      }

      // Root level delete
      const deletedIndex = links.findIndex(l => l.id === id);
      const updatedLinks = links.filter(l => l.id !== id);
      saveStorageLinks(updatedLinks);
      loadStorageView();

      pushUndo({
        type: 'DELETE_STORAGE_LINK',
        description: `Deleted "${targetLink.title || 'link'}"`,
        undo: async () => {
          const cur = getStorageLinks();
          cur.splice(deletedIndex, 0, targetLink);
          saveStorageLinks(cur);
          loadStorageView();
        }
      });

      showToast('Item removed from storage (Ctrl+Z to Undo)');
    }

    function renameStorageFolder(folderId, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      const folders = getStorageFolders();
      const folder = folders.find(f => f.id === folderId);
      if (!folder) return;

      const enteredName = prompt('Rename folder', folder.name || '');
      if (enteredName === null || enteredName === undefined) return;
      const name = String(enteredName).trim();
      if (!name || name === folder.name) return;

      folder.name = name;
      saveStorageFolders(folders);
      loadStorageView();
      showToast(`Folder renamed to "${name}"`);
    }

    function navigateToFolder(folderId) {
      currentFolderId = folderId;
      loadStorageView();
    }

    function openCreateFolderModal() {
      document.getElementById('createFolderForm').reset();
      document.getElementById('createFolderModal').classList.remove('hidden');
      document.getElementById('folderNameInput').focus();
    }
    function closeCreateFolderModal() {
      document.getElementById('createFolderModal').classList.add('hidden');
    }

    document.getElementById('createFolderForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('folderNameInput').value.trim();
      if (!name) return;

      if (pendingCatFolderCat) {
        const cat = pendingCatFolderCat;
        pendingCatFolderCat = null;
        createCatFolder(cat, name);
        closeCreateFolderModal();
        renderCategoryCards(cat);
        showToast(`Folder "${name}" created in ${cat}`);
        return;
      }

      const folders = getStorageFolders();
      const newFolder = {
        id: 'fld_' + Date.now(),
        name,
        createdAt: Date.now()
      };
      folders.push(newFolder);
      saveStorageFolders(folders);
      closeCreateFolderModal();
      loadStorageView();

      pushUndo({
        type: 'CREATE_FOLDER',
        description: `Created folder "${name}"`,
        undo: async () => {
          const cur = getStorageFolders().filter(f => f.id !== newFolder.id);
          saveStorageFolders(cur);
          if (currentFolderId === newFolder.id) currentFolderId = null;
          loadStorageView();
        }
      });

      showToast(`Folder "${name}" created (Ctrl+Z to Undo)`);
    });

    async function deleteFolder(folderId, e) {
      if (e) e.stopPropagation();
      let folders = getStorageFolders();
      const folderToDelete = folders.find(f => f.id === folderId);
      const name = folderToDelete ? folderToDelete.name : 'Folder';

      // Full-record snapshots of everything associated with this folder (for undo).
      // INDEPENDENCE MODEL: records living ONLY in this folder die with it — their Root
      // twins are separate records and stay untouched. Multi-folder records lose the tag only.
      const allImages = await getAllImagesDB();
      const affectedImages = allImages
        .filter(img => folderListOf(img).includes(folderId))
        .map(img => ({ ...img, folderIds: [...(img.folderIds || [])] }));

      const allLinks = getStorageLinks();
      const affectedLinks = allLinks
        .filter(l => folderListOf(l).includes(folderId))
        .map(l => ({ ...l, folderIds: [...(l.folderIds || [])] }));

      folders = folders.filter(f => f.id !== folderId);
      saveStorageFolders(folders);

      // Resolve every image associated with the folder
      for (const img of affectedImages) {
        const remaining = (img.folderIds || []).filter(id => id !== folderId);
        const hadLegacyTag = !img.folderIds && img.folderId === folderId;
        if (remaining.length === 0 && ((img.folderIds || []).length > 0 || hadLegacyTag)) {
          await deleteImageDB(img.id); // folder-exclusive record dies with the folder
        } else {
          img.folderIds = remaining;
          if (img.folderId === folderId) img.folderId = remaining[0] || null;
          await saveImageDB(img);
        }
      }

      // Resolve every link associated with the folder
      const survivingLinks = [];
      allLinks.forEach(l => {
        if (!folderListOf(l).includes(folderId)) { survivingLinks.push(l); return; }
        const remaining = (l.folderIds || []).filter(id => id !== folderId);
        const hadLegacyTag = !l.folderIds && l.folderId === folderId;
        if (remaining.length === 0 && ((l.folderIds || []).length > 0 || hadLegacyTag)) return; // dies with the folder
        l.folderIds = remaining;
        if (l.folderId === folderId) l.folderId = remaining[0] || null;
        survivingLinks.push(l);
      });
      saveStorageLinks(survivingLinks);

      if (currentFolderId === folderId) {
        currentFolderId = null;
      }

      pushUndo({
        type: 'DELETE_FOLDER',
        description: `Deleted folder "${name}"`,
        undo: async () => {
          const curFolders = getStorageFolders();
          curFolders.push(folderToDelete);
          saveStorageFolders(curFolders);

          // Re-insert / restore every affected image record exactly as it was
          for (const snap of affectedImages) await saveImageDB(snap);

          // Re-insert / restore every affected link record exactly as it was
          const cur = getStorageLinks();
          affectedLinks.forEach(snap => {
            const t = cur.find(l => l.id === snap.id);
            if (t) {
              t.folderId = snap.folderId;
              t.folderIds = [...snap.folderIds];
            } else {
              const origIdx = allLinks.findIndex(x => x.id === snap.id);
              cur.splice(Math.max(0, Math.min(origIdx === -1 ? cur.length : origIdx, cur.length)), 0, snap);
            }
          });
          saveStorageLinks(cur);
          loadStorageView();
        }
      });

      loadStorageView();
      showToast(`Folder "${name}" deleted (Ctrl+Z to Undo)`);
    }

    function clearStorageVideoPreviews(container) {
      try { if (loadImagesFromDB._cancelThumbQueue) loadImagesFromDB._cancelThumbQueue(); } catch (e) {}
      loadImagesFromDB._cancelThumbQueue = null;
      try { if (loadImagesFromDB._vidIO) loadImagesFromDB._vidIO.disconnect(); } catch (e) {}
      loadImagesFromDB._vidIO = null;
      if (!container || !container.querySelectorAll) return;
      container.querySelectorAll('video[data-vidlazy]').forEach(v => {
        try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
      });
    }

    async function loadImagesFromDB(itemsOverride, expectedViewVersion) {
      const renderVersion = ++imageGalleryRenderVersion;
      const folderAtStart = currentFolderId;
      const container = document.getElementById('imagesGalleryContainer');
      const videosContainer = document.getElementById('storageVideosContainer');
      const videosWrapper = document.getElementById('storageVideosWrapper');
      const emptyState = document.getElementById('emptyImagesState');
      const searchInput = document.getElementById('search-images');
      const sortSelect = document.getElementById('storageSortSelect');
      if (!container || !videosContainer || !videosWrapper) return;
      if (sortSelect && sortSelect.value !== currentImageSort) {
        sortSelect.value = currentImageSort;
      }

      const q = searchInput ? searchInput.value.toLowerCase().trim() : '';
      clearStorageVideoPreviews(container);
      clearStorageVideoPreviews(videosContainer);

      const items = Array.isArray(itemsOverride) ? itemsOverride : await getAllImagesDB();
      if (renderVersion !== imageGalleryRenderVersion || folderAtStart !== currentFolderId ||
          (expectedViewVersion !== undefined && expectedViewVersion !== storageViewLoadVersion)) return;
      const allLinks = getStorageLinks().filter(l => {
        const fList = l.folderIds || (l.folderId ? [l.folderId] : []);
        if (folderAtStart !== null) return fList.includes(folderAtStart);
        return fList.length === 0; // Root: only Root-owned records
      });

      // INDEPENDENCE MODEL (Rule [6]): folder items are SEPARATE records from Root items.
      // - At Root: show only Root-owned records (no folder membership). Filing an item into a
      //   folder creates an independent copy there, so the Root original never disappears.
      // - Inside a folder: show only records that belong to that folder.
      // Deleting at Root therefore NEVER touches folder items — and vice versa.
      let filtered = items.filter(item => {
        const fList = item.folderIds || (item.folderId ? [item.folderId] : []);
        if (folderAtStart !== null) {
          if (!fList.includes(folderAtStart)) return false;
        } else {
          if (fList.length > 0) return false; // folder-owned records live their own life — hidden at Root
        }
        if (!q) return true;
        return (item.name && item.name.toLowerCase().includes(q));
      });

      // Sorting logic:
      if (currentImageSort === 'newest') {
        filtered.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      } else if (currentImageSort === 'oldest') {
        filtered.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      } else if (currentImageSort === 'name') {
        filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      } else if (currentImageSort === 'custom') {
        const customRank = new Map(getCustomImageOrder().map((id, i) => [id, i]));
        filtered.sort((a, b) => {
          const idxA = customRank.has(a.id) ? customRank.get(a.id) : -1;
          const idxB = customRank.has(b.id) ? customRank.get(b.id) : -1;
          const rankA = idxA === -1 ? 999999 : idxA;
          const rankB = idxB === -1 ? 999999 : idxB;
          return rankA - rankB;
        });
      }

      // Favourites pin to the top of the current location (folder or Root).
      // Keep one sort order for the current view, then render image and uploaded-video
      // records into their distinct sections below Stored Links.
      filtered = favPartition(filtered);
      const visibleImages = filtered.filter(item => item && item.kind !== 'video');
      const visibleVideos = filtered.filter(item => item && item.kind === 'video');
      // Shuffle uses exactly the visible imported video files (same folder/search/sort
      // scope as the gallery; no hidden-folder videos leak into the queue).
      currentStorageVideoRecords = visibleVideos;

      // Lightbox arrows follow the visible sections: Images first, then Uploaded Videos.
      currentLightboxList = visibleImages.concat(visibleVideos).map(i => i.id);

      if (filtered.length === 0 && allLinks.length === 0) {
        container.innerHTML = '';
        videosContainer.innerHTML = '';
        videosWrapper.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
      }

      emptyState.classList.add('hidden');
      videosWrapper.classList.toggle('hidden', visibleVideos.length === 0);
      const videoRecordsById = new Map(visibleVideos.map(img => [img.id, img]));
      if (storageThumbObserver) storageThumbObserver.disconnect();
      storageThumbQueue.length = 0;
      storageThumbRecords = new Map();
      const renderMediaCard = (img) => {
        const isSelected = selectedItemKeys.has(`image:${img.id}`);
        const selectedClasses = isSelected ? 'ring-2 ring-sky-400 border-sky-400 scale-[0.97] shadow-lg shadow-sky-500/20' : 'border-white/10 hover:border-sky-500/50';
        const lastSeenClasses = img.kind === 'video' && lastSeenStorageItemKey === STORAGE_VIDEO_SHUFFLE_PREFIX + img.id ? ' storage-last-seen' : '';

        return `
          <div 
            id="imgCard_${img.id}"
            data-image-id="${img.id}"
            data-media-kind="${img.kind === 'video' ? 'video' : 'image'}"
            onclick="handleImageClick('${img.id}', event)"
            class="image-item-card group relative rounded-2xl overflow-hidden bg-slate-900 border transition-all domain-card aspect-[9/16] cursor-grab active:cursor-grabbing select-none ${selectedClasses}${lastSeenClasses}"
            title="${isSelectModeActive ? 'Click to select • Shift+Click to select a range' : (img.kind === 'video' ? 'Click to play • Ctrl+Click to select • Ctrl+Shift+Click to select a range' : 'Click to view • Ctrl+Click to select • Ctrl+Shift+Click to select a range')}"
          >
            ${starButton(img.id)}
            <button onclick="event.stopPropagation(); removeImage('${img.id}', event)" class="storage-card-btn storage-del-btn" title="Delete" aria-label="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
            <!-- Checkmark Badge on Selected -->
            <span class="selection-check-badge ${isSelected ? '' : 'hidden'} absolute top-2 left-9 w-5 h-5 rounded-full bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center shadow-lg z-20 pointer-events-none">
              ✓
            </span>

            ${img.kind === 'video' ? `
            <video 
              data-vid-id="${img.id}"
              muted preload="none" playsinline data-vidlazy 
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none" 
            ></video>
            <span class="absolute bottom-2 right-2 z-20 pointer-events-none flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/75 border border-white/15 text-[10px] font-mono font-bold text-white shadow-lg">\u25B6 VIDEO</span>` : `
            <img 
              data-thumb-id="${img.id}" ${cachedStorageThumbUrl(img) ? `src="${cachedStorageThumbUrl(img)}"` : ''}
              alt="" decoding="async" draggable="false" 
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none" 
            />`}
          </div>
        `;
      };
      container.innerHTML = visibleImages.map(renderMediaCard).join('');
      videosContainer.innerHTML = visibleVideos.map(renderMediaCard).join('');
      observeStorageThumbs(container, visibleImages);

      // Living wall: only near-viewport tiles get a Blob URL and decode their
      // FIRST FRAME as a STATIC thumbnail (R76). Off-screen clips have no src,
      // create no object URL, and perform no metadata/decode work. At most two
      // thumbnails decode at once, avoiding a burst when a folder first opens.
      if (window.IntersectionObserver && videosContainer && videosContainer.querySelectorAll) {
        const vio = new IntersectionObserver((entries) => {
          entries.forEach(en => {
            const v = en.target;
            if (!en.isIntersecting) return;
            vio.unobserve(v);
            if (v.dataset.thumbQueued) return;
            v.dataset.thumbQueued = '1';
            thumbnailQueue.push(v);
            pumpThumbnails();
          });
        }, { rootMargin: '160px' });
        const thumbnailQueue = [];
        let activeThumbnailLoads = 0;
        let queueCancelled = false;
        loadImagesFromDB._cancelThumbQueue = () => { queueCancelled = true; thumbnailQueue.length = 0; };
        const startThumbnail = (v) => {
          if (!v || !v.isConnected || queueCancelled) return;
          let src = '';
          try { src = ensureVideoUrl(videoRecordsById.get(v.getAttribute('data-vid-id'))); } catch (e) {}
          if (!src) return;
          activeThumbnailLoads++;
          let finished = false;
          let timeoutId = null;
          const kickFrame = () => { try { v.currentTime = 0.001; } catch (e) {} };
          const finish = () => {
            if (finished) return;
            finished = true;
            if (timeoutId) clearTimeout(timeoutId);
            try {
              v.removeEventListener('loadedmetadata', kickFrame);
              v.removeEventListener('loadeddata', finish);
              v.removeEventListener('error', finish);
            } catch (e) {}
            activeThumbnailLoads = Math.max(0, activeThumbnailLoads - 1);
            if (!queueCancelled) setTimeout(pumpThumbnails, 0);
          };
          v.addEventListener('loadedmetadata', kickFrame, { once: true });
          v.addEventListener('loadeddata', finish, { once: true });
          v.addEventListener('error', finish, { once: true });
          timeoutId = setTimeout(finish, 5000); // never let a damaged clip block the queue
          try {
            v.preload = 'metadata';
            v.src = src;
            v.load();
            if (v.readyState >= 1) kickFrame();
            if (v.readyState >= 2) finish();
          } catch (e) { finish(); }
        };
        const pumpThumbnails = () => {
          if (queueCancelled) return;
          while (activeThumbnailLoads < 2 && thumbnailQueue.length) {
            const v = thumbnailQueue.shift();
            if (v && v.isConnected) startThumbnail(v);
          }
        };
        videosContainer.querySelectorAll('video[data-vidlazy]').forEach(v => vio.observe(v));
        loadImagesFromDB._vidIO = vio;
      }
      armSitePosterIO(container);
    }

    const searchImages = document.getElementById('search-images');
    if (searchImages) {
      searchImages.addEventListener('input', () => {
        currentStorageVideoRecords = [];
        renderStorageLinks();
        updateShuffleBtn();
        const galleryLoad = loadImagesFromDB();
        Promise.resolve(galleryLoad).then(() => updateShuffleBtn());
      });
    }

    async function removeImage(id, e) {
      if (e) e.stopPropagation();
      await deleteImageDB(id);
      loadStorageView();
      showToast('Image deleted from storage');
    }

    let currentDraggedImageId = null;
    let currentDraggedLinkId = null;
    let autoScrollRaf = null;
    let autoScrollSpeed = 0;

    /* Auto-scrolling when dragging near top/bottom of screen with refined edge threshold */
    function handleGlobalDragOver(e) {
      if (!currentDraggedImageId && !currentDraggedLinkId && !currentDraggedCatLinkId) return;
      e.preventDefault(); // Necessary to allow continuous drag propagation

      const edgeThreshold = 75; // Toned down from 220px to a comfortable 75px zone
      const y = e.clientY;
      const viewportHeight = window.innerHeight;

      if (y < edgeThreshold) {
        const factor = (edgeThreshold - y) / edgeThreshold;
        autoScrollSpeed = -Math.max(3, Math.round(factor * 16));
        startAutoScroll();
      } else if (y > viewportHeight - edgeThreshold) {
        const factor = (y - (viewportHeight - edgeThreshold)) / edgeThreshold;
        autoScrollSpeed = Math.max(3, Math.round(factor * 16));
        startAutoScroll();
      } else {
        stopAutoScroll();
      }
    }

    function startAutoScroll() {
      if (autoScrollRaf) return;
      function step() {
        if (autoScrollSpeed !== 0) {
          window.scrollBy({ top: autoScrollSpeed, behavior: 'auto' });
          // Keep the pointer-drag drop target in sync while the page auto-scrolls
          if (pointerDrag && pointerDrag.active) pdUpdateCandidate(pointerDrag, pointerDrag.lastX, pointerDrag.lastY);
          autoScrollRaf = requestAnimationFrame(step);
        } else {
          autoScrollRaf = null;
        }
      }
      autoScrollRaf = requestAnimationFrame(step);
    }

    function stopAutoScroll() {
      autoScrollSpeed = 0;
      if (autoScrollRaf) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
      }
    }

    /* ========================================================== */
    /* POINTER-BASED CARD DRAG (replaces native HTML5 DnD on cards)*/
    /* Native drag-and-drop suppresses device input for the whole  */
    /* drag session (HTML spec), so in Chromium the mouse wheel    */
    /* never reaches the page mid-drag — wheel scrolling while     */
    /* dragging was impossible. This custom pointer drag keeps the */
    /* browser OUT of a drag session: the wheel scrolls natively,  */
    /* edge auto-scroll still works (75px zone, 16x — unchanged),  */
    /* and every existing drop handler is reused as-is.            */
    /* OS file drops keep using native DnD (window drop handler).  */
    /* ========================================================== */

    function pdMakeStubEvent(payload, currentTarget) {
      return {
        preventDefault() {},
        stopPropagation() {},
        currentTarget: currentTarget || null,
        dataTransfer: {
          getData: () => (payload ? JSON.stringify(payload) : ''),
          setData() {},
          dropEffect: '',
          effectAllowed: ''
        }
      };
    }

    function pdCardKindOf(el) {
      if (!el || !el.closest) return null;
      if (el.closest('.image-item-card')) return 'image';
      if (el.closest('[id^="linkCard_"]')) return 'link';
      if (el.closest('[id^="catFolder_"]')) return 'catfolder';
      if (el.closest('[id^="catCard_"]')) return 'catlink';
      return null;
    }

    // Locate what the pointer is hovering: a folder/breadcrumb drop zone or a sibling card
    function pdFindCandidate(x, y, drag) {
      const el = document.elementFromPoint ? document.elementFromPoint(x, y) : null;
      if (!el || !el.closest) return null;

      // Folder card or breadcrumb "/ Root" → copy destination (images & links only)
      if (drag.kind === 'image' || drag.kind === 'link') {
        const folderEl = el.closest('[id^="folderCard_"]');
        if (folderEl) return { type: 'folder', el: folderEl, folderId: folderEl.id.slice('folderCard_'.length) };
        const bcBtn = el.closest('#storageBreadcrumb button');
        if (bcBtn) return { type: 'folder', el: bcBtn, folderId: null };
      }

      // Sibling card → reorder within the visible list
      if (drag.kind === 'image') {
        const card = el.closest('.image-item-card');
        const sourceCard = drag.card || document.getElementById('imgCard_' + drag.id);
        if (card && card.id !== 'imgCard_' + drag.id &&
            storageMediaContainerIdForCard(card) === storageMediaContainerIdForCard(sourceCard)) {
          return { type: 'card', el: card, targetId: card.id.slice('imgCard_'.length) };
        }
      } else if (drag.kind === 'link') {
        const card = el.closest('[id^="linkCard_"]');
        if (card && card.id !== 'linkCard_' + drag.id) return { type: 'card', el: card, targetId: card.id.slice('linkCard_'.length) };
      } else if (drag.kind === 'linkgroup') {
        const card = el.closest('[id^="linkCard_"]');
        const cid = card ? card.id.slice('linkCard_'.length) : null;
        if (card && !drag.ids.includes(cid)) return { type: 'card', el: card, targetId: cid };
      } else if (drag.kind === 'imagegroup') {
        const card = el.closest('.image-item-card');
        const sourceCard = drag.card || document.getElementById('imgCard_' + drag.id);
        const cid = card ? card.id.slice('imgCard_'.length) : null;
        if (card && !drag.ids.includes(cid) &&
            storageMediaContainerIdForCard(card) === storageMediaContainerIdForCard(sourceCard)) {
          return { type: 'card', el: card, targetId: cid };
        }
      } else if (drag.kind === 'catfolder') {
        const cfEl = el.closest('[id^="catFolder_' + drag.category + '_"]');
        if (cfEl && cfEl.id !== 'catFolder_' + drag.category + '_' + drag.id) {
          return { type: 'catfolder', el: cfEl, folderId: cfEl.id.slice(('catFolder_' + drag.category + '_').length), category: drag.category };
        }
      } else if (drag.kind === 'catlinkgroup') {
        const cfEl = el.closest('[id^="catFolder_' + drag.category + '_"]');
        if (cfEl) return { type: 'catfolder', el: cfEl, folderId: cfEl.id.slice(('catFolder_' + drag.category + '_').length), category: drag.category };
        const gcard = el.closest('[id^="catCard_"]');
        const grest = gcard ? gcard.id.slice('catCard_'.length) : null;
        const gprefix = drag.category + '_';
        const gcid = grest && grest.startsWith(gprefix) ? grest.slice(gprefix.length) : null;
        if (gcard && gcid && !drag.ids.includes(gcid)) return { type: 'card', el: gcard, targetId: gcid, category: drag.category };
      } else if (drag.kind === 'catlink') {
        const cfEl = el.closest('[id^="catFolder_' + drag.category + '_"]');
        if (cfEl) return { type: 'catfolder', el: cfEl, folderId: cfEl.id.slice(('catFolder_' + drag.category + '_').length), category: drag.category };
        const card = el.closest('[id^="catCard_"]');
        if (card) {
          // id = catCard_<category>_<itemId> — preset ids contain underscores, so match the known category prefix
          const rest = card.id.slice('catCard_'.length);
          const prefix = drag.category + '_';
          if (rest.startsWith(prefix)) {
            const itemId = rest.slice(prefix.length);
            if (itemId !== drag.id) return { type: 'card', el: card, targetId: itemId, category: drag.category };
          }
        }
      }
      return null;
    }

    function pdHighlight(drag, cand) {
      if (!cand) return;
      if (cand.type === 'folder') {
        cand.el.classList.add('border-sky-400', 'bg-sky-500/20', 'ring-2', 'ring-sky-500/40');
        return;
      }
      const stub = pdMakeStubEvent({ id: drag.id, type: drag.kind, category: drag.category }, cand.el);
      if (drag.kind === 'image' || drag.kind === 'imagegroup') handleImageCardDragOver(stub, cand.targetId);
      else if (drag.kind === 'link' || drag.kind === 'linkgroup') handleLinkCardDragOver(stub, cand.targetId);
      else handleCatLinkCardDragOver(stub, cand.targetId, cand.category);
    }

    function pdUnhighlight(drag, cand) {
      if (!cand) return;
      if (cand.type === 'folder') {
        cand.el.classList.remove('border-sky-400', 'bg-sky-500/20', 'ring-2', 'ring-sky-500/40');
        return;
      }
      if (drag.kind === 'image' || drag.kind === 'imagegroup') handleImageCardDragLeave({}, cand.targetId);
      else if (drag.kind === 'link' || drag.kind === 'linkgroup') handleLinkCardDragLeave({}, cand.targetId);
      else handleCatLinkCardDragLeave({}, cand.targetId, cand.category);
    }

    function pdUpdateCandidate(pd, x, y) {
      pd.lastX = x;
      pd.lastY = y;
      if (!pd.active) return;
      const cand = pdFindCandidate(x, y, pd);
      const prev = pd.candidate;
      if (!prev && !cand) return;
      if (prev && cand && prev.el === cand.el) return; // same target — nothing to do
      pdUnhighlight(pd, prev);
      pdHighlight(pd, cand);
      pd.candidate = cand;
    }

    function pdActivate(pd) {
      pd.active = true;
      const rect = pd.card.getBoundingClientRect();
      pd.offX = pd.startX - rect.left; // keep the grab offset while following the pointer
      pd.offY = pd.startY - rect.top;

      // Same state globals the native dragstart handlers used — every drop handler reads them
      if (pd.kind === 'image' || pd.kind === 'imagegroup') currentDraggedImageId = pd.id;
      else if (pd.kind === 'link' || pd.kind === 'linkgroup') currentDraggedLinkId = pd.id;
      else { currentDraggedCatLinkId = pd.id; currentDraggedCatLinkCategory = pd.category; }

      const ghost = pd.card.cloneNode(true);
      ghost.id = 'pdGhost';
      ghost.classList.remove('opacity-50', 'scale-95');
      ghost.style.cssText += ';position:fixed;left:0;top:0;margin:0;width:' + rect.width + 'px;height:' + rect.height + 'px;z-index:90;pointer-events:none;opacity:0.92;transform:translate(' + rect.left + 'px,' + rect.top + 'px) rotate(2deg) scale(1.02);box-shadow:0 18px 45px rgba(0,0,0,0.6);transition:none;';
      document.body.appendChild(ghost);
      if (pd.ids && pd.ids.length > 1) {
        const chip = document.createElement('div');
        chip.textContent = String(pd.ids.length);
        chip.style.cssText = 'position:absolute;top:6px;right:6px;z-index:5;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#a78bfa;color:#0f172a;font:700 12px/22px monospace;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.5);';
        ghost.appendChild(chip);
      }
      pd.ghost = ghost;
      if (pd.ids) {
        pd.groupCards = pd.ids.map(i => document.getElementById((pd.kind === 'linkgroup' ? 'linkCard_' : pd.kind === 'catlinkgroup' ? 'catCard_' + pd.category + '_' : 'imgCard_') + i)).filter(Boolean);
        pd.groupCards.forEach(c => c.classList.add('opacity-50', 'scale-95'));
      }
      pd.card.classList.add('opacity-50', 'scale-95');
      document.body.classList.add('pd-dragging');
    }

    async function pdFinish(pd) {
      const cand = pd.candidate;
      pdUnhighlight(pd, cand);
      if (pd.ghost) { pd.ghost.remove(); pd.ghost = null; }
      document.body.classList.remove('pd-dragging');
      stopAutoScroll();

      if (cand) {
        const payload = { id: pd.id, type: pd.kind };
        if (pd.kind === 'catlink') payload.category = pd.category;
        const stub = pdMakeStubEvent(payload, cand.el);
        if (cand.type === 'folder') {
          await handleFolderDrop(stub, cand.folderId);
        } else if (pd.kind === 'image') {
          await handleImageCardDrop(stub, cand.targetId);
        } else if (pd.kind === 'link') {
          await handleLinkCardDrop(stub, cand.targetId);
        } else if (pd.kind === 'linkgroup') {
          await handleLinkGroupDrop(stub, cand.targetId, pd.ids);
        } else if (pd.kind === 'imagegroup') {
          await handleImageGroupDrop(stub, cand.targetId, pd.ids);
        } else if (cand.type === 'catfolder') {
          if (pd.kind === 'catfolder') setCatFolderParent(cand.category, pd.id, cand.folderId);
          else if (pd.kind === 'catlinkgroup') assignCatItemsToFolder(cand.category, pd.ids, cand.folderId);
          else setCatItemFolder(cand.category, pd.id, cand.folderId);
        } else if (pd.kind === 'catlinkgroup') {
          handleCatLinkGroupDrop(cand.targetId, cand.category, pd.ids);
        } else {
          handleCatLinkCardDrop(stub, cand.targetId, cand.category);
        }
      }

      // Dragend cleanup (resets state globals + strips any stale highlight classes)
      if (pd.groupCards) pd.groupCards.forEach(c => c.classList.remove('opacity-50', 'scale-95'));
      if (pd.kind === 'image' || pd.kind === 'imagegroup') handleImageDragEnd({});
      else if (pd.kind === 'link' || pd.kind === 'linkgroup') handleLinkDragEnd({});
      else handleCatLinkDragEnd({});
      if (pd.card && pd.card.classList) pd.card.classList.remove('opacity-50', 'scale-95');
    }

    window.addEventListener('pointerdown', (e) => {
      pdSuppressClick = false; // a fresh deliberate press cancels any stale click suppression
      if (e.button !== undefined && e.button !== 0) return;          // primary button only
      if (e.pointerType && e.pointerType !== 'mouse') return;        // touch keeps native page scrolling
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;              // modifier clicks belong to selection
      if (isSelectModeActive) {
        // Batch mode: ONLY a selected image/link card may start a GROUP reorder drag
        const gcard = e.target && e.target.closest ? (e.target.closest('[id^="linkCard_"]') || e.target.closest('.image-item-card')) : null;
        if (!gcard) return;
        const gtype = gcard.classList.contains('image-item-card') ? 'image' : 'link';
        const gid = gcard.id.slice(gtype === 'image' ? 'imgCard_'.length : 'linkCard_'.length);
        if (!selectedItemKeys.has(gtype + ':' + gid)) return;
      }
      if (e.target && e.target.closest && e.target.closest('button')) return; // never hijack the ✕ / folder buttons
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return; // text editing (e.g. rename field) never drags

      const kind = pdCardKindOf(e.target);
      if (!kind) return;

      let card = null, id = null, category = null;
      if (kind === 'image') {
        card = e.target.closest('.image-item-card');
        id = card.id.slice('imgCard_'.length);
      } else if (kind === 'link') {
        card = e.target.closest('[id^="linkCard_"]');
        id = card.id.slice('linkCard_'.length);
      } else if (kind === 'catfolder') {
        card = e.target.closest('[id^="catFolder_"]');
        const rest = card.id.slice('catFolder_'.length);
        category = ['movies', 'sports', 'anime', 'games', 'downloads'].find(c => rest.startsWith(c + '_')) || null;
        if (!category) return;
        id = rest.slice(category.length + 1);
      } else {
        card = e.target.closest('[id^="catCard_"]');
        const rest = card.id.slice('catCard_'.length);
        category = ['movies', 'sports', 'anime', 'games', 'downloads'].find(c => rest.startsWith(c + '_')) || null;
        if (!category) return;
        id = rest.slice(category.length + 1);
      }
      if (!card || !id) return;

      pointerDrag = {
        kind, id, category, card,
        startX: e.clientX, startY: e.clientY,
        lastX: e.clientX, lastY: e.clientY,
        active: false, ghost: null, candidate: null, offX: 0, offY: 0
      };
      if (kind === 'catlink' && catSelectedKeys.size > 1 && catSelectedKeys.has(category + ':' + id)) {
        const gids = [...catSelectedKeys].filter(k => k.indexOf(category + ':') === 0).map(k => k.slice(category.length + 1));
        if (gids.includes(id)) { pointerDrag.kind = 'catlinkgroup'; pointerDrag.ids = gids; }
      }
      if (isSelectModeActive && (kind === 'image' || kind === 'link')) {
        // Group drag: every selected sibling of the same kind travels with the pressed card
        const scope = kind === 'link'
          ? [...document.querySelectorAll('#storageLinksGrid [id^="linkCard_"]')].map(c => c.id.slice('linkCard_'.length))
          : storageMediaCardIds(storageMediaContainerIdForCard(card));
        const ids = scope.filter(i => selectedItemKeys.has((kind === 'link' ? 'link:' : 'image:') + i));
        if (ids.includes(id)) { pointerDrag.kind = kind + 'group'; pointerDrag.ids = ids; }
      }
      // NOTE: deliberately NOT calling setPointerCapture here — in real browsers
      // capture retargets compatibility mouse events (including click) to the card
      // ROOT, which kills the inner onclick handlers on link cards (preview square =
      // launch, name row = edit). Window-level listeners + elementFromPoint hit-testing
      // work fine without capture.
    });

    window.addEventListener('pointermove', (e) => {
      const pd = pointerDrag;
      if (!pd) return;
      if (!pd.active) {
        const dist = Math.hypot(e.clientX - pd.startX, e.clientY - pd.startY);
        if (dist < 5) return; // under the threshold this is still a click, not a drag
        pdActivate(pd);
      }
      if (pd.ghost) {
        pd.ghost.style.transform = 'translate(' + (e.clientX - pd.offX) + 'px,' + (e.clientY - pd.offY) + 'px) rotate(2deg) scale(1.02)';
      }

      // Edge auto-scroll — same conservative tuning as before (75px zone, velocity x16)
      const edgeThreshold = 75;
      const y = e.clientY;
      const viewportHeight = window.innerHeight;
      if (y < edgeThreshold) {
        const factor = (edgeThreshold - y) / edgeThreshold;
        autoScrollSpeed = -Math.max(3, Math.round(factor * 16));
        startAutoScroll();
      } else if (y > viewportHeight - edgeThreshold) {
        const factor = (y - (viewportHeight - edgeThreshold)) / edgeThreshold;
        autoScrollSpeed = Math.max(3, Math.round(factor * 16));
        startAutoScroll();
      } else {
        stopAutoScroll();
      }

      pdUpdateCandidate(pd, e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', (e) => {
      const pd = pointerDrag;
      if (!pd) return;
      pointerDrag = null;
      if (!pd.active) return; // plain click — let the card's onclick run normally
      pdSuppressClick = true;
      setTimeout(() => { pdSuppressClick = false; }, 900); // safety net if the browser skips the click
      pdFinish(pd);
    });

    window.addEventListener('pointercancel', () => {
      const pd = pointerDrag;
      if (!pd) return;
      pointerDrag = null;
      if (pd.active) {
        pdSuppressClick = true;
        setTimeout(() => { pdSuppressClick = false; }, 900);
        pdFinish(pd);
      }
    });

    window.addEventListener('blur', () => {
      const pd = pointerDrag;
      if (pd && pd.active) {
        pointerDrag = null;
        pdFinish(pd);
      }
    });

    // Swallow the synthetic click the browser fires at the end of an active drag
    window.addEventListener('click', (e) => {
      if (!pdSuppressClick) return;
      pdSuppressClick = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);

    window.addEventListener('dragover', handleGlobalDragOver);
    window.addEventListener('dragend', stopAutoScroll);
    window.addEventListener('drop', stopAutoScroll);

    /* ========================================================== */
    /* MUSIC BOX — LOCAL MP3 VAULT (IndexedDB 'audio' store)      */
    /* Upload/drop audio → stored as Blobs offline → in-app dock  */
    /* player (autoplay-continue) → export/share to device files. */
    /* ========================================================== */

    function fmtBytes(n) {
      n = Number(n) || 0;
      const units = ['B', 'KB', 'MB', 'GB'];
      let i = 0;
      while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
      return (i ? n.toFixed(1) : Math.round(n)) + ' ' + units[i];
    }

    function addAudioToDB(record, noStamp) {
      if (record && !noStamp) record = Object.assign({}, record, { updated: Date.now() });
      return new Promise((resolve) => {
        if (!dbInstance) return resolve(false);
        try {
          const tx = dbInstance.transaction('audio', 'readwrite');
          tx.objectStore('audio').put(record);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch { resolve(false); }
      });
    }

    function getAllAudioFromDB() {
      return new Promise((resolve) => {
        if (!dbInstance) return resolve([]);
        try {
          const tx = dbInstance.transaction('audio', 'readonly');
          const req = tx.objectStore('audio').getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch { resolve([]); }
      });
    }

    function deleteAudioFromDB(id) {
      return new Promise((resolve) => {
        if (!dbInstance) return resolve(false);
        try {
          const tx = dbInstance.transaction('audio', 'readwrite');
          tx.objectStore('audio').delete(id);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch { resolve(false); }
      });
    }

    /* ========================================================== */
    /* VAULT BACKUP — manual JSON export / merge restore           */
    /* Carries images (IndexedDB), Music Box tracks (blobs→base64),*/
    /* links/folders/orders/settings (localStorage) across devices */
    /* or hosts, so installing the PWA somewhere new loses nothing.*/
    /* ========================================================== */

    function blobToDataUrl(blob) {
      return new Promise((resolve) => {
        if (!blob || typeof FileReader === 'undefined' || typeof Blob === 'undefined' || !(blob instanceof Blob)) return resolve(null);
        try {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result || ''));
          fr.onerror = () => resolve(null);
          fr.readAsDataURL(blob);
        } catch { resolve(null); }
      });
    }

    function dataUrlToBlob(dataUrl, fallbackType) {
      try {
        const comma = String(dataUrl).indexOf(',');
        if (comma === -1) return null;
        const head = String(dataUrl).slice(0, comma);
        const mime = (head.match(/:(.*?);/) || [])[1] || fallbackType || 'application/octet-stream';
        const bin = atob(String(dataUrl).slice(comma + 1));
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return new Blob([arr], { type: mime });
      } catch { return null; }
    }

    const STORAGE_LOCK_KEY = 'asu_hub_storage_access_v1';   // Storage password (hash), see enhancements.js
    const BACKUP_EXCLUDED_LOCAL_STORAGE_KEYS = new Set([
      'domain_asu_desktop_migration_v1'
    ]);
    function isBackupLocalStorageKey(key) {
      return typeof key === 'string' && key.startsWith('domain_asu_') &&
        !key.startsWith('domain_asu_sync_') && !key.startsWith('domain_asu_tombstone') &&
        !key.startsWith('domain_asu_firebase_') && !BACKUP_EXCLUDED_LOCAL_STORAGE_KEYS.has(key);
    }

    // One portable JSON backup for app data. Imported video-file Blobs stay local.
    // Clean persisted setup from the retired cloud-sync experiments. The app's
    // own localStorage and IndexedDB vault data are not modified by this cleanup.
    function clearRetiredSyncState() {
      const retiredKeys = new Set([
        'domain_asu_tombstones', 'domain_asu_tombstone_stamps',
        'domain_asu_firebase_config', 'domain_asu_desktop_migration_v1'
      ]);
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('domain_asu_sync_') || key.startsWith('domain_asu_tombstone') ||
              key.startsWith('domain_asu_firebase_') || retiredKeys.has(key))) localStorage.removeItem(key);
        }
      } catch (e) {}
      try {
        if (window.indexedDB && typeof window.indexedDB.deleteDatabase === 'function') {
          const request = window.indexedDB.deleteDatabase('domain-asu-browser-sync');
          if (request) { request.onerror = () => {}; request.onblocked = () => {}; }
        }
      } catch (e) {}
    }

    async function buildBackupPayload() {
      const ls = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (isBackupLocalStorageKey(key)) ls[key] = localStorage.getItem(key);
      }
      const images = (await getAllImagesDB()).filter(record => record && record.kind !== 'video');
      const audio = [];
      for (const track of await getAllAudioFromDB()) {
        const blobDataUrl = await blobToDataUrl(track && track.blob);
        if (!track || !blobDataUrl) continue;
        const entry = Object.assign({}, track);
        delete entry.blob;
        entry.blobDataUrl = blobDataUrl;
        audio.push(entry);
      }
      return {
        app: 'domain-asu',
        version: 2,
        exportedAt: new Date().toISOString(),
        localStorage: ls,
        storageLock: (() => { try { return localStorage.getItem(STORAGE_LOCK_KEY); } catch (e) { return null; } })(),
        images,
        audio,
        covers: await getAllCoversDB()
      };
    }

    async function exportVaultBackup() {
      try {
        const payload = await buildBackupPayload();
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        const url = (URL.createObjectURL) ? URL.createObjectURL(blob) : null;
        if (!url) { showToast('Could not build the backup file'); return; }
        const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
        const a = document.createElement('a');
        a.href = url;
        a.download = 'DomainASU-Backup-' + stamp + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => { if (URL.revokeObjectURL) { try { URL.revokeObjectURL(url); } catch {} } }, 10000);
        showToast('🛡 Backup exported — ' + payload.images.length + ' images, ' + payload.audio.length + ' tracks, all links & settings');
      } catch (err) {
        console.error('Backup export failed:', err);
        showToast('Backup export failed');
      }
    }

    async function applyBackupPayload(data, opts) {
      const ls = data && data.localStorage && typeof data.localStorage === 'object' && !Array.isArray(data.localStorage)
        ? data.localStorage : {};
      const exportedAt = data && typeof data.exportedAt === 'number'
        ? data.exportedAt : (Date.parse((data && data.exportedAt) || '') || 0);
      const importAt = Date.now();
      let changed = false;
      let linkCount = 0;
      let imgCount = 0;
      let audCount = 0;
      let coverCount = 0;

      const readJson = (value, fallback) => {
        try { return JSON.parse(typeof value === 'string' ? value : JSON.stringify(value)); }
        catch (e) { return fallback; }
      };
      const readLocalJson = (key, fallback) => readJson(localStorage.getItem(key), fallback);
      const hasIncomingKey = key => isBackupLocalStorageKey(key) && Object.prototype.hasOwnProperty.call(ls, key);
      const writeLocalValue = (key, value) => {
        const text = String(value);
        if (localStorage.getItem(key) === text) return false;
        localStorage.setItem(key, text);
        changed = true;
        return true;
      };
      const writeLocalJson = (key, value) => writeLocalValue(key, JSON.stringify(value));
      const uniqueValues = values => {
        const out = [];
        const seen = new Set();
        for (const value of values || []) {
          if (value === undefined || value === null || seen.has(value)) continue;
          seen.add(value);
          out.push(value);
        }
        return out;
      };
      // Backup ordering is retained first; destination-only ids are appended.
      const mergeOrderedValues = (incoming, current) => uniqueValues([
        ...(Array.isArray(incoming) ? incoming : []),
        ...(Array.isArray(current) ? current : [])
      ]);
      const millis = value => {
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string' && /^\d{10,}$/.test(value)) {
          const n = Number(value);
          if (Number.isFinite(n)) return n;
        }
        const parsed = Date.parse(value || '');
        return Number.isFinite(parsed) ? parsed : 0;
      };
      const recordFresh = (record, fallback) => {
        const fresh = record && (millis(record.updated) || millis(record.timestamp));
        return fresh || fallback || 0;
      };
      const backupRecordFresh = record => recordFresh(record, exportedAt);
      let folderIdSet = new Set();
      function keepFolders(rec) {
        const list = (Array.isArray(rec.folderIds) && rec.folderIds.length ? rec.folderIds : (rec.folderId ? [rec.folderId] : []))
          .filter(id => folderIdSet.has(id));
        return { folderId: list[0] || null, folderIds: list, timestamp: importAt, updated: importAt };
      }
      const track = (opts && opts.track) || { images: [], audio: [], covers: [] };

      // Merge list records by id. Never remove destination-only records. New
      // Storage links are deliberately recreated in Root with import-time dates.
      function mergeRecordList(key, freshStorageRootItems) {
        const incomingValue = readJson(ls[key], []);
        if (!Array.isArray(incomingValue)) return;
        const currentValue = readLocalJson(key, []);
        const current = Array.isArray(currentValue) ? currentValue : [];
        const localById = new Map();
        for (const record of current) {
          if (record && record.id !== undefined && record.id !== null) localById.set(record.id, record);
        }
        const mergedById = new Map(localById);
        const incomingIds = [];
        const newIds = [];
        for (const sourceRecord of incomingValue) {
          if (!sourceRecord || sourceRecord.id === undefined || sourceRecord.id === null) continue;
          const id = sourceRecord.id;
          incomingIds.push(id);
          const destinationRecord = localById.get(id);
          if (destinationRecord) {
            if (backupRecordFresh(sourceRecord) > recordFresh(destinationRecord, 0)) {
              mergedById.set(id, Object.assign({}, sourceRecord));
            }
          } else if (freshStorageRootItems) {
            // keep the item in its own folder(s); only fall back to Root if that folder doesn't exist
            mergedById.set(id, Object.assign({}, sourceRecord, keepFolders(sourceRecord)));
            newIds.push(id);
          } else {
            mergedById.set(id, Object.assign({}, sourceRecord));
          }
        }
        const currentIds = current.filter(record => record && record.id !== undefined && record.id !== null).map(record => record.id);
        let orderedIds = mergeOrderedValues(incomingIds, currentIds).filter(id => mergedById.has(id));
        const newIdOrder = uniqueValues(newIds);
        if (freshStorageRootItems && newIdOrder.length) {
          const newIdSet = new Set(newIdOrder);
          orderedIds = newIdOrder.concat(orderedIds.filter(id => !newIdSet.has(id)));
          linkCount += newIdOrder.length;
        }
        const result = orderedIds.map(id => mergedById.get(id));
        current.forEach(record => {
          if (!record || record.id === undefined || record.id === null) result.push(record);
        });
        writeLocalJson(key, result);
      }

      const processedKeys = new Set([
        STORAGE_LINKS_KEY, STORAGE_FOLDERS_KEY, STORAGE_CUSTOM_KEY,
        'domain_asu_storage_favs', 'domain_asu_favs', STORAGE_DELETED_KEY,
        CATEGORY_ORDER_KEY, STORAGE_IMG_ORDER_KEY, STORAGE_OVERRIDES_KEY
      ]);
      // Folders first, so links/images can be placed back inside them
      if (hasIncomingKey(STORAGE_FOLDERS_KEY)) mergeRecordList(STORAGE_FOLDERS_KEY, false);
      const folderVal = readLocalJson(STORAGE_FOLDERS_KEY, []);
      folderIdSet = new Set((Array.isArray(folderVal) ? folderVal : []).map(f => f && f.id).filter(Boolean));
      if (hasIncomingKey(STORAGE_LINKS_KEY)) mergeRecordList(STORAGE_LINKS_KEY, true);
      if (hasIncomingKey(STORAGE_CUSTOM_KEY)) mergeRecordList(STORAGE_CUSTOM_KEY, false);

      // Set-like state is unioned so either side's favourites/removals survive.
      for (const key of ['domain_asu_storage_favs', 'domain_asu_favs', STORAGE_DELETED_KEY]) {
        if (!hasIncomingKey(key)) continue;
        const current = readLocalJson(key, []);
        const incoming = readJson(ls[key], []);
        if (Array.isArray(incoming)) writeLocalJson(key, uniqueValues([...(Array.isArray(current) ? current : []), ...incoming]));
      }

      // Merge per-category order, keeping backup sequence first and adding local-only ids.
      if (hasIncomingKey(CATEGORY_ORDER_KEY)) {
        const current = readLocalJson(CATEGORY_ORDER_KEY, {});
        const incoming = readJson(ls[CATEGORY_ORDER_KEY], {});
        if (current && incoming && typeof current === 'object' && typeof incoming === 'object' &&
            !Array.isArray(current) && !Array.isArray(incoming)) {
          const merged = {};
          const categories = new Set([...Object.keys(incoming), ...Object.keys(current)]);
          for (const category of categories) {
            const currentOrder = Array.isArray(current[category]) ? current[category] : [];
            const incomingOrder = Array.isArray(incoming[category]) ? incoming[category] : [];
            merged[category] = mergeOrderedValues(incomingOrder, currentOrder);
          }
          writeLocalJson(CATEGORY_ORDER_KEY, merged);
        } else if (localStorage.getItem(CATEGORY_ORDER_KEY) === null) {
          writeLocalValue(CATEGORY_ORDER_KEY, ls[CATEGORY_ORDER_KEY]);
        }
      }

      // Per-link overrides merge by key; destination values win conflicts.
      if (hasIncomingKey(STORAGE_OVERRIDES_KEY)) {
        const currentRaw = localStorage.getItem(STORAGE_OVERRIDES_KEY);
        const current = readLocalJson(STORAGE_OVERRIDES_KEY, {});
        const incoming = readJson(ls[STORAGE_OVERRIDES_KEY], {});
        if (current && incoming && typeof current === 'object' && typeof incoming === 'object' &&
            !Array.isArray(current) && !Array.isArray(incoming)) {
          writeLocalJson(STORAGE_OVERRIDES_KEY, Object.assign({}, incoming, current));
        } else if (currentRaw === null) {
          writeLocalValue(STORAGE_OVERRIDES_KEY, ls[STORAGE_OVERRIDES_KEY]);
        }
      }

      // Copy backup-only settings, never replace a value already at the destination.
      for (const key of Object.keys(ls)) {
        if (!isBackupLocalStorageKey(key) || processedKeys.has(key)) continue;
        const incoming = ls[key];
        if (/_order$/.test(key)) {
          const current = readLocalJson(key, []);
          const source = readJson(incoming, []);
          if (Array.isArray(current) && Array.isArray(source)) {
            writeLocalJson(key, mergeOrderedValues(source, current));
            continue;
          }
        }
        if (localStorage.getItem(key) === null) writeLocalValue(key, incoming);
      }

      // Import regular JSON images only; video-file Blobs are always local-only.
      const localImages = new Map((await getAllImagesDB()).map(record => [record.id, record]));
      const incomingImages = Array.isArray(data && data.images) ? data.images.filter(record =>
        record && record.id && typeof record.dataUrl === 'string' && record.dataUrl && record.kind !== 'video' && !record.videoBlob
      ) : [];
      const sourceImageOrderValue = readJson(ls[STORAGE_IMG_ORDER_KEY], []);
      const sourceImageOrder = Array.isArray(sourceImageOrderValue) ? sourceImageOrderValue : [];
      const sourceImageSort = String(ls[STORAGE_SORT_KEY] || 'newest');
      const sourceRanks = new Map(sourceImageOrder.map((id, index) => [id, index]));
      incomingImages.sort((a, b) => {
        if (sourceImageSort === 'custom') {
          const ar = sourceRanks.has(a.id) ? sourceRanks.get(a.id) : Number.MAX_SAFE_INTEGER;
          const br = sourceRanks.has(b.id) ? sourceRanks.get(b.id) : Number.MAX_SAFE_INTEGER;
          if (ar !== br) return ar - br;
        } else if (sourceImageSort === 'oldest') {
          return (a.timestamp || 0) - (b.timestamp || 0);
        } else if (sourceImageSort === 'name') {
          return String(a.name || '').localeCompare(String(b.name || ''));
        } else {
          return (b.timestamp || 0) - (a.timestamp || 0);
        }
        return 0;
      });

      const newImageIds = [];
      for (const sourceRecord of incomingImages) {
        const destinationRecord = localImages.get(sourceRecord.id);
        if (destinationRecord && (destinationRecord.kind === 'video' || destinationRecord.videoBlob)) continue;
        const incomingFresh = backupRecordFresh(sourceRecord);
        if (destinationRecord) {
          if (incomingFresh <= recordFresh(destinationRecord, 0)) continue;
          const record = Object.assign({}, sourceRecord);
          track.images.push({ id: record.id, prev: destinationRecord });
          if (await saveImageDB(record, true)) {
            localImages.set(record.id, record);
            imgCount++;
            changed = true;
          }
        } else {
          const record = Object.assign({}, sourceRecord, keepFolders(sourceRecord));
          track.images.push({ id: record.id, prev: null });
          if (await saveImageDB(record, true)) {
            localImages.set(record.id, record);
            newImageIds.push(record.id);
            imgCount++;
            changed = true;
          }
        }
      }

      // Fresh Root images go first in the custom order, including favourites.
      const currentImageOrderValue = readLocalJson(STORAGE_IMG_ORDER_KEY, []);
      const currentImageOrder = Array.isArray(currentImageOrderValue) ? currentImageOrderValue : [];
      const mergedImageOrder = mergeOrderedValues(sourceImageOrder, currentImageOrder);
      const favValues = readLocalJson('domain_asu_storage_favs', []);
      const favIds = new Set(Array.isArray(favValues) ? favValues : []);
      const freshImageOrder = uniqueValues(newImageIds);
      const freshSet = new Set(freshImageOrder);
      const orderedFreshIds = freshImageOrder.filter(id => favIds.has(id))
        .concat(freshImageOrder.filter(id => !favIds.has(id)));
      const finalImageOrder = orderedFreshIds.concat(mergedImageOrder.filter(id => !freshSet.has(id)));
      if (hasIncomingKey(STORAGE_IMG_ORDER_KEY) || newImageIds.length) writeLocalJson(STORAGE_IMG_ORDER_KEY, finalImageOrder);

      // Audio and covers merge by their record timestamps. Existing local media
      // wins when the backup is older or has the same timestamp.
      const localAudio = new Map((await getAllAudioFromDB()).map(record => [record.id, record]));
      for (const entry of (Array.isArray(data && data.audio) ? data.audio : [])) {
        if (!entry || !entry.id || typeof entry.blobDataUrl !== 'string' || !entry.blobDataUrl) continue;
        const incomingFresh = backupRecordFresh(entry);
        const currentRecord = localAudio.get(entry.id);
        if (currentRecord && incomingFresh <= recordFresh(currentRecord, 0)) continue;
        const blob = dataUrlToBlob(entry.blobDataUrl, entry.type);
        if (!blob) continue;
        const record = Object.assign({}, entry);
        delete record.blobDataUrl;
        if (!record.updated && !record.timestamp) record.updated = incomingFresh || importAt;
        record.blob = blob;
        track.audio.push({ id: record.id, prev: currentRecord || null });
        if (await addAudioToDB(record, true)) {
          localAudio.set(record.id, record);
          audCount++;
          changed = true;
        }
      }

      const localCovers = new Map((await getAllCoversDB()).map(record => [record.id, record]));
      for (const sourceRecord of (Array.isArray(data && data.covers) ? data.covers : [])) {
        if (!sourceRecord || !sourceRecord.id || typeof sourceRecord.dataUrl !== 'string' || !sourceRecord.dataUrl) continue;
        const incomingFresh = backupRecordFresh(sourceRecord);
        const currentRecord = localCovers.get(sourceRecord.id);
        if (currentRecord && incomingFresh <= recordFresh(currentRecord, 0)) continue;
        const updated = sourceRecord.updated || incomingFresh || importAt;
        track.covers.push({ id: sourceRecord.id, prev: currentRecord || null });
        try {
          if (await saveCoverDB(sourceRecord.id, sourceRecord.dataUrl, updated)) {
            localCovers.set(sourceRecord.id, { id: sourceRecord.id, dataUrl: sourceRecord.dataUrl, updated });
            try { coverCache.set(sourceRecord.id, sourceRecord.dataUrl); } catch (e) {}
            coverCount++;
            changed = true;
          }
        } catch (e) {}
      }

      await loadStorageView();
      ['movies', 'sports', 'anime', 'games', 'downloads'].forEach(category => {
        const view = document.getElementById('view-' + category);
        if (view && !view.classList.contains('hidden')) renderCategoryCards(category);
      });
      return { imgCount, audCount, coverCount, linkCount, changed };
    }

    function handleRestoreBackupFile(file) {
      if (!file) return;
      return restoreVaultBackup(file);
    }

    async function restoreVaultBackup(file) {
      try {
        if (!file) return;
        if (file.size > 400 * 1024 * 1024) { showToast('That backup is over 400 MB — too large to open safely'); return; }
        const data = JSON.parse(await file.text());
        if (!data || data.app !== 'domain-asu') { showToast('Not a Domain ASU backup file'); return; }
        if (typeof confirm === 'function' && !confirm(
          'Merge this backup into the current vault? Your existing data stays. Imported links and images go back into their own folders, and the backup\'s Storage password (if any) is applied. Ctrl+Z undoes the whole import.'
        )) return;
        // Snapshot everything the import can touch so one Ctrl+Z rolls it all back
        const lsBefore = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (isBackupLocalStorageKey(k) || k === STORAGE_LOCK_KEY) lsBefore[k] = localStorage.getItem(k);
        }
        const track = { images: [], audio: [], covers: [] };
        const counts = await applyBackupPayload(data, { track });
        let lockApplied = false;
        if (typeof data.storageLock === 'string' && data.storageLock) {
          try { localStorage.setItem(STORAGE_LOCK_KEY, data.storageLock); lockApplied = true; } catch (e) {}
        }
        pushUndo({
          type: 'RESTORE_BACKUP',
          description: 'Imported backup',
          undo: async () => {
            for (let i = localStorage.length - 1; i >= 0; i--) {
              const k = localStorage.key(i);
              if ((isBackupLocalStorageKey(k) || k === STORAGE_LOCK_KEY) && !(k in lsBefore)) localStorage.removeItem(k);
            }
            for (const [k, v] of Object.entries(lsBefore)) localStorage.setItem(k, v);
            for (const t of track.images.reverse()) { if (t.prev) await saveImageDB(t.prev, true); else await deleteImageDB(t.id); }
            for (const t of track.audio.reverse()) { if (t.prev) await addAudioToDB(t.prev, true); else await deleteAudioFromDB(t.id); }
            for (const t of track.covers.reverse()) {
              try { coverCache.delete(t.id); } catch (e) {}
              if (t.prev) { await saveCoverDB(t.id, t.prev.dataUrl, t.prev.updated); coverCache.set(t.id, t.prev.dataUrl); } else await deleteCoverDB(t.id);
            }
            await loadStorageView();
            ['movies', 'sports', 'anime', 'games', 'downloads'].forEach(c => { try { renderCategoryCards(c); } catch (e) {} });
          }
        });
        showToast('🛡 Backup imported: ' + counts.linkCount + ' links, ' + counts.imgCount + ' images, ' + counts.audCount + ' tracks' + (lockApplied ? ' · password applied' : '') + ' (Ctrl+Z to Undo)');
      } catch (err) {
        console.error('Backup restore failed:', err);
        showToast('Restore failed — invalid backup file');
      }
    }

    /* ========================================================== */
    /* FILE & FOLDER IMPORT ENGINE WITH AUTOMATIC FOLDER CREATION */
    /* ========================================================== */

    function readFileAsDataUrl(file) {
      return new Promise((resolve) => {
        if (!file || !(file.type.startsWith('image/') || file.type.startsWith('video/'))) return resolve(null);
        const reader = new FileReader();
        reader.onload = (e) => resolve({ dataUrl: e.target.result, name: file.name.replace(/\.[^/.]+$/, ""), kind: file.type.startsWith('video/') ? 'video' : 'image', mime: file.type });
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    }

    // Direct image saver: Saves files directly into targetFolderId (or root) without creating new folders.
    // Duplicate gate: identical image data already in the SAME scope (Root / that folder)
    // triggers the Proceed/Cancel warning — Proceed adds duplicate copies anyway,
    // Cancel adds only the fresh images.
    /* ── PASTE/DROP ANCHOR ───────────────────────────────────────────────
       "Paste it right in front of what I have selected": when cards are
       selected, newly imported items land DIRECTLY ABOVE the topmost selected
       card of the same type in the current view — no more pasting at the top
       and dragging down. With nothing selected, arrivals go to the top as
       always. Works in every sort mode (images freeze the visible order into
       the custom list, exactly like a drag-reorder does). */
    // HOVER beats selection: Ctrl+V while the mouse is over an image card on the
    // Storage front page puts the pasted image right IN FRONT of that card. The card is
    // captured the moment the paste fires (dialogs may cover it later).
    let pasteHoverCard = null;
    let lastPointerXY = null;
    document.addEventListener('mousemove', (e) => { lastPointerXY = [e.clientX, e.clientY]; }, { passive: true });
    function captureHoveredStorageCard() {
      try {
        // Only on the Storage front page (root), and only for Images: not inside folders, not videos/links
        if (!lastPointerXY || currentFolderId) return null;
        const el = document.elementFromPoint(lastPointerXY[0], lastPointerXY[1]);
        return el ? el.closest('#imagesGalleryContainer [id^="imgCard_"]') : null;
      } catch (e) { return null; }
    }
    function pasteAnchorId(type) {
      const prefix = (type === 'image') ? 'imgCard_' : 'linkCard_';
      if (pasteHoverCard && pasteHoverCard.id.startsWith(prefix)) return pasteHoverCard.id.slice(prefix.length);
      try {
        if (typeof selectedItemKeys === 'undefined' || selectedItemKeys.size === 0) return null;
        const sel = (type === 'image')
          ? '#imagesGalleryContainer [id^="imgCard_"], #storageVideosContainer [id^="imgCard_"]'
          : '#storageLinksGrid [id^="linkCard_"]';
        const prefix = (type === 'image') ? 'imgCard_' : 'linkCard_';
        const cards = document.querySelectorAll(sel);
        for (const c of cards) {
          const id = c.id.slice(prefix.length);
          if (selectedItemKeys.has(type + ':' + id)) return id;
        }
        return null;
      } catch (e) { return null; }
    }

    async function saveImagesDirectly(files, targetFolderId) {
      // Videos keep their native File/Blob — no FileReader, no base64, instant
      // even for hundreds of clips. Images still become dataURLs (they ride
      // along in the manual JSON backup; imported video files deliberately do not).
      const vidFiles = files.filter(f => (f.type || '').startsWith('video/'));
      const imgFiles = files.filter(f => !(f.type || '').startsWith('video/'));

      // Parse everything first so duplicates can be detected BEFORE anything is saved
      const parsedAll = [];
      for (const file of imgFiles) {
        const parsed = await readFileAsDataUrl(file);
        if (parsed) parsedAll.push(parsed);
      }
      for (const file of vidFiles) {
        parsedAll.push({
          kind: 'video',
          name: String(file.name || 'video').replace(/\.[^/.]+$/, ''),
          mime: file.type || 'video/mp4',
          size: file.size || 0,
          blob: file
        });
      }
      if (parsedAll.length === 0) return;

      const existingImgs = await getAllImagesDB();
      const inScope = (rec) => {
        const fl = folderListOf(rec);
        return targetFolderId ? fl.includes(targetFolderId) : fl.length === 0;
      };
      const isDup = (p) => existingImgs.some(i => inScope(i) && (p.kind === 'video'
        ? (i.kind === 'video' && i.name === p.name && (i.size || 0) === (p.size || 0))
        : i.dataUrl === p.dataUrl));
      const dupCount = parsedAll.filter(p => isDup(p)).length;

      let toSave = parsedAll;
      if (dupCount > 0) {
        const where = targetFolderId ? 'this folder' : 'Storage Root';
        const freshCount = parsedAll.length - dupCount;
        const msg = `${dupCount} of ${parsedAll.length} file${parsedAll.length > 1 ? 's' : ''} already exist${dupCount === 1 ? 's' : ''} in ${where}. ` +
          (freshCount > 0
            ? `Proceed = add all ${parsedAll.length} anyway (duplicate copies included) • Cancel = add only the ${freshCount} new one${freshCount > 1 ? 's' : ''}.`
            : 'Proceed = add duplicate copies anyway • Cancel = add nothing.');
        const proceed = await askDuplicateWarning(msg);
        if (!proceed) {
          toSave = parsedAll.filter(p => !isDup(p));
          if (toSave.length === 0) {
            showToast(`Skipped — ${dupCount} duplicate file${dupCount > 1 ? 's' : ''} not added`);
            return;
          }
        }
      }

      const createdIds = [];
      // Anchor: topmost selected image card of THIS view (same folder scope)
      const imgAnchorId = ((targetFolderId || null) === (currentFolderId || null)) ? pasteAnchorId('image') : null;
      let order = getCustomImageOrder();
      let anchorIdx = -1;
      let prePasteOrderSnapshot = null;
      const prePasteSort = currentImageSort;
      if (imgAnchorId) {
        const viewIds = visibleStorageMediaIds();
        prePasteOrderSnapshot = [...order];
        order = viewIds.concat(order.filter(id => !viewIds.includes(id)));
        anchorIdx = order.indexOf(imgAnchorId);
        if (anchorIdx < 0) anchorIdx = 0;
      }
      for (const parsed of toSave) {
        const newId = 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
        const imageRecord = parsed.kind === 'video'
          ? {
            id: newId,
            name: parsed.name,
            kind: 'video',
            mime: parsed.mime,
            size: parsed.size,
            videoBlob: parsed.blob,
            timestamp: Date.now(),
            folderId: targetFolderId || null,
            folderIds: targetFolderId ? [targetFolderId] : []
          }
          : {
            id: newId,
            name: parsed.name,
            dataUrl: parsed.dataUrl,
            kind: parsed.kind || 'image',
            mime: parsed.mime || '',
            timestamp: Date.now(),
            folderId: targetFolderId || null,
            folderIds: targetFolderId ? [targetFolderId] : []
          };
        await saveImageDB(imageRecord);
        createdIds.push(newId);
        if (anchorIdx >= 0) order.splice(anchorIdx++, 0, newId); // in front of the selection, batch keeps paste order
        else order.unshift(newId);
      }
      saveCustomImageOrder(order);
      if (imgAnchorId && prePasteSort !== 'custom') {
        // the frozen visible order is now the truth — flip the grid to Custom
        // (exactly what a manual drag-reorder does) so the position sticks
        currentImageSort = 'custom';
        try { localStorage.setItem(STORAGE_SORT_KEY, 'custom'); } catch (e) {}
        const sortSelect = document.getElementById('storageSortSelect');
        if (sortSelect) sortSelect.value = 'custom';
      }

      pushUndo({
        type: 'IMPORT_IMAGES',
        description: `Imported ${createdIds.length} ${toSave.some(p => p.kind === 'video') ? 'media file' : 'image'}${createdIds.length > 1 ? 's' : ''}`,
        undo: async () => {
          for (const id of createdIds) {
            await deleteImageDB(id);
          }
          if (prePasteOrderSnapshot) {
            // anchored paste: roll the order AND the sort mode fully back
            saveCustomImageOrder(prePasteOrderSnapshot);
            currentImageSort = prePasteSort;
            try { localStorage.setItem(STORAGE_SORT_KEY, prePasteSort); } catch (e) {}
            const ss = document.getElementById('storageSortSelect');
            if (ss) ss.value = prePasteSort;
          } else {
            const curOrder = getCustomImageOrder().filter(id => !createdIds.includes(id));
            saveCustomImageOrder(curOrder);
          }
          await loadStorageView();
        }
      });

      await loadStorageView();
      showToast(`Saved ${createdIds.length} ${toSave.some(p => p.kind === 'video') ? 'media file' : 'image'}${createdIds.length > 1 ? 's' : ''} (Ctrl+Z to Undo)`);
    }

    /* ========================================================== */
    /* TXT LINK-FILE IMPORT ENGINE                                 */
    /* Drop / upload / paste a .txt full of links → every URL is   */
    /* auto-detected, deduped and saved with a default auto name.  */
    /* ========================================================== */

    function readFileAsText(file) {
      return new Promise((resolve) => {
        if (!file) return resolve('');
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result || '');
        reader.onerror = () => resolve('');
        reader.readAsText(file);
      });
    }

    // Pulls every http(s) URL (and bare www. address) out of arbitrary text
    function extractUrlsFromText(text) {
      if (!text) return [];
      const found = [];
      let m;
      const reFull = /https?:\/\/[^\s<>"'()\[\]{},;|\\^]+/gi;
      while ((m = reFull.exec(text)) !== null) found.push(m[0]);
      const reWww = /(?:^|[\s<"'(\[])((?:www\.)[^\s<>"'()\[\]{},;|\\^]+)/gi;
      while ((m = reWww.exec(text)) !== null) found.push('https://' + m[1]);

      const cleaned = [];
      const seen = new Set();
      for (let u of found) {
        u = u.replace(/[.,;:!?]+$/g, ''); // trailing sentence punctuation
        if (!u) continue;
        try {
          const parsed = new URL(u);
          if (!/^https?:$/i.test(parsed.protocol)) continue;
        } catch { continue; }
        if (seen.has(u)) continue;
        seen.add(u);
        cleaned.push(u);
      }
      return cleaned;
    }

    // Default auto name: descriptive path slug when present ("Hot Clip One"),
    // otherwise the capitalized domain ("Example") — same spirit as the
    // existing auto-title in the Add Link modal.
    function deriveAutoLinkName(url) {
      try {
        const u = new URL(url);
        const domain = u.hostname.replace(/^www\./i, '');
        const segments = u.pathname.split('/').filter(Boolean);
        for (let i = segments.length - 1; i >= 0; i--) {
          let seg = segments[i];
          try { seg = decodeURIComponent(seg); } catch {}
          seg = seg.replace(/\.[a-z0-9]{2,5}$/i, '');            // strip file extensions
          seg = seg.replace(/[+_-]+/g, ' ').replace(/\s+/g, ' ').trim();
          if (seg.length < 4) continue;
          if (!/[a-z]{3,}/i.test(seg)) continue;                  // must contain real letters
          if (/^[0-9a-f\s]+$/i.test(seg)) continue;               // skip hex-ish ids
          const words = seg.split(' ').filter(Boolean);
          if (!words.some(w => /[a-z]/i.test(w) && w.length > 2)) continue;
          const nice = words.map(w => /^[a-z]/i.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(' ');
          return nice.slice(0, 70);
        }
        const base = domain.split('.')[0] || domain;
        return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Link';
      } catch {
        return 'Link';
      }
    }

    // Imports every detected URL into the ACTIVE directory (Root or open folder),
    // never creating folders. Duplicate URLs (already stored, or repeated inside
    // the same text) are skipped. One combined Ctrl+Z entry removes the whole batch.
    async function importLinksFromText(text, sourceLabel) {
      const urls = extractUrlsFromText(text);
      if (urls.length === 0) {
        showToast('No links found in ' + (sourceLabel || 'text'));
        return;
      }

      const links = getStorageLinks();
      const existing = new Set(links.map(l => l.url));
      const dupUrls = urls.filter(u => existing.has(u));
      const freshUrls = urls.filter(u => !existing.has(u));

      // Duplicate gate: Proceed imports EVERYTHING (duplicates included),
      // Cancel imports only the fresh links
      let importUrls = freshUrls;
      let forcedDupes = false;
      if (dupUrls.length > 0) {
        const msg = `${dupUrls.length} of ${urls.length} link${urls.length > 1 ? 's' : ''} already exist${dupUrls.length === 1 ? 's' : ''} in storage. ` +
          (freshUrls.length > 0
            ? `Proceed = import all ${urls.length} anyway (duplicates included) • Cancel = import only the ${freshUrls.length} new one${freshUrls.length > 1 ? 's' : ''}.`
            : 'Proceed = import duplicate copies anyway • Cancel = import nothing.');
        const proceed = await askDuplicateWarning(msg);
        if (proceed) { importUrls = urls; forcedDupes = true; }
        if (importUrls.length === 0) {
          showToast(`Import cancelled — all ${urls.length} link${urls.length > 1 ? 's' : ''} already in storage`);
          return;
        }
      }

      const created = [];
      const now = Date.now();
      const seen = new Set();
      for (const url of importUrls) {
        if (seen.has(url)) continue; // never double-add within the same batch
        seen.add(url);
        created.push({
          id: newLinkId(),
          url,
          title: deriveAutoLinkName(url),
          folderId: currentFolderId || null,
          folderIds: currentFolderId ? [currentFolderId] : [],
          timestamp: now + created.length // keep file order stable in newest-sort
        });
      }

      if (created.length === 0) return;

      // With a selected link card, pasted links land right IN FRONT OF the
      // topmost selected one (same folder view); otherwise they go to the top.
      const linkAnchorId = pasteAnchorId('link');
      const linkAnchorIdx = linkAnchorId ? links.findIndex(l => l.id === linkAnchorId) : -1;
      if (linkAnchorIdx >= 0) links.splice(linkAnchorIdx, 0, ...created);
      else links.unshift(...created);
      saveStorageLinks(links);
      await loadStorageView();

      const createdIds = created.map(r => r.id);
      pushUndo({
        type: 'ADD_LINKS_FROM_TEXT',
        description: `Imported ${created.length} link(s) from ${sourceLabel || 'text'}`,
        undo: async () => {
          saveStorageLinks(getStorageLinks().filter(l => !createdIds.includes(l.id)));
          await loadStorageView();
        }
      });

      // Kick off preview resolution (X resolver for X posts, og-scrape queue for everything else)
      created.forEach(rec => {
        if (extractXPostInfo(rec.url)) resolveXPostMedia(rec);
        else if (!siteOf(rec.url)) queueGenericPreview(rec);
        // site links: poster+stream resolve is armed by card visibility (render)
      });

      const dupeNote = forcedDupes ? ' (duplicates included)' : (dupUrls.length > 0 ? ` (${dupUrls.length} duplicate${dupUrls.length > 1 ? 's' : ''} skipped)` : '');
      showToast(`Imported ${created.length} link${created.length > 1 ? 's' : ''} from ${sourceLabel || 'text'}${dupeNote} (Ctrl+Z to Undo)`);
    }

    // Handles batch import for actual directories dragged/dropped from OS
    async function importFilesBatch(fileList, suggestedFolderName = null) {
      const files = Array.from(fileList);
      const textFiles = files.filter(f => /\.txt$/i.test(f.name || '') || f.type === 'text/plain');
      const validFiles = files.filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'));

      // .txt files → auto-detect and import every link inside
      if (textFiles.length > 0) {
        let combined = '';
        for (const tf of textFiles) combined += (await readFileAsText(tf)) + '\n';
        const label = textFiles.length === 1 ? (textFiles[0].name || 'text file') : `${textFiles.length} text files`;
        await importLinksFromText(combined, label);
      }

      if (validFiles.length === 0) return;

      let targetFolderId = currentFolderId;
      let createdFolderId = null;

      // Only create a folder if an explicit folder name was detected from directory drag
      if (!targetFolderId && suggestedFolderName) {
        const folders = getStorageFolders();
        const newFolder = {
          id: 'fld_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          name: suggestedFolderName,
          createdAt: Date.now()
        };
        folders.push(newFolder);
        saveStorageFolders(folders);
        targetFolderId = newFolder.id;
        createdFolderId = newFolder.id;
      }

      await saveImagesDirectly(validFiles, targetFolderId);
    }

    // Standard file upload: saves directly into active folder or root (no new folder created).
    // Also accepts .txt link lists → every URL inside is auto-detected and imported.
    async function handleFileUpload(e) {
      const files = Array.from(e.target.files || []);
      const textFiles = files.filter(f => /\.txt$/i.test(f.name || '') || f.type === 'text/plain');
      const imageFiles = files.filter(f => f.type.startsWith('image/'));
      const videoFiles = files.filter(f => f.type.startsWith('video/'));

      if (textFiles.length > 0) {
        let combined = '';
        for (const tf of textFiles) combined += (await readFileAsText(tf)) + '\n';
        const label = textFiles.length === 1 ? (textFiles[0].name || 'text file') : `${textFiles.length} text files`;
        await importLinksFromText(combined, label);
      }
      const mediaFiles = imageFiles.concat(videoFiles);
      if (mediaFiles.length > 0) {
        await saveImagesDirectly(mediaFiles, currentFolderId);
      }
      e.target.value = '';
    }

    // Paste from clipboard: images save directly into active folder or root (no "Screenshots" folder).
    // Pasted TEXT containing links (while Storage is open, and not while typing in a field)
    // auto-imports every detected URL.
    window.addEventListener('paste', async (e) => {
      if (coverArmed) return;   // cover paste flow owns this event — never import covers into Storage
      pasteHoverCard = captureHoveredStorageCard();
      try { await handleStoragePaste(e); } finally { pasteHoverCard = null; }
    });
    async function handleStoragePaste(e) {
      const items = (e.clipboardData || window.clipboardData)?.items;
      const imageFiles = [];
      if (items) {
        for (const item of items) {
          if (item.type && (item.type.indexOf('image/') === 0 || item.type.indexOf('video/') === 0)) {
            const blob = item.getAsFile();
            if (blob) imageFiles.push(blob);
          }
        }
      }
      if (imageFiles.length > 0) {
        await saveImagesDirectly(imageFiles, currentFolderId);
        return;
      }

      // Text paste → link auto-detection (Storage view only, never while typing in inputs)
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
      const storageView = document.getElementById('view-storage');
      if (!storageView || storageView.classList.contains('hidden')) return;
      const text = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
      if (!text || !/(https?:\/\/|www\.)/i.test(text)) return;
      const detected = extractUrlsFromText(text);
      if (detected.length === 0) return;
      e.preventDefault();
      await importLinksFromText(text, 'pasted text');
    }

    // Deep directory scanner for dropped entries (Drag and drop folders directly from OS)
    async function readDirectoryEntry(dirEntry) {
      const dirReader = dirEntry.createReader();
      let entries = [];
      const readBatch = () => new Promise((resolve) => {
        dirReader.readEntries((results) => {
          if (!results.length) resolve(entries);
          else {
            entries = entries.concat(results);
            readBatch().then(resolve);
          }
        }, () => resolve(entries));
      });

      const childEntries = await readBatch();
      const files = [];

      for (const entry of childEntries) {
        if (entry.isFile) {
          const file = await new Promise(r => entry.file(r, () => r(null)));
          if (file) files.push(file);
        } else if (entry.isDirectory) {
          const nested = await readDirectoryEntry(entry);
          files.push(...nested);
        }
      }
      return files;
    }

    // Drop Zone Listener with Folder-Entry Inspection
    const dropZone = document.getElementById('dropZone');
    ['dragenter', 'dragover'].forEach(eventName => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.add('border-sky-500', 'bg-sky-950/20');
      });
    });
    ['dragleave', 'drop'].forEach(eventName => {
      dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.remove('border-sky-500', 'bg-sky-950/20');
      });
    });

    dropZone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropZone.classList.remove('border-sky-500', 'bg-sky-950/20');

      const items = e.dataTransfer.items;
      if (items && items.length > 0) {
        let processedAnyEntry = false;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.webkitGetAsEntry) {
            const entry = item.webkitGetAsEntry();
            if (entry) {
              processedAnyEntry = true;
              if (entry.isDirectory) {
                const files = await readDirectoryEntry(entry);
                await importFilesBatch(files, entry.name);
              } else if (entry.isFile) {
                const file = await new Promise(r => entry.file(r, () => r(null)));
                if (file) await importFilesBatch([file]);
              }
            }
          }
        }
        if (processedAnyEntry) return;
      }

      // Fallback to standard files list
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        await importFilesBatch(files);
      }
    });

    function handleImageDragStart(e, imgId) {
      if (isSelectModeActive) { e.preventDefault(); return; } // Drag-reorder is disabled during batch selection
      currentDraggedImageId = imgId;
      e.dataTransfer.setData('text/plain', JSON.stringify({ id: imgId, type: 'image' }));
      e.dataTransfer.effectAllowed = 'move';
      const card = document.getElementById(`imgCard_${imgId}`);
      if (card) card.classList.add('opacity-50', 'scale-95');
    }

    function handleImageDragEnd(e) {
      const cards = document.querySelectorAll('.image-item-card');
      cards.forEach(c => c.classList.remove('opacity-50', 'scale-95', 'ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105'));
      currentDraggedImageId = null;
      stopAutoScroll();
    }

    /* GROUP drag-reorder (Select Mode): every selected link travels as one block */
    /* ── R85: ONE drag-reorder rule (images, vids, links, category tiles —
       single & group drags all obey it) ─────────────────────────────────
       • Normal drop: the dragged item/block lands DIRECTLY ABOVE (in front
         of) the drop target — always, no matter the drag direction.
       • Neighbor swap: if the target sat IMMEDIATELY BELOW the dragged item
         (or below the block's last member), the two trade places — the
         dragged item lands directly BELOW the target. That is what makes a
         one-step downward move actually move, instead of no-opping.
       Returns the new ordered id array, or null when there is nothing to do. */
    function applyReorderRule(order, draggedIds, targetId) {
      const dragSet = new Set(draggedIds);
      if (!order.includes(targetId)) return null;
      const idxs = [];
      order.forEach((id, i) => { if (dragSet.has(id)) idxs.push(i); });
      if (!idxs.length) return null;
      const tIdx = order.indexOf(targetId);
      const adjacentBelow = (tIdx === idxs[idxs.length - 1] + 1);
      const block = order.filter(id => dragSet.has(id)); // keeps group order
      const rest = order.filter(id => !dragSet.has(id));
      const tIdx2 = rest.indexOf(targetId);
      if (tIdx2 === -1) return null;
      rest.splice(adjacentBelow ? tIdx2 + 1 : tIdx2, 0, ...block);
      return rest;
    }

    async function handleLinkGroupDrop(e, targetLinkId, groupIds) {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      const targetCard = document.getElementById('linkCard_' + targetLinkId);
      if (targetCard) targetCard.classList.remove('ring-2', 'ring-violet-400', 'border-violet-400', 'scale-105');
      if (!groupIds || !groupIds.length || groupIds.includes(targetLinkId)) return;
      const links = getStorageLinks();
      const previousLinksSnapshot = [...links];
      // R85: visible card order is the truth; one rule decides placement
      const viewIds = [...document.querySelectorAll('#storageLinksGrid [id^="linkCard_"]')].map(c => c.id.slice('linkCard_'.length)).filter(id => links.some(l => l.id === id));
      const inView = groupIds.filter(id => viewIds.includes(id));
      if (!inView.length) return;
      const baseIds = viewIds.includes(targetLinkId) ? viewIds : links.map(l => l.id);
      const present = groupIds.filter(id => baseIds.includes(id));
      const remaining = applyReorderRule(baseIds, present, targetLinkId);
      if (!remaining) return;
      const groupItems = present.map(id => links.find(l => l.id === id)).filter(Boolean);
      const byId = new Map(links.map(l => [l.id, l]));
      const rest = links.filter(l => !remaining.includes(l.id));
      saveStorageLinks(remaining.map(id => byId.get(id)).concat(rest));
      renderStorageLinks();
      pushUndo({
        type: 'REORDER_LINKS',
        description: 'Re-arranged ' + groupItems.length + ' selected items',
        undo: async () => { saveStorageLinks(previousLinksSnapshot); renderStorageLinks(); }
      });
      showToast(groupItems.length + ' items re-arranged (Ctrl+Z to Undo)');
      currentDraggedLinkId = null;
      stopAutoScroll();
    }

    /* GROUP drag-reorder for images (Select Mode) */
    async function handleImageGroupDrop(e, targetImgId, groupIds) {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      const targetCard = document.getElementById('imgCard_' + targetImgId);
      if (targetCard) targetCard.classList.remove('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      if (!groupIds || !groupIds.length || groupIds.includes(targetImgId)) return;
      const allImages = await getAllImagesDB();
      const previousOrderSnapshot = [...getCustomImageOrder()];
      const previousSortMode = currentImageSort;
      // R85: freeze the visible order within the target's media section, then
      // apply the same one-rule placement (above target; adjacent neighbors swap).
      const viewIds = storageMediaCardIds(storageMediaContainerIdForCard(targetCard));
      const visibleIds = new Set(viewIds);
      const knownOrder = getCustomImageOrder();
      const base = viewIds.concat(knownOrder.filter(id => !viewIds.includes(id)));
      allImages.forEach(img => { if (!base.includes(img.id)) base.push(img.id); });
      const present = groupIds.filter(id => visibleIds.has(id));
      if (!present.length) return;
      const mediaLabel = targetCard && targetCard.dataset.mediaKind === 'video' ? 'videos' : 'images';
      const remaining = applyReorderRule(base, present, targetImgId);
      if (!remaining) return;
      saveCustomImageOrder(remaining);
      currentImageSort = 'custom';
      localStorage.setItem(STORAGE_SORT_KEY, 'custom');
      const sortSelect = document.getElementById('storageSortSelect');
      if (sortSelect) sortSelect.value = 'custom';
      pushUndo({
        type: 'REORDER_IMAGES',
        description: 'Re-arranged ' + present.length + ' selected ' + mediaLabel,
        undo: async () => {
          saveCustomImageOrder(previousOrderSnapshot);
          currentImageSort = previousSortMode;
          try { localStorage.setItem(STORAGE_SORT_KEY, previousSortMode); } catch (e) {}
          const ss = document.getElementById('storageSortSelect');
          if (ss) ss.value = previousSortMode;
          loadImagesFromDB();
        }
      });
      showToast(present.length + ' ' + mediaLabel + ' re-arranged (Ctrl+Z to Undo)');
      loadImagesFromDB();
      currentDraggedImageId = null;
      stopAutoScroll();
    }

    /* ========================================================== */
    /* FOLDER SHUFFLE: one-pass random playback + sticky unmute */
    /* ========================================================== */
    let theaterUserUnmuted = false;   // mute preference stays stable across video transitions
    let theaterUserVolume = 1;        // preserve the user's 0..1 player level when a video element is replaced
    let folderShuffleActive = false;
    let folderShuffleQueue = [];
    let folderShufflePtr = -1;
    let folderShuffleExhausted = false;
    let folderShufflePrefetch = null; // one native video ahead, promoted into the Theater stage on Next
    let folderShufflePrefetchWaiter = null;
    let folderShuffleSwapping = false; // true only while shuffle itself remounts the stage

    /* Shuffle spans the currently rendered Storage view: playable link cards
       (direct video, HLS, YouTube and site embeds) plus imported video records
       in the separate Uploaded Videos section below Images. Synthetic IDs keep
       IDB video files distinct from link IDs without changing the link-item API. */
    function folderShuffleItemKey(item) {
      return item && (item.__shuffleKey || item.id) || '';
    }

    function folderShuffleItemRoute(item) {
      if (item && item.__shuffleKind === 'imported-video') {
        const rec = item.record || currentStorageVideoRecords.find(x => x && x.id === item.imageId);
        const src = ensureVideoUrl(rec);
        return rec && src ? { kind: 'video', src, title: rec.name || 'Imported video' } : null;
      }
      return theaterItemRoute(item);
    }

    function folderPlayableItems() {
      const links = getStorageLinks();
      const visibleLinks = [...document.querySelectorAll('#storageLinksGrid [id^="linkCard_"]')]
        .map(c => links.find(l => l.id === c.id.slice('linkCard_'.length)))
        .filter(l => l && theaterItemRoute(l));
      const importedVideos = currentStorageVideoRecords
        .filter(rec => rec && rec.kind === 'video' && (rec.videoBlob || rec.dataUrl))
        .map(rec => ({
          id: STORAGE_VIDEO_SHUFFLE_PREFIX + rec.id,
          __shuffleKey: STORAGE_VIDEO_SHUFFLE_PREFIX + rec.id,
          __shuffleKind: 'imported-video',
          imageId: rec.id,
          record: rec,
          title: rec.name || 'Imported video'
        }));
      return visibleLinks.concat(importedVideos);
    }

    function shuffleIds(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function updateShuffleBtn() {
      const btn = document.getElementById('folderShuffleBtn');
      if (btn) {
        const has = folderPlayableItems().length > 0;
        btn.style.display = has ? 'flex' : 'none';
        btn.classList.toggle('bg-violet-500/25', folderShuffleActive);
        btn.classList.toggle('border-violet-400/60', folderShuffleActive);
        btn.classList.toggle('text-violet-200', folderShuffleActive);
        btn.classList.toggle('bg-slate-900/80', !folderShuffleActive);
        btn.classList.toggle('border-white/10', !folderShuffleActive);
        btn.classList.toggle('text-slate-300', !folderShuffleActive);
        const lbl = document.getElementById('folderShuffleBtnLabel');
        if (lbl) lbl.textContent = folderShuffleActive ? (folderShuffleExhausted ? 'Shuffle done' : 'Shuffling…') : 'Shuffle';
      }
      updateTheaterShuffleControls();
    }

    function clearFolderShufflePrefetchWaiter() {
      const waiter = folderShufflePrefetchWaiter;
      if (!waiter) return;
      folderShufflePrefetchWaiter = null;
      try {
        waiter.video.removeEventListener('canplaythrough', waiter.handler);
      } catch (e) {}
    }

    function clearFolderShufflePrefetch() {
      clearFolderShufflePrefetchWaiter();
      const pending = folderShufflePrefetch;
      folderShufflePrefetch = null;
      if (!pending || !pending.video) return;
      const video = pending.video;
      video.__asuPrefetching = true;
      video.__asuProgrammaticPause = true;
      try { video.pause(); } catch (e) {}
      try { video.removeAttribute('src'); } catch (e) {}
      try { video.load(); } catch (e) {}
      try { video.remove(); } catch (e) {}
    }

    function prefetchNextShuffleItem(currentReady) {
      if (!folderShuffleActive || folderShufflePtr < 0 || folderShufflePtr + 1 >= folderShuffleQueue.length) {
        clearFolderShufflePrefetch();
        return;
      }
      const nextKey = folderShuffleQueue[folderShufflePtr + 1];
      if (folderShufflePrefetch && folderShufflePrefetch.key === nextKey) return;
      if (folderShufflePrefetchWaiter && folderShufflePrefetchWaiter.key === nextKey &&
          folderShufflePrefetchWaiter.currentKey === folderShuffleQueue[folderShufflePtr]) return;
      clearFolderShufflePrefetch();

      const item = folderPlayableItems().find(candidate => folderShuffleItemKey(candidate) === nextKey);
      const route = item && folderShuffleItemRoute(item);
      if (!item || !route) return;
      if (route.kind === 'hls') {
        // Warm the lazy player library one track early; the manifest/segments
        // still start only when that queue item is promoted into Theater.
        const probe = document.createElement('video');
        if (!(probe.canPlayType && probe.canPlayType('application/vnd.apple.mpegurl')) && hlsJsState === null) {
          ensureHlsJs(() => {});
        }
        return;
      }
      // Native MP4/WebM and local Blob files can be buffered in a muted,
      // non-playing element. Remote embeds keep their own site-controlled loads.
      if (route.kind !== 'video') return;

      // Never steal bandwidth from what is playing: a remote clip must first have
      // enough buffered to play through (readyState 4) before the next one starts
      // downloading. Local Blob files cost no network and prefetch right away.
      const currentVideo = theaterVideoEl();
      const currentIsLocal = !!(currentVideo && /^blob:/.test(currentVideo.currentSrc || currentVideo.src || ''));
      if (currentVideo && currentVideo.isConnected && !currentIsLocal && currentVideo.readyState < 4) {
        const currentKey = folderShuffleQueue[folderShufflePtr];
        const waiter = { key: nextKey, currentKey, video: currentVideo, handler: null };
        waiter.handler = () => {
          try {
            currentVideo.removeEventListener('canplaythrough', waiter.handler);
          } catch (e) {}
          if (folderShufflePrefetchWaiter === waiter) folderShufflePrefetchWaiter = null;
          if (folderShuffleActive && folderShuffleQueue[folderShufflePtr] === currentKey &&
              theaterVideoEl() === currentVideo) prefetchNextShuffleItem(true);
        };
        folderShufflePrefetchWaiter = waiter;
        currentVideo.addEventListener('canplaythrough', waiter.handler);
        return;
      }

      const video = buildTheaterMediaEl('video', route.src, { prefetchOnly: true });
      video.dataset.shufflePrefetch = nextKey;
      video.setAttribute('aria-hidden', 'true');
      video.tabIndex = -1;
      video.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;max-width:1px;max-height:1px;opacity:0;pointer-events:none;z-index:-1;';
      document.body.appendChild(video);
      folderShufflePrefetch = { key: nextKey, src: route.src, video };
    }

    function takeFolderShufflePrefetch(itemKey, route) {
      clearFolderShufflePrefetchWaiter();
      const pending = folderShufflePrefetch;
      if (!pending) return null;
      if (pending.key !== itemKey || !route || route.kind !== 'video' || pending.src !== route.src || pending.video.__asuPrefetchFailed) {
        clearFolderShufflePrefetch();
        return null;
      }
      folderShufflePrefetch = null;
      return pending.video;
    }

    function toggleFolderShuffle() {
      if (folderShuffleActive) { stopFolderShuffle(true); return; }
      const items = folderPlayableItems();
      const keys = [...new Set(items.map(folderShuffleItemKey).filter(Boolean))];
      if (!keys.length) { showToast('Nothing playable in this Storage view'); return; }
      const firstKey = keys[Math.floor(Math.random() * keys.length)];
      const first = items.find(item => folderShuffleItemKey(item) === firstKey);
      const route = first && folderShuffleItemRoute(first);
      if (!first || !route) { showToast('Could not load a playable item'); return; }

      // Snapshot one unique, randomized pass. The chosen first item appears only
      // once, at the head; later additions do not sneak into this active run.
      folderShuffleQueue = [firstKey, ...shuffleIds(keys.filter(key => key !== firstKey))];
      folderShufflePtr = 0;
      folderShuffleExhausted = false;
      folderShuffleActive = true; // set before mount so video plays to its real ended event
      theaterListCtx = null;
      theaterSplit = null;
      currentTheaterList = folderShuffleQueue.slice();
      updateShuffleBtn();
      openTheater(route.kind, route.src, route.title || first.title || 'Video', first.url || route.src,
        storageLastSeenKeyForTheaterItemId(firstKey));
      syncTheaterIndex(firstKey);
      prefetchNextShuffleItem();
      showToast('Shuffle ON — one pass through everything playable in this Storage view');
    }

    function stopFolderShuffle(toast) {
      const currentKey = folderShufflePtr >= 0 ? folderShuffleQueue[folderShufflePtr] : '';
      clearFolderShufflePrefetch();
      const modal = document.getElementById('theaterModal');
      const keepTheaterOpen = !!modal && !modal.classList.contains('hidden');
      folderShuffleActive = false;
      folderShuffleQueue = [];
      folderShufflePtr = -1;
      folderShuffleExhausted = false;
      if (!theaterListCtx) {
        currentTheaterList = folderPlayableItems().map(folderShuffleItemKey);
        theaterIndex = keepTheaterOpen && currentKey ? currentTheaterList.indexOf(currentKey) : -1;
      }
      const v = theaterVideoEl();
      if (v) { try { v.loop = true; } catch {} }
      updateShuffleBtn();
      updateTheaterNavUI();
      if (toast) showToast('Shuffle OFF');
    }

    function finishFolderShuffleQueue() {
      clearFolderShufflePrefetch();
      if (!folderShuffleExhausted) {
        folderShuffleExhausted = true;
        updateShuffleBtn();
        showToast('Shuffle queue finished — Theater stays open. Rewind to replay the previous track.');
      }
      updateTheaterShuffleControls();
    }

    function shuffleAdvance() {
      if (!folderShuffleActive) return;
      const items = folderPlayableItems();
      while (folderShufflePtr + 1 < folderShuffleQueue.length) {
        const nextIndex = folderShufflePtr + 1;
        const key = folderShuffleQueue[nextIndex];
        const item = items.find(candidate => folderShuffleItemKey(candidate) === key);
        const route = item && folderShuffleItemRoute(item);
        if (!item || !route) {
          // Drop an item removed from this Storage view; keep the pointer on
          // the currently playing item so Rewind/Next remain aligned.
          folderShuffleQueue.splice(nextIndex, 1);
          currentTheaterList = folderShuffleQueue.slice();
          continue;
        }
        folderShufflePtr = nextIndex;
        folderShuffleExhausted = false;
        updateShuffleBtn();
        swapTheaterVideoForShuffle(item, route);
        return;
      }
      finishFolderShuffleQueue(); // one pass only: never reshuffle/re-queue played or skipped items
    }

    function shuffleRewind() {
      if (!folderShuffleActive || folderShufflePtr <= 0) return;
      const items = folderPlayableItems();
      let index = folderShufflePtr - 1;
      while (index >= 0) {
        const key = folderShuffleQueue[index];
        const item = items.find(candidate => folderShuffleItemKey(candidate) === key);
        const route = item && folderShuffleItemRoute(item);
        if (!item || !route) {
          // Removing a missing entry before the current one shifts the current
          // pointer left by one without changing which item is on screen.
          folderShuffleQueue.splice(index, 1);
          currentTheaterList = folderShuffleQueue.slice();
          folderShufflePtr--;
          if (theaterIndex > index) theaterIndex--;
          index--;
          continue;
        }
        folderShufflePtr = index;
        folderShuffleExhausted = false;
        updateShuffleBtn();
        swapTheaterVideoForShuffle(item, route);
        return;
      }
      updateTheaterShuffleControls();
    }

    function swapTheaterVideoForShuffle(item, routeOverride) {
      const route = routeOverride || folderShuffleItemRoute(item);
      if (!route) return; // item is not playable right now — a later advance skips it
      const itemKey = folderShuffleItemKey(item);
      const preloadedMediaEl = route.kind === 'video' ? takeFolderShufflePrefetch(itemKey, route) : null;
      if (route.kind !== 'video') clearFolderShufflePrefetch();
      const modal = document.getElementById('theaterModal');
      folderShuffleSwapping = true;
      try {
        theaterListCtx = null;
        theaterSplit = null;
        if (modal) modal.classList.remove('hidden');
        mountTheaterPlayer(route.kind, route.src, route.title || item.title || 'Video', item.url || route.src,
          storageLastSeenKeyForTheaterItemId(itemKey), preloadedMediaEl);
      } finally {
        folderShuffleSwapping = false;
      }
      syncTheaterIndex(itemKey);
      prefetchNextShuffleItem();
    }

    function handleLinkDragStart(e, linkId) {
      if (isSelectModeActive) { e.preventDefault(); return; } // Drag-reorder is disabled during batch selection
      currentDraggedLinkId = linkId;
      e.dataTransfer.setData('text/plain', JSON.stringify({ id: linkId, type: 'link' }));
      e.dataTransfer.effectAllowed = 'move';
      const card = document.getElementById(`linkCard_${linkId}`);
      if (card) card.classList.add('opacity-50', 'scale-95');
    }

    function handleLinkDragEnd(e) {
      const cards = document.querySelectorAll('[id^="linkCard_"]');
      cards.forEach(c => c.classList.remove('opacity-50', 'scale-95', 'ring-2', 'ring-violet-400', 'border-violet-400', 'scale-105'));
      currentDraggedLinkId = null;
      stopAutoScroll();
    }

    function handleLinkCardDragOver(e, targetLinkId) {
      if (!currentDraggedLinkId || currentDraggedLinkId === targetLinkId) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const targetCard = document.getElementById(`linkCard_${targetLinkId}`);
      if (targetCard) {
        targetCard.classList.add('ring-2', 'ring-violet-400', 'border-violet-400', 'scale-105');
      }
    }

    function handleLinkCardDragLeave(e, targetLinkId) {
      const targetCard = document.getElementById(`linkCard_${targetLinkId}`);
      if (targetCard) {
        targetCard.classList.remove('ring-2', 'ring-violet-400', 'border-violet-400', 'scale-105');
      }
    }

    async function handleLinkCardDrop(e, targetLinkId) {
      e.preventDefault();
      e.stopPropagation();

      const targetCard = document.getElementById(`linkCard_${targetLinkId}`);
      if (targetCard) {
        targetCard.classList.remove('ring-2', 'ring-violet-400', 'border-violet-400', 'scale-105');
      }

      let draggedId = null;
      try {
        const payload = JSON.parse(e.dataTransfer.getData('text/plain'));
        if (payload.type === 'link') draggedId = payload.id;
      } catch {
        draggedId = currentDraggedLinkId;
      }

      if (!draggedId || draggedId === targetLinkId) return;

      const links = getStorageLinks();
      const previousLinksSnapshot = [...links];
      // R85: edit the order the user actually SEES (rendered cards), then
      // persist: visible items in their new order first, every other record
      // (other folders etc.) keeps its relative place. One rule decides where
      // the dragged card lands — above the target, unless they were immediate
      // neighbors (then they swap).
      const viewIds = [...document.querySelectorAll('#storageLinksGrid [id^="linkCard_"]')].map(c => c.id.slice('linkCard_'.length)).filter(id => links.some(l => l.id === id));
      const baseIds = (viewIds.includes(draggedId) && viewIds.includes(targetLinkId)) ? viewIds : links.map(l => l.id);
      const nextIds = applyReorderRule(baseIds, [draggedId], targetLinkId);

      if (nextIds) {
        const byId = new Map(links.map(l => [l.id, l]));
        const rest = links.filter(l => !nextIds.includes(l.id));
        saveStorageLinks(nextIds.map(id => byId.get(id)).concat(rest));
        renderStorageLinks();

        pushUndo({
          type: 'REORDER_LINKS',
          description: 'Re-ordered links',
          undo: async () => {
            saveStorageLinks(previousLinksSnapshot);
            renderStorageLinks();
          }
        });

        showToast('Link re-arranged (Ctrl+Z to Undo)');
      }

      currentDraggedLinkId = null;
      stopAutoScroll();
    }

    /* Direct Image-to-Image Drag Reordering */
    function handleImageCardDragOver(e, targetImgId) {
      if (!currentDraggedImageId || currentDraggedImageId === targetImgId) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const targetCard = document.getElementById(`imgCard_${targetImgId}`);
      if (targetCard) {
        targetCard.classList.add('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      }
    }

    function handleImageCardDragLeave(e, targetImgId) {
      const targetCard = document.getElementById(`imgCard_${targetImgId}`);
      if (targetCard) {
        targetCard.classList.remove('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      }
    }

    async function handleImageCardDrop(e, targetImgId) {
      e.preventDefault();
      e.stopPropagation();

      const targetCard = document.getElementById(`imgCard_${targetImgId}`);
      if (targetCard) {
        targetCard.classList.remove('ring-2', 'ring-sky-400', 'border-sky-400', 'scale-105');
      }

      let draggedId = null;
      try {
        const payload = JSON.parse(e.dataTransfer.getData('text/plain'));
        if (payload.type === 'image') draggedId = payload.id;
      } catch {
        draggedId = currentDraggedImageId;
      }

      if (!draggedId || draggedId === targetImgId) return;
      const draggedCard = document.getElementById('imgCard_' + draggedId);
      if (draggedCard && targetCard &&
          storageMediaContainerIdForCard(draggedCard) !== storageMediaContainerIdForCard(targetCard)) return;
      const mediaLabel = targetCard && targetCard.dataset.mediaKind === 'video' ? 'video' : 'image';

      const allImages = await getAllImagesDB();
      const previousOrderSnapshot = [...getCustomImageOrder()];
      const previousSortMode = currentImageSort;

      // R85: freeze the visible order within this media section as the edit
      // base, so a drop lands where the user was looking (above or neighbor-swap).
      const viewIds = storageMediaCardIds(storageMediaContainerIdForCard(targetCard));
      const knownOrder = getCustomImageOrder();
      const base = viewIds.concat(knownOrder.filter(id => !viewIds.includes(id)));
      allImages.forEach(img => { if (!base.includes(img.id)) base.push(img.id); });

      const order = applyReorderRule(base, [draggedId], targetImgId);

      if (order) {
        saveCustomImageOrder(order);

        currentImageSort = 'custom';
        localStorage.setItem(STORAGE_SORT_KEY, 'custom');
        const sortSelect = document.getElementById('storageSortSelect');
        if (sortSelect) sortSelect.value = 'custom';

        pushUndo({
          type: 'REORDER_IMAGES',
          description: 'Re-arranged ' + mediaLabel + 's',
          undo: async () => {
            saveCustomImageOrder(previousOrderSnapshot);
            currentImageSort = previousSortMode;
            try { localStorage.setItem(STORAGE_SORT_KEY, previousSortMode); } catch (e) {}
            const ss = document.getElementById('storageSortSelect');
            if (ss) ss.value = previousSortMode;
            loadImagesFromDB();
          }
        });

        showToast(mediaLabel.charAt(0).toUpperCase() + mediaLabel.slice(1) + ' re-arranged (Ctrl+Z to Undo)');
        loadImagesFromDB();
      }

      currentDraggedImageId = null;
      stopAutoScroll();
    }

    /* Drag over Folder / Root breadcrumbs */
    function handleFolderDragOver(e, el) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      el.classList.add('border-sky-400', 'bg-sky-500/20', 'ring-2', 'ring-sky-500/40');
    }

    function handleFolderDragLeave(e, el) {
      el.classList.remove('border-sky-400', 'bg-sky-500/20', 'ring-2', 'ring-sky-500/40');
    }

    async function handleFolderDrop(e, targetFolderId) {
      e.preventDefault();
      e.stopPropagation();
      const folderEl = e.currentTarget;
      if (folderEl) {
        folderEl.classList.remove('border-sky-400', 'bg-sky-500/20', 'ring-2', 'ring-sky-500/40');
      }

      let payload = null;
      try {
        const raw = e.dataTransfer.getData('text/plain');
        payload = JSON.parse(raw);
      } catch {
        if (currentDraggedImageId) payload = { id: currentDraggedImageId, type: 'image' };
        else if (currentDraggedLinkId) payload = { id: currentDraggedLinkId, type: 'link' };
      }

      if (!payload || !payload.id) return;

      const folders = getStorageFolders();
      const folder = folders.find(f => f.id === targetFolderId);
      const folderName = folder ? folder.name : 'Storage Root';

      /* INDEPENDENCE MODEL: dropping COPIES the item into the destination.
         The source record is never mutated — Root items and folder items are
         separate records living their own independent lives. */

      if (payload.type === 'image') {
        const images = await getAllImagesDB();
        const srcImg = images.find(img => img.id === payload.id);
        if (!srcImg) return;

        if (targetFolderId) {
          if (folderListOf(srcImg).includes(targetFolderId)) {
            showToast(`Already inside "${folderName}"`);
          } else {
            const copyId = await copyImageIntoFolder(srcImg, targetFolderId);
            if (copyId) {
              pushUndo({
                type: 'COPY_IMAGE_TO_FOLDER',
                description: `Added "${srcImg.name || 'image'}" to "${folderName}"`,
                undo: async () => {
                  await deleteImageDB(copyId);
                  saveCustomImageOrder(getCustomImageOrder().filter(x => x !== copyId));
                  await loadStorageView();
                }
              });
              showToast(`Added to "${folderName}" (Ctrl+Z to Undo)`);
            } else {
              showToast(`Already inside "${folderName}"`);
            }
          }
        } else {
          // Dropped on the "/ Root" breadcrumb: create an independent Root twin (if missing)
          const rootTwin = images.find(o => folderListOf(o).length === 0 && o.name === srcImg.name && o.dataUrl === srcImg.dataUrl);
          if (rootTwin) {
            showToast('Already exists at Storage Root');
          } else {
            const copyId = newImageId();
            await saveImageDB({
              id: copyId,
              name: srcImg.name,
              dataUrl: srcImg.dataUrl,
              timestamp: Date.now(),
              folderId: null,
              folderIds: []
            });
            const order = getCustomImageOrder();
            order.unshift(copyId);
            saveCustomImageOrder(order);

            pushUndo({
              type: 'COPY_IMAGE_TO_ROOT',
              description: `Copied "${srcImg.name || 'image'}" to Root`,
              undo: async () => {
                await deleteImageDB(copyId);
                saveCustomImageOrder(getCustomImageOrder().filter(x => x !== copyId));
                await loadStorageView();
              }
            });
            showToast('Copied to Storage Root (Ctrl+Z to Undo)');
          }
        }
      } else if (payload.type === 'link') {
        const links = getStorageLinks();
        const srcLink = links.find(l => l.id === payload.id);
        if (!srcLink) return;

        if (targetFolderId) {
          if (folderListOf(srcLink).includes(targetFolderId)) {
            showToast(`Already inside "${folderName}"`);
          } else {
            const copyId = copyLinkIntoFolder(srcLink, targetFolderId);
            if (copyId) {
              pushUndo({
                type: 'COPY_LINK_TO_FOLDER',
                description: `Added "${srcLink.title || 'link'}" to "${folderName}"`,
                undo: async () => {
                  saveStorageLinks(getStorageLinks().filter(l => l.id !== copyId));
                  await loadStorageView();
                }
              });
              showToast(`Added link to "${folderName}" (Ctrl+Z to Undo)`);
            } else {
              showToast(`Already inside "${folderName}"`);
            }
          }
        } else {
          const rootTwin = links.find(o => folderListOf(o).length === 0 && o.url === srcLink.url);
          if (rootTwin) {
            showToast('Already exists at Storage Root');
          } else {
            const copyId = newLinkId();
            const fresh = getStorageLinks();
            fresh.unshift({ ...srcLink, id: copyId, timestamp: Date.now(), folderId: null, folderIds: [] });
            saveStorageLinks(fresh);

            pushUndo({
              type: 'COPY_LINK_TO_ROOT',
              description: `Copied "${srcLink.title || 'link'}" to Root`,
              undo: async () => {
                saveStorageLinks(getStorageLinks().filter(l => l.id !== copyId));
                await loadStorageView();
              }
            });
            showToast('Copied link to Storage Root (Ctrl+Z to Undo)');
          }
        }
      }

      loadStorageView();
      currentDraggedImageId = null;
      currentDraggedLinkId = null;
    }

    let currentLightboxImageId = null;

    async function openLightbox(id) {
      const items = await getAllImagesDB();
      const found = items.find(i => i.id === id);
      if (!found) return;

      // Fresh open always resets split-view + animation state
      const stage = document.getElementById('lightboxStage');
      const oldWrap = document.getElementById('lightboxSplitWrap');
      if (oldWrap) oldWrap.remove();
      lightboxSplit = null;
      lightboxAnimating = false;

      // Guarantee the single-view img layer exists (split mode can consume it)
      let img = document.getElementById('lightboxImg');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        if (stage) stage.appendChild(img);
      }
      img.className = 'lb-layer object-contain';
      lbResetZoom();

      currentLightboxImageId = found.id;
      lightboxIndex = currentLightboxList.indexOf(id);

      // VIDEO branch: swap the img layer for a <video controls> layer
      let lbVideo = document.getElementById('lightboxVideo');
      if (found.kind === 'video') {
        pauseHeavyLoops('lightbox-video'); // give local playback the decode/CPU budget
        if (!lbVideo) {
          lbVideo = document.createElement('video');
          lbVideo.id = 'lightboxVideo';
          lbVideo.className = 'lb-layer object-contain';
          lbVideo.controls = true; lbVideo.autoplay = true; lbVideo.muted = true; lbVideo.loop = true;
          try { lbVideo.playsInline = true; } catch (e) {}
          lbVideo.addEventListener('click', handleLightboxVideoClick);
          if (stage) stage.appendChild(lbVideo);
        }
        try { lbVideo.pause(); lbVideo.removeAttribute('src'); lbVideo.load(); } catch (e) {}
        lbVideo.src = ensureVideoUrl(found);
        lbVideo.style.display = '';
        img.style.display = 'none';
        try { const vp = lbVideo.play(); if (vp && vp.catch) vp.catch(() => {}); } catch (e) {}
      } else {
        resumeHeavyLoops('lightbox-video');
        if (lbVideo) {
          try { lbVideo.pause(); lbVideo.removeAttribute('src'); lbVideo.load(); } catch (e) {}
          lbVideo.style.display = 'none';
        }
        img.style.display = '';
      }
      applyLightboxRecordToEls(found, found.kind === 'video' ? null : img);

      const modal = document.getElementById('imageLightbox');
      modal.classList.remove('hidden');
      updateLightboxNavUI();
    }

    /* Fills the lightbox chrome (image, title, date, download, delete label) for a
       record — shared by openLightbox AND the arrow navigation / split view */
    function applyLightboxRecordToEls(found, img) {
      const title = document.getElementById('lightboxTitle');
      const dateEl = document.getElementById('lightboxDate');
      const titleInput = document.getElementById('lightboxTitleInput');
      const editIcon = document.getElementById('lightboxEditIcon');
      const downloadBtn = document.getElementById('lightboxDownloadBtn');

      if (img) img.src = found.dataUrl;
      if (title) {
        title.textContent = found.name || 'Untitled';
        title.classList.remove('hidden');
      }
      if (editIcon) editIcon.classList.remove('hidden');
      if (titleInput) titleInput.classList.add('hidden');

      if (dateEl) {
        const d = found.timestamp ? new Date(found.timestamp) : new Date();
        dateEl.textContent = 'Saved ' + d.toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      }

      if (downloadBtn) {
        downloadBtn.onclick = () => {
          const a = document.createElement('a');
          a.href = found.dataUrl;
          a.download = (found.name || 'image') + '.png';
          a.click();
        };
      }

      const deleteBtn = document.getElementById('lightboxDeleteBtn');
      if (deleteBtn) {
        if (currentFolderId !== null) {
          deleteBtn.innerHTML = `
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            Remove from Folder
          `;
          deleteBtn.title = "Remove from this folder (keeps in Images)";
        } else {
          deleteBtn.innerHTML = `
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            Delete
          `;
          deleteBtn.title = "Delete Image";
        }
      }
    }

    /* ========================================================== */
    /* LIGHTBOX ARROW NAV — TINDER SWIPE + CTRL-CLICK SPLIT VIEW   */
    /* ========================================================== */

    function updateLightboxNavUI() {
      const modal = document.getElementById('imageLightbox');
      const isOpen = !!modal && !modal.classList.contains('hidden');
      const prevBtn = document.getElementById('lightboxPrevBtn');
      const nextBtn = document.getElementById('lightboxNextBtn');
      const counter = document.getElementById('lightboxCounter');
      const n = currentLightboxList.length;
      const usable = isOpen && lightboxIndex >= 0 && n > 1;
      if (!usable) {
        if (prevBtn) prevBtn.classList.add('nav-disabled');
        if (nextBtn) nextBtn.classList.add('nav-disabled');
        if (counter) counter.textContent = '';
        return;
      }
      const a = lightboxSplit ? lightboxSplit.a : lightboxIndex;
      const b = lightboxSplit ? lightboxSplit.b : lightboxIndex;
      if (prevBtn) prevBtn.classList.toggle('nav-disabled', a <= 0);
      if (nextBtn) nextBtn.classList.toggle('nav-disabled', b >= n - 1);
      if (counter) counter.textContent = lightboxSplit ? (a + 1) + '–' + (b + 1) + ' / ' + n : (lightboxIndex + 1) + ' / ' + n;
    }

    /* Arrow-button entry point (inline onclick hands us the click event) */
    function lightboxNav(dir, e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (e && e.preventDefault) e.preventDefault();
      lightboxStep(dir, !!(e && (e.ctrlKey || e.metaKey)));
    }

    function lightboxStep(dir, wantSplit) {
      lbResetZoom();
      if (lightboxAnimating) return;
      if (lightboxIndex < 0 || currentLightboxList.length < 2) return;
      if (wantSplit) {
        if (lightboxSplit) { exitLightboxSplit(); return; } // Ctrl+Click again = back to single
        const a = dir > 0 ? lightboxIndex : lightboxIndex - 1;
        const b = dir > 0 ? lightboxIndex + 1 : lightboxIndex;
        if (a < 0 || b > currentLightboxList.length - 1) { showToast('No neighboring image to compare'); return; }
        showLightboxSplit(a, b, dir);
        return;
      }
      if (lightboxSplit) {
        // In split view the whole PAIR slides: (a,b) → (a+dir, b+dir)
        const na = lightboxSplit.a + dir;
        const nb = lightboxSplit.b + dir;
        if (na < 0 || nb > currentLightboxList.length - 1) return;
        showLightboxSplit(na, nb, dir);
        return;
      }
      swipeLightboxTo(lightboxIndex + dir, dir);
    }

    async function swipeLightboxTo(newIndex, dir) {
      if (newIndex < 0 || newIndex >= currentLightboxList.length) return;
      const items = await getAllImagesDB();
      const rec = items.find(i => i.id === currentLightboxList[newIndex]);
      if (!rec) return;
      if (rec.kind === 'video') {
        // Video records have no dataURL image layer; hand off to the video player.
        await openLightbox(rec.id);
        return;
      }
      const lbVideo = document.getElementById('lightboxVideo');
      if (lbVideo) {
        try { lbVideo.pause(); lbVideo.removeAttribute('src'); lbVideo.load(); } catch (e) {}
        lbVideo.style.display = 'none';
      }
      resumeHeavyLoops('lightbox-video');
      lightboxAnimating = true;
      const stage = document.getElementById('lightboxStage');
      const oldImg = document.getElementById('lightboxImg');

      const fresh = document.createElement('img');
      fresh.alt = rec.name || '';
      fresh.className = 'lb-layer object-contain ' + (dir > 0 ? 'swipe-pose-right' : 'swipe-pose-left');
      fresh.src = rec.dataUrl;
      if (stage) stage.appendChild(fresh);
      if (oldImg) {
        oldImg.classList.add('swipe-anim');
        oldImg.classList.add(dir > 0 ? 'swipe-out-left' : 'swipe-out-right');
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        fresh.classList.add('swipe-anim');
        fresh.classList.remove('swipe-pose-right', 'swipe-pose-left');
        fresh.classList.add('swipe-center');
      }));

      lightboxIndex = newIndex;
      currentLightboxImageId = rec.id;
      applyLightboxRecordToEls(rec, fresh);
      updateLightboxNavUI();

      setTimeout(() => {
        if (oldImg) oldImg.remove();
        fresh.classList.remove('swipe-anim', 'swipe-center');
        fresh.id = 'lightboxImg';
        lightboxAnimating = false;
      }, 380);
    }

    async function showLightboxSplit(a, b, dir) {
      if (a < 0 || b > currentLightboxList.length - 1 || a >= b) return;
      const items = await getAllImagesDB();
      const recA = items.find(i => i.id === currentLightboxList[a]);
      const recB = items.find(i => i.id === currentLightboxList[b]);
      if (!recA || !recB) return;
      if (recA.kind === 'video' || recB.kind === 'video') { showToast('Split view is for images — videos play full-frame'); return; }
      lightboxAnimating = true;
      const stage = document.getElementById('lightboxStage');
      const oldWrap = document.getElementById('lightboxSplitWrap');
      const oldSingle = oldWrap ? null : document.getElementById('lightboxImg');

      const wrap = document.createElement('div');
      wrap.className = 'lb-split-wrap ' + (dir > 0 ? 'swipe-pose-right' : 'swipe-pose-left');
      const paneA = document.createElement('div');
      paneA.className = 'lb-split-pane';
      const paneB = document.createElement('div');
      paneB.className = 'lb-split-pane';
      const imgA = document.createElement('img');
      imgA.alt = recA.name || '';
      imgA.src = recA.dataUrl;
      const imgB = document.createElement('img');
      imgB.alt = recB.name || '';
      imgB.src = recB.dataUrl;
      paneA.appendChild(imgA);
      paneB.appendChild(imgB);
      wrap.appendChild(paneA);
      wrap.appendChild(paneB);
      if (stage) stage.appendChild(wrap);

      const outgoing = oldWrap || oldSingle;
      if (outgoing) {
        outgoing.classList.add('swipe-anim', 'pointer-events-none');
        outgoing.classList.add(dir > 0 ? 'swipe-out-left' : 'swipe-out-right');
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        wrap.classList.add('swipe-anim');
        wrap.classList.remove('swipe-pose-right', 'swipe-pose-left');
        wrap.classList.add('swipe-center');
      }));

      lightboxSplit = { a, b };
      lightboxIndex = a;                 // primary = left pane
      currentLightboxImageId = recA.id;  // header actions follow the LEFT image
      applyLightboxRecordToEls(recA, imgA);
      updateLightboxNavUI();

      setTimeout(() => {
        if (oldWrap) oldWrap.remove();
        if (oldSingle) oldSingle.remove();
        imgA.id = 'lightboxImg';
        imgB.id = 'lightboxImgB';
        wrap.id = 'lightboxSplitWrap';
        wrap.classList.remove('swipe-anim', 'swipe-center');
        lightboxAnimating = false;
        updateLightboxNavUI();
      }, 380);
    }

    async function exitLightboxSplit() {
      if (!lightboxSplit) return;
      const keepIdx = lightboxSplit.a;
      const keepId = currentLightboxList[keepIdx];
      const items = await getAllImagesDB();
      const rec = items.find(i => i.id === keepId);
      lightboxSplit = null;
      if (!rec) { lightboxIndex = keepIdx; updateLightboxNavUI(); return; }
      lightboxAnimating = true;
      const stage = document.getElementById('lightboxStage');
      const oldWrap = document.getElementById('lightboxSplitWrap');

      const fresh = document.createElement('img');
      fresh.alt = rec.name || '';
      fresh.className = 'lb-layer object-contain swipe-pose-right';
      fresh.src = rec.dataUrl;
      if (stage) stage.appendChild(fresh);
      if (oldWrap) {
        oldWrap.classList.add('swipe-anim', 'pointer-events-none');
        oldWrap.classList.add('swipe-out-left');
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        fresh.classList.add('swipe-anim');
        fresh.classList.remove('swipe-pose-right');
        fresh.classList.add('swipe-center');
      }));

      lightboxIndex = keepIdx;
      currentLightboxImageId = rec.id;
      applyLightboxRecordToEls(rec, fresh);
      updateLightboxNavUI();

      setTimeout(() => {
        if (oldWrap) oldWrap.remove();
        fresh.classList.remove('swipe-anim', 'swipe-center');
        fresh.id = 'lightboxImg';
        lightboxAnimating = false;
      }, 380);
    }

    function startEditingImageName() {
      const titleSpan = document.getElementById('lightboxTitle');
      const editIcon = document.getElementById('lightboxEditIcon');
      const titleInput = document.getElementById('lightboxTitleInput');
      if (!titleSpan || !titleInput) return;

      titleInput.value = titleSpan.textContent;
      titleSpan.classList.add('hidden');
      if (editIcon) editIcon.classList.add('hidden');
      titleInput.classList.remove('hidden');
      titleInput.focus();
      titleInput.select();
    }

    async function saveEditedImageName() {
      const titleSpan = document.getElementById('lightboxTitle');
      const editIcon = document.getElementById('lightboxEditIcon');
      const titleInput = document.getElementById('lightboxTitleInput');
      if (!titleInput || titleInput.classList.contains('hidden')) return;

      const newName = titleInput.value.trim() || 'Untitled';
      const prevName = titleSpan.textContent;
      titleSpan.textContent = newName;
      titleSpan.classList.remove('hidden');
      if (editIcon) editIcon.classList.remove('hidden');
      titleInput.classList.add('hidden');

      if (currentLightboxImageId) {
        const items = await getAllImagesDB();
        const found = items.find(i => i.id === currentLightboxImageId);
        if (found && found.name !== newName) {
          found.name = newName;
          await saveImageDB(found);

          pushUndo({
            type: 'RENAME_IMAGE',
            description: `Renamed to "${newName}"`,
            undo: async () => {
              found.name = prevName;
              await saveImageDB(found);
              titleSpan.textContent = prevName;
              loadStorageView();
            }
          });

          showToast(`Image renamed to "${newName}" (Ctrl+Z to Undo)`);
        }
      }
    }

    function handleImageNameKeydown(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveEditedImageName();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        const titleSpan = document.getElementById('lightboxTitle');
        const editIcon = document.getElementById('lightboxEditIcon');
        const titleInput = document.getElementById('lightboxTitleInput');
        if (titleInput) {
          titleInput.classList.add('hidden');
          if (titleSpan) titleSpan.classList.remove('hidden');
          if (editIcon) editIcon.classList.remove('hidden');
        }
      }
    }

    async function deleteCurrentImageFromLightbox() {
      if (!currentLightboxImageId) return;
      const idToDelete = currentLightboxImageId;
      const allItems = await getAllImagesDB();
      const targetItem = allItems.find(i => i.id === idToDelete);
      if (!targetItem) return;

      const recordSnapshot = { ...targetItem, folderIds: [...(targetItem.folderIds || [])] };

      /* Context-aware (Rule [6]): inside a folder the button means "Remove from Folder".
         INDEPENDENCE MODEL: the record lives ONLY in this folder → it dies with the removal,
         while its Root twin (a separate record) stays completely intact in the main gallery.
         Legacy multi-folder records just lose this folder's tag. */
      if (currentFolderId !== null) {
        closeLightbox();

        const remaining = (targetItem.folderIds || []).filter(fid => fid !== currentFolderId);
        const hadLegacyTag = !targetItem.folderIds && targetItem.folderId === currentFolderId;

        if (remaining.length === 0 && ((targetItem.folderIds || []).length > 0 || hadLegacyTag)) {
          await deleteImageDB(idToDelete); // folder-exclusive record dies with its last folder
        } else {
          targetItem.folderIds = remaining;
          if (targetItem.folderId === currentFolderId) {
            targetItem.folderId = remaining[0] || null;
          }
          await saveImageDB(targetItem);
        }
        await loadStorageView();

        const unlinkAction = pushUndo({
          type: 'REMOVE_IMAGE_FROM_FOLDER',
          description: `Removed "${targetItem.name || 'image'}" from folder`,
          undo: async () => {
            await saveImageDB(recordSnapshot); // re-inserts the record exactly as it was
            await loadStorageView();
          }
        });

        showUndoToast('Removed from folder', unlinkAction);
        return;
      }

      /* Root-level delete: removes this specific IndexedDB record.
         Independent records elsewhere (different IDs) stay completely intact. */
      const order = getCustomImageOrder();
      const previousIndexInOrder = order.indexOf(idToDelete);

      closeLightbox();
      await deleteImageDB(idToDelete);
      saveCustomImageOrder(order.filter(id => id !== idToDelete));
      await loadStorageView();

      const deleteAction = pushUndo({
        type: 'DELETE_IMAGE',
        description: `Deleted "${targetItem.name || 'image'}"`,
        undo: async () => {
          await saveImageDB(recordSnapshot);
          const curOrder = getCustomImageOrder();
          if (previousIndexInOrder !== -1) {
            curOrder.splice(previousIndexInOrder, 0, idToDelete);
          } else {
            curOrder.unshift(idToDelete);
          }
          saveCustomImageOrder(curOrder);
          await loadStorageView();
        }
      });

      // TASK 2: floating bottom-right toast — "Image deleted • Undo" (60s, dismisses on any click)
      showUndoToast('Image deleted', deleteAction);
    }

    function closeLightbox() {
      const modal = document.getElementById('imageLightbox');
      if (modal) modal.classList.add('hidden');
      const lbVid = document.getElementById('lightboxVideo');
      if (lbVid) { try { lbVid.pause(); lbVid.removeAttribute('src'); lbVid.load(); } catch (e) {} }
      resumeHeavyLoops('lightbox-video');
      lbResetZoom();
      // Reset navigation state so the next open always starts clean & single
      const wrap = document.getElementById('lightboxSplitWrap');
      if (wrap) wrap.remove();
      lightboxSplit = null;
      lightboxAnimating = false;
      lightboxIndex = -1;
      updateLightboxNavUI();
    }

    // True when (x,y) lands on the drawn pixels of an object-fit:contain media
    // layer. The full-stage element box includes letterboxing, which still counts
    // as backdrop so the existing click-outside-to-close behavior is preserved.
    function pointInMediaContent(media, x, y) {
      const mediaWidth = media && (media.naturalWidth || media.videoWidth);
      const mediaHeight = media && (media.naturalHeight || media.videoHeight);
      if (!media || !mediaWidth || !mediaHeight) return true; // not measurable yet → never close by accident
      if (typeof x !== 'number' || typeof y !== 'number') return true;
      const r = media.getBoundingClientRect();
      if (!r || !r.width || !r.height) return true;
      const scale = Math.min(r.width / mediaWidth, r.height / mediaHeight);
      const w = mediaWidth * scale;
      const h = mediaHeight * scale;
      const left = r.left + (r.width - w) / 2;
      const top = r.top + (r.height - h) / 2;
      return x >= left && x <= left + w && y >= top && y <= top + h;
    }
    function pointInImageContent(img, x, y) { return pointInMediaContent(img, x, y); }
    function pointInVideoContent(video, x, y) { return pointInMediaContent(video, x, y); }

    function lightboxVideoControlHit(video, e) {
      if (!video || !e || typeof e.clientY !== 'number') return false;
      const r = video.getBoundingClientRect();
      if (!r || !r.height) return false;
      const controlBand = Math.min(64, Math.max(36, r.height * 0.15));
      return e.clientY >= r.bottom - controlBand;
    }

    function handleLightboxVideoClick(e) {
      const video = e && (e.currentTarget || (e.target && e.target.closest && e.target.closest('#lightboxVideo')));
      if (!video) return;
      const onNativeControls = lightboxVideoControlHit(video, e);
      if (onNativeControls || pointInVideoContent(video, e.clientX, e.clientY)) {
        if (e.stopPropagation) e.stopPropagation();
        if (onNativeControls) return; // leave the browser's controls to handle their own click
        if (e.preventDefault) e.preventDefault();
        try { video.pause(); } catch (err) {} // media-surface click means pause; controls handle resume
      }
      // Clicks in the letterbox remain un-stopped, so they reach the backdrop and close.
    }

    function handleLightboxBackdropClick(e) {
      if (lbZoom > 1) return; // zoomed: drag-pan owns the pointer — close via Esc or ×
      // "Click outside the media exits" — but never while interacting with the
      // media itself, the title/control bar, or any button/input (arrows, etc.).
      const t = e.target;
      if (t && t.closest && t.closest('#lightboxTopBar, button, input, textarea, a, label')) return;
      const videoEl = (t && t.closest) ? t.closest('#lightboxVideo') : null;
      if (videoEl && (lightboxVideoControlHit(videoEl, e) || pointInVideoContent(videoEl, e.clientX, e.clientY))) return;
      const imgEl = (t && t.closest) ? t.closest('#lightboxImg, #lightboxImgB') : null;
      if (imgEl && pointInImageContent(imgEl, e.clientX, e.clientY)) return; // click landed on visible pixels
      closeLightbox();
    }

    /* ========================================================== */
    /* LIGHTBOX WHEEL = ZOOM (the page behind never scrolls)       */
    /* Wheel in/out anchored at the cursor, drag to pan while      */
    /* zoomed, double-click toggles 1:1 <-> 2.6x.                  */
    /* ========================================================== */
    let lbZoom = 1, lbPanX = 0, lbPanY = 0, lbPanDrag = null;

    function lbResetZoom() {
      lbZoom = 1; lbPanX = 0; lbPanY = 0;
      lbApplyZoom();
    }

    function lbApplyZoom() {
      ['lightboxImg', 'lightboxImgB'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.transform = 'translate(' + lbPanX + 'px,' + lbPanY + 'px) scale(' + lbZoom + ')';
      });
      const stage = document.getElementById('lightboxStage');
      if (stage) stage.style.cursor = lbZoom > 1 ? 'grab' : '';
    }

    function lbZoomAt(clientX, clientY, nextZoom) {
      const stage = document.getElementById('lightboxStage');
      if (!stage) return;
      const r = stage.getBoundingClientRect();
      const mx = clientX - (r.left + r.width / 2);
      const my = clientY - (r.top + r.height / 2);
      const nz = Math.min(8, Math.max(1, nextZoom));
      const k = nz / lbZoom;
      lbPanX = mx - (mx - lbPanX) * k;   // keep the pixel under the cursor fixed
      lbPanY = my - (my - lbPanY) * k;
      lbZoom = nz;
      if (lbZoom === 1) { lbPanX = 0; lbPanY = 0; }
      lbApplyZoom();
    }

    (function lbWireZoom() {
      const modal = document.getElementById('imageLightbox');
      const stage = document.getElementById('lightboxStage');
      if (!modal || !stage) return;
      modal.addEventListener('wheel', (e) => {
        if (modal.classList.contains('hidden')) return;
        if (lightboxSplit) return; // side-by-side compare keeps default wheel behavior
        e.preventDefault();        // the background page must NOT scroll
        e.stopPropagation();
        lbZoomAt(e.clientX, e.clientY, lbZoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18));
      }, { passive: false });
      modal.addEventListener('dblclick', (e) => {
        if (modal.classList.contains('hidden') || lightboxSplit) return;
        if (e.target && e.target.closest && e.target.closest('#lightboxTopBar, button, input, textarea, a, label')) return;
        e.preventDefault();
        if (lbZoom > 1) lbResetZoom();
        else lbZoomAt(e.clientX, e.clientY, 2.6);
      });
      stage.addEventListener('pointerdown', (e) => {
        if (modal.classList.contains('hidden') || lbZoom <= 1 || lightboxSplit) return;
        if (e.button !== 0) return;
        lbPanDrag = { sx: e.clientX, sy: e.clientY, px: lbPanX, py: lbPanY };
        stage.style.cursor = 'grabbing';
        e.preventDefault();
      });
      window.addEventListener('pointermove', (e) => {
        if (!lbPanDrag) return;
        lbPanX = lbPanDrag.px + (e.clientX - lbPanDrag.sx);
        lbPanY = lbPanDrag.py + (e.clientY - lbPanDrag.sy);
        lbApplyZoom();
      });
      window.addEventListener('pointerup', () => {
        if (!lbPanDrag) return;
        lbPanDrag = null;
        const st = document.getElementById('lightboxStage');
        if (st) st.style.cursor = lbZoom > 1 ? 'grab' : '';
      });
    })();

    // Universal Esc Handler: Closes active modals/lightboxes first; otherwise exits folders or returns to Home.
    // Runs in the CAPTURE phase so a focused video timeline, input or player control can never swallow Esc.
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (e.repeat) return;
        // The intro, the settings dialog and the lightbox rename field handle Esc themselves
        if (document.documentElement.classList.contains('ni-intro')) return;
        if (document.querySelector('dialog[open]')) return;
        if (e.target && e.target.id === 'lightboxTitleInput') return;
        // Storage "type your code" screen
        const codeScreen = document.getElementById('storageCode');
        if (codeScreen && !codeScreen.hidden && codeScreen.classList.contains('on')) {
          e.preventDefault();
          codeScreen.querySelector('.sc-close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          return;
        }
        e.preventDefault();
        // Step -1: duplicate-warning dialog — Esc always means Cancel
        const dupWarn = document.getElementById('dupWarnModal');
        if (dupWarn && !dupWarn.classList.contains('hidden')) {
          resolveDupWarn(false);
          return;
        }

        // Step 0: Theater Mode overlay (Storage-only in-app viewer) closes first — it sits on top of everything
        const theaterModal = document.getElementById('theaterModal');
        if (theaterModal && !theaterModal.classList.contains('hidden')) {
          closeTheater();
          return;
        }

        const lightbox = document.getElementById('imageLightbox');
        const addLinkModal = document.getElementById('addLinkModal');
        const editStorageModal = document.getElementById('editStorageLinkModal');

        const createFolderModal = document.getElementById('createFolderModal');
        const storageLinkModal = document.getElementById('storageLinkModal');

        // Check if any modal or lightbox is currently open
        if (lightbox && !lightbox.classList.contains('hidden')) {
          closeLightbox();
          return;
        }
        if (addLinkModal && !addLinkModal.classList.contains('hidden')) {
          closeAddModal();
          return;
        }
        if (editStorageModal && !editStorageModal.classList.contains('hidden')) {
          closeEditStorageLinkModal();
          return;
        }

        if (createFolderModal && !createFolderModal.classList.contains('hidden')) {
          closeCreateFolderModal();
          return;
        }
        if (storageLinkModal && !storageLinkModal.classList.contains('hidden')) {
          closeStorageLinkModal();
          return;
        }

        // Step 1.5: If batch Select Mode is active in Storage, Esc cancels it before any navigation
        const storageViewEl = document.getElementById('view-storage');
        if (storageViewEl && !storageViewEl.classList.contains('hidden') && isSelectModeActive) {
          exitSelectMode();
          return;
        }

        // Inside a subfolder in Storage: return to Storage Root
        const storageView = document.getElementById('view-storage');
        if (storageView && !storageView.classList.contains('hidden')) {
          if (currentFolderId !== null) {
            navigateToFolder(null);
            return;
          }
        }

        // Selected category tiles: the selection handler clears them; don't also leave the page
        if (typeof catSelectedKeys !== 'undefined' && catSelectedKeys.size) return;

        // Inside a category folder: step out of the folder first
        const openCat = ['movies', 'sports', 'anime', 'games', 'downloads'].find(c => {
          const v = document.getElementById('view-' + c);
          return v && !v.classList.contains('hidden');
        });
        if (openCat && currentCatFolder[openCat]) { exitCatFolder(openCat); return; }

        // On any subview (including Storage Root): return to Home
        const homeView = document.getElementById('view-home');
        if (homeView && homeView.classList.contains('hidden')) {
          navigateTo('home');
        } else if (e.isTrusted) {
          window.asuHomeEsc = true;   // already Home: a short press (on release, see esc.js) returns to the intro
        }
      }
    }, true);

    /* Arrow-key navigation for the open viewer (Theater takes priority over Lightbox).
       ← / → swipe between items; Ctrl+← / Ctrl+→ toggles the side-by-side compare.
       Ignored while typing in inputs so the search field keeps its cursor keys. */
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const wantSplit = !!(e.ctrlKey || e.metaKey);

      const theaterModal = document.getElementById('theaterModal');
      if (theaterModal && !theaterModal.classList.contains('hidden')) {
        e.preventDefault();
        theaterStep(dir, wantSplit);
        return;
      }
      const lightbox = document.getElementById('imageLightbox');
      if (lightbox && !lightbox.classList.contains('hidden')) {
        e.preventDefault();
        lightboxStep(dir, wantSplit);
      }
    });

    /* Independence migration v4: folder items and Root items are INDEPENDENT records.
       Since the Root grid now shows only Root-owned records, make sure every item that
       lives in a folder has a Root-owned twin — so nothing ever "disappears" from Root.
       Runs once; safe to re-run (idempotent via twin detection). */
    async function runIndependenceMigrationV4() {
      if (localStorage.getItem('domain_asu_migrated_independent_v4')) return;

      const allImgs = await getAllImagesDB();
      const order = getCustomImageOrder();
      let orderChanged = false;
      for (const img of allImgs) {
        if (folderListOf(img).length === 0) continue; // already Root-owned
        const hasRootTwin = allImgs.some(o =>
          folderListOf(o).length === 0 && o.name === img.name && o.dataUrl === img.dataUrl
        );
        if (!hasRootTwin) {
          const twinId = newImageId();
          await saveImageDB({
            ...img,
            id: twinId,
            folderId: null,
            folderIds: [],
            timestamp: img.timestamp || Date.now()
          });
          if (!order.includes(twinId)) {
            order.push(twinId);
            orderChanged = true;
          }
        }
      }
      if (orderChanged) saveCustomImageOrder(order);

      const allLnks = [...getStorageLinks()];
      let lnksChanged = false;
      for (const l of allLnks) {
        if (folderListOf(l).length === 0) continue; // already Root-owned
        const hasRootTwin = getStorageLinks().some(o => folderListOf(o).length === 0 && o.url === l.url);
        if (!hasRootTwin) {
          const fresh = getStorageLinks();
          fresh.push({
            ...l,
            id: newLinkId(),
            folderId: null,
            folderIds: [],
            timestamp: l.timestamp || Date.now()
          });
          saveStorageLinks(fresh);
          lnksChanged = true;
        }
      }

      localStorage.setItem('domain_asu_migrated_independent_v4', 'true');
    }

    // App Initialization
    window.addEventListener('DOMContentLoaded', async () => {
      clearRetiredSyncState();
      await initDB();

      // Ensure existing images/links from previous single-record formats are separated into independent copies
      try {
        if (!localStorage.getItem('domain_asu_migrated_independent_v3')) {
          const allImgs = await getAllImagesDB();
          for (const img of allImgs) {
            if (img.folderId) {
              const hasRootCopy = allImgs.some(o => !o.folderId && o.name === img.name && o.dataUrl === img.dataUrl);
              if (!hasRootCopy) {
                await saveImageDB({
                  ...img,
                  id: 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
                  folderId: null,
                  folderIds: []
                });
              }
            }
          }
          const allLnks = getStorageLinks();
          let lnksChanged = false;
          for (const l of allLnks) {
            if (l.folderId) {
              const hasRootCopy = allLnks.some(o => !o.folderId && o.url === l.url);
              if (!hasRootCopy) {
                allLnks.push({
                  ...l,
                  id: 'stglink_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
                  folderId: null,
                  folderIds: []
                });
                lnksChanged = true;
              }
            }
          }
          if (lnksChanged) saveStorageLinks(allLnks);
          localStorage.setItem('domain_asu_migrated_independent_v3', 'true');
        }
      } catch (e) {
        console.debug('Independence migration note:', e);
      }

      // Independence migration v4: guarantee Root-owned twins for all folder items
      // BEFORE the first Storage render, so the new Root filter never hides anything.
      try {
        await runIndependenceMigrationV4();
      } catch (e) {
        console.debug('Independence migration v4 note:', e);
      }

      navigateTo('home');


    });
  
  


function hubEscape(value){return String(value??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
