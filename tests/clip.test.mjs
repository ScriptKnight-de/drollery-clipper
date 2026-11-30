import "./english.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeServer, parseTags, addTag, truncate, filenameFor, kindOfMime, hostOf, describe, guessTitle, wrapLines, explainError, draftFromMenu } from "../src/lib/clip.js";

test("the server address is tidied and checked", () => {
  assert.deepEqual(normalizeServer("drollery.example.org/"), { ok: true, url: "https://drollery.example.org", origin: "https://drollery.example.org" });
  assert.equal(normalizeServer(" https://lib.example.org:8443/media/ ").url, "https://lib.example.org:8443/media");
  assert.equal(normalizeServer("https://lib.example.org/media//").url, "https://lib.example.org/media");
  for (const bad of ["", "   ", "ftp://x.example", "http://", "https://user:pw@x.example", "javascript:alert(1)"]) assert.equal(normalizeServer(bad).ok, false, bad);
  assert.match(normalizeServer("ftp://x.example").error, /http/);
});

test("tags are written the way Drollery writes them", () => {
  assert.deepEqual(parseTags("#Cats, sofa  CATS;\nfunny"), ["cats", "sofa", "funny"]);
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(null), []);
  assert.equal(parseTags("x".repeat(200))[0].length, 60);
  assert.equal(parseTags(Array.from({ length: 80 }, (_, i) => "t" + i).join(" ")).length, 50);
  assert.deepEqual(addTag(["a"], "B a"), ["a", "b"]);
});

test("truncate keeps short text and ends long text with an ellipsis", () => {
  assert.equal(truncate("hello", 10), "hello");
  assert.equal(truncate("hello world", 6), "hello…");
  assert.equal(truncate(undefined, 5), "");
});

