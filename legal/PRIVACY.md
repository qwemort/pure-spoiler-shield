# Pure Spoiler Blocker — Privacy Policy

_Last updated: December 29, 2026 (version 1.6)_

Pure Spoiler Blocker is a browser extension that hides possible spoilers for games, shows, films and anime (by default for GTA VI) on web pages. It works entirely inside your browser.

## What we collect

**Nothing.** Pure Spoiler Blocker does not collect, sell or share any personal data. We have no servers that receive your data, no analytics, no telemetry, no advertising and no third-party tracking code.

## What the extension can access

- **YouTube, Reddit and X (Twitter) by default.** On these sites it reads the text of the page (titles, descriptions, comments, labels) inside your browser to decide what to blur.
- **Google, TikTok and Instagram — only if you press "Turn on there too":** your browser asks you once to allow these sites. Then the same check runs there. You can remove the access at any time in the browser's extension settings.
- **Every site, only if you turn "Protect every site" on:** your browser asks you to allow access to all websites. Then the same check runs on every site you open. You can switch it off at any time; the access can also be removed in the browser's extension settings.
- It does not read passwords or form fields, does not see your browsing history, and does not write down the pages you visit. The only thing it can keep about a post is a short code, and only if you press "Not a spoiler" on it yourself (see below). Blocks that contain a text field or editor are never covered.

## What stays on your device

- Your settings (on/off, the titles and words you protect, their level, dates and what may stay visible, the season and episode you are on and the titles you finished, folded comments, paused time, sites where it is off, "protect until" date, trusted and always-hidden authors). Words you hide with the right-click menu are saved the same way.
- A counter of how many blocks were hidden in total (a number only).
- A counter of blocks hidden this week (a number and the Monday of that week, nothing else).
- A counter for each title in your list: how many blocks it hid (a number, used for "I hid 43 spoilers from you" when you finish a title).
- **Posts you marked "Not a spoiler":** a short code for each one (a hash of the post's own number or of its text), the newest 500 at most, so that the post is not covered again. No text, no address and no time is saved. A code cannot be read like a text, but someone who has access to your browser profile and already knows a certain post could check whether its code is there. You can see how many codes there are and delete them all in the window: Settings.
- Whether you have seen the "what is new" note of this version.
- Whether you already saw the review request (and how many times it was shown, at most 2).
- The day you first installed it (shown only in the problem report you copy yourself).
- All of this is in the browser's local extension storage and is removed together with the extension.

## Network requests

The extension makes **no network requests**. The code contains no way to send data (no fetch, no XMLHttpRequest, no WebSocket, no beacon), and every version is checked for the usual ways of sending data (an automatic code check plus a test that watches the network while the extension runs). Such checks can miss an unusual trick, so the source code is public for you to read.

One exception you may notice: when you remove the extension, your browser opens the static page https://mutespoilers.com/bye/ that asks what went wrong. The address carries no data (no ID, no version, no settings), and the page has no forms that send anything by themselves; like any web page, the site's server sees the usual request. Earlier versions (up to 1.3) checked a paid license with Gumroad; that feature and its permission were removed in 1.4, and any old license data is deleted from your device when the extension updates.

The source code is open to read: https://github.com/qwemort/pure-spoiler-shield

## Things you share yourself

- **Spoiler link, list code, week picture** ("Share" and "Advanced" in the window) are only copied to your clipboard, or saved as a file. The extension uploads nothing. The spoiler link keeps the text after the `#` of the address, which a browser never sends to a server.

## Reports you send yourself

- **"Not a spoiler? Report"** (right-click menu) copies a short report (list name, site, extension version and the text of the block you clicked) to your clipboard and opens a GitHub issue page in a tab with a fixed hint text; no page text is put there. The page text is not put into the address. Nothing is published until you paste it, read it and press "Submit" on GitHub yourself; you can edit or delete any part first. GitHub's privacy policy applies to what you publish there.
- **"Copy a report"** (shown only when a site seems to have changed its layout) copies numbers only — version, site, how many cards and links were found, how many blocks were hidden — to your clipboard. No page text.

## Not affiliated

Pure Spoiler Blocker is not affiliated with Rockstar Games, Take-Two Interactive or any other game, film or TV company. GTA and Grand Theft Auto are trademarks of Take-Two Interactive; other titles are trademarks of their owners.

## Contact

Questions about this policy: papana44444@gmail.com
