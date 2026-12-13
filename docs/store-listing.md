# Publishing to the extension stores

What to enter when submitting. Check each answer against the store's current form: names and rules change. **Never put a real server
address or API key into this repository.**

Descriptions in English and German, and the screenshots to take: [store-descriptions.md](store-descriptions.md).

## Before the first submission

- [ ] `PRIVACY.md` is publicly readable at https://github.com/ScriptKnight-de/drollery-clipper/blob/main/PRIVACY.md (the options page
      links there). Open it in a private window to check.
- [ ] Impressum: https://mein.online-impressum.de/scriptknight (in both listings).
- [ ] A Drollery server for the reviewers (below).
- [ ] Chrome: declare trader or non-trader (EU Digital Services Act).
- [ ] Read the current Mozilla Add-on Policies (a new version takes effect on 1 December 2026).

## Both stores

- **Single purpose:** save things from web pages into the person's own Drollery library.
- **Privacy policy:** the address above. **Support contact:** scriptknight@mail.online-impressum.de
- **Say in the description:** it needs your own Drollery server (newer than 0.9.0); the developer receives no data.

## Chrome Web Store

Permission reasons:

| Permission | Reason |
|---|---|
| `activeTab` | Read and screenshot only the page the person uses the clipper on. |
| `scripting` | Find the media on that page, draw the area selection, scroll for a full-page screenshot. |
| `contextMenus` | "Save to Drollery" in the right-click menu. |
| `storage` | Server address, API key, options, agreement, and clips on their way to the edit window. |
| `unlimitedStorage` | A full-page screenshot can be larger than the normal storage limit while its window opens. |
| Optional host access | Every Drollery is at its owner's own address, so it cannot be listed in advance. Access to that address is asked for at setup; access to a site or to all sites only when the person chooses it. |

- **Remote code:** none. All code is in the package.
- **Data usage:** the extension *handles* these and sends them to the person's own server: authentication information (the API key),
  website content, web history (addresses of clipped pages). Clips and people tags can contain other personal data, depending on what
  the person picks; check whether the form's definitions call for more boxes. Confirm the certifications: not sold, no unrelated use,
  no creditworthiness use.
- **In-product disclosure:** the options page, "What is sent, and where", with a box to tick before anything is sent.

## Firefox Add-ons (addons.mozilla.org)

- **ID:** `drollery-clipper@scriptknight.de` (set by the build; treat as permanent).
- **Data declaration** (in the manifest, Firefox asks at install): `authenticationInfo`, `browsingActivity`, `websiteContent`.
- **Minimum version:** Firefox 140, desktop only.
- **Source code:** nothing is minified, bundled or generated from other code; the package is `src/` plus the manifest written by
  `scripts/build.mjs`.

## Notes for reviewers

Paste into the store's private reviewer field and fill in the blanks there only.

> This extension needs a Drollery server (self-hosted media library, https://github.com/ScriptKnight-de/Drollery).
> A test server is ready: address `<TEST SERVER ADDRESS>`, API key `<TEST KEY>`.
> 1. Open the extension's options, enter both, read "What is sent, and where", tick the box and press Save.
> 2. Open any page with pictures, click the toolbar button, pick a picture and save it.
> 3. Try the Link, Screenshot (Visible part, Select an area, Full page) and Text tabs, and the right-click menu.
> 4. On YouTube the extension only collects video links (one video, or those of a playlist page) and sends them to the server. It
>    downloads no video itself.

For the test server use an installation with only sample content, reachable over HTTPS, with an account and key made for the review.
Revoke the key afterwards.

## Open questions

- **Local `http://`:** accepted for servers in your own network. Chrome's FAQ asks for secure transmission and names no such
  exception; a reviewer may object.
- **API key at rest:** it is in the extension's storage without encryption of its own. Chrome's FAQ asks for strong encryption of
  stored data. Encrypting it with a key kept beside it would not protect it, so this is left as it is and stated in the privacy policy.
