#!/usr/bin/env bash
# Signs an APK with the private release key. The app's old key is public (it is in this repository),
# so it only vouches for the private one: phones with an earlier build accept the update and from then
# on refuse anything signed with the old key alone. Android 8, which can't change keys, still sees the old one.
# Usage: sign-apk.sh <old keystore> <old alias, also its password> <apk>...
# Needs RELEASE_KEYSTORE_B64 and RELEASE_KEYSTORE_PASSWORD (repository secrets; alias "release").
set -euo pipefail
OLD_KS="$1"; export OLD_PASS="$2"; shift 2
# Never fall back to the old key: phones that already updated would refuse that build.
: "${RELEASE_KEYSTORE_B64:?the private release key is missing from the repository secrets}"
: "${RELEASE_KEYSTORE_PASSWORD:?the release key password is missing from the repository secrets}"
export RELEASE_KEYSTORE_PASSWORD
SIGNER=$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
printf %s "$RELEASE_KEYSTORE_B64" | base64 -d > "$tmp/release.ks"
old=(--ks "$OLD_KS" --ks-key-alias "$OLD_PASS" --ks-pass env:OLD_PASS --key-pass env:OLD_PASS)
new=(--ks "$tmp/release.ks" --ks-key-alias release --ks-pass env:RELEASE_KEYSTORE_PASSWORD)
"$SIGNER" rotate --out "$tmp/lineage" --old-signer "${old[@]}" --new-signer "${new[@]}"
for apk in "$@"; do
  "$SIGNER" sign --v4-signing-enabled false --lineage "$tmp/lineage" --rotation-min-sdk-version 28 "${old[@]}" --next-signer "${new[@]}" "$apk"
  "$SIGNER" verify --verbose --print-certs "$apk"
done
