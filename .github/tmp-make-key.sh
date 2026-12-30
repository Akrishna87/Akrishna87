#!/usr/bin/env bash
# Makes the private release key, locked with RELEASE_KEY_PASSWORD. The locked file is public, so the password must be long.
set -euo pipefail
[ "${#RELEASE_KEY_PASSWORD}" -ge 24 ] || { echo "::error::RELEASE_KEY_PASSWORD is missing or shorter than 24 characters"; exit 1; }
keytool -genkeypair -keystore "$1" -storetype PKCS12 -alias release -keyalg RSA -keysize 4096 -validity 20000 \
  -dname "CN=App release key" -storepass:env RELEASE_KEY_PASSWORD
keytool -exportcert -keystore "$1" -alias release -storepass:env RELEASE_KEY_PASSWORD | sha256sum
