# Publishing squad data (data.json)

The site loads data in this order:

1. **Built-in seed** — `app.js` (default squads)
2. **Firestore** — `published/site` (optional; see **FIREBASE.md**)
3. **`data.json`** — committed file (GitHub Pages fallback)
4. **localStorage** — your local admin edits (this browser only)

You do **not** paste export JSON into `app.js`. Use **Firebase** and/or **`data.json`**.

## Workflow (GitHub)

1. Run `serve.bat` and open admin (`http://127.0.0.1:…/admin.html`).
2. Make changes in admin (squads, matchweek, standings, scorers, **Transfers** tab).
3. **Overview → Download data.json**
4. Save the file as `data.json` in the project root (replace the old one).
5. Commit and push to GitHub:

   ```bash
   git add data.json
   git commit -m "Update squad data"
   git push
   ```

6. After GitHub Pages deploys, visitors load the new `data.json`.

## Workflow (Firebase — instant live updates)

See **[FIREBASE.md](./FIREBASE.md)**. After setup: admin **Overview → Publish live to Firebase**.

The site uses whichever source has the higher **`dataRevision`** (Firestore vs `data.json`).

## Notes

- **`file://` does not share data** with `http://127.0.0.1` — always use `serve.bat` for editing.
- If your browser still shows old data after a push, use admin **Reset to published seed** or clear site data for your GitHub URL.
- `app.js` stays the fallback when `data.json` is missing or invalid.

## Sync status, drift, and backups (Phase 8)

### How local / Firebase / data.json relate

| Source | Key | Role |
|--------|-----|------|
| Local admin | `localStorage` key `fc_data_v1` | Day-to-day edits |
| GitHub Pages | `data.json` in the repo | Static publish fallback |
| Firebase | Firestore `published/*` | Instant live publish (optional) |

Each full dataset carries a numeric **`dataRevision`** (timestamp). Public boot prefers the higher revision between Firebase and `data.json`, then merges admin local when appropriate. **Record counts alone never prove two sources are identical** — compare IDs and field values.

### Identify revision drift

1. Open **Admin → Overview**.
2. Click **Check sync status** (read-only).
3. Review Local vs `data.json` vs Firebase revisions, plus position ID diff (shared / local-only / published-only / value diffs).
4. Verdict examples: `local_ahead_of_data_json`, `data_json_ahead_of_local`, `divergent`, `local_matches_data_json`, `unknown`.

Do **not** force-sync or publish automatically when verdict is unknown or divergent. Export a verified backup first, then choose an explicit publish path.

### Create and verify a backup

1. Overview → **Download verified backup** (or Download `data.json` for GitHub).
2. Verified backup includes `_backupMeta` (export time, source revision, counts) and is parse-validated before the browser download is treated as successful.
3. Keep the file outside the browser (disk / cloud).

### Restore a backup safely

1. Overview → **Import JSON** → paste file contents.
2. Click **Validate backup** and review preview totals.
3. Confirm **Apply import** only after you accept replacing the current local dataset.
4. Current local data is not replaced until validation + confirmation succeed.
5. If `localStorage` save fails after import, export immediately if possible — do not assume persistence.

### Position indexes (runtime only)

Admin/public builds an **in-memory** index of `playerMatchPositions` by `playerId`, `matchId`, and `playerId+teamId`. It is never written to disk or schema. Invalidated on save/import/merge/mutations so counts stay consistent with Phase 1–5 rules (played + valid tag; DNP/Unknown excluded; no duplicate inflation).

### Known limitations

- Soft storage warnings (~2.5 MB warn / ~4 MB high) are **estimates**, not exact browser quotas.
- Firebase read may fail without sign-in / permissions — status shows “not verified”, not “equal”.
- Publishing Firebase does **not** update repo `data.json` (and vice versa).
- No multi-season archive in Phase 8.
