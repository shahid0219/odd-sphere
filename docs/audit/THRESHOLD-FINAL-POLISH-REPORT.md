# Threshold Final Polish Report

Date: 2026-12-19

Scope: Threshold only. No changes to the other five islands' set pieces. Save compatibility preserved (still `oddsphere.save.v3` with v2 migration).

## Before / after screenshots

Before (from the first review):
- `docs/audit/threshold_panorama.png`
- `docs/audit/threshold_ground.png`
- `docs/audit/threshold_archway.png`
- `docs/audit/threshold_monument.png`
- `docs/audit/threshold_alcove.png`

After (same five camera positions):
- `docs/audit/threshold_panorama_after.png`
- `docs/audit/threshold_ground_after.png`
- `docs/audit/threshold_archway_after.png`
- `docs/audit/threshold_monument_after.png`
- `docs/audit/threshold_alcove_after.png`

Contact sheets:
- `docs/audit/threshold_contact_sheet.png` (before)
- `docs/audit/threshold_contact_sheet_after.png` (after)

## Phase A — UI corrections

Implemented:
- Notice pill moved to top (`top: 18px`) so it no longer overlaps the look hint at `62px`.
- Keys row moved to `bottom: 74px` so it no longer overlaps the prompt pill at `30px`.
- Added `max-width: calc(100vw - 32px)` with overflow and ellipsis to the prompt, notice, look hint, and guide pills to prevent truncation and overflow.
- Echo first-time guide wording changed from "Walk into the light" to "Press E to listen" on desktop and "Tap Interact to listen" on touch.
- Prompts remain contextual through the existing priority order in `updatePrompts()`.
- Mobile and desktop layouts preserved; touch-specific offsets in `body.is-touch` rules remain.

## Phase B — Environmental detail

Implemented in `buildThresholdFeatures()` (Threshold only):
- Archway now has bases, groove rings on pillars, a larger lintel, a keystone, and rubble at the feet.
- Ruined walls are now broken stacked blocks with upper fragments and crumbled chunks.
- Obelisk has a platform ring, groove rings on the shaft, four corner pillars, and a wider base.
- Alcove has an archway entrance, a pedestal, a glow, and a small crystal accent.
- Stepping-stone path increased to six stones with varied size and rotation.
- Five boulders scattered around the archway and monument.
- Accent point lights kept but slightly reduced in intensity and range.

## Phase C — Vegetation

Implemented in `Props.ts`:
- Trees now use three silhouettes: pine cone, round canopy, and slender cone.
- Each silhouette has its own instanced mesh and material colour.
- Grass tufts keep varied height and four-colour palette.
- Mushrooms and crystals keep varied sizes and colours.
- Instancing is preserved for all vegetation.

## Phase D — Performance

Investigated and changed:
- Shadow camera bounds tightened from 60x60 to 40x40 and far plane from 120 to 100.
- Water plane reduced from 48x48 to 32x32 segments.
- Instanced meshes remain `frustumCulled = false` because their bounding spheres do not cover instance positions; changing this risks incorrect culling. This is documented, not changed.
- Point lights: two non-shadow point lights on Threshold remain as accents; their cost should be measured on target hardware.
- Bloom remains on medium and high tiers.
- Draw calls and FPS were not measured reliably in this environment; `debugStats()` exposes `calls`, `triangles`, `geometries`, `textures`, `dpr`, and `fps`.

Observed in the local preview (not target hardware): about 137 FPS at 1.25 DPR on the development machine. This is not a measurement of the target RTX 3050 4GB or mobile devices.

Untested hardware:
- RTX 3050 4GB was not measured.
- Mobile touch gameplay was not retested this round.

## Phase E — Validation

Tests performed:
- Echo interaction: teleported to the Threshold echo, pressed E via `debugInteract()`. The echo was marked read and saved.
- Save/load: reloaded the page. The saved echo (`threshold`) was restored from `oddsphere.save.v3`.
- Checkpoints: not changed; lantern system unchanged.
- Notifications: "Returned to last light" and control hints still appear; positions no longer overlap after CSS changes.
- Interaction prompts: contextual prompts ("Activate ... mechanism", "Listen to the whisper") appear based on proximity.
- Desktop controls: WASD, mouse look, E, Q/F, Space work.
- Mobile layouts: touch CSS offsets preserved; not tested on a real touch device this round.
- Console: only a Rapier deprecation warning; no runtime errors.

## Remaining weaknesses
- Geometry is still primitive (boxes, cylinders, cones) with flat shading and no textures.
- Tree and grass instances, while varied in silhouette, still share simple materials.
- UI pills still show "Click to look around" and "WASD to move" hints during play.
- Real GPU performance on target hardware is unverified.
- Mobile touch gameplay was not retested this round.
- Shadow quality differences between tiers are large (no shadows on medium/low).

## Recommended next steps
1. Test on RTX 3050 4GB and a mobile device; record FPS and draw calls.
2. Further refine materials with textures or normal maps.
3. Reduce or auto-hide control hint pills after tutorials are learned.
4. Only after review, commit and push.

No commit or push was made.