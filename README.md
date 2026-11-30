# ASÜ Hub

Deploy this entire folder to the Hub site (not the Journal site). Open `index.html` directly or serve the folder.

## Journal card videos
Put MP4s in `media/journal/` and list them in `journal-playlist.js` (`window.JOURNAL_VIDEOS = [...]`). Clips play in order inside the card; clicking the card opens the Journal in a new tab. Audio is 5% with fades, only on the focused Home page after the intro. Video keeps playing muted when the window loses focus, and pauses when the tab is hidden.

## Making your links + covers the default set
1. On Home, click the small black hole (top-right) to open **Settings**, then **Export defaults**.
2. A `hub-defaults.js` file downloads containing every category link, its order and its custom cover photo.
3. Replace the `hub-defaults.js` in this folder with it.

New browsers/visitors then start with exactly that set. Existing browsers keep their own edits on top (same link ids are never duplicated). If you remove a cover that came from defaults, the default cover shows again.

**Export everything / Import from file** (also in Settings) is the full backup: links, folders, favourites, covers, Storage images, music and settings. Settings also holds the Journal volume, background motion and Replay intro.

## Notes
- Intro: live WebGL black hole (Blender-inspired, not Blender-rendered). Click / Esc / Enter / Space skips; reduced-motion skips it entirely; no WebGL → plain fade into the Hub.
- Storage opens without a password by default. Settings → Privacy → "Lock Storage with a code" turns on a type-the-code lock (no input box: click Storage and type the code). Change or remove it there anytime; you don't need the old code. Local convenience lock, not encryption.
- Intro sound effects are synthesized live (no audio files) and can be switched off in Settings. Browsers only allow sound after the visitor interacts (clicking during the intro counts) unless the browser has already granted the site autoplay.
- Esc: in fullscreen, a short press reaches the page (Chrome/Edge); press and hold Esc to leave fullscreen.
- Opening the site shows an Enter screen (click / Enter / Space starts the intro with sound; Esc skips it silently). Replay from Settings skips this screen.
- Esc on Home returns to the intro's Enter screen. Panic mode: hold Esc for 3 seconds anywhere to close everything and return Home.
