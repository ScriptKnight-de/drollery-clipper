# Privacy policy: Drollery Clipper

Browser extension for Chrome and other Chromium browsers and for Firefox. Last updated: 13 December 2026.
[Deutsche Fassung](#datenschutzerklärung-drollery-clipper)

**The developer collects no data.** What you clip goes to your own Drollery server, the one whose address you enter. Nothing goes to
the developer or to a server of the developer. There is no analytics, no tracking and no advertising.

## Who is responsible

Publisher of the extension: ScriptKnight. [Legal notice (Impressum)](https://mein.online-impressum.de/scriptknight).
Contact: <scriptknight@mail.online-impressum.de>

Because the developer receives nothing you clip, the developer does not decide how it is processed on your server. For the data on a
Drollery server, whoever runs that server is responsible. If it is not you, ask them.

## What is sent to your Drollery server

Only after you have entered an address and a key and agreed on the options page. The purpose is to save what you choose in your
library.

- **Your API key**, with each request, to sign you in.
- **When you test or save the connection, and when you open the clipper:** a request for your user name. When the clipper is open it
  also asks for tag and people suggestions and for people's pictures. **What you type in the tag and people fields is sent while you
  type**, before you save anything.
- **When you save a clip:** the file, screenshot, link or selected text (text is also sent as a picture of it), what you entered as
  title, description, tags and people, and the default tags from the options.
- **About the page:** a link clip sends its address. A clip usually carries the page's address and title: in the description, as the
  suggested title of a screenshot or text clip, and inside the picture of a text clip (its title and site name). When the browser
  cannot get a file itself, the page address is sent so that your server can download it. The option *Add the page address to the
  description* removes the address from the description only.
- **When you save a whole YouTube playlist:** the clipper reads the video links and titles from the page, and sends each video
  as a link clip of its own.

What you clip can contain personal data, your own or other people's, for example in a screenshot or in selected text. You decide what
you clip.

**Encryption.** The connection must use HTTPS. Unencrypted HTTP is accepted only for an address that is clearly in your own network
(for example `192.168.x.x`, `localhost` or a name ending in `.local`). The extension judges this from the address as typed.

## Other websites

- When you open the clipper on a page, it reads that page **inside your browser**: the pictures, videos and sounds on it, its title and
  description, and any selected text. This is not sent anywhere by being read.
- To show thumbnails, your browser loads pictures from the addresses the page names. These can include a preview picture the page
  itself had not loaded, possibly from another company's server. As with any such request, that server sees your IP address.
- When you save a picture, video or sound, the extension tries to download it in your browser, using your sign-in (cookies) for that
  website where the browser allows it, and sends the file to your server. If that does not work, your server is asked to download it
  from the address; the website then sees your server.

## What is kept in your browser

In the extension's storage, on your device:

| What | Why | How long |
|---|---|---|
| Server address, API key, your options and your agreement | to work | until you change them or remove the extension |
| A clip waiting for its window (such as a screenshot or selected text, with the page's address and title) | to hand it to the window where you edit it | removed when that window opens; if the window never loads, at the next start of the browser or update of the extension |
| For an upload whose details did not arrive: a fingerprint (hash) of the clip, the item's number and the time | so that saving again adds the details to that item | used for one hour; deleted after that at the next such change, start of the browser or update of the extension; 20 at most |
| While you select an area: the tab's number, address and title | to take the picture afterwards | until you finish or cancel, at the latest until you close the browser |
| While several files are sent: how many are done or failed, and the first error message | to show it in the clipper | until you have seen the result, at the latest until you close the browser |

The extension does not encrypt this storage itself; your browser and your device protect it. Use an API key made for this browser
only, so that you can revoke it in Drollery on its own.

## Your choices and rights

- **Stop all sending:** untick the agreement on the options page. From that moment nothing new is sent, also not from clipper windows that are already
  open; a file that is being uploaded just then is finished. Your saved address and key stay until you
  change them or remove the extension.
- **Delete what is in the browser:** remove the extension. To make the key useless, revoke it in Drollery.
- **Delete what you clipped:** do that on your Drollery server, or ask whoever runs it.
- **If you write to the developer,** your address and message are used to answer you (legal basis: Art. 6(1)(f) GDPR, the interest in
  answering) and deleted when no longer needed, unless the law requires keeping them. The email service behind the contact address,
  online-impressum.de, delivers and stores the message and processes it for this on the developer's behalf, under a processing
  agreement (Art. 28 GDPR), within the EU.
- Under the GDPR you can ask for access, correction, deletion, restriction and portability of personal data the developer holds about
  you, and object to its processing. You can also complain to a data protection supervisory authority.

The stores you install from (Chrome Web Store, Firefox Add-ons) process data under their own privacy policies.

This policy, the source code and the downloads are published on GitHub (GitHub, Inc., USA) to make them publicly available
(legal basis: Art. 6(1)(f) GDPR). If you open them, GitHub processes data such as your IP address under its own privacy
statement. The extension itself sends GitHub nothing.

## Permissions

`activeTab` and `scripting`: read the page you used the clipper on and take screenshots of it. `contextMenus`: the right-click menu.
`storage` and `unlimitedStorage`: the storage described above, large enough for a screenshot. Access to your server's address: asked
for when you set it up. Access to a page's site or to all sites: optional, asked for only when you choose *Allow this site* or *Let
the browser download files itself*.

When you press *Open in Drollery*, the clipper looks through the addresses of the open tabs your browser lets it see, to reuse one
that already shows your Drollery. This happens in your browser; those addresses are not stored or sent.

## Limited Use

The use of information the extension handles complies with the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the Limited Use
requirements. It is used only to provide the clipping you ask for; it is transferred only to the Drollery server you choose (and
websites are contacted as described above); it is not sold, not used for advertising or to judge creditworthiness, and the developer
cannot read it.

## Changes

A change to what is sent is described here with a new date, and the extension asks for your agreement again.

---

# Datenschutzerklärung: Drollery Clipper

Browser-Erweiterung für Chrome und andere Chromium-Browser sowie für Firefox. Stand: 13. Dezember 2026.

**Der Entwickler erhebt keine Daten.** Was du speicherst, geht an deinen eigenen Drollery-Server, dessen Adresse du eingibst. Nichts
geht an den Entwickler oder an einen Server des Entwicklers. Es gibt keine Analyse, kein Tracking und keine Werbung.

## Wer verantwortlich ist

Herausgeber der Erweiterung: ScriptKnight. [Impressum](https://mein.online-impressum.de/scriptknight).
Kontakt: <scriptknight@mail.online-impressum.de>

Weil der Entwickler nichts von dem erhält, was du speicherst, entscheidet er nicht darüber, wie es auf deinem Server verarbeitet wird.
Für die Daten auf einem Drollery-Server ist verantwortlich, wer diesen Server betreibt. Bist du das nicht, frag dort nach.

## Was an deinen Drollery-Server gesendet wird

Erst nachdem du auf der Optionsseite Adresse und Schlüssel eingegeben und zugestimmt hast. Zweck ist, das von dir Gewählte in deiner
Bibliothek zu speichern.

- **Dein API-Schlüssel**, bei jeder Anfrage, zur Anmeldung.
- **Beim Testen oder Speichern der Verbindung und beim Öffnen des Clippers:** eine Abfrage deines Benutzernamens. Der geöffnete
  Clipper holt außerdem Vorschläge für Tags und Personen sowie Bilder von Personen. **Was du in die Felder für Tags und Personen
  tippst, wird schon beim Tippen gesendet**, bevor du etwas speicherst.
- **Beim Speichern:** die Datei, der Screenshot, der Link oder der markierte Text (Text zusätzlich als Bild davon), deine Angaben zu
  Titel, Beschreibung, Tags und Personen sowie die Standard-Tags aus den Optionen.
- **Zur Seite:** Beim Speichern eines Links wird seine Adresse gesendet. Meist gehen Adresse und Titel der Seite mit: in der
  Beschreibung, als vorgeschlagener Titel eines Screenshots oder Textes und im Bild eines Textes (Titel und Name der Website). Kann
  der Browser eine Datei nicht selbst holen, wird die Seitenadresse gesendet, damit dein Server sie herunterladen kann. Die Option
  zum Ergänzen der Seitenadresse in der Beschreibung entfernt die Adresse nur aus der Beschreibung.
- **Wenn du eine ganze YouTube-Playlist speicherst:** Der Clipper liest die Videolinks und Titel von der Seite und sendet jedes
  Video als eigenen Link-Clip.

Was du speicherst, kann personenbezogene Daten enthalten, deine oder die anderer, etwa in einem Screenshot oder in markiertem Text. Du
entscheidest, was du speicherst.

**Verschlüsselung.** Die Verbindung muss HTTPS verwenden. Unverschlüsseltes HTTP ist nur für eine Adresse möglich, die erkennbar in
deinem eigenen Netz liegt (etwa `192.168.x.x`, `localhost` oder ein Name auf `.local`). Die Erweiterung beurteilt das anhand der
eingegebenen Adresse.

## Andere Websites

- Öffnest du den Clipper auf einer Seite, liest er sie **in deinem Browser**: Bilder, Videos und Töne, Titel, Beschreibung und
  markierten Text. Durch das Lesen wird nichts gesendet.
- Für Vorschaubilder lädt dein Browser Bilder von den Adressen, die die Seite nennt. Darunter kann ein Vorschaubild sein, das die
  Seite selbst nicht geladen hatte, möglicherweise vom Server eines anderen Unternehmens. Wie bei jeder solchen Anfrage sieht dieser
  Server deine IP-Adresse.
- Speicherst du ein Bild, Video oder einen Ton, versucht die Erweiterung, die Datei in deinem Browser zu laden, mit deiner Anmeldung
  (Cookies) bei dieser Website, soweit der Browser das erlaubt, und sendet sie an deinen Server. Gelingt das nicht, soll dein Server
  sie von der Adresse laden; die Website sieht dann deinen Server.

## Was in deinem Browser gespeichert wird

Im Speicher der Erweiterung auf deinem Gerät:

| Was | Wozu | Wie lange |
|---|---|---|
| Serveradresse, API-Schlüssel, deine Einstellungen und deine Zustimmung | damit die Erweiterung arbeitet | bis du sie änderst oder die Erweiterung entfernst |
| Ein Clip, der auf sein Fenster wartet (etwa Screenshot oder markierter Text, mit Adresse und Titel der Seite) | Übergabe an das Fenster zum Bearbeiten | entfernt, sobald das Fenster öffnet; lädt es nie, beim nächsten Start des Browsers oder Update der Erweiterung |
| Bei einem Upload, dessen Angaben nicht ankamen: ein Fingerabdruck (Hash) des Clips, die Nummer des Eintrags und die Zeit | damit erneutes Speichern die Angaben dort ergänzt | eine Stunde lang genutzt; danach gelöscht bei der nächsten solchen Änderung, beim Start des Browsers oder bei einem Update; höchstens 20 |
| Während du einen Bereich wählst: Nummer, Adresse und Titel des Tabs | um danach das Bild aufzunehmen | bis du fertig bist oder abbrichst, längstens bis zum Schließen des Browsers |
| Während mehrere Dateien gesendet werden: wie viele fertig oder gescheitert sind, und die erste Fehlermeldung | um es im Clipper anzuzeigen | bis du das Ergebnis gesehen hast, längstens bis zum Schließen des Browsers |

Die Erweiterung verschlüsselt diesen Speicher nicht selbst; ihn schützen dein Browser und dein Gerät. Nimm einen API-Schlüssel nur für
diesen Browser, damit du ihn in Drollery einzeln widerrufen kannst.

## Deine Wahl und deine Rechte

- **Alles Senden beenden:** Entferne auf der Optionsseite den Haken der Zustimmung. Ab diesem Moment wird nichts Neues gesendet, auch nicht aus bereits geöffneten
  Clipper-Fenstern; eine gerade laufende Übertragung einer Datei wird noch abgeschlossen. Adresse und Schlüssel bleiben
  gespeichert, bis du sie änderst oder die Erweiterung entfernst.
- **Daten im Browser löschen:** Entferne die Erweiterung. Um den Schlüssel unbrauchbar zu machen, widerrufe ihn in Drollery.
- **Gespeicherte Clips löschen:** auf deinem Drollery-Server, oder bitte dessen Betreiber darum.
- **Schreibst du dem Entwickler,** werden Adresse und Nachricht verwendet, um dir zu antworten (Rechtsgrundlage: Art. 6 Abs. 1 lit. f
  DSGVO, Interesse an der Beantwortung), und gelöscht, wenn sie nicht mehr gebraucht werden, soweit keine gesetzliche
  Aufbewahrungspflicht besteht. Der E-Mail-Dienst hinter der Kontaktadresse, online-impressum.de, stellt die Nachricht zu, speichert sie und verarbeitet sie
  dafür im Auftrag des Entwicklers (Vertrag zur Auftragsverarbeitung, Art. 28 DSGVO) innerhalb der EU.
- Nach der DSGVO kannst du Auskunft, Berichtigung, Löschung, Einschränkung und Übertragbarkeit der Daten verlangen, die der Entwickler
  über dich hat, und ihrer Verarbeitung widersprechen. Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren.

Die Stores, aus denen du installierst (Chrome Web Store, Firefox Add-ons), verarbeiten Daten nach ihren eigenen Datenschutzerklärungen.

Diese Erklärung, der Quellcode und die Downloads werden bei GitHub (GitHub, Inc., USA) veröffentlicht, damit sie öffentlich
zugänglich sind (Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO). Rufst du sie auf, verarbeitet GitHub Daten wie deine IP-Adresse
nach seiner eigenen Datenschutzerklärung. Die Erweiterung selbst sendet nichts an GitHub.

## Berechtigungen

`activeTab` und `scripting`: die Seite lesen, auf der du den Clipper benutzt, und Screenshots davon machen. `contextMenus`: das
Rechtsklick-Menü. `storage` und `unlimitedStorage`: der oben beschriebene Speicher, groß genug für einen Screenshot. Zugriff auf die
Adresse deines Servers: wird beim Einrichten erfragt. Zugriff auf die Website einer Seite oder auf alle Websites: freiwillig, nur wenn
du ihn selbst wählst.

Wenn du *In Drollery öffnen* drückst, sieht der Clipper die Adressen der offenen Tabs durch, die dein Browser ihn sehen lässt, um
einen zu nehmen, der schon dein Drollery zeigt. Das passiert in deinem Browser; diese Adressen werden weder gespeichert noch gesendet.

## Änderungen

Ändert sich, was gesendet wird, steht das hier mit neuem Datum, und die Erweiterung bittet erneut um deine Zustimmung.
