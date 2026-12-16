# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Staff at Sloth Coffee Co, a specialty café in Uplands, Swansea. Baristas and the manager use Sloth HQ on their phones behind the bar and on a landscape tablet on the counter, often mid-service, in daylight and under evening lights. The owners are hands-off; the team (led by Luca) runs guest coffee sourcing day to day. (Inferred from project history, not interviewed.)

## Product Purpose
One place to run the guest coffee programme and the café's stock: find UK specialty roasters, request and cup samples, order, plan the espresso and filter guest calendar, track beans and retail/merch/equipment/cups/supplies, do opening and closing checklists, and see what needs attention today. Success: the guest rotation stays varied, nothing runs out unnoticed, and checks get done.

## Positioning
Built around this café's real routine: guest espresso plus guest filter alongside a seasonal house espresso (Clifton Coffee Cadence), a 14-day rest window after roasting, Square sales feeding stock, and a customer QR page/passport that never exposes HQ.

## Operating Context
Phones (iPhone Safari home-screen app), a counter tablet that also runs the PIN-locked customer screen, a Windows desktop wrapper (Tauri loads the live site). Supabase backend, GitHub Pages hosting, Google Forms mirror for checklists, Square POS for sales and rotas only.

## Capabilities and Constraints
Single-file staff app at web/index.html (vanilla JS rendering HTML strings). The customer page (web/menu.html, menu.css, menu-ui.js), its passport, and the in-app customer screen (#menu) are out of scope for staff redesigns unless asked. No loading skeletons. Dark mode follows the device, with a manual override in Settings.

## Brand Commitments
Colours chosen by Luca: navy #1d2740 and cream #f0e3d5. Red, green and amber are for status only. The engraved sloth logo (web/logo.png). Playful sloth touches (facts, hidden Sloth Sprint game) are welcome; the team is competitive and loves achievements.

## Evidence on Hand
Real roaster directory (~384 UK roasters in KNOWN), real checklist items from the café's Google Forms, 366 sloth facts (web/facts.js). No customer testimonials or sales figures to quote.

## Product Principles
- Today first: what's on the bar and what needs doing, readable at a glance mid-service.
- Nudge variety: make trying a new roaster the easy path.
- Every tap is undoable; nothing destructive without a confirm.
- Compact over sprawling: collapsible cards, grids per type.

## Accessibility & Inclusion
Large touch targets (44px) for use with busy, sometimes wet hands; respects reduced motion; light and dark themes.
