# ODDSPHERE

**Six islands kept apart. One light kept back.**

ODDSPHERE is an original browser-based 3D exploration game. You play the bell-ringer's apprentice, the only person who learned to fall upward. One night the sky came loose and the walled town of Threshold broke into six islands. You return to gather the six voices the islands kept and carry them to the door on the Veil.

There is no intro wall and no objective list. You open the page on a painted loading screen, arrive at a live title, and click or tap once to step in. Stones, keepsakes and short lines from the lantern-wisp Tallow tell you what the vale is and what happened to it.

**The twist:** gravity is a choice. Flip it to fall upward, walk on the undersides of islands, and let the sky set you down on their roofs.

![Threshold at dawn](docs/screenshots/02-threshold.png)

**Links**

- [Live Demo](https://shahid0219.github.io/odd-sphere/)
- [Source Code](https://github.com/shahid0219/odd-sphere)
- [Documentation](docs/PROJECT-VISION.md)

**Technology**

![Three.js](https://img.shields.io/badge/Three.js-r150+-000000?logo=threedotjs)
![Rapier](https://img.shields.io/badge/Rapier-3D-4b6cb7)
![GSAP](https://img.shields.io/badge/GSAP-3-88ce02)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite)

---

## 01 — The Concept

ODDSPHERE started from one question: what if the ground were not a rule, but a choice? The game is built around that single idea. You are the only person in the vale who can fall upward, and that ability turns every island into a space with two sides.

The project was made to deliver a short, quiet odyssey. It aims for atmosphere, discovery and a sense of place rather than a long list of objectives. Exploration, small rewards and environmental storytelling matter more than instructions. The player learns by walking, listening and reading.

See [docs/PROJECT-VISION.md](docs/PROJECT-VISION.md) for the full creative brief.

## 02 — The World

Threshold was the last walled town of a high vale. Its people kept a great bell, a door called the Veil, and a sky that turned around them. One night the sky came loose. The valley broke into six pieces and the pieces drifted apart. Threshold kept one light back from the sky and waited for someone who could return.

The six islands each have a clear identity:

| Place | Identity | Key content |
| --- | --- | --- |
| Threshold (start) | the last wall | Lantern, keepsake, stone, gate echo, mechanism, resonance shrine, hidden vault |
| Shard of the Deep | the town that fell | Broken bell tower, snapped causeway, keepsake, stone, echo |
| The Watcher | the lamp that kept watch | Crown with watch-lamp, underside eye, keepsake and echo on the underside |
| Ember Shelf | the forge and the bell | Broken forge, lit stack, anvil, coals, Resonance Bell, keepsake, stone, echo |
| Rising Way | the stones that remember | Four stepping stones between Ember and the Garden |
| Hanging Garden | the roots that held | Great Tree, lantern fruit, still pond, Skywell updraft, keepsake, stone, echo |
| The Veil | the door home | Listening-spires, broken colonnade, sleeping door, keepsake, echo |

The world holds six echoes (one voice per island), six keepsakes (one small human object per island), five inscriptions, the Quiet Star and one hidden echo on the crown of The Watcher. The full narrative lives in `src/story/Story.ts`.

Checkpoints are hanging lanterns. Standing near a dormant lantern lights it and makes it your respawn point. If you fall into the void, a quick dark flash brings you back to your last lantern with all progress kept.

See [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md) for systems and progression.

## 03 — Gameplay & Systems

Documented systems exist in the current source code.

**Movement and traversal**

- Walk, run, jump, double jump in the air, glide while holding jump, coyote time, jump buffering.
- Kinematic capsule character controller with autostep and snap-to-ground.
- Void fall returns the player to the last lit lantern.

**Gravity manipulation**

- Toggle normal and inverted gravity with `Q` or `F`.
- Inverted gravity pulls the player up to island undersides.
- Safety net reverts inverted flight above a height limit.
- Gravity is sealed inside the Resonance Span.

**Resonance Dash**

- Unlocked from the resonance shrine on Threshold after the Threshold keepsake and mechanism are found.
- Short horizontal burst at high speed, with altitude held through the burst.
- Required to cross the Resonance Span.
- Cooldown of 2.6 seconds.

**Environmental mechanisms**

- Threshold mechanism wakes the sanctuary door and raises a stone platform.
- Resonance shrine grants Resonance Dash.
- Hidden tower switch opens the vault where the Quiet Star waits.
- Resonance Bell on Ember Shelf raises the Rising Way bridge.
- Skywell updraft carries the player to The Veil.

**Exploration and secrets**

- Echoes: one voice per island. Listening to all six wakes the door on the Veil.
- Keepsakes: six small human objects, one per island.
- Inscriptions: five worn stones that can be read once each and are saved.
- Quiet Star: hidden discovery in the Threshold vault.
- Hidden echo on the crown of The Watcher, reachable only with gravity flipped.

**Character animation**

- Procedural wanderer built from primitives: coat, hood, scarf, brass core, gravity ring.
- Walk cycle, run blend, air poses, dash pose, landing squash, scarf trails, blinking eyes, glow core.

**Tallow and narrative interactions**

- Tallow is a small lantern-wisp companion that drifts near the player's shoulder.
- Spoken lines use a speaker label in Cormorant Garamond italic.
- Notices, guide lines and contextual prompts.

**Checkpoints and persistent progression**

- Lantern checkpoints per island.
- Save in `localStorage` under `oddsphere.save.v3`.
- Migration from `oddsphere.save.v2`.
- Tracks echoes, lanterns, relics, switches, secrets, platforms, abilities, visited islands, tutorials, completion.
- `Begin again` and `Wake on Threshold again` clear the save.

**Desktop and touch controls**

- Keyboard and mouse with pointer lock or drag-to-look.
- Touch joystick, look drag zone, Jump, Flip, Interact, Dash buttons.
- Interact button appears only when something is in reach.
- Works in portrait and landscape.

## 04 — Engineering

**Rendering and 3D scene architecture**

- Three.js WebGLRenderer with ACES filmic tone mapping and sRGB output.
- Sky dome shader, stars, ringed planet, distant mountains and isles.
- Quality tiers: high, medium, low. High enables PCFSoft shadows and bloom; medium enables bloom; low is direct.
- EffectComposer with a restrained UnrealBloomPass on high and medium tiers.
- Adaptive pixel ratio with a floor of 0.70 and a fixed `?dpr=` override.
- WebGL context loss shows a short message and reloads the page.
- Instanced meshes for grass tufts, trees, mushrooms and debris.

**Physics and collision handling**

- Rapier (`@dimforge/rapier3d-compat`) with a zero-gravity world.
- Fixed colliders for islands, portal dais, monoliths, doors, platforms and Threshold structures.
- Kinematic capsule player driven by Rapier's character controller.
- Autostep, snap-to-ground, slope climb limit 52 degrees, slide limit 35 degrees.
- Raycasts for camera occlusion and the contact shadow.

**Player controller and movement**

- Fixed timestep of 1/60 second with an accumulator and a cap of four steps.
- Coyote time 0.14 s and jump buffer 0.14 s.
- Variable jump height, snappy falls, strong air control.
- Gravity polarity follows the controller's up vector so undersides work.

**Gravity and ability systems**

- `setInverted` flips gravity, kicks velocity, resets timers and emits `gravity:changed`.
- Resonance Dash: speed 18, duration 0.25 s, cooldown 2.6 s, gravity frozen during the burst.
- Resonance Span seals gravity, jump and glide.
- Skywell updraft holds and carries the player.

**Camera behaviour**

- Third-person follow with yaw and pitch.
- Distance 6.4, height 1.45, FOV 60 (72 in portrait), sprint adds 5.
- Pull-in when architecture blocks the view; never passes through walls.
- Ceiling detection lowers the look target indoors.
- 180-degree roll when gravity inverts.
- Trauma-based shake. Title orbit and ending orbit modes.

**Animation systems**

- All animation is procedural in `PlayerModel.update`.
- Damped poses, walk phase, landing recovery, dash stretch, scarf ribbons, eye blinks, core pulse, gravity ring satellites, dash trail sprites.

**Event communication**

- `EventBus` is a minimal typed event bus.
- Events include lantern, echo, inscription, relic, ability, gravity, portal, player, prompt and HUD events.
- Systems stay decoupled: gameplay emits, UI reacts.

**Save/load architecture**

- `SaveStore` wraps `localStorage`.
- Version 3 schema with typed fields.
- v2 migration on first load.
- Missing or invalid data falls back to empty.
- Private mode or quota errors are ignored and the game keeps running.

**UI state management**

- `Screens` owns loading, title, pause, settings, controls, credits, completion and error layers.
- `HUD` owns voice, prompt, guide, notice, dash meter, gravity glyph and sound.
- `TouchControls` owns mobile input and prompt button visibility.

**Audio and environmental effects**

- Web Audio API only. No audio files and no network requests.
- Ambient pad with detuned partials, wind noise, portal proximity and updraft modulation.
- Synthesised SFX: footsteps, jump, land, flip, dash, bell, lore, discovery, portal, completion, respawn, checkpoint.
- Volume and mute. Audio starts after the first user gesture.

**Performance optimisation**

- No post-processing on low tier.
- Shadows only on high tier.
- Adaptive DPR.
- Instanced geometry.
- Single draw call for Skywell streaks.
- Blob shadow texture instead of shadow maps on low and medium tiers.
- Fixed timestep with a cap.

## 05 — Technical Decisions

**Why browser-based 3D?** The game is meant to be opened and played with one click. A browser build removes install friction and lets the live demo and the source share one artifact.

**Why TypeScript?** Strict typing keeps the many small systems consistent. `EventBus` events, save data and config are all typed.

**Why Three.js, Rapier and GSAP?** Three.js covers rendering, materials and shaders. Rapier gives reliable collision and a character controller. GSAP handles UI and world transitions. Vite keeps the build fast. There is no UI framework, so the interface stays small.

**How collision reliability was handled.** The player uses Rapier's kinematic character controller with a small skin, autostep, snap-to-ground and slope limits. Island bodies are fixed cylinders. Platforms move their rigid body, not only their mesh, so mesh and collision agree. The camera raycasts and pulls in rather than clipping.

**How abilities became part of exploration progression.** Resonance Dash is not a menu unlock. The player finds the Threshold keepsake, wakes the mechanism, opens the sanctuary, touches the shrine. Only then can the sealed Resonance Span be crossed.

**How save compatibility was maintained.** The save key is `oddsphere.save.v3`. An older `oddsphere.save.v2` is migrated on first load. Missing fields fall back to empty lists. The removed `motes` field is ignored in old saves. `Begin again` clears both keys.

**How the experience was designed for desktop and mobile.** Input is unified. Touch controls provide a floating joystick, look drag zone and buttons. Quality and DPR adapt to the device. FOV and sensitivity differ for touch. The interact prompt becomes a button on touch.

## 06 — Challenges & Solutions

**Gravity inversion and collision handling**
- Problem: normal gravity code assumes up is +Y. Inverted play needs ground detection on undersides.
- Solution: the character controller's up vector follows `upSign`. Gravity, jumps, caps and respawn all use the same sign. A kick and cooldown smooth the flip.

**Camera occlusion**
- Problem: walls and low ceilings can hide the player.
- Solution: raycast from the target along the camera direction and pull the camera in. Indoors, lower the target to chest height and clamp below the ceiling.

**Dash direction and movement**
- Problem: a dash must cross a real gap, not just nudge the player.
- Solution: dash holds a fixed horizontal speed for 0.25 s, freezes gravity and altitude, and uses camera or movement direction.

**Mechanism and ability progression**
- Problem: the shrine must not unlock before the world is ready.
- Solution: the shrine checks the saved relic and switch. The mechanism checks the Threshold keepsake. Events keep the UI and world in sync.

**Platform collider synchronisation**
- Problem: a moving visual platform with a stale collider breaks trust.
- Solution: `movePlatform` updates the rigid body translation, and the collider enables near the end of the rise.

**Mobile interaction layout**
- Problem: small screens cannot show every prompt.
- Solution: the Interact button appears only for interactable prompts and is labelled with a short verb.

**Persistent world state**
- Problem: restore must not desync doors, platforms and secrets.
- Solution: each system reads its own state from `SaveStore` in its constructor. Echoes, lanterns and bridge are restored in `Game.restoreRun`.

**Visual performance and rendering constraints**
- Problem: a rich scene must run on phones and integrated GPUs.
- Solution: quality tiers, adaptive DPR, bloom only where affordable, instancing, no real-time shadows on low and medium tiers, and a WebGL context recovery path.

## 07 — Quality & Verification

| Check | Status | Notes |
| --- | --- | --- |
| `npm run typecheck` | Passed | `tsc --noEmit` for app and node configs |
| `npm run build` | Passed | Type-check plus Vite production build |
| Gameplay progression | Verified by code and audit | Six echoes, bell, bridge, Skywell, portal, Quiet Star |
| Desktop viewport | Tested in browser | Chrome at 1280x720 |
| Mobile viewport | Layout tested | Portrait screenshots at 780x1688 |
| Save/load | Verified | v3 save, v2 migration, clear and reload |
| GitHub Actions deployment | Passed | Workflow on push to main |
| Public deployment | Verified | https://shahid0219.github.io/odd-sphere/ |

Automated checks: TypeScript and production build. There is no test suite in the repository.

Real-device checks: not performed. Mobile layout was checked in a browser viewport, not on a physical phone. Audio was not listened to on real speakers. Performance was not measured on real GPU or phone hardware. The audit reports software WebGL at about 30-35 fps.

## 08 — What I Learned

Building ODDSPHERE taught both creative and engineering lessons.

- A single strong mechanic can carry a whole game if the world is built around it.
- Procedural animation needs careful damping and state handling to feel alive.
- Physics and rendering must agree, or players lose trust.
- Save compatibility is easier when migration is planned from the start.
- Mobile input needs its own layout, not a scaled-down desktop.
- Performance work is a design constraint, not a late task.
- Small narrative details make a world feel inhabited.

## 09 — Project Status

ODDSPHERE is released and playable.

- Live demo: https://shahid0219.github.io/odd-sphere/
- Source code: https://github.com/shahid0219/odd-sphere

The project is complete. Future work, if any, would be art direction, level dressing and deeper puzzles. See the audit reports in `docs/audit/`.

## Screenshots

| Title | Threshold | Inverted gravity |
| --- | --- | --- |
| ![Title](docs/screenshots/01-title.png) | ![Threshold](docs/screenshots/02-threshold.png) | ![Inverted](docs/screenshots/03-inverted.png) |

| Rising Way | Skywell | Veil awake |
| --- | --- | --- |
| ![Rising Way](docs/screenshots/04-rising-way.png) | ![Skywell](docs/screenshots/05-skywell.png) | ![Veil](docs/screenshots/06-veil-awake.png) |

| The Watcher crown | Completion | Mobile title |
| --- | --- | --- |
| ![Crown](docs/screenshots/07-crown.png) | ![Completion](docs/screenshots/08-completion.png) | ![Mobile title](docs/screenshots/09-mobile-title.png) |

| Mobile play | Mobile bell |
| --- | --- |
| ![Mobile play](docs/screenshots/10-mobile-play.png) | ![Mobile bell](docs/screenshots/11-mobile-bell.png) |

## Documentation

- [Project Vision](docs/PROJECT-VISION.md)
- [Game Design](docs/GAME-DESIGN.md)
- [Technical Architecture](docs/TECHNICAL-ARCHITECTURE.md)
- [Engineering Decisions](docs/ENGINEERING-DECISIONS.md)
- [Development Challenges](docs/DEVELOPMENT-CHALLENGES.md)
- [Testing and Release](docs/TESTING-AND-RELEASE.md)
- [Audit Reports](docs/audit/)
