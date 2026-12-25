---
name: ship-app-change
description: Check and release a change to one of the apps in this repository (the Android apps, the web apps under docs/, the download page or the RSS relay). Use after editing an app, or when asked to release, publish or ship one.
---

# Ship an app change

Do the section for the app you changed. Report what you checked and what you couldn't check.

## Web apps (`docs/`)

1. Serve the folder (`python3 -m http.server`) and try the change in a browser at phone width.
   Check the console for errors.
2. Make sure installed copies will get the update. The service workers (`sw.js`) differ:
   - `clock-app`, `music-player`: cache first. Raise the number in `CACHE_NAME`, or installed
     copies keep the old files.
   - `expense-tracker`: the page is fetched from the network first. Raise `CACHE_NAME` when
     icons or the manifest change.
   - `rss-reader`: shows the cached copy and refreshes it in the background, so a change appears
     on the second load. Raise `CACHE_NAME` when the list of precached files changes.
3. Keep data people already saved readable. These apps store it on the device only, or sync it.

## Android apps

1. If an Android SDK is available, build (commands are in `CLAUDE.md`). Run the unit tests for
   Pakkam. Without an SDK, say the build is unchecked until CI runs.
2. Tell the user that the push will publish a release, then push.
3. Follow the workflow run with `gh api repos/Akrishna87/Akrishna87/actions/runs?branch=<branch>`.
   For Pakkam and My Videos, the smoke test must pass before anything is published. Its
   screenshots are attached to the run.
4. If the change affects what a user sees, update that app's `README.md`. The download page
   builds "About this app" from it.

## Download page (`apps/`)

After editing `apps.json`, check that it parses (`python3 -m json.tool apps/apps.json`). After an
app's icon changes, run `python3 tools/build-icons.py` from `apps/`. Refresh saved descriptions
with `python3 tools/build-content.py`.

## RSS relay (`rss-relay/`)

The user deploys it (`npx wrangler deploy`), so say that a change there isn't live until then.
Keep `ALLOWED_ORIGINS` limited to the reader's own address and `localhost:8000` for testing.
