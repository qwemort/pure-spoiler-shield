# Privacy report

Generated from the source code by `tools/privacy-report.py` (static check of what the code contains).

| Extension | Version | Requests to external servers in code | Analytics / trackers | Remote code (eval, remote scripts) | Permissions | Site access at install | Optional site access |
|---|---|---|---|---|---|---|---|
| Spoiler Blocker | 1.6.0 | 0 | none | none | `contextMenus`, `scripting`, `storage` | `*://*.reddit.com/*`, `*://*.twitter.com/*`, `*://*.x.com/*`, `*://*.youtube.com/*` | `<all_urls>` |

## Spoiler Blocker 1.6.0

**Requests to external servers (fixed URLs in the code):**

- none

**Other places that touch browser network APIs** (for example wrapping `fetch` to mock it; listed for transparency):

- none

**Domains mentioned in the code:** addons.mozilla.org, buymeacoffee.com, chromewebstore.google.com, github.com, godisageek.com, mutespoilers.com, www.w3.org, www.wikidata.org, www.youtube.com

**Content scripts run on:** `*://*.reddit.com/*`, `*://*.twitter.com/*`, `*://*.x.com/*`, `*://*.youtube.com/*`
