# Threshold Vertical Slice — Quality Review

Date: 2026-12-19

Scope: strict review of the completed Threshold vertical slice only. No game source code was modified for this review. No commit or push was made.

Screenshots reviewed (in `docs/audit/`):
- `threshold_panorama.png`
- `threshold_ground.png`
- `threshold_archway.png`
- `threshold_monument.png`
- `threshold_alcove.png`

Contact sheet (all five, 3x2 grid): `docs/audit/threshold_contact_sheet.png`.

---

## Visual inspection

### Environmental composition
- Threshold has a clear focal point: the central obelisk monument, framed by a grand entrance archway on the south side and a hidden alcove on the west.
- Ruined courtyard walls form a partial ring, which guides movement from the archway to the monument.
- Stepping stones form a short path from the archway to the monument.
- The sky and distant floating islands give a sense of place and scale.
- Composition is readable but still relies on simple primitive shapes.

### Terrain quality
- The island is a cylinder with vertex wobble noise on the top cap and rock wall. This gives a soft organic edge without heavy cost.
- Top surface is nearly flat, which is good for gameplay.
- Grass tufts, trees, mushrooms, and crystals are scattered by RNG. Placement is acceptable but repetitive.

### Architectural detail
- Archway: two cylinder pillars plus a box lintel with a glowing octahedron keystone. Simple but readable.
- Ruined walls: boxes with a smaller rubble block on top. Reads as ruined but very low detail.
- Obelisk: cylinder base, cylinder shaft, octahedron cap, glowing torus ring.
- Alcove: box wall, circle floor, cylinder pedestal, sphere glow.
- No textures, normal maps, or carved detail. All surfaces are flat-shaded solid colour.

### Lighting and shadows
- Hemisphere light plus a key directional light and a fill directional light.
- Real-time shadows are enabled only on the high quality tier. The key light casts shadows with a 1024x1024 map and a 60x60 orthographic camera.
- Two local point lights accent the monument and alcove.
- Bloom is applied on medium and high tiers.
- On medium and low tiers there are no real-time shadows, so depth is reduced.

### Colour harmony
- Muted purples, dark blues, and earthy greens on the island contrast with a warm orange-pink-grey sunset sky.
- Glowing accents (cyan, amber, purple) add focal points.
- Overall palette is coherent and moody. Good harmony.

### Depth and atmosphere
- Fog (FogExp2) and a gradient sky add depth.
- Floating islands and geometric structures in the background read as distant.
- Water plane and waterfalls add a sense of vertical scale.
- Debris drifts around islands.

### Object placement
- Spawn point is south of the archway, facing into the island.
- Echo is placed near the west side, off the main path, encouraging exploration.
- Lantern is near the archway for an early checkpoint.
- Alcove is hidden behind a wall on the west, rewarding exploration.
- Placement supports discovery.

### Character scale relative to the environment
- Player capsule is about 1.8 units tall.
- Archway pillars are 4.6 units tall, lintel at 4.9. The player reads as small but not tiny.
- Obelisk shaft is 5.2 units. Proportions feel reasonable for a low-poly adventure.
- Stepping stones are 0.55 radius, about one-third of player width. Slightly small but walkable.

### Visual storytelling
- Echo text ("The first light remembers the gate.") ties the archway to memory and discovery.
- The monument with its glowing cap and ring reads as a focal landmark.
- The hidden alcove with a glowing pedestal suggests a secret or relic.
- The ruined walls imply a past settlement.

### Overall polish
- The scene looks like a deliberate low-poly indie environment, not a tech demo.
- However, geometry is still primitive (boxes, cylinders, cones) with flat shading.
- UI elements in the screenshots show overlap: the "Returned to last light" notice and the "CLICK"/"CLICK TO LOOK AROUND" hint can overlap. One screenshot shows "CLIC" truncated at the left edge of a pill.
- Control hint pills are always visible at the bottom of the screen, which adds clutter.

### What still looks primitive, repetitive, artificial, or unfinished
- Trees are identical instanced low-poly cones with one foliage colour.
- Grass tufts are identical cones in four colours.
- Ruined walls are plain boxes with one rubble block.
- No surface textures or normal detail on any prop.
- The island top has only a 0.06 unit ripple; it reads as almost flat.
- Floating debris uses a single icosahedron geometry in one colour.
- The "Returned to last light" notice appears in captured frames and overlaps the look hint.

---

## Gameplay inspection

### Echo interaction using E
- Pressing E calls `tryInteract()`, which calls `Echoes.tryRead()`.
- `tryRead()` finds the nearest unread echo within range and marks it read.
- The prompt "Listen to the whisper" appears when the player is within range.
- This matches the intended deliberate interaction.

### Proximity detection
- `nearUnread()` uses horizontal distance with a threshold of `ECHO_RADIUS * 1.6` (about 1.84 units) and a vertical tolerance of 2.0 units.
- Proximity highlight in `Echoes.update()` brightens the halo as the player approaches.
- Detection works but is generous vertically; an echo on a different height could trigger.

