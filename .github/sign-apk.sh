#!/usr/bin/env bash
# Signs an APK with the private release key. The app's old key is public (it is in this repository),
# so it only vouches for the private one: phones with an earlier build accept the update and from then
# on refuse anything signed with the old key alone. Android 8, which can't change keys, still sees the old one.
# Usage: sign-apk.sh <old keystore> <old alias, also its password> <apk>...
# The private key is .github/release.p12, locked with the repository secret RELEASE_KEY_PASSWORD.
set -euo pipefail
OLD_KS="$1"; export OLD_PASS="$2"; shift 2
# Never fall back to the old key: phones that already updated would refuse that build.
: "${RELEASE_KEY_PASSWORD:?add the RELEASE_KEY_PASSWORD repository secret}"
export RELEASE_KEY_PASSWORD
NEW_KS="$(dirname "$0")/release.p12"
SIGNER=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
old=(--ks "$OLD_KS" --ks-key-alias "$OLD_PASS" --ks-pass env:OLD_PASS --key-pass env:OLD_PASS)
new=(--ks "$NEW_KS" --ks-key-alias release --ks-pass env:RELEASE_KEY_PASSWORD)
"$SIGNER" rotate --out "$tmp/lineage" --old-signer "${old[@]}" --new-signer "${new[@]}"
for apk in "$@"; do
  "$SIGNER" sign --v4-signing-enabled false --lineage "$tmp/lineage" --rotation-min-sdk-version 28 "${old[@]}" --next-signer "${new[@]}" "$apk"
  "$SIGNER" verify --verbose --print-certs "$apk"
done
