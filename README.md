# Blackreaven for free e-Books

A lightweight Android app and iPhone-friendly web app for searching free ebook repositories, downloading supported ebook formats, and keeping books locally on your device. Android supports optional per-repository Tor routing through Orbot. On iPhone, use the web app with Orbot's system VPN or Onion Browser; Safari CORS restrictions can still require external search and file import.

## Project website

[Blackreaven for free e-Books](https://humanx123.github.io/blackreaven-free-ebooks/) · setup guide, real screenshots, and language switch.

## Download

Get the latest Android APK from [GitHub Releases](https://github.com/humanx123/blackreaven-free-ebooks/releases/latest/download/Blackreaven-for-free-eBooks-1.0.0.apk).

## Features

- Search Library Genesis and Z-Library.
- Filter by title, author, format, language, and year.
- Optional Tor routing through Orbot (per repository on Android; system VPN on iPhone).
- iPhone web app (PWA) with local IndexedDB library and import from Files.
- Save downloaded EPUB, PDF, MOBI, FB2, DJVU, AZW3, and other offered formats in private app storage.
- Export a file only when you choose to share/save it elsewhere.

This lite edition has no AI, translation, or cloud library features. Repository availability and rights for individual works depend on the source and your location.

In the web app, book search uses the browser-accessible Open Library catalog and open Internet Archive copies; LibGen and Z-Library searches remain in Android because their sites block browser requests. Archive downloads open in Safari and can then be imported from Files into the local library. On iPhone, Orbot is a separate VPN app and Blackreaven Web cannot activate it or verify its status. See Settings for Orbot and Onion Browser links.

## Donations

Donation addresses and wallet links for Bitcoin, Monero, and USDC on Arbitrum are listed on the [project website](https://humanx123.github.io/blackreaven-free-ebooks/#support). For USDC, use Arbitrum One and native USDC (Circle contract: `0xaf88d065e77c8cC2239327C5EDb3A432268e5831`).

## Build from source

```sh
npm ci
npm run android
cd android
./gradlew assembleRelease
```

Release signing properties are read from `PC_KEYSTORE_PROPS` or `~/keys/puente-movil/keystore.properties`. Do not commit signing keys or passwords.

