/** The release the Download buttons point at. One line to change per release. */
export const VERSION = "0.2.0";
/** True while that release is a GitHub Pre-release (not "Latest"). */
export const PRERELEASE = true;

export const REPO = "https://github.com/Onlyakr/reaper";
export const ISSUES = `${REPO}/issues`;
export const RELEASES = `${REPO}/releases`;
export const RELEASE = `${RELEASES}/tag/v${VERSION}`;
export const DOWNLOAD = `${RELEASES}/download/v${VERSION}/Reaper.dmg`;
export const CHECKSUM = `${DOWNLOAD}.sha256`;
export const LICENSE = `${REPO}/blob/main/LICENSE`;
