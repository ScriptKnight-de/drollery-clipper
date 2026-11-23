# Drollery Clipper

A browser extension for **Chrome** (and other Chromium browsers) and **Firefox** that clips things from any web page into your own
[Drollery](https://github.com/ScriptKnight-de/Drollery) library.

- **Images, GIFs, video and sound** from the page: pick one of the thumbnails the extension finds.
- **A link**: Drollery downloads the video, image or gallery behind the page address itself.
- **A screenshot**: the visible part of the page or an area you drag.
- **Selected text**: saved as a card picture, with the full text and its source in the description.

Before saving you can set a **title, description, tags and people**. Tags and people are suggested from your library while you
type. Everything is sent straight to your own server with an API key; there is no other service in between.

## Use

1. In Drollery open **Settings › API keys** and make a key for this browser.
2. Install the extension (below), open its **options** and enter the address of your Drollery and the key. The browser asks once
   for permission to talk to that address.
3. Click the toolbar button on a page, or right-click an image, video, sound, link, selected text or the page and choose
   **Drollery › Save to Drollery** (saves at once, with your default tags) or **Clip with details…**.

It needs a Drollery newer than 0.9.0: the lists of tags and people, the people field and the extra fields on a link are part
of its API from the release after that (see `docs/api.md` in Drollery).

### Privacy

The extension runs nothing on a page until you click it (the `activeTab` permission), has no tracking and talks only to the Drollery
address you give it. The key is stored in the browser's extension storage. The option *Let the browser download files itself* asks
for access to all sites so that images behind a login can be fetched with your cookies; leave it off and Drollery downloads from
the address instead. The permissions: `activeTab` and `scripting` (read the page you clicked on and take the screenshot),
`contextMenus` (the right-click menu), `storage` (your settings), `unlimitedStorage` (a big screenshot waits there for a moment
while its window opens).

## Install

Build it first (Node 20 or newer, nothing to install):

```sh
npm run build        # dist/chrome, dist/firefox and a zip of each
npm test
```

- **Chrome, Edge, Brave:** open `chrome://extensions`, switch on *Developer mode*, choose *Load unpacked* and pick `dist/chrome`.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose *Load Temporary Add-on* and pick `dist/firefox/manifest.json`.
  For a permanent install the zip has to be signed by Mozilla (`dist/drollery-clipper-firefox-*.zip` is ready to submit).

## How it is built

Plain JavaScript modules, no dependencies and no bundler. `src/` is the whole extension; `scripts/build.mjs` copies it twice and
writes the one manifest that differs (Chrome declares a service worker, Firefox a background script and its add-on id).

```
src/background.js      menus, one-click saving, the screenshot steps that go on after the popup closes
src/popup/             the toolbar popup (also opened as a window for screenshots and "Clip with details")
src/options/           connection and clipping settings
src/content/           scan.js reads the page when the popup opens, region.js is the drag overlay
src/lib/               api (Drollery's HTTP API), send (one clip), clip (pure helpers), textcard (text as a picture), settings
```

`tests/` holds the unit tests (`node --test`): the helpers, how a clip is sent (with a fake Drollery), and that both builds are
complete and need nothing from outside. The icon is the same fixed pixel jester as Drollery's favicon (it does not follow the highlight colour). The files in `src/icons/` are made by Drollery's `scripts/make_icons.py --also <this folder>/src/icons`.

MIT licensed, see [LICENSE](LICENSE).
