5am Hub Helper — Chrome / Edge / Brave extension
===================================================
Lets the 5am Hub Theater play videos from futapo2.com, which normally only
serves its files to its own pages.

Install (once):
 1. Unzip 5am-hub-helper.zip somewhere permanent (e.g. Documents\5am-hub-helper).
    Chrome loads it from that folder, so don't delete the folder afterwards.
 2. Open chrome://extensions
 3. Turn on "Developer mode" (top right).
 4. Click "Load unpacked" and pick the unzipped 5am-hub-helper folder.
 5. Open https://futapo2.com once in a normal tab so Cloudflare's check passes.
 6. Reload the Hub (Ctrl+F5). futapo2 links now play in the Theater.

If videos stop playing later, open https://futapo2.com in a tab again
(Cloudflare's pass expires after a while), then retry in the Theater.

What it does: only requests that the Hub (whosasu.github.io) makes to
futapo2.com are changed: they are sent with futapo2.com as referrer and with
your browser's own futapo2.com cookies. Nothing else is touched.
