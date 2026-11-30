# Drollery Clipper

A browser extension for **Chrome** (and other Chromium browsers) and **Firefox** that clips things from any web page into your own
[Drollery](https://github.com/ScriptKnight-de/Drollery) library.

- **Images, GIFs, video and sound** from the page: pick one of the thumbnails the extension finds.
- **A link**: Drollery downloads the video, image or gallery behind the page address itself.
- **A screenshot**: the visible part of the page, an area you drag, or the full page from top to bottom (a scrollshot).
- **Selected text**: saved as a card picture, with the full text and its source in the description.

It speaks **English and German** (one package: the browser's own language decides) and takes its colours from the browser's light or
dark setting, in plain greys with no accent colour.

Before saving you can set a **title, description, tags and people**. Tags and people are suggested from your library while you
type. Everything is sent straight to your own server with an API key; there is no other service in between.

## Use

1. In Drollery open **Settings › API keys** and make a key for this browser.
2. Install the extension (below), open its **options** and enter the address of your Drollery and the key. Read what is sent, tick
   your agreement and save; nothing is sent without it. The browser asks once for permission to talk to that address. The server must
   use `https://`; plain `http://` works only for an address clearly in your own network. An address typed without either gets
   `https://`, or `http://` when it is local.
3. Click the toolbar button on a page, or right-click an image, video, sound, link, selected text or the page and choose
   **Drollery › Save to Drollery** (saves at once, with your default tags) or **Clip with details…**.

It needs a Drollery newer than 0.9.0: the lists of tags and people, the people field and the extra fields on a link are part
of its API from the release after that (see `docs/api.md` in Drollery).

### Privacy

**The developer collects no data:** what you clip goes to your own Drollery and nowhere else of the developer's. There is no
tracking. The extension reads a page only when you use it there (`activeTab`). Details, including what other websites see and what is
kept in the browser: [privacy policy](PRIVACY.md) (English and German). [Impressum](https://mein.online-impressum.de/scriptknight).
What to enter when publishing to the stores: [docs/store-listing.md](docs/store-listing.md).

### Full-page screenshots

The page is scrolled a screen at a time and the pictures are joined; afterwards it is put back where it was. Keep the tab in front
while it works (the toolbar button shows how far it is; switching tabs stops it). The popup closes after a moment; press **Esc** on
the page to stop without a picture. Bars that stay on screen appear once, at the top or
at the end. Some limits:

- The picture is as long as the page was at the start, so a page that keeps loading more does not go on for ever.
- It is at most 20,000 pixels tall and 60 million pixels in all (a sharp or wide screen reaches that sooner); the window says when a
  page was cut.
- It scrolls the page itself, not a scrolling box inside it (as in many web apps); there you get the visible part, and the window says so.
- Sideways it takes what fits on the screen.

## Install

Build it first (Node 20 or newer, nothing to install):

```sh
npm run build        # dist/chrome and dist/firefox, and one package for each browser
npm test
```

The build leaves these in `dist/`:

| File | For |
|---|---|
| `drollery-clipper-chrome-<version>.crx` | Chrome, Edge, Brave: Chrome's own extension format, signed with your key |
| `drollery-clipper-chrome-<version>.zip` | the same files as a zip: this is what the Chrome Web Store takes |
| `drollery-clipper-firefox-<version>.xpi` | Firefox's own extension format |

- **Chrome, Edge, Brave:** open `chrome://extensions`, switch on *Developer mode* and drag the `.crx` onto the page (or choose *Load
  unpacked* and pick `dist/chrome`). Chrome on Windows and macOS only installs a `.crx` that comes from the Web Store (or one a
  policy allows); there, use *Load unpacked*, or upload the `.zip` to the Web Store.
- **Firefox** (140 or newer, desktop): the `.xpi` is not signed, and Firefox only runs signed add-ons permanently (Firefox Developer Edition, Nightly and ESR
  can switch the check off in `about:config`: `xpinstall.signatures.required`). For a permanent install in the normal Firefox, have
  Mozilla sign the `.xpi` (a free *unlisted* add-on at addons.mozilla.org), then open the signed file in Firefox. To try it first:
  `about:debugging#/runtime/this-firefox`, *Load Temporary Add-on*, and pick `dist/firefox/manifest.json`.

**The signing key.** The `.crx` is signed with an RSA key that `npm run build` makes once, in
`~/.chrome-extension-keys/drollery-clipper/key.pem` (set `CLIPPER_CRX_KEY` to use another place). It never goes into the repository. The
key decides the extension's id, which is printed at the end of the build: keep the file, or the next build is a different extension.

## How it is built

Plain JavaScript modules, no dependencies and no bundler. `src/` is the whole extension; `scripts/build.mjs` copies it twice and
writes the one manifest that differs (Chrome declares a service worker, Firefox a background script and its add-on id).

```
src/background.js      menus, one-click saving, the screenshot steps that go on after the popup closes
src/_locales/          the words, English and German (messages.json); lib/i18n.js reads them, pages mark their texts with data-i18n
src/popup/             the toolbar popup (also opened as a window for screenshots and "Clip with details")
src/options/           connection and clipping settings
src/content/           scan.js (a function the popup injects) reads the page when the popup opens, region.js is the drag overlay,
                       fullpage.js scrolls and tidies the page for a full-page screenshot
src/lib/               api (Drollery's HTTP API), send (one clip), unfinished (uploads still waiting for their details), suggest (searching while you type), tabs (the keyboard for the popup's tabs), clip (pure helpers), textcard (text as a picture), cleanup (leftovers at browser start), fullshot (the full-page screenshot), settings
```

`tests/` holds the unit tests (`node --test`): the helpers, how a clip is sent (with a fake Drollery), that an area screenshot outlives a restart of the background script, that both builds (made in a temporary folder, `dist/` is left alone) are
complete and need nothing from outside, that the `.crx` is signed correctly, and that English and German have the same messages and
every text on a page is translated. To add a language, copy `src/_locales/en` to a new folder named with its code and translate it. The icon is the same fixed pixel jester as Drollery's favicon (it does not follow the highlight colour). The files in `src/icons/` are made by Drollery's `scripts/make_icons.py --also <this folder>/src/icons`.

## Releasing

Releases are made by hand on the machine that holds the signing key; there is no CI. In this folder, with `X.Y.Z` the new version:

1. **Version.** Put `X.Y.Z` in `package.json` and in `src/manifest.json` (a test fails when they differ).
2. **Test and build.** `npm test && npm run build`. The three files of this version are now in `dist/`
   (`drollery-clipper-chrome-X.Y.Z.crx`, `.zip` and `drollery-clipper-firefox-X.Y.Z.xpi`), and the build prints the extension id.
   It must be the id of the earlier releases (`bhapddhcegiilpjdhodhflelnjhemejd` for 0.2.0); another id means the wrong key was used.
3. **Commit, tag, push.**
   ```sh
   git add -A && git commit -m "chore: release X.Y.Z"
   git tag -a vX.Y.Z -m "Drollery Clipper X.Y.Z"
   git push origin main vX.Y.Z
   ```
4. **Release on Forgejo, with the files.** `dist/` is not in git, so the files go onto the release itself. The login comes from git's
   credential store and is never printed:
   ```sh
   V=X.Y.Z
   read -r U P < <(printf 'protocol=https\nhost=forgejo.scriptknight.de\n\n' | git credential fill | awk -F= '/^username/{u=$2}/^password/{p=$2}END{print u,p}')
   API=https://forgejo.scriptknight.de/api/v1/repos/scriptknight/drollery-clipper
   ID=$(curl -s -u "$U:$P" -H "Content-Type: application/json" \
     -d "{\"tag_name\":\"v$V\",\"name\":\"Drollery Clipper $V\",\"body\":\"What changed, and what the three files are for.\"}" \
     "$API/releases" | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")
   for f in dist/drollery-clipper-*-$V.*; do
     curl -s -o /dev/null -w "$(basename "$f") %{http_code}\n" -u "$U:$P" -F "attachment=@$f" "$API/releases/$ID/assets?name=$(basename "$f")"
   done
   ```
   Every file should answer `201`. The download links on the release page use the server's internal address
   (`192.168.20.164:3000`), so they only work inside your network.

**The signing key** is `~/.chrome-extension-keys/drollery-clipper/key.pem`, made by the first build and kept outside the repository. Back
it up: it decides the extension's id, and a different key makes every later `.crx` a different extension. `CLIPPER_CRX_KEY` points the
build at another key file.

MIT licensed, see [LICENSE](LICENSE).
