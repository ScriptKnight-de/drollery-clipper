# Drollery Clipper

A browser extension for **Chrome** (and other Chromium browsers) and **Firefox** that clips things from any web page into your own
[Drollery](https://github.com/ScriptKnight-de/Drollery) library.

- **Images, GIFs, video and sound** from the page: pick one of the thumbnails the extension finds.
- **A link**: Drollery downloads the video, image or gallery behind the page address itself.
- **YouTube**: a right-click on a video or its thumbnail saves the video, and a playlist can be saved whole, each video as a
  download of its own.
- **A screenshot**: the visible part of the page, an area you drag, or the full page from top to bottom (a scrollshot).
- **Selected text**: saved as a card picture, with the full text and its source in the description.

<table>
  <tr>
    <td width="50%" align="center" valign="top"><img src="docs/screenshots/01-media-selected.png" alt="The Media tab with three of nine found files selected and the button Save 3 to Drollery" width="360"></td>
    <td width="50%" align="center" valign="top"><img src="docs/screenshots/03-screenshot-tab.png" alt="The Screenshot tab with the choices Visible part, Select an area and Full page" width="360"></td>
  </tr>
  <tr>
    <td align="center"><sub>Pick one or several files found on the page</sub></td>
    <td align="center"><sub>Three kinds of screenshot</sub></td>
  </tr>
</table>

Selected text, and the card it is saved as:

<table>
  <tr>
    <td width="40%" align="center"><img src="docs/screenshots/04-text-tab.png" alt="The Text tab holding a sentence selected on the page" width="300"></td>
    <td width="60%" align="center"><img src="docs/screenshots/04b-text-card.png" alt="The saved card: the sentence in large type, with the page title and host below" width="440"></td>
  </tr>
</table>

After saving, **Open in Drollery** goes to the tab where your Drollery is already open, and only opens a new one when there is none.
On your phone there is the same for Android: [Drollery for Android](https://github.com/ScriptKnight-de/drollery-android).

It speaks **English and German** (one package: the browser's own language decides) and takes its colours from the browser's light or
dark setting, in plain greys with no accent colour.

Before saving you can set a **title, description, tags and people**. Tags and people are suggested from your library while you
type. Everything is sent straight to your own server with an API key; there is no other service in between.

## Use

1. In Drollery open **Settings > API keys** and make a key for this browser.
2. Install the extension (below), open its **options** and enter the address of your Drollery and the key. Read what is sent, tick
   your agreement and save; nothing is sent without it. The browser asks once for permission to talk to that address. The server must
   use `https://`; plain `http://` works only for an address clearly in your own network. An address typed without either gets
   `https://`, or `http://` when it is local.
3. Click the toolbar button on a page (or press **Alt+Shift+D**), or right-click an image, video, sound, link, selected text or the page and choose
   **Drollery > Save to Drollery** (saves at once, with your default tags) or **Clip with details...**.
   Several files or a playlist are sent in the background: you can close the popup, the toolbar button shows how far it is, and
   reopening the popup gives you a **Stop** button.

It needs Drollery 0.10 or newer: the lists of tags and people, the people field and the extra fields on a link are part of
its API from that release on (see `docs/api.md` in Drollery).

<p align="center">
  <img src="docs/screenshots/06-options-full.png" alt="The options page: server address, hidden API key, the box What is sent, and where with the agreement, and the clipping settings" width="520">
</p>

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

The picture then opens in a window of its own, where you add the details before saving:

<p align="center">
  <img src="docs/screenshots/02-fullpage-window.png" alt="The window for a full-page screenshot, with a preview, title, description, tags and a people suggestion" width="400">
</p>

## Install

**Download** the file for your browser from the
[releases page](https://github.com/ScriptKnight-de/drollery-clipper/releases): the `.crx` for Chrome, Edge and Brave, the
`.xpi` for Firefox, or the `.zip` for the Chrome Web Store (see the table below). The steps for each browser follow after it.

**Or build it yourself** (Node 20 or newer, nothing to install):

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

**The signing key.** The `.crx` is signed with an RSA key that `npm run build` makes once, outside the repository (set
`CLIPPER_CRX_KEY` to choose the file). The key decides the extension's id, which is printed at the end of the build: keep the file, or
the next build is a different extension.

## How it is built

Plain JavaScript modules, no dependencies and no bundler. `src/` is the whole extension; `scripts/build.mjs` copies it twice and
writes the one manifest that differs (Chrome declares a service worker, Firefox a background script and its add-on id).

```
src/background.js      menus, one-click saving, the screenshot steps that go on after the popup closes
src/_locales/          the words, English and German (messages.json); lib/i18n.js reads them, pages mark their texts with data-i18n
src/popup/             the toolbar popup (also opened as a window for screenshots and "Clip with details")
src/options/           connection and clipping settings
src/content/           scan.js (a function the popup injects) reads the page when the popup opens, region.js is the drag overlay,
                       fullpage.js scrolls and tidies the page for a full-page screenshot, playlist.js reads a playlist's videos
src/lib/               api (Drollery's HTTP API), send (one clip), unfinished (uploads still waiting for their details), suggest (searching while you type), tabs (the keyboard for the popup's tabs), icons, clip (pure helpers), textcard (text as a picture), cleanup (leftovers at browser start), fullshot (the full-page screenshot), youtube (telling video and playlist addresses apart), batch (several clips, one after the other), batchjob (that batch as the background script runs it), opentab (reusing an open Drollery tab), settings
```

`tests/` holds the unit tests (`node --test`): the helpers, how a clip is sent (with a fake Drollery), that an area screenshot outlives a restart of the background script, that both builds (made in a temporary folder, `dist/` is left alone) are
complete and need nothing from outside, that the `.crx` is signed correctly, and that English and German have the same messages and
every text on a page is translated. To add a language, copy `src/_locales/en` to a new folder named with its code and translate it. The icon is the same fixed pixel jester as Drollery's favicon (it does not follow the highlight colour). The files in `src/icons/` are made by Drollery's `scripts/make_icons.py --also <this folder>/src/icons`.

## Releasing

Releases are made by hand; there is no CI. With `X.Y.Z` the new version:

1. Put `X.Y.Z` in `package.json` and in `src/manifest.json` (a test fails when they differ).
2. `npm test && npm run build`. The three files of this version are now in `dist/`. The build prints the extension id: it must be the
   same as in earlier releases, another id means another signing key was used.
3. Commit, tag the commit `vX.Y.Z`, and publish the three files with the release. Check that the tag is on GitHub before making
   the release there.

**The signing key** decides the extension's id. Back it up and never commit it: a different key makes every later `.crx` a different
extension. `CLIPPER_CRX_KEY` points the build at the key file to use.

MIT licensed, see [LICENSE](LICENSE).

---

<p align="center">
  <sub>Free and open source. If it saves you time, you can say thanks on Ko-fi.</sub><br>
  <a href="https://ko-fi.com/scriptknight"><img src="docs/kofi_logo.png" alt="Support me on Ko-fi" height="36"></a>
</p>
