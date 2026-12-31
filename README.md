# Blackreaven for free e-Books

A lightweight Android and Windows app and iPhone-friendly web app for searching free ebook repositories, downloading supported ebook formats, and keeping books locally on your device. Android supports optional per-repository Tor routing through Orbot. On iPhone, use the web app with Orbot's system VPN or Onion Browser; Safari CORS restrictions can still require external search and file import.

## Project website

[Blackreaven for free e-Books](https://humanx123.github.io/blackreaven-free-ebooks/) · video tour, step-by-step Windows guide with screenshots, how the peer-to-peer catalogue works, and English (default), Spanish, and Chinese language options.

## Windows app

[![Watch the video tour](site/media/poster-en.webp)](https://humanx123.github.io/blackreaven-free-ebooks/#tour)

| Read aloud | Highlights and notes | Peer-to-peer catalogue |
|---|---|---|
| ![Reader marking the sentence being read](site/media/escuchar-en.webp) | ![Notebook with highlights and a note](site/media/notas-en.webp) | ![Books found on the Blackreaven network](site/media/red-en.webp) |

## Brand assets / Recursos gráficos

Download the original PNGs from the repository or open an image to save/share it. / Descarga los PNG originales del repositorio o abre una imagen para guardarla y compartirla.

<table>
  <tr>
    <td align="center"><a href="site/assets/blackreaven-raven-logo-hq.png"><img src="site/assets/blackreaven-raven-logo-hq.png" width="190" alt="Blackreaven raven, key and books logo"></a><br><a href="site/assets/blackreaven-raven-logo-hq.png">Logo PNG · 1254 × 1254</a></td>
    <td align="center"><a href="site/screenshots/01-search-es.png"><img src="site/screenshots/01-search-es.png" width="150" alt="Blackreaven search screenshot"></a><br><a href="site/screenshots/01-search-es.png">Search · ES</a></td>
    <td align="center"><a href="site/screenshots/02-settings-es.png"><img src="site/screenshots/02-settings-es.png" width="150" alt="Blackreaven settings screenshot"></a><br><a href="site/screenshots/02-settings-es.png">Settings · ES</a></td>
    <td align="center"><a href="site/screenshots/03-library-en.png"><img src="site/screenshots/03-library-en.png" width="150" alt="Blackreaven library screenshot"></a><br><a href="site/screenshots/03-library-en.png">Library · EN</a></td>
  </tr>
</table>

The original logo and all screenshots remain available in this repository. Selected app screenshots also appear on the landing page, with captions identifying their interface language.

## Download

Get the latest Android APK from [GitHub Releases](https://github.com/humanx123/blackreaven-free-ebooks/releases/latest/download/Blackreaven-for-free-eBooks.apk).

Windows 10/11 (64-bit): get the [installer](https://github.com/humanx123/blackreaven-free-ebooks/releases/latest/download/Blackreaven-for-free-eBooks-Setup.exe). It is not code-signed, so SmartScreen may ask you to choose *More info → Run anyway*.

## Features

- Search Project Gutenberg, Open Library, Library Genesis and Z-Library.
- Filter by title, author, format, language, year, and publisher (the publisher filter narrows the results already found, ignoring case and accents).
- Optional Tor routing through Orbot (per repository on Android; system VPN on iPhone). On Windows, each repository can go through Tor Browser (port 9150) or a local `tor` service (port 9050), which must be running.
- iPhone web app (PWA) with local IndexedDB library and import from Files.
- Save downloaded EPUB, PDF, MOBI, FB2, DJVU, AZW3, and other offered formats in private app storage.
- Share downloaded books with any app (messaging, email, Drive…): one book from the search results or the library, or every book shown in the library at once.
- Android and Windows: built-in reader for EPUB, MOBI, AZW3, FB2, PDF with text, TXT and HTML that reads aloud sentence by sentence with the voices installed on the system or offline Kokoro voices (Spanish and English, 360 MB downloaded from Settings). Highlight text, add notes and bookmarks, and download the notebook of each book as TXT.
- Android and Windows (trial): **Blackreaven** catalogue, a peer-to-peer search over the books that other people running the app choose to share. It is off until you connect, only the books you select and those in the shared folder you choose in Settings are shared, and downloads from LibGen or Z-Library (or copies of them) are left out. Public Nostr relays only introduce the computers ([Trystero](https://github.com/dmotz/trystero), MIT); searches and files go directly between them over WebRTC, so other people can see your IP address, and Tor is not used.
- Export a file only when you choose to share/save it elsewhere.

Apart from the optional Kokoro voices, this lite edition has no AI, translation, or cloud library features. Repository availability and rights for individual works depend on the source and your location.

In the web app, book search uses the browser-accessible Open Library catalog and open Internet Archive copies; LibGen and Z-Library searches remain in the Android and Windows apps because their sites block browser requests. Archive downloads open in Safari and can then be imported from Files into the local library. On iPhone, Orbot is a separate VPN app and Blackreaven Web cannot activate it or verify its status. See Settings for Orbot and Onion Browser links.

## Donations

Donation addresses and wallet links for Bitcoin, Monero, and USDC on Arbitrum are listed on the [project website](https://humanx123.github.io/blackreaven-free-ebooks/#support). For USDC, use Arbitrum One and native USDC (Circle contract: `0xaf88d065e77c8cC2239327C5EDb3A432268e5831`).

## Optional site statistics

The landing page asks for opt-in before sending page-view or link-click counters. The Cloudflare Worker in `worker/` stores daily aggregates only: action type, a broad country group, and a coarse source category. It does not store IP addresses, full referrers, visitor IDs, or individual event records in D1. Aggregate rows expire after 13 months. Declining or withdrawing consent stops future collection in that browser; see the [privacy notice](https://humanx123.github.io/blackreaven-free-ebooks/privacy/).

The private dashboard is at `/admin030690/` on the GitHub Pages site. It requires the `ADMIN_TOKEN` Cloudflare Worker secret; the token is never committed. Download, donation, star, and share figures are click counts, not confirmed downloads, payments, or GitHub stars. Views count opted-in page loads, not unique visitors.

To deploy or update the stats service, from `worker/` run `wrangler d1 migrations apply blackreaven-site-stats --remote` and `wrangler deploy`. Set or rotate dashboard access with `wrangler secret put ADMIN_TOKEN`.

## Build from source

```sh
npm ci
npm run android
cd android
./gradlew assembleRelease
```

The Kokoro voices on Android use [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 2.0.4 (Apache-2.0). Gradle downloads its library to `android/app/libs/` on the first build and checks its SHA-256.

### Windows

The Windows app (`windows/`) wraps the same interface with Electron and replaces the Android plugins. The installer is written to `windows/release/`. The reader uses [foliate-js](https://github.com/johnfactotum/foliate-js) (MIT) and [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0); offline voices use [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and the [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) model (both Apache-2.0).

```sh
npm ci
cd windows
npm ci
npm run dist
```

Keep `version` equal in `package.json` and `windows/package.json`, and attach both the APK and the installer to every release: the website links to the latest one.

Release signing properties are read from `PC_KEYSTORE_PROPS` or `~/keys/puente-movil/keystore.properties`. Do not commit signing keys or passwords.

