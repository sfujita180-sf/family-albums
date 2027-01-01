# family-albums

A private photo and video album site for one family: static pages built from a local photo library, served by Cloudflare Pages with Pages Functions and D1, behind Cloudflare Access. No photos or album data are in this repository. The interface is in Japanese.

## Layout

- `iphone-library/tools/` builds the site on macOS (Python, Swift, ffmpeg). The scripts expect the library under `~/Pictures`.
- `albums/web/` Pages Functions (access control, picks, likes, comments, trash) and the D1 schema

## Setup

1. Compile the Swift helpers you use, e.g. `swiftc -O resize.swift -o resize`.
2. Copy `albums/web/wrangler.toml.example` to `wrangler.toml`, create a D1 database and load `schema.sql`.
3. Create a Cloudflare Access application covering **both** `<project>.pages.dev` and `*.<project>.pages.dev` (preview URLs), plus any custom domain.
4. Set the secrets `ACCESS_TEAM`, `ACCESS_AUD`, `OWNER` and `NAMES` (see the example config).
5. In the Pages project, keep the Functions limit behaviour on **Fail closed**. All access control runs in a Function, so "fail open" would serve every photo unprotected once the daily limit is reached.

## Deploy

    python3 iphone-library/tools/build.py
    rsync -a --delete albums/site/ albums/publish/
    (cd albums/web && npx wrangler pages deploy --branch main)

## Local development

Put `OWNER=...` and `NAMES=...` in `albums/web/.dev.vars` (ignored by git), without the `ACCESS_*` values. Without them the middleware treats localhost as signed in, so never expose `wrangler pages dev` to a network (`--ip 0.0.0.0`).

## Security notes

Every signed-in family member can pick, trash, like and comment. Albums listed in `PRIVATE` in `functions/_middleware.js` are visible to `OWNER` only; the build fails if that list and an album's `private` flag disagree.
