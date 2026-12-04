# 0005: Updates from a fixed latest.json on a rolling `updater` Release

Date: 2026-12-04. Status: accepted.

## Context

People who install v0.2.x should get later versions from inside Reaper (#66). Reaper uses the Tauri Updater: it downloads a static `latest.json`, then the update bundle (`Reaper.app.tar.gz`) it points to, and installs it only if its minisign signature matches the public key built into Reaper. The keypair is Tauri's own (free, not Apple's). Reaper has no paid Developer ID, so the update bundle stays ad-hoc signed like the DMG.

The common feed URL, `releases/latest/download/latest.json`, follows GitHub's "latest" Release, which skips pre-releases and drafts. Every Reaper Release so far is a pre-release (0.x), so that URL would never offer an update.

## Decision

- **Feed URL**: `https://github.com/Onlyakr/reaper/releases/download/updater/latest.json`, in `plugins.updater.endpoints`. It is an asset of a rolling pre-release tagged `updater`, marked never-latest, so the Releases page and the README's "latest Release" link are unchanged.
- **Who moves it**: `.github/workflows/release.yml`. A `v*` tag builds, signs the update bundle, packages the DMG, zip and checksums, writes `latest.json` pointing at that tag's assets, and uploads everything to a **draft** pre-release. When the owner publishes the draft, the `release: published` job copies its `latest.json` to the `updater` Release. A draft is never offered, since its assets do not download for anyone else.
- **One channel**: every published Release moves the feed, pre-release or not. While Reaper is 0.x, everyone who installed a pre-release gets the next pre-release. A separate stable channel waits until there is a 1.0.
- **Downgrades**: Reaper installs only a version greater than its own, and `requireSignedVersion` is on: the version is inside the signed comment, so a feed that pairs a new version number with an old, validly signed bundle is refused. Publish Releases in version order, since the feed follows the last one published.
- **Keys**: the public key is in `tauri.conf.json`. The private key and its password exist only as the GitHub Actions secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, plus the owner's offline backup. The workflow stops before building when either secret is missing or the public key is still the placeholder. Only the release build sets `createUpdaterArtifacts`, so local builds and CI need no key.
- **Network and privacy**: only Rust connects (the `updates` module through `tauri-plugin-updater`). The request carries Reaper's version in the User-Agent and nothing else: no ID, no list of Apps or Processes. The webview CSP keeps no remote origins, and the UI gets no updater or process plugin permission; it calls Reaper's own `check_for_update` and `install_update` commands. Restart uses Tauri's `AppHandle::restart`, so no process plugin. Automatic checks run at most once a day, are on by default, and the "Check for updates automatically" setting turns them off. Debug builds and demo mode never check on their own.

## Consequences

- **The repository must be public** before installed copies can update: GitHub serves a private repository's Release assets only to signed-in, authorized requests. Until then, checks fail with a not-found error.
- **Losing the private key or its password** means installed copies can never update again; their only way forward is a manual download of a build with a new key. Keep two offline backups.
- A leaked private key lets anyone who can also serve the feed or swap Release assets push a build. Rotate by shipping a Release with a new public key, signed with the old key, and revoking the old secrets.
- Deleting the `updater` Release or its `latest.json` stops all updates until the next publish recreates it.
- An update replaces the App bundle in place. Files the updater writes carry no `com.apple.quarantine` attribute, so Gatekeeper does not ask again after an update; the ad-hoc signature inside the bundle still verifies. If the bundle's folder is not writable by the user, macOS asks for an admin password to replace it.
- A future stable channel needs a second feed URL (for example a `latest-stable.json` asset) and a setting; the workflow would choose which feed a Release moves.
