# ODDSPHERE Complete Audit

Consolidated from the five reports in `odd-sphere/docs/audit/`. Original report files are preserved unchanged.

---

## Section 1: README / Screenshot Index

Source: `odd-sphere/docs/audit/README.md`

# ODDSPHERE Visual and Gameplay Audit

Date: December 19, 2026

This folder holds the audit screenshots and reports. No source files were changed.

## Screenshots

### Threshold
- `threshold_panorama.png` - wide view of the island.
- `threshold_ground.png` - ground-level view with the wanderer.
- `threshold_landmark.png` - stone gateway set piece.
- `threshold_relic.png` - hidden relic.

### Shard of the Deep
- `shard_panorama.png` - wide view of the island.
- `shard_relic.png` - hidden relic.

### The Watcher
- `watcher_panorama.png` - wide view of the island.
- `watcher_underside.png` - underside with inverted gravity.

### Ember Shelf
- `ember_panorama.png` - wide view of the island.
- `ember_relic.png` - hidden relic.

### Hanging Garden
- `garden_panorama.png` - wide view of the island.
- `garden_skywell.png` - Skywell updraft area.
- `garden_relic.png` - hidden relic on a high lobe.

### The Veil
- `veil_panorama.png` - wide view of the island.
- `veil_relic.png` - hidden relic.

### Gameplay
- `gameplay_gravity_flip.png` - inverted gravity state.
- `gameplay_switch.png` - switch prompt and mechanism.

## Reports

- `gameplay-testing-report.md`
- `visual-quality-assessment.md`
- `top-ten-weaknesses.md`
- `phase3-roadmap.md`

---

## Section 2: Gameplay Testing Report

Source: `odd-sphere/docs/audit/gameplay-testing-report.md`

# ODDSPHERE Gameplay Testing Report

Date: December 19, 2026  
Scope: Live game at http://127.0.0.1:5178/ (dev build, incognito profile). No source files changed.

## Test method

- Played through the live browser build using real pointer and keyboard input.
- Used the debug surface `window.__oddsphere` only for teleporting, camera aiming, flipping and interacting. It was not used to collect echoes or skip gameplay.
- Cleared the save at the start of the audit (New Game), then reloaded the page to test save/load.
- Captured screenshots during testing. See `README.md` in this folder.

## Results by system

### Character movement and animations

- Walk and sprint work in all four directions. Movement feels responsive.
- The wanderer model has articulated limbs and a walk cycle. Idle pose is static.
- Camera follows smoothly and includes look-ahead and collision pull-in.
- Key hints (`WASD to move`, etc.) appear and retire after use.
- Result: Pass.

### Jumping and gravity manipulation

- Jump height varies with hold time (tap ~2.0 m, hold ~2.85 m). Coyote time and jump buffering are active in code.
- Gravity flip (`Q`/`F`) toggles inverted state. The camera rolls and the gravity glyph changes.
- Inverted flight rises to `maxAltitude = 17` and then auto-reverts. This is the intended route to The Watcher crown.
- Result: Pass. Flip behaviour is subtle on screen; the inverted state is hard to read from a single screenshot.

### Relic discoveries

- Six relics exist, one per island. Positions come from `Exploration.buildRelicDefs`.
- Relics collect automatically when the player enters a small radius (1.15 m horizontal, 1.6 m vertical).
- On collect, the relic disappears, a sound plays, and a whisper line shows for a few seconds.
- The Watcher relic sits under the island and needs inverted gravity.
- The Garden relic sits on a high lobe and needs a climb.
- Result: Pass. Relics are easy to collect and give no gameplay effect beyond a counter and a line of text.

### Mechanism interactions

- Six switches exist, one per island. Each is a glowing cylinder pad with a ring.
- When the player is near a switch, a prompt shows: `E  Activate <island> mechanism`.
- Pressing `E` activates the switch, changes its colour, plays a sound, and shows a notice.
- Result: Pass. All switches use the same shape, colour and label pattern.

### Doors and rising platforms

- Each switch opens one door (`door:<island>`) and, on every second island, raises one platform (`platform:<island>`).
- Doors sink into the ground and disable their collider.
- Platforms rise over ~1.1 seconds and enable their collider near the top.
- State is saved (`secrets`, `platforms`).
- Result: Pass. Doors and platforms animate, but they do not open new routes that were not already reachable.

### Creature behaviour

- Fauna are small glowing spheres that orbit each island.
- They flee when the player comes within 4.5 m.
- They have no interaction and no gameplay role.
- Result: Pass (visual only). Behaviour is simple and purely decorative.

### Checkpoints and respawning

- Five lanterns (Threshold, Shard, Ember, Garden, Veil). Standing near a dormant lantern lights it and saves the respawn point.
- Falling below `y = -24` respawns the player at the last lantern with progress kept.
- Respawn plays a flash and a notice: `Returned to last light`.
- Result: Pass.

### Save/load functionality

