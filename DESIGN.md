# Sloth HQ design (staff app)

Scope: web/index.html staff screens. The customer page, passport and in-app customer screen (#menu) have their own look in web/menu.css and are not covered here.

## World: the bar-side logbook
A navy-bound order book: one navy shell, cream pages, information set in ruled rows with tabular figures. Not a dashboard of identical soft cards.

## Colour
- Navy `#1d2740` and cream `#f0e3d5` are the brand (Luca's choice). Red, green and amber are for status only, never for categories or links.
- Tokens (light / dark): `--bg` page `#f3e9de` / `#121a2c`; `--card` sheet `#fcf8f3` / `#1a2338`; `--brew` shell `#1d2740` / `#0d1424`; `--line` hairline `#e4d5c4` / `#28334d`; `--rule` section rule and control border `#d9c6b1` / `#33405e`; `--wash` chips and hover `#ebdfd1` / `#26314d`; `--mute` secondary text `#5b6176` / `#aeb0b8`.
- Guest coffee labels are solid navy in light mode and lifted navy `#202b47` with a cream hairline in dark.

## Type
- Display: Bricolage Grotesque (headings, figures, guest names), tracking about -0.01em, optical size raised on large figures.
- UI: Inter with tabular numerals (`tnum`) on staff screens.

## Shell
- 960px and up: fixed 244px navy side rail with logo, Today, Coffee and Stock with their pages listed, Settings at the foot. The page sub-tabs are hidden there.
- 601 to 959px: navy top bar with tabs plus pill sub-tabs.
- 600px and below: compact navy top bar, bottom tab bar, pill sub-tabs.

## Components
- Sections start with a ruled line (`.tsec`, `.secrow`) and a 20px Bricolage heading. No eyebrow labels above headings.
- Sheets: 10px radius, 1px `--line` border, no shadow. Controls: 8px radius. Tags: 6px radius on `--wash`. Pills only for filter chips and sub-tabs.
- At a glance is one ruled strip of figures, cells split by hairlines.
- Stacked lists (What needs attention, Settings) are one sheet with ruled rows.

## Signature: run and freshness tracks
Thin ruled timelines with a today notch.
- Guest run (`.track.run`): start to swap day on each guest label, with "Day 9 of 15" and "6 days to go · swap 23 Dec".
- Bean freshness (`.track.fresh`, `freshTrack()`): roast date through resting (amber), at its best (green) and past best (red), using settings.rest (default 14) plus 28 days.

## Motion
Buttons press to 0.97 scale; hover tints at 150ms. Reduced motion is respected by the existing rules.

## Flourish pass (2026-12-16)
- Rail top: the café's real "SLOTH coffee co." wordmark (web/wordmark-cream.png) with a tracked "Staff HQ" label; tapping it 5 times still opens Sloth Sprint. The small logo shows on phone and tablet portrait.
- Today masthead: navy panel with an inset hairline frame, the greeting set large, the date, a live summary ("Two guests on the bar · 1 urgent · 6 to do") and the engraved sloth (web/sloth-engraving.png, cut from icon-512.png) hanging from the top edge. The sloth sways once per session (2.6s, ease-in-out), not on every visit.
- Guest labels: an inset hairline frame and a rubber-stamp roundel (gStamp) that reads "ESPRESSO/FILTER GUEST · SLOTH COFFEE CO" around the days left. The brew icon comes from menu-ui.js.
- Section rules are ledger double rules. Figures have small units ("6 days", "1.4 kg").
- Motion (Emil gate): dialogs rise 8px and scale from 0.97 (260ms, ease-out); toasts slide up (400ms); folds open smoothly where interpolate-size is supported; a finished opening or closing checklist button stamps in and draws its tick, once. Reduced motion turns all of it off.