### Glow highlighting
- Unread echoes brighten and enlarge their halo when the player is close.
- On read, the halo pulses via GSAP and the core dims to 0.45x colour.
- Feedback is visible and satisfying.

### Interaction prompt visibility
- The HUD shows "E  Listen to the whisper" when near an unread echo.
- The prompt competes with other prompts (interactables, bell, portal) in priority order.
- The first-time guide says "Walk into the light" for echoes, which does not mention E. This is a small wording mismatch.

### Echo collection feedback
- Reading an echo emits `echo:show` (displays the text), `echo:read` (saves, plays audio, updates portal and sky progress).
- If all echoes are read, the portal awakens and a notice appears.
- Feedback chain is complete.

### Save/load persistence
- `SaveStore.saveEcho()` persists read echo ids to localStorage under `oddsphere.save.v3`.
- `Echoes.restore()` sets read flags from saved ids on load.
- `Game.restoreRun()` calls `echoes.restore()` and sets portal and sky progress from the restored count.
- v2 to v3 migration is supported.
- Persistence appears correct for echoes.

---

## Performance

### High-quality shadow rendering
- Shadows are on only when quality is 'high'.
- Key light uses a 1024x1024 PCFSoftShadowMap.
- Island meshes, props, and Threshold set pieces cast and receive shadows.
- No shadow-casting point lights (point lights have no shadows).

### Shadow map stability
- Shadow camera is orthographic with bounds -60 to 60 and near 1, far 120.
- Bias is -0.0005.
- Large bounds relative to scene size can reduce shadow resolution and may cause shimmering on small objects.
- Not measured on device.

### Excessive draw calls
- Instancing is used for grass, trees, mushrooms, and debris.
- Crystals, landmarks, set pieces, arches, and water are individual meshes.
- Threshold adds several individual meshes (archway, walls, obelisk, alcove, stones).
- Draw calls are not measured; `debugStats()` exposes `calls` for checking.

### Unnecessary point lights
- Two point lights on Threshold (monument and alcove) are always active.
- They are non-shadow point lights but still add per-fragment cost.
- They may be acceptable as accents; cost should be measured.

### Frame-rate differences between quality settings
- High: shadows, bloom, DPR cap up to 1.75.
- Medium: bloom, no shadows, DPR cap up to 1.35.
- Low: no bloom, no shadows, DPR cap 1.0.
- Adaptive DPR lowers pixel ratio if FPS stays below 44 and raises it if FPS stays above 57, up to two increases.
- No FPS measurements were taken for this review.

### Untested hardware
- Target hardware (RTX 3050 4GB) was not measured.
- Mobile touch gameplay was not retested this round.
- Real GPU performance of the Threshold slice is unverified.

---

## What looks successful
- Clear focal point and readable composition on Threshold.
- Hand-placed set pieces (archway, ruined walls, obelisk, alcove, stepping stones) give identity.
- Deliberate E-key echo interaction with proximity glow and prompt.
- Save/load persistence for echoes and checkpoint.
- Shadow maps and bloom on high tier add polish without affecting low tier.
- Colour palette and atmosphere are coherent.

## What looks unfinished
- Primitive geometry (boxes, cylinders, cones) with flat shading and no textures.
- Repetitive instanced trees and grass.
- Ruined walls and alcove lack detail.
- UI pill overlap and truncated text.
- Control hints always visible, adding clutter.
- Guide wording mismatch for echo interaction ("Walk into the light" vs E).

## Gameplay defects
- First-time echo guide text says "Walk into the light" but reading requires pressing E within range. Minor wording mismatch.
- Proximity detection uses a 2.0 unit vertical tolerance, which could trigger an echo from a different height.
- The look hint pill and the "Returned to last light" notice can overlap in the UI (visible in screenshots).

## Visual weaknesses
- No textures or normal maps on any surface.
- Flat shading on all props.
- Identical tree and grass instances.
- Island top is nearly flat (0.06 ripple).
- UI overlap and truncated pill text ("CLIC").
- Control hints always on screen.

## Performance risks
- 1024 shadow map with 60x60 bounds may be low resolution or cause shimmering.
- Instanced meshes have frustumCulled set to false, so they are always drawn.
- Two always-on point lights on Threshold.
- Bloom composer overhead on medium and high tiers.
- Water plane is 48x48 segments.
- No FPS data; untested on RTX 3050 4GB and mobile.

## Recommended corrections
1. Fix UI overlap: prevent the look hint pill and notices from overlapping; fix truncated pill text.
2. Hide or fade control hints after their tutorials are learned.
3. Align echo guide wording with the E-key interaction.
4. Add subtle surface detail (textures or normal maps) to set pieces, or vary primitive shapes.
5. Vary tree and grass silhouettes and colours.
6. Enable frustum culling on instanced meshes where safe.
7. Tighten shadow camera bounds or reduce map size if shimmering appears.
8. Measure FPS and draw calls on target hardware (RTX 3050 4GB) and mobile.
9. Keep all changes minimal; do not begin Stage 2 until this review is approved.
10. Do not commit or push until the vertical slice is approved.

---

End of review. No source code was modified.