- Save key: `oddsphere.save.v3`. Stores motes, lanterns, echoes, bridge, last lantern, completed, tutorials, visited islands, relics, secrets, switches, platforms.
- Reloaded the page during the audit. The title showed `CLICK TO CONTINUE`. Progress (lanterns, echoes, relics, switches, platforms, visited islands) was restored.
- `Begin again` clears the save and resets the world.
- Result: Pass.

### UI and menus

- Main menu offers New Game, Continue, Settings, Controls, Credits.
- Pause menu (`Esc`) offers Resume, Restart checkpoint, Settings, Controls, Main menu.
- Settings has a volume slider and a mute toggle.
- Completion screen shows time, echoes, relics and flips.
- Result: Pass.

## Issues found during testing

1. Relics collect on proximity alone. There is no challenge or puzzle to reach most of them.
2. Switches always open a door and sometimes raise a platform, but the result does not create a new path.
3. Echoes are collected by walking into them. No interaction prompt.
4. The Watcher crown secret needs an inverted gravity trick that is not explained. It is easy to miss.
5. The Rising Way bridge stays open after one use. There is no way to close or re-open it for replay.
6. The Skywell works both ways, so vertical traversal is forgiving. This reduces risk.
7. The portal wakes after six echoes. There is no intermediate milestone.
8. Creature behaviour is uniform across all islands.
9. No map, compass or objective list. This is by design, but new players may not know what to do.
10. The debug surface exposes `collectAll`, but it is a no-op in the current build.

## Summary

Movement, jumping, gravity, checkpoints, save/load and the core loop work. Exploration systems run but do not change progression or create new challenges. Most discoveries are automatic and cosmetic.

---

## Section 3: Visual Quality Assessment

Source: `odd-sphere/docs/audit/visual-quality-assessment.md`

# ODDSPHERE Visual Quality Assessment

Date: December 19, 2026  
Scope: Live game at http://127.0.0.1:5178/. No source files changed.

## Overall impression

The game has a consistent low-poly, flat-shaded look with a violet twilight sky. It runs without real-time shadows. The world is readable and the islands have distinct colours. Most assets are procedural primitives. The style is coherent but simple.

## Island by island

### Threshold (start)

- Colour: green top, brown rim.
- Set piece: stone gateway (two pillars + lintel).
- Landmarks: two to three pillars with glowing caps, a low ring.
- Feel: open and flat. The centre is mostly grass and mushrooms.
- Weakness: large empty centre. Gateway is the only strong landmark.

### Shard of the Deep

- Colour: purple top, dark rim.
- Set piece: tall monolith with glowing octahedron cap.
- Landmarks: pillars and a ring.
- Feel: small and tight. The monolith gives a clear focal point.
- Weakness: very little dressing. Only two stone arches exist in the whole game, and one is here.

### The Watcher

- Colour: teal top, green rim. Underside is walkable.
- Set piece: stone dome with glowing spire.
- Waterfall from high islands.
- Feel: vertical. The underside is a hidden space.
- Weakness: top surface is sparse. The dome is a half-sphere primitive.

### Ember Shelf

- Colour: orange top, dark rim.
- Set piece: stone forge (cylinder).
- The bell sits at the island centre.
- Feel: warm. The forge is low and easy to miss.
- Weakness: the bell and the forge compete for attention. Little vertical interest.

### Hanging Garden

- Colour: teal top, dark rim.
- Set piece: large tree trunk and canopy.
- Skywell on the east side.
- Feel: the largest island. The tree is the strongest landmark in the game.
- Weakness: the far lobe (mote 6) is empty. The Skywell is a glowing ring on the ground with no structure.

### The Veil

- Colour: blue top, purple rim.
- Set piece: two monoliths flanking the portal.
- The door is the focal point.
- Feel: dramatic. The portal membrane shader is the best visual in the game.
- Weakness: the island is small and flat. The portal dominates and the rest is empty.

## Visual strengths

- Consistent palette and flat-shaded style across all islands.
- Sky dome, stars, ringed planet and distant isles create depth.
- Portal membrane shader is attractive and animated.
- Grass, trees and mushrooms use instancing and wind sway.
- Resonance crystals chime and glow when the player passes.
- Water shader and waterfalls add movement.
- Debris drifts around islands.
- Fauna adds small points of light in the sky.
- Blob shadow grounds the player.

## Visual weaknesses

### Empty environments

- Island centres are mostly grass and mushrooms. There are few paths, ruins or props.
- The far lobe of the Hanging Garden and the top of The Watcher are almost empty.
- The Veil has only the portal and two monoliths.

### Repetitive geometry

- All trees use the same trunk and cone foliage.
- All grass tufts use the same cone.
- All crystals use octahedrons.
- All landmarks use cylinders with octahedron caps.
- All islands are cylinders with a flat top.

### Primitive-looking assets

- Set pieces are boxes, cylinders, cones and spheres.
- Doors, switches and platforms are boxes and cylinders.
- Relics are small octahedrons.
- Fauna are spheres.
- There are no textured models or unique meshes.

### Poor lighting

- No real-time shadow maps. Only a blob shadow under the player.
- Directional lights are global. Islands do not have local accent lights except the portal.
- The underside of The Watcher has no special lighting.

