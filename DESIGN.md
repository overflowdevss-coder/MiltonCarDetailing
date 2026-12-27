# DESIGN.md - Milton Car Detailing

## Context
- Artifact type: single-page service landing page. Positioning: quiet luxury with a tradesperson's directness.
- Audience: Milton drivers whose car has been through a winter. Primary action: Book a detail.
- Adjectives: exact, dark, hands-on, dry-witted. Essence: taped, inspected, finished.
- Single impression: they can show you the difference on your own paint.
- Owner's fixed choices: before/after split, dark studio, generated stills only, Archivo headlines (chosen 2026-12-26 over Instrument Serif, which the original brief approved), Manrope text.
- Unconfirmed facts: phone, email, service list, wash method details ("wheels with their own bucket", "door shuts"), Milton in Ontario.

## Aesthetic contract
- Direction: **the 50/50 line**. Detailers tape down the middle of a panel, finish one side, and compare. The page is built on that strip.
- Refuses: glowing dividers, italic serif accents, centred headline over a car in a void, hairline service ledgers, prices or reviews that do not exist.
- First viewport: business name and three service lines hard left, car running off the right edge, tape at 62%, button is a cross-strip of the same tape.
- Signature move: the visitor holds an inspection lamp to black paint and finds the scratches (WebGL). Second: marking a service lays a strip of tape over it.
- Hero says the business name and its services, plainly (owner, 2026-12-26). No clever headlines. The tape still comes off at the close.

## Typography
- Display: Archivo 500 at width 112, self-hosted, OFL (fonts/OFL-Archivo.txt). Wide and plain, like lettering on a trunk lid.
- Text: Manrope 400/600, OFL.
- Sizes: hero min(8vw, 14.5svh) / .95, tracking -.045em; lg clamp(2.4rem..4.6rem); md clamp(1.75rem..2.75rem); steps clamp(2.2rem..4.6rem); services clamp(1.35rem..2.6rem); body 16 to 18px / 1.5+; small 14px.
- No italics. Numerals only on the five wash steps, where the order is the point.

## Color
| Role | OKLCH (approx.) | Hex |
|---|---|---|
| bg | 0.14 0.006 240 | #07090B |
| surface | 0.19 0.008 230 | #101417 |
| field | 0.24 0.010 225 | #1A2024 |
| ground, arriving side | 0.19 0.009 95 | #15140F |
| fg | 0.96 0.004 220 | #EEF2F3 |
| muted | 0.74 0.012 220 | #A3ADB1 |
| dull ink | 0.78 0.020 85 | #BDB6A8 |
| accent: masking tape | 0.53 0.185 27 | #C02B26 |
| accent-fg | 0.19 0.024 118 | #12160A |
| error | 0.83 0.080 25 | #FFB1A4 |
Tape red is used for tape only: divider, button, selected rows. Focus rings are white. Success uses words, not colour.

## Spacing, radius, shadow
- Scale tokens come from scrollcraft.css. Radius 2px everywhere. Only tape casts a shadow (short, hard, offset), because it is the only object on top of the page.

## Layout
- One vertical divide per section, moving: hero 62 to 45 (never over the name), steps 45, paint 60 to 0, cabin 100 to 54, services 54, close 54 to off.
- Phone: tape is a short strip over the car in the hero, then a torn strip over the picture. It never crosses reading text.

## Components
- Button: torn tape strip. Hover lightens, active scales .97, focus ring, hidden while reading sections pass.
- Service rows: real checkboxes. Selected = tape strip + check mark + dark text, so never colour alone.
- Fields: visible labels above, filled, bordered; errors in words under the field, input kept; focus moves to the first error.

## Motion
- 120 to 240ms ease-out for UI. Transform and opacity only, plus clip-path for the divide. Reduced motion: no scaling or smoothing.

## Imagery
- One generated studio shoot, one car. Footer states images are illustrative. Replace with real jobs when available. Never caption them as the owner's work.
- Sources 2720x1530 in lab/raw. Served at 1100, 2000 and 2720.

## Accessibility
- Text contrast 4.5:1 or better at the worst scroll frame. Keyboard operable. Lamp drifts by itself, so nothing depends on dragging.

## Slop audit
- 2026-12-26: fixed 9 tells. Italic serif accents, reflex display font, centred headline over car, glowing divider and spill, scroll-progress bead, repeated side labels, hairline serif ledger, underline-only inputs, aphoristic copy ("Same car. Cared for.").
- Bugs found on the way: NaN specks in the lamp shader, tape over the phone headline, tape over cabin copy on short phones, button over a hero line.
- Kept on purpose: near-black studio (owner's choice).
- Lighthouse mobile, local build, 3 runs: 100 / 99 / 100, median 100. LCP 1.7 s, TBT 40 ms, CLS 0. Not measured: INP, a real phone, a hosted copy.

## Changelog
- 2026-12-26: rebuilt around the 50/50 tape line; Archivo; images re-encoded up to 2720px. Previous version kept in lab/v1.
- 2026-12-26: "Half done." and "All done." removed at the owner's request; name and services in the hero. Previous version in lab/v2.
- 2026-12-26: Tape changed from green to red (#C02B26) at the owner's request. Motion rebuilt; this supersedes older motion and section-order notes above. Previous version in lab/v3.
  - Order: hero 3.4 > lamp 3.6 > wash 5.4 > cabin 2.6 > checklist > booking. The first four overlap by one screen and swap in darkness.
  - Hero: camera pushes into the paint at the tape, then the lights go out. Wash: one WebGL panel, scrubbed rinse > wash > clay > dry > polish. Order (wash before clay) confirmed by the owner 2026-12-26.
  - Before/after splits are two counter-moving clipped layers (transform only, no clip-path). Lenis smooths desktop wheels only; touch keeps native momentum.
  - Scratches are baked to textures once; both shaders lower their own resolution on slow devices. Graphics start after load, not on first scroll.
- 2026-12-26: Copy pass at the owner's request ("viewer needs more clarity to convert"). Every scene heading names the service or the visitor's question; the line under it says what they get. No mood lines ("Black paint, lights off."). Jargon (swirl marks, clay bar, extraction) is explained where it first appears. Previous copy in lab/v4.
- 2026-12-26: Interior rebuilt as a second scroll-through (5.4 screens) in the wash's rhythm, mirrored: list right, picture left. Steps from the owner: vacuum, wipe down, steam, disinfect. The cabin photographs are WebGL textures; the camera visits footwell, dash, seat and console, then wheel and shifter, and only the area being worked on is cleaned as the tape crosses. Without WebGL it falls back to one long before/after sweep. Previous version in lab/v5.
- 2026-12-26: The checklist became a price quiz (same section, same tape selection). Price shown before any contact details. Prices from pricing/ (31 Ontario detailers, 11 serving Milton); owner figures in pricing/my-prices.json win. Page button is now "Get your price". 3D scenes are prepared on first interaction, not during load. Phone canvases: wash 2x, cabin 2.5x, with the slow-device fallback kept.
