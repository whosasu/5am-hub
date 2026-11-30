(()=>{
const $=id=>document.getElementById(id);window.hubStorageAllowed=false;let busy=false;
/* Storage lock — OFF by default (Storage opens straight away, even on first launch).
   Enabled from Settings → Privacy. When on: click Storage and simply TYPE your code;
   there's no input box, it opens the instant the code matches (Esc cancels).
   Local convenience lock only (PBKDF2 hash in this browser), not encryption.
   Same storage key as before, so an existing password keeps working (Enter to submit). */
const key='asu_hub_storage_access_v1';let memory=null;
function read(){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return memory}}
function write(p){memory=p;try{localStorage.setItem(key,JSON.stringify(p));return true}catch{return false}}
const lockOn=()=>{const p=read();return !!(p&&p.mode==='password'&&p.hash&&p.salt)};
async function hash(code,salt,iter){if(!crypto.subtle)throw Error('Needs a secure context');const bytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveBits']);const r=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes,iterations:iter,hash:'SHA-256'},material,256);return Array.from(new Uint8Array(r),b=>b.toString(16).padStart(2,'0')).join('')}
const iterFor=p=>p.v===3?1200:p.v===2?20000:150000;   // v3: fast enough to check on every keystroke
function enter(){window.hubStorageAllowed=true;closeCode(true);currentFolderId=null;isSelectModeActive=false;selectedItemKeys.clear();updateSelectionToolbar();navigateTo('storage');const lock=$('storageLockBtn');if(lock)lock.title=lockOn()?'Lock Storage':'Leave Storage'}
const ov=document.createElement('div');ov.id='storageCode';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Type your Storage code');ov.hidden=true;
ov.innerHTML='<div class="sc-hole" aria-hidden="true"><span></span></div><p class="sc-kicker">Storage</p><p class="sc-hint">Type your code</p><div class="sc-dots" aria-live="polite"></div><input class="sc-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Storage code"><button type="button" class="sc-close" aria-label="Cancel">✕</button>';
document.body.append(ov);
const inp=ov.querySelector('.sc-input'),dots=ov.querySelector('.sc-dots');let checking=0;
function renderDots(){const p=read(),n=inp.value.length;if(p&&p.len){let h='';for(let i=0;i<p.len;i++)h+=i<n?'<i></i>':'<b></b>';dots.innerHTML=h}else dots.innerHTML='<i></i>'.repeat(Math.min(n,16))}
let ovToken=0;function openCode(){const tk=++ovToken;inp.value='';renderDots();ov.hidden=false;requestAnimationFrame(()=>{if(tk===ovToken)ov.classList.add('on')});setTimeout(()=>{if(tk===ovToken)inp.focus()},30)}
function closeCode(instant){const tk=++ovToken;ov.classList.remove('on');inp.blur();if(instant){ov.hidden=true;return}setTimeout(()=>{if(tk===ovToken)ov.hidden=true},300)}
function wrong(){ov.classList.remove('shake');void ov.offsetWidth;ov.classList.add('shake');inp.value='';renderDots()}
async function check(force){const p=read();if(!p||!lockOn()){enter();return}const v=inp.value;const token=++checking;
  try{
    if(p.len){if(v.length<p.len){if(force)wrong();return}const cand=v.slice(-p.len);if(await hash(cand,p.salt,iterFor(p))===p.hash){if(token===checking){enter();if(p.v!==3)window.hubStorageSetCode(cand).catch(()=>{})}return}if(force||v.length>=p.len*2)wrong()}
    else if(force){if(await hash(v,p.salt,iterFor(p))===p.hash){enter();window.hubStorageSetCode(v).catch(()=>{})}else wrong()}   // legacy password: upgrade so it auto-opens next time
  }catch(e){showToast('Code check unavailable in this browser')}}
inp.addEventListener('input',()=>{renderDots();check(false)});
inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();check(true)}else if(e.key==='Escape'){e.preventDefault();closeCode()}});
ov.addEventListener('pointerdown',e=>{if(e.target.closest('.sc-close')){closeCode();return}setTimeout(()=>inp.focus(),0)});
window.hubStorageOpen=()=>{window.hubStorageAllowed=false;if(!lockOn()){enter();return}openCode()};
window.hubStorageSettings=()=>{document.getElementById('bhSettingsBtn')?.click()};
window.hubStorageLock=()=>{window.hubStorageAllowed=false;closeTheater();dismissUndoToast();navigateTo('home');showToast(lockOn()?'Storage locked':'Storage closed')};
// API for the Settings panel
window.hubStorageLockInfo=()=>({enabled:lockOn()});
window.hubStorageSetCode=async code=>{code=String(code||'');if(code.length<3)throw Error('Use at least 3 characters.');const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');const digest=await hash(code,salt,1200);if(!write({mode:'password',v:3,salt,hash:digest,len:code.length}))throw Error('Browser storage unavailable.');return true};
window.hubStorageDisableLock=()=>write({mode:'open'});
const cards=wiiCovers();cards.forEach((card,i)=>{card.tabIndex=0;card.setAttribute('role',card.dataset.channel==='journal'?'link':'button');card.setAttribute('aria-label','Open '+card.querySelector('h2').textContent.trim());card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();card.click()}});const badge=document.createElement('i');badge.className='hub-card-index';badge.textContent=String(i+1).padStart(2,'0');card.append(badge)});const stage=$('wiiCoverStage');stage.tabIndex=0;stage.setAttribute('aria-label','Category cards. Use left and right arrow keys to browse.');stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();wiiShift(e.key==='ArrowRight'?1:-1)}});let touchStart=null;stage.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')touchStart={x:e.clientX,y:e.clientY}});stage.addEventListener('pointerup',e=>{if(!touchStart)return;const dx=e.clientX-touchStart.x,dy=e.clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){wiiShift(dx<0?1:-1);stage.dataset.swiped=Date.now()}});stage.addEventListener('click',e=>{if(Date.now()-Number(stage.dataset.swiped||0)<350){e.preventDefault();e.stopPropagation()}},true);const tabs=$('hubCategories');cards.forEach((card,i)=>{const b=document.createElement('button');b.type='button';b.textContent=card.querySelector('h2').textContent.trim();b.onclick=()=>{wiiActiveIndex=i;layoutWiiCoverflow()};tabs.append(b)});layoutWiiCoverflow();
// Restore hover/keyboard context after native dialogs close; drag releases do not dismiss them.
for(const d of document.querySelectorAll('dialog')){let outside=false;d.addEventListener('pointerdown',e=>{outside=e.target===d&&(e.clientX<d.getBoundingClientRect().left||e.clientX>d.getBoundingClientRect().right||e.clientY<d.getBoundingClientRect().top||e.clientY>d.getBoundingClientRect().bottom)});d.addEventListener('click',e=>{if(outside&&e.target===d&&!busy)d.close();outside=false})}
window.addEventListener('hub-intro-finished',()=>{resumeHeavyLoops('intro');initArtCycling();layoutWiiCoverflow()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseHeavyLoops('tab-hidden');else resumeHeavyLoops('tab-hidden')});if(document.documentElement.classList.contains('ni-intro'))pauseHeavyLoops('intro');
// Give icon-only buttons accessible names without changing their actions.
for(const b of document.querySelectorAll('button[title]'))if(!b.getAttribute('aria-label'))b.setAttribute('aria-label',b.title);
})();
