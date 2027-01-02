# family-albums

English | [日本語](README.ja.md)

A private photo and video album site for one family. Static pages are built from a local photo library, served by Cloudflare Pages (with Pages Functions and D1), and protected by Cloudflare Access. The interface switches between Japanese and English.

This repository contains code only. No photos or album data are included.

- [Using the album](#using-the-album)
- [Adding photos](#adding-photos)
- [Building albums (admin)](#building-albums-admin)
- [First-time setup](#first-time-setup)
- [Security](#security)

## Using the album

### Sign in and add to the home screen

1. Open the address you were given and enter your registered email address.
2. Enter the one-time code sent to you by email.
3. On iPhone, use Safari's Share button, then "Add to Home Screen", to open it like an app.

"Sign out" is at the bottom of the album list. The button at the top right switches between English and Japanese, and each device remembers the choice.

### Browsing

| Tab | Shows |
|---|---|
| Album | Photos and videos in the album |
| All | Everything, including similar shots left out of the album |
| Best | Photos marked as best |
| Videos | Videos only |
| Others | Photos not in the album (the trash is here too) |

Tap a photo to open it.

- Swipe (or use the arrow keys) to move between photos
- Double tap or pinch to zoom, swipe down to close
- ▶ starts a slideshow, ⤓ saves the photo
- Photos taken at landmarks show 📍 and the name

### Likes and comments

- Tap 🤍 to like a photo and tap again to undo. The names of people who liked it are shown.
- Tap 💬 to read and write comments. A comment can be deleted by its author or the admin.

### Choosing photos together

These actions change what the whole family sees.

- **Add or swap:** other shots of the same scene appear under the photo. Use "Add" or "Swap".
- **Best:** tap ☆.
- **Trash:** tap 🗑 to hide a photo. Nothing is deleted, and it can be restored from the trash under "Others".
- **Compare:** "📷 Pick photos together" at the bottom of an album shows similar shots side by side.

## Adding photos

There is no upload screen. Photos are collected on the admin's Mac and published from there: **iPhone → `inbox/` on the Mac → import → add to an album → deploy**.

| Method | Best for | Steps |
|---|---|---|
| USB cable (recommended) | Hundreds of files, several GB | Open Image Capture on the Mac, select the iPhone, set the destination to `~/MyApps/family-albums/iphone-library/inbox`, then "Download" or "Download All". Leave "delete after import" off. |
| AirDrop | A few dozen files | Select in Photos, share with AirDrop (include location under "Options"), then move the files into `inbox/`. |

Supported formats: HEIC, JPEG, PNG, DNG, GIF and WebP photos; MOV, MP4 and M4V videos.

Photos taken by other family members can be sent to the admin by message. Some apps strip the date and location. The file's own date is then used, so correct the `taken` column in `manifest.tsv` after importing.

## Building albums (admin)

Runs on macOS with Python 3, ffmpeg, Xcode Command Line Tools and Node.js. The scripts expect this layout:

```
~/MyApps/family-albums/
  iphone-library/
    inbox/        files to import
    originals/    imported originals
    tools/        the scripts in this repository
    manifest.tsv  dates and locations (generated)
  albums/
    <id>/         settings for one album (<id>: lowercase letters and digits)
    i18n_en.json  English for titles and place names
    web/          the deployed functions
```

### 1. Prepare (once)

```sh
cd ~/MyApps/family-albums/iphone-library
mkdir -p inbox originals
for t in scan score resize tiny; do swiftc -O tools/$t.swift -o tools/$t; done
echo '{}' > dups.json
```

### 2. Import

Put files in `inbox/`. They are moved to `originals/` with the capture time at the start of the name.

```sh
tools/scan
python3 tools/organize.py
```

### 3. Define an album

Create `~/MyApps/family-albums/albums/<id>/trips.json`:

```json
{
  "title": "Trip name",
  "subtitle": "Where you went",
  "order": 1,
  "trips": [
    { "title": "First chapter", "from": "2026-01-01", "to": "2026-01-02", "videos": [] }
  ]
}
```

- Photos taken between `from` and `to` go into that chapter.
- `videos` lists the file names (as in `originals/`) of videos to include.
- To leave photos out, list their file names in `exclude.json` in the same folder.

```sh
python3 tools/mkalbum.py make <id>   # groups similar shots into scenes and picks one from each
python3 tools/dups.py                # writes duplicates to dups.json (run make again to apply)
```

**Note:** running `make` again regenerates `album.json` and `groups.json`, so manual edits are lost. Copy them first. Picks, likes and comments made in the browser are stored in the database and are kept.

To add photos to an existing album by hand, add their file names to a chapter's `photos` in `album.json`.

### 4. Landmark names and English (optional)

`albums/<id>/places.json` maps a display image name (the original name with a `.jpg` extension) to a place name:

```json
{ "2026-01-01_120000_IMG_0001.jpg": "東京タワー" }
```

`albums/i18n_en.json` holds the English for titles, chapters and place names. The build lists any that are missing.

```json
{ "東京タワー": "Tokyo Tower" }
```

### 5. Deploy

```sh
cd ~/MyApps/family-albums
python3 iphone-library/tools/build.py
rsync -a --delete albums/site/ albums/publish/
(cd albums/web && npx wrangler pages deploy --branch main)
```

### Adding a family member

1. Add the email address to the Cloudflare Access policy.
2. To give them a display name, update the `NAMES` secret and deploy again.

### Admin-only albums

Set `"private": true` in `trips.json` and add the album `<id>` to `PRIVATE` in `albums/web/functions/_middleware.js`. The build fails if the two disagree.

## First-time setup

1. Copy `albums/web/wrangler.toml.example` to `wrangler.toml`.
2. Create a D1 database, put its id in `database_id`, and load the schema.

   ```sh
   cd ~/MyApps/family-albums/albums/web
   npm install
   npx wrangler d1 create family-albums
   npx wrangler d1 execute family-albums --remote --file=schema.sql
   ```

3. Create a Pages project and a Cloudflare Access application covering **both** `<project>.pages.dev` and `*.<project>.pages.dev` (preview URLs), plus any custom domain.
4. Set these secrets with `npx wrangler pages secret put <NAME>`.

   | Name | Value |
   |---|---|
   | `ACCESS_TEAM` | Your Cloudflare Access team name |
   | `ACCESS_AUD` | The Access application's audience tag |
   | `OWNER` | The admin's email address |
   | `NAMES` | JSON of display names, keyed by the part of the email before @, e.g. `{"alice":"Mom"}` |

5. In the Pages project, check that the Functions limit behaviour is **Fail closed**.

### Local development

Put `OWNER=...` and `NAMES=...` in `albums/web/.dev.vars` (ignored by git), then run `npx wrangler pages dev ../publish`.

## Security

- All access control runs in Pages Functions. **With "fail open", every photo becomes public once the daily request limit is reached.**
- Without the `ACCESS_*` secrets, as in local development, localhost is treated as signed in. Never expose `wrangler pages dev` to a network (for example with `--ip 0.0.0.0`).
- Every signed-in family member can pick, trash, like and comment.
- Do not commit photos, `manifest.tsv`, `album.json`, `places.json`, `i18n_en.json`, `wrangler.toml` or `.dev.vars`. `.gitignore` tracks an explicit allow-list only.
