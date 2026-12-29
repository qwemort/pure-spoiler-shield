# Pure Spoiler Blocker

[![external requests in code](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/qwemort/pure-spoiler-shield/main/badges/network.json)](PRIVACY-REPORT.md) [![telemetry](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/qwemort/pure-spoiler-shield/main/badges/telemetry.json)](PRIVACY-REPORT.md) [![word tests](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/qwemort/pure-spoiler-shield/main/badges/tests.json)](.github/workflows/tests.yml)

A browser extension that blurs or hides spoilers for the games, shows, films and anime you choose, on YouTube, Reddit and X. Everything runs inside your browser: no account, no analytics, no tracking.

- Chrome: https://chromewebstore.google.com/detail/aloilpojkoblacapdlknacjiljgjibng
- Firefox (computer and Android): https://addons.mozilla.org/firefox/addon/pure-mute/
- Site with word lists and spoiler dates for each title: https://mutespoilers.com/
- How it works, permissions and the latest network check: https://mutespoilers.com/extension/how-it-works/
- Compared with nine other spoiler blockers, including where they do more: https://mutespoilers.com/extension/compare/

In the Chrome Web Store it is listed as "Spoiler Blocker for Movies, Shows, Games & Anime — Pure Mute". It is the same extension.

## Quick answers

**Does it have ready word lists?** Yes, 75 in version 1.6.0, for games, series, films and anime. Pick a title and type nothing. You can also add any title or word yourself.

**Does it work on YouTube?** Yes: video cards, Shorts and comments. YouTube has no way to mute words by itself. Reddit and X work from the start too, other sites after you allow them in the extension window.

**Does it send anything?** No. No network requests, no account, no analytics. A robot checks the code and the running extension every week.

**Is it free?** Yes, everything. There is no paid version.

**Does it work on a phone?** In Firefox for Android. It cannot work inside the YouTube, TikTok or Reddit apps: use the [word lists for muted words](https://mutespoilers.com/) there.

**What about a show that airs weekly, like the Harry Potter series on HBO?** Set your season and episode in the extension window, and later episodes stay covered. Watched one more? Press +1. Dates of new episodes: https://mutespoilers.com/tv/harry-potter-hbo-series/

## Why the source is here

So you can check the claims instead of trusting them. The extension checks the visible text of titles, descriptions and comments locally and covers the items that match. The extension makes no network requests at all. You can verify this in `src/`, or read the auto-generated [privacy report](PRIVACY-REPORT.md), which lists every request to an external server found in the code.

Permissions (see `manifests/`): `storage`, `scripting`, `contextMenus`; content scripts only on YouTube, Reddit and X. Any other site only after you allow it yourself (`optional_host_permissions`).

## License: source-available, not open source

This code is licensed under the [PolyForm Shield License 1.0.0](LICENSE). In plain words: you may read it, run it, modify it and share it, **except** that you may not use it to provide a product that competes with Pure Spoiler Blocker. This is **source-available**, not open source as defined by the Open Source Initiative. If you are unsure whether a use is allowed, ask: papana44444@gmail.com.

## Want a list for your show, game or anime?

[Request a title](https://github.com/qwemort/pure-spoiler-shield/issues/new?template=title-request.yml) (no spoilers in the request, please). Titles with the most 👍 go first, and your request closes automatically when the list ships.

## Free, all of it

Since 1.4 everything is free: all ready-made lists (75 in 1.6.0), your own titles, your season and episode, "Not a spoiler" for a single post, release and end dates, trusted channels and backup. No account, no license, no network requests. Versions up to 1.3 had a paid Pro tier; it was removed.

## Limits

It works on text, so a spoiler that exists only inside an image or a video frame is not caught. Sites change their markup, so some items can slip through until the selectors in `src/content/` are updated. It contains no spoilers itself, only public titles and general words such as "ending".

## Build and test

```
python3 tools/build.py          # checks the manifests and writes release/ (zips + unpacked folders)
node tests/words-test.mjs       # judge, shields, episodes (also runs on every push: .github/workflows/tests.yml)
```

Load the unpacked folder from `release/` in Chrome (`chrome://extensions`, Developer mode, Load unpacked) or in Firefox (`about:debugging`). `tests/ss-test.mjs` and `tests/ss-firefox.py` need Playwright or geckodriver and local paths adjusted to your machine.

## Contact

Issues and pull requests are welcome. Not affiliated with Rockstar Games, Take-Two Interactive or any other game, film or TV company; all titles belong to their owners.
