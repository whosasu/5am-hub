// 5am Hub Helper — background.
// Chrome may hold back a site's cookies on requests made from ANOTHER site (third-party
// cookie blocking). The Cloudflare pass ("cf_clearance") that your browser earns by
// opening futapo2.com normally is one of those cookies. This copies futapo2.com's
// cookies onto the requests the Hub makes to futapo2.com, and nothing else.
const SITES = ['futapo2.com'];
const HUB_INITIATORS = ['whosasu.github.io', 'localhost', '127.0.0.1'];
const RULE_BASE = 1000;

async function cookieHeaderFor(domain) {
  const all = await chrome.cookies.getAll({ domain });
  return all.map(c => c.name + '=' + c.value).join('; ');
}

async function syncCookieRules() {
  const addRules = [];
  for (let i = 0; i < SITES.length; i++) {
    const header = await cookieHeaderFor(SITES[i]);
    if (!header) continue;
    addRules.push({
      id: RULE_BASE + i,
      priority: 2,
      action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Cookie', operation: 'set', value: header }] },
      condition: {
        requestDomains: [SITES[i]],
        initiatorDomains: HUB_INITIATORS,
        resourceTypes: ['media', 'xmlhttprequest', 'image', 'sub_frame', 'other']
      }
    });
  }
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map(r => r.id),
    addRules
  });
}

// Several triggers can fire at once (install, startup, a burst of cookie changes).
// Run updates strictly one after another, and coalesce bursts into a single pass:
// two overlapping updates otherwise both try to add rule 1000 ("not a unique ID").
let running = Promise.resolve(), queued = false;
function scheduleSync() {
  if (queued) return;
  queued = true;
  running = running.then(async () => {
    queued = false;
    try { await syncCookieRules(); } catch (e) { console.warn('5am Hub Helper: rule sync failed', e); }
  });
}

chrome.runtime.onInstalled.addListener(scheduleSync);
chrome.runtime.onStartup.addListener(scheduleSync);
chrome.cookies.onChanged.addListener(({ cookie }) => {
  if (SITES.some(s => cookie.domain.replace(/^\./, '').endsWith(s))) scheduleSync();
});
scheduleSync();