test("file names come from the address when they are usable and from the type when not", () => {
  assert.equal(filenameFor("https://cdn.example.org/a/cat%20photo.jpg?x=1", "image/jpeg"), "cat photo.jpg");
  assert.equal(filenameFor("https://cdn.example.org/a/photo", "image/png"), "photo.png");
  assert.equal(filenameFor("https://cdn.example.org/", "video/mp4"), "clip.mp4");
  assert.equal(filenameFor("https://cdn.example.org/get.php", "image/webp; charset=x"), "get.webp");     // .php is not a media name
  assert.equal(filenameFor("https://cdn.example.org/a/b.GIF", "image/gif"), "b.GIF");           // a known ending is kept as it is
  assert.equal(filenameFor("not an address", "audio/mpeg"), "clip.mp3");
  assert.ok(!/[\\/:*?"<>|]/.test(filenameFor("https://x.example/a%3Fb%2Fc.png", "image/png")));
  assert.equal(filenameFor("https://x.example/odd", "application/octet-stream"), "odd");
});

test("kinds and hosts", () => {
  assert.equal(kindOfMime("image/png"), "image"); assert.equal(kindOfMime("Video/MP4"), "video"); assert.equal(kindOfMime("text/html"), "other");
  assert.equal(hostOf("https://www.example.org/x"), "example.org"); assert.equal(hostOf("nope"), "");
});

test("the description holds the text and where it came from", () => {
  assert.equal(describe({ text: "A line", pageUrl: "https://e.example/p", pageTitle: "Page", includeSource: true }), "A line\n\nSource: Page – https://e.example/p");
  assert.equal(describe({ pageUrl: "https://e.example/p", includeSource: true }), "Source: https://e.example/p");
  assert.equal(describe({ text: "A line", pageUrl: "https://e.example/p", includeSource: false }), "A line");
  assert.equal(describe({ text: "x", pageUrl: "chrome://settings", includeSource: true }), "x");           // only web addresses are named
  assert.ok(describe({ text: "y".repeat(5000) }).length <= 2000);
});

test("a title is guessed from what is there", () => {
  assert.equal(guessTitle({ title: " Mine " }), "Mine");
  assert.equal(guessTitle({ text: "One  line\nof text" }), "One line of text");
  assert.equal(guessTitle({ pageTitle: "A page" }), "A page");
  assert.equal(guessTitle({ url: "https://www.e.example/x" }), "e.example");
});

test("lines are wrapped to a width, and a word that is too wide is cut", () => {
  const measure = (s) => s.length * 10;
  assert.deepEqual(wrapLines(measure, "aaa bbb ccc ddd", 70), ["aaa bbb", "ccc ddd"]);
  assert.deepEqual(wrapLines(measure, "one\n\ntwo", 100), ["one", "", "two"]);
  assert.deepEqual(wrapLines(measure, "abcdefghij", 40), ["abcd", "efgh", "ij"]);
  assert.deepEqual(wrapLines(measure, "", 40), []);
  for (const line of wrapLines(measure, "x ".repeat(100), 55)) assert.ok(measure(line) <= 55);
});

test("errors are explained in words", () => {
  assert.match(explainError(401), /key/); assert.match(explainError(413), /big/); assert.match(explainError(415), /kind of file/);
  assert.equal(explainError(422, "Links to private addresses are refused"), "Links to private addresses are refused");
  assert.match(explainError(500), /problem/); assert.match(explainError(418), /418/);
});

test("a right-click becomes a clip: media, then link, then selection, then page", () => {
  const tab = { url: "https://e.example/page", title: "Page" };
  assert.deepEqual(draftFromMenu({ srcUrl: "https://e.example/a.png", mediaType: "image", linkUrl: "https://l.example" }, tab), { kind: "media", url: "https://e.example/a.png", mediaKind: "image", pageUrl: tab.url, pageTitle: "Page" });
  assert.equal(draftFromMenu({ linkUrl: "https://l.example/x", linkText: "Look", selectionText: "t" }, tab).kind, "link");
  assert.equal(draftFromMenu({ linkUrl: "https://l.example/x", linkText: "Look" }, tab).url, "https://l.example/x");
  assert.deepEqual(draftFromMenu({ selectionText: "  some words " }, tab), { kind: "text", text: "some words", pageUrl: tab.url, pageTitle: "Page" });
  assert.deepEqual(draftFromMenu({ pageUrl: tab.url }, tab).kind, "link");
  assert.equal(draftFromMenu({ srcUrl: "blob:https://e.example/1", mediaType: "video", pageUrl: tab.url }, tab).kind, "link");     // a blob address cannot be fetched by anyone else
  assert.equal(draftFromMenu({ srcUrl: "https://e.example/x", mediaType: undefined, pageUrl: tab.url }, tab).kind, "link");
});

test("plain http is only possible for a server in your own network", () => {
  for (const a of ["http://lib.example.org", "HTTP://lib.example.org:8000", "http://8.8.8.8", "http://172.32.0.1", "http://100.128.0.1", "http://192.169.1.1", "http://[2001:db8::1]", "http://fcbarcelona.com", "http://fd.example.org", "http://10.example.org"]) {
    const r = normalizeServer(a);
    assert.equal(r.ok, false, a); assert.equal(r.needsHttps, true, a); assert.match(r.error, /https/);
  }
  for (const a of ["http://localhost:8000", "http://nas", "http://nas.local", "http://box.lan", "http://x.fritz.box", "http://pi.home.arpa", "http://drollery.internal.", "http://127.0.0.1", "http://10.1.2.3", "http://172.16.0.1", "http://172.31.255.1", "http://192.168.20.5:3000", "http://169.254.1.1", "http://100.101.102.103", "http://[::1]:8000", "http://[fd12:3456::1]", "http://[fe80::1]"]) {
    const r = normalizeServer(a);
    assert.equal(r.ok, true, a); assert.match(r.url, /^http:/, a);
  }
});

test("an address without http or https gets https, except in your own network", () => {
  assert.equal(normalizeServer("lib.example.org:8000").url, "https://lib.example.org:8000");
  assert.equal(normalizeServer("lib.example.org:80/media").url, "https://lib.example.org:80/media");          // the typed port is kept
  assert.equal(normalizeServer("8.8.8.8").url, "https://8.8.8.8");
  assert.equal(normalizeServer("nas:8000").url, "http://nas:8000");
  assert.equal(normalizeServer("192.168.1.5/drollery").url, "http://192.168.1.5/drollery");
});