### Weak environmental composition

- Landmarks are placed by a formula (angle and radius), not by hand.
- Exclusions keep props away from gameplay spots, but the remaining space is filled by random scatter.
- There are no sight lines, focal points or framing beyond the set pieces.

### Missing environmental details

- Only two stone arches in the whole game.
- No ruins, paths, signs, fences or furniture.
- No weather effects (rain, mist, wind particles).
- No day/night cycle.

### Uninteresting exploration routes

- Most islands are flat discs. Routes are short.
- Vertical play exists only on The Watcher and The Veil.
- The Rising Way stones are a straight line.

### Visual inconsistencies between islands

- Grass colour palette is the same on every island.
- Tree foliage colour is the same on every island.
- Mushroom and crystal styles repeat everywhere.
- Only the island top colour and one set piece change per island.

## Performance notes

- Software WebGL test (headless Chromium, 1280 x 720): about 30-35 fps average on all tiers, ~239 draw calls, ~53,600 triangles, 2 textures.
- Adaptive pixel ratio settles at 0.70 on slow machines.
- No real GPU or phone measurement exists.
- Rapier adds ~830 kB gzipped.

## Conclusion

The visual identity is coherent but shallow. The strongest elements are the sky, the portal shader and the Hanging Garden tree. The weakest elements are the empty island centres, the repeated primitive geometry and the lack of shadows and local lighting.

---

## Section 4: Top Ten Weaknesses

Source: `odd-sphere/docs/audit/top-ten-weaknesses.md`

# ODDSPHERE: Ten Biggest Weaknesses

Date: December 19, 2026

1. **Empty island centres.** Most islands are flat discs with grass and mushrooms. There are few paths, ruins or props in the middle of each island.
2. **Primitive, repeated geometry.** Trees, grass, crystals, landmarks and set pieces are all basic primitives. The same shapes appear on every island.
3. **Shallow progression.** The only required goal is to collect six echoes. Relics, switches, doors and platforms do not change the ending or unlock new abilities.
4. **Cosmetic discoveries.** Relics give a line of text and a counter. They have no effect on gameplay. Switches open doors that lead nowhere new.
5. **Puzzles without depth.** Each switch is a single button. There are no multi-step, spatial or gravity-based puzzles.
6. **No environmental storytelling.** Echoes are generic lines. There are almost no ruins, signs or visual clues that explain the world.
7. **No shadows or local lighting.** Only a blob shadow under the player. Directional lights are global. Islands feel flat.
8. **Uniform art across islands.** Grass, trees, mushrooms and crystals look the same everywhere. Only the island colour and one set piece change.
9. **Decorative fauna.** Creatures orbit islands and flee. They have no interaction or gameplay role.
10. **Small, fixed world.** Six compact islands with short routes. There is little vertical or hidden space beyond two secrets.

---

## Section 5: Phase 3 Roadmap

Source: `odd-sphere/docs/audit/phase3-roadmap.md`

# ODDSPHERE Phase 3 Roadmap (Prioritised)

Date: December 19, 2026

## Priority 1: Art direction and asset upgrade

- Replace procedural primitives with textured, unique meshes.
- Add real-time or baked shadows for grounding.
- Add local accent lights per island and per landmark.
- Goal: remove the placeholder look.

## Priority 2: Environmental design and level dressing

- Hand-place landmarks, paths, ruins and focal points.
- Fill empty island centres with meaningful detail.
- Design distinct biomes for each island.
- Goal: make every island visually unique and worth exploring.

## Priority 3: Gameplay objectives and progression

- Add intermediate milestones between echoes.
- Make relics affect progression, traversal or abilities.
- Add a clear but diegetic objective system.
- Goal: give exploration a purpose.

## Priority 4: Puzzle depth

- Add multi-step puzzles that use gravity flips, switches and platforms.
- Make rising platforms create new routes.
- Add spatial reasoning challenges.
- Goal: make interactions meaningful.

## Priority 5: Environmental storytelling

- Expand echo lines into a coherent narrative.
- Add readable lore objects and visual clues.
- Place ruins and fragments that explain the world.
- Goal: give the world a history.

## Priority 6: Discovery and rewards

- Add unlockable abilities or traversal tools.
- Add cosmetic rewards for secrets.
- Make hidden areas reward exploration.
- Goal: reward curiosity.

## Priority 7: Fauna and life

- Add interaction with creatures.
- Give creatures simple behaviours and roles.
- Add ecosystem details per island.
- Goal: make the world feel inhabited.

## Priority 8: Performance and platform support

- Test on real GPUs and phones.
- Optimise draw calls and triangle count.
- Improve mobile controls and accessibility.
- Goal: smooth play on mid-range hardware.

## Priority 9: Testing and polish

- Full playthrough tests on all islands.
- Mobile touch gameplay tests.
- Audio review on real speakers.
- Goal: catch regressions before release.

## Priority 10: Release and documentation

- Update README to match the new systems.
- Capture screenshots of every redesigned island.
- Prepare the GitHub Pages release.
- Goal: document and ship.
