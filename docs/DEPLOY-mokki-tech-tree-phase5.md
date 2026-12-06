# Deploying Mökki Rakennuspuu phases 5–6 (the former "Tulossa" nodes)

Plan: `docs/plans/2026-10-15-mokki-tech-tree.md`. Phases 1–4 deploy notes: `docs/DEPLOY-mokki-tech-tree.md`.

The ten nodes that showed as "Tulossa" silhouettes are now on sale and built:
Mehiläispesät, Aurinkopaneeli, Mökkiradio, Avanto, Silta, Aitta, Perämoottori, Savusauna, Saunalautta and Lasikuisti.

## What was tested before deploy

Nothing here has run against the real Supabase project yet. What has been checked:
- The migration ran in PGlite with `auth.uid()` stubbed. Checked: the guestbook, raft guests, and trophies (hidden while the Lasikuisti is building, then the 3 rarest badges).
- `deno check` passes for `mokki-action` and `buy-mokki-piece`.
- `npm test` passes all 52 tests, including new rule tests for cooldowns, avanto season, pranks, raft and guestbook. `tsc` passes, and ESLint reports 0 errors.
- Every piece, overlay and the guestbook were screenshotted on the dev preview routes with mock data.

## 1. Apply the migration (Lovable SQL editor, project `sbnojaeuhjufjbljokgl`)

Run `supabase/migrations/20261206120000_mokki_tech_tree_phase5.sql` in full. It adds:
- `mokki_effects.label`, the free text on a mark: guestbook line, sauna/raft caption.
- Index `idx_mokki_actions_user_action_day`, used by the weekly cooldown lookups.
- An updated `get_mokki_island(user_id)` that:
  - counts `lauttasauna` visitors as guests;
  - returns `guestbook`: the last 10 entries;
  - returns `trophies`: the 3 rarest badges, only once the Lasikuisti is finished.

The migration is additive, so the old client keeps working against it.

## 2. Deploy the edge functions (with `_shared`)

| Function | Why |
|---|---|
| `mokki-action` | **Required.** New actions: hunaja, avantouinti, savusauna (lake broadcast), mehilaisparvi, peraaalto, humppapommi, vieraskirja, lautta, lauttasauna. Also adds weekly cooldowns and phrase validation. |
| `buy-mokki-piece` | **Required.** The catalog no longer marks these pieces `comingSoon`, so the server only starts selling them after this redeploy. |
| `check-achievements` | Optional. It imports the same `_shared/mokki.ts`; redeploy to keep every function on the same copy. |

Deploy order: migration → `mokki-action` → `buy-mokki-piece`. If the pieces went on sale before `mokki-action` was deployed, buyers would own pieces whose actions fail.

## 3. What each piece does

| Piece | Gives |
|---|---|
| Mehiläispesät | 🍯 Hunaja: +5 cr once a week. Doubles marjastus. 🐝 Mehiläisparvi prank: needs a target with a riippumatto. |
| Aurinkopaneeli | ✨ Valosarjat: string lights on the porch at night. The panel sits on the huussi roof. Unlocks the Lasikuisti. |
| Mökkiradio | 🎺 Humppapommi prank: the target hears a humppa jingle the next time they open their mökki. |
| Avanto | 🥶 Avantouinti: +3 cr a day, December–March. In summer it turns into a springboard. |
| Silta | The islet grows into a buildable luoto. |
| Aitta | 📖 Vieraskirja: visitors sign one of 8 preset lines, +1 cr for each side, once a day per mökki. The owner reads it from the chores tray. |
| Perämoottori | 🌊 Peräaalto prank: swamps a neighbor's soutuvene. |
| Savusauna | 🔥 Savusaunan löyly, once a week: +5 cr for you and +2 for up to 100 neighbors with a mökki. Test users are skipped. |
| Saunalautta | Once a week, moor at a neighbor's island for a day. Their visitors hop aboard: +2 cr each side, 10 a day, paid to the raft owner. |
| Lasikuisti | 🏆 Pokaalihylly: your 3 rarest badges on a shelf, shown once the porch is finished. 🕯️ The veranda glows warm at night. |

Economy knobs: `REWARDS` and `SAVUSAUNA_MAX_NEIGHBORS` in `_shared/mokki.ts`. After changing them, redeploy `mokki-action` (and `buy-mokki-piece` for the tree texts).

## 4. Smoke test

- [ ] Open the Rakennuspuu. No node says "Tulossa". The new nodes are buyable once their parents are finished.
- [ ] Buy the Mehiläispesät and wait for it to finish. Tap 🍯 for +5. The chip then says "Back in 7 days".
- [ ] Buy the Aitta. As a second account, visit, open 📖, pick a line, and both sides get +1. The owner sees the line in the inbox and in the guestbook sheet.
- [ ] Buy the Mökkiradio and humppa a neighbor. When the neighbor opens their mökki, the jingle plays (or plays on the first tap, if the browser blocked autoplay) and the radio shows notes.
- [ ] Buy the Saunalautta and moor it at a neighbor. A third account visiting that neighbor sees the raft and can hop aboard. The raft owner gets +2.
- [ ] Buy the Savusauna and fire it up. Neighbors get +2 and a steam mark plus an inbox line. `credit_ledger` gets the rows.
- [ ] Buy the Lasikuisti. While it's building there's no shelf. Once finished, the 3 rarest badges stand on the shelf, and tapping them shows a toast.

## 5. Things to know

- **The savusauna broadcast is the only fan-out write.** One tap inserts up to 100 effect rows and 100 credits, in chunks of 10. Lower `SAVUSAUNA_MAX_NEIGHBORS` if that is too much.
- **Walk mode cannot cross the Silta yet.** Luoto pieces are reachable from the overview, not on foot.
- **The humppa jingle may wait for a tap.** Browsers block audio before the first user gesture, so the toast shows straight away but the sound may only play on the next tap.
- **Prank cleanup only touches pranks.** Socials such as the raft and the sauna steam expire on their own after 24 h.
- **After pushing:** watch for Lovable bot commits that revert files from a stale copy.
