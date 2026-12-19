# ODDSPHERE

**A small floating world where gravity is a choice. Explore it, wake its door.**

[![Play ODDSPHERE](https://img.shields.io/badge/▶_Play_ODDSPHERE-shahid0219.github.io-6ef3ff?style=for-the-badge)](https://shahid0219.github.io/odd-sphere/)

![ODDSPHERE — Threshold at the start](docs/screenshots/02-threshold.png)

ODDSPHERE is an original browser-based 3D exploration game. You wake on **Threshold**, a disc of rock adrift in a
violet sky, above a ringed planet. Drift through six floating islands, gather eight scattered motes of light, ring
the resonance bell, raise the Rising Way, climb the Skywell and wake the ancient door on **The Veil**.

The world is the interface. There is no intro wall, no help panel and no objective list. You open the page on a living
3D scene, click or tap once, and you are in it. Everything you need to know is shown in the world itself: light
pillars over uncollected motes, a lantern that lights up when you arrive, a bell you can ring, a column of air that
lifts you, a door that sleeps until the eighth light comes home.

**The twist:** gravity here is a choice. Flip it to fall upward, walk on the undersides of islands, and let the top of
the sky set you down on their roofs.

---

## Contents

- [The approach](#the-approach)
- [The journey](#the-journey)
- [Interactions and discoveries](#interactions-and-discoveries)
- [Movement and gravity](#movement-and-gravity)
- [Controls](#controls)
- [Screenshots](#screenshots)
- [Technology](#technology)
- [Architecture](#architecture)
- [How the gameplay works](#how-the-gameplay-works)
- [Getting started](#getting-started)
- [Quality tiers and URL parameters](#quality-tiers-and-url-parameters)
- [Deployment](#deployment)
- [Testing](#testing)
- [Known limitations](#known-limitations)
- [Credits](#credits)

---

## The approach

This version is a full rethink of the experience, guided by how the best browser worlds (such as Anderson Mancini's
interactive scenes) treat the visitor: a live scene first, a very small interface, a camera you want to move, and
interactions that are discovered in the world rather than explained in text.

- **World first.** The page loads straight onto the live 3D world. The camera drifts slowly around the wanderer and
  the islands. The only interface on the title is a tiny `ODDSPHERE` mark and one line: *Click to wake* (or *Tap to
  wake*). One click, tap or key press and the camera glides down behind the wanderer.
- **Quiet HUD.** Eight small diamonds for the motes, a gravity glyph, a sound button. Four tiny key hints (`W A S D`,
  `Space`, `Q`, `Shift`) each fade away the first time that key is used (and all of them after 15 seconds). A single
  serif line appears for 4.8 seconds when an echo speaks. One prompt pill appears only when something is within reach.
- **In-world guidance.** Uncollected motes show a thin pillar of light (up for a top mote, down for an underside mote)
  and a ring on the surface below. Checks, doors and the sky tell you where to go; no arrow, compass or text panel
  does.
- **Feel before feature count.** Movement, jumps, the flip, the camera and the landing matter more than the number of
  systems. See [Movement and gravity](#movement-and-gravity).
- **A short, complete story.** Six islands, eight motes, one door. Everything can be finished in one sitting, and there
  are optional secrets for those who look further.

## The journey

Motes can be gathered in any order. Each island holds something to find; the lanterns mark the way.

| Place | What is there | How you reach it |
| --- | --- | --- |
| **Threshold** (start) | Lantern (already lit), mote 1, an echo | You wake here. |
| **Shard of the Deep** (west) | Lantern, mote 2, an echo | One running jump west across the gap. |
| **The Watcher** (above Threshold) | Underside: mote 3. Crown: a hidden echo | Stand under it on Threshold, flip gravity and land on its underside. The crown is a secret (see below). |
| **Ember Shelf** (east) | Lantern, mote 4, an echo, the **Resonance Bell** | One running jump east from Threshold. |
| **Rising Way** | Four stepping stones | Ring the bell on Ember. The stones rise from the deep and become solid. |
| **Hanging Garden** (north) | Lantern, motes 5 and 6, an echo, the **Skywell** | Cross the Rising Way with three hops and a final jump onto the Garden. Mote 6 sits on a far lobe of the Garden. |
| **The Veil** (above the Garden) | Lantern, mote 8, an echo. Underside: mote 7 | Step into the Skywell updraft on the Garden; it carries you up and you steer onto The Veil. The underside mote needs a flip on the Garden under The Veil. |
| **The Door** (on The Veil) | The awakened door | All eight motes wake it. Step through the ring. |

Checkpoints: one lantern per island. Standing near a dormant lantern lights it and makes it your respawn point.
The Threshold lantern is already lit when you wake. If you fall into the void, a quick dark flash and you are back at
your last lantern with all progress kept.

## Interactions and discoveries

- **Motes (8).** Glowing crystals that float above the ground with a ring around them. Six sit on island tops, two on
  undersides. Each one you touch flies to the HUD diamond, plays a note and brightens the sky and the ringed planet.
  All eight wake the door.
- **Lanterns (5).** Tall lamp posts with a hanging light. The first time you come near, the lamp kindles with a chime
  and saves your respawn point.
- **Echoes (6).** Small whisper motes. Touch one and a single line appears at the bottom of the screen for a few
  seconds, then fades. The lines hint at the world's rules:
  *"The sky forgot which way is down." · "What falls here rises there." · "The stones remember being a bridge." ·
  "Someone built a door, and hid its key in the stars." · "Eight lights. One breath."* and one more, hidden.
- **The Resonance Bell.** A bell on a dark frame at the heart of Ember Shelf. Stand near it and a prompt appears:
  `E  Ring the bell` (or an **Interact** button on touch). Ring it: the bell swings, a ring of sound spreads across
  the floor, the camera shakes a little, and four stepping stones rise out of the void between Ember and the Garden.
  Their colliders switch on only when they arrive. The bridge stays open in your save.
- **The Skywell.** A tall column of rising air on the Garden's east side, marked by a ring on the ground and a shimmer
  that reaches up past The Veil. Walk into it and it lifts you, holding you inside the column, and releases you at
  the top. Hold the stick or `W` toward The Veil and you land on it. The Skywell works both ways, so you can always
  get back up.
- **The hidden crown of The Watcher (secret).** The top of The Watcher holds an echo, but no jump can reach it. Flip
  gravity on Threshold just outside its rim, wait until you have risen above its roof, then drift over it. At the top
  of the sky gravity restores and sets you down on the crown. This is optional and not needed to finish.
- **The Door.** A stone dais with a great ring and orbiting shards. While it sleeps, the ring is a dim violet and
  walking up to it shows how many lights remain. When the eighth mote returns, the ring ignites, the camera shakes,
  the sky pulses. Step into the ring: the camera orbits the door for a moment and the completion card appears —
  **"The sphere awakens"** with two choices: *Keep wandering* or *Begin again*.

## Movement and gravity

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | `W` `A` `S` `D` or arrow keys | Floating joystick (left thumb) |
| Look | Mouse (click the world to capture it; drag-to-look works without capture) | Drag anywhere on the right side |
| Jump | `Space` — tap for a ~2.0 m hop, hold for a ~2.85 m jump | **Jump** button — tap or hold |
| Sprint | `Shift` | — (the stick runs at walk speed) |
| Flip gravity | `Q` or `F` | **Flip** button |
| Interact | `E` | Contextual button (appears when something is in reach) |
| Mute / unmute | `M` or the sound button | Sound button |
| Release mouse | `Esc` | — |

- **Walk and run:** 7.6 m/s walk, 9.8 m/s sprint, with fast acceleration (80 m/s² on the ground, 54 m/s² in the air)
  so turns and landings feel crisp. The camera pulls back slightly when you sprint.
- **Jumps that go where you meant:** a held jump rises 2.85 m; releasing early cuts the rise to about 2.0 m after a
  short minimum. A fall is pulled down slightly harder than a rise (40 vs 32 m/s²) so jumps feel snappy, not floaty.
  Coyote time (0.14 s) and jump buffering (0.14 s) forgive small timing misses.
- **The flip:** gravity turns around with a small kick, the camera rolls 180°, the wanderer rolls, and the gravity
  glyph turns up. Upward pull is 46 m/s² up to 16 m/s. Undersides are solid ground. Above `y = 17` the flip ends by
  itself, gravity restores and you drop with full control — that is how the secret crown is reached.
- **Landing:** the wanderer squashes on landing, the camera dips a little, and falling off any edge is safe: there is
  no fall damage, only a respawn at your last lantern if you drop below the world.
- **Camera:** a smooth follow camera with collision pull-in, a wider field of view in portrait, gentle look-ahead in
  the direction of travel and short trauma shakes for the bell, the door and respawns.

## Screenshots

| Title: the live world | Threshold at the start |
| --- | --- |
| ![Live title](docs/screenshots/01-title.png) | ![Threshold](docs/screenshots/02-threshold.png) |

| Inverted under The Watcher | The Rising Way after the bell |
| --- | --- |
| ![Inverted gravity](docs/screenshots/03-inverted.png) | ![Rising Way](docs/screenshots/04-rising-way.png) |

| Riding the Skywell | The awakened door on The Veil |
| --- | --- |
| ![Skywell](docs/screenshots/05-skywell.png) | ![Awakened door](docs/screenshots/06-veil-awake.png) |

| The hidden crown of The Watcher | Completion |
| --- | --- |
| ![Watcher crown](docs/screenshots/07-crown.png) | ![Completion](docs/screenshots/08-completion.png) |

<p>
  <img src="docs/screenshots/09-mobile-title.png" width="230" alt="ODDSPHERE on a phone: live title" />
  <img src="docs/screenshots/10-mobile-play.png" width="230" alt="ODDSPHERE on a phone: thumbstick and buttons" />
  <img src="docs/screenshots/11-mobile-bell.png" width="230" alt="ODDSPHERE on a phone: contextual Interact button" />
</p>

## Technology

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript** (strict) | Type-safe gameplay systems and UI contracts |
| Build tool | **Vite 7** | Fast dev server, small production bundles, simple static output |
| Rendering | **Three.js** (`r180`) | Scene graph, materials, shaders, instancing |
| Glow and light | Additive materials, vertex colours, pooled sprites, a blob contact shadow and restrained bloom on capable tiers | Soft glow without real-time shadow maps; bloom stays subtle and is disabled on low quality |
| Physics | **Rapier 3D** (`@dimforge/rapier3d-compat`) | Fixed island, stone and dais colliders with a kinematic character controller |
| Animation | **GSAP** | Overlay fades, prompt and whisper transitions, respawn flash |
| Audio | **Web Audio API** | Fully synthesised ambience and effects (chimes, bell, bridge rumble, whisper, updraft) |
| Persistence | **`localStorage`** | Motes, lanterns, echoes, bridge, last lantern, completion (`oddsphere.save.v2`) |
| Fonts and art | System fonts, procedural meshes and canvas-generated glow textures | Zero external requests, original visual identity |

The project uses no paid APIs, no analytics, no backend and no external services.

## Architecture

ODDSPHERE is split into small, focused modules. Gameplay talks to the UI through a typed event bus.

```text
odd-sphere/
├── index.html                  # App shell: canvas, loading, live title, quiet HUD, touch controls, completion, error
├── public/
│   └── favicon.svg
├── docs/screenshots/           # README screenshots
├── src/
│   ├── main.ts                 # Entry point: starts the game, exposes the debug API, shows fatal errors
│   ├── style.css               # Visual identity, quiet HUD, overlays, touch controls, responsive rules
│   ├── game/
│   │   ├── Game.ts             # Orchestrator: lifecycle, fixed-step loop, states, prompts, saving, context-loss recovery
│   │   ├── config.ts           # All tunables: movement, camera, island/mote/lantern/echo/bell/bridge/Skywell/door layout
│   │   ├── SaveStore.ts        # localStorage save (v2) with tolerant loading of missing or corrupt data
│   │   └── EventBus.ts         # Typed publish/subscribe bus between gameplay and UI
│   ├── core/
│   │   ├── Renderer.ts         # WebGL renderer, quality detection, adaptive pixel ratio, context-loss hooks
│   │   ├── Input.ts            # Keyboard, pointer-lock / drag mouse, virtual touch input
│   │   └── Audio.ts            # Web Audio ambient bed and synthesised effects
│   ├── physics/
│   │   └── Physics.ts          # Rapier world wrapper: fixed colliders, stepping, raycasts
│   ├── player/
│   │   ├── Player.ts           # Controller: movement, jump feel, gravity flip, updraft, void respawn
│   │   ├── PlayerModel.ts      # Procedural wanderer mesh and animations
│   │   └── CameraRig.ts        # Follow camera, title drift, enter glide, ending orbit, roll, shake
│   ├── world/
│   │   ├── Sky.ts              # Sky dome shader, stars, ringed planet, distant isles
│   │   ├── Islands.ts          # Procedural island meshes, vertex colours, rims, spikes, underside markers
│   │   ├── Props.ts            # Instanced flora, crystals, drifting debris, lights
│   │   └── Particles.ts        # Drifting motes, embers and pooled collection bursts
│   ├── gameplay/
│   │   ├── Fragments.ts        # The eight motes: meshes, light pillars, pickup, restore
│   │   ├── Checkpoints.ts      # Lantern posts, kindling, respawn points
│   │   ├── Echoes.ts           # Whisper motes and their one-line texts
│   │   ├── RisingWay.ts        # The resonance bell and the four stepping stones
│   │   ├── Skywell.ts          # The updraft on the Garden
│   │   └── Portal.ts           # The door: sleeping and awakened states, progress, trigger
│   ├── ui/
│   │   ├── Screens.ts          # Loading, live title, completion, recovering / error overlays, flash
│   │   ├── HUD.ts              # Mote pips, gravity glyph, sound, key hints, whisper line, prompt pill
│   │   └── TouchControls.ts    # Floating joystick, look zone, Jump / Flip / Interact buttons
│   └── utils/
│       ├── math.ts             # Clamp, interpolation, damping, angle helpers
│       ├── rng.ts              # Deterministic seeded random numbers
│       └── textures.ts         # Canvas-generated glow, shadow and sprite textures
└── vite.config.ts              # Relative base path, manual vendor chunks (three, rapier, gsap)
```

### How the gameplay works

- **States.** `loading` → `title` (live scene, drifting camera, world visible, simulation parked for the player) →
  `playing` (fixed 60 Hz simulation, interpolated visuals) → `ending` (short camera orbit around the door) →
  `complete` (completion card; *Keep wandering* returns to `playing`, *Begin again* clears the save and resets the
  world).
- **Fixed-step simulation.** The loop runs Rapier and the controller at 60 Hz and caps catch-up at four steps per
  frame. On a very slow frame the game slows down a little instead of skipping, so fast movement never tunnels
  through a collider.
- **Movement.** `Player` owns a Rapier kinematic capsule. Each step the controller's up vector follows the current
  gravity polarity, so ground detection, step-up and snap-to-ground work on undersides as well as tops. Jump and flip
  presses are latched in the frame loop until a physics step consumes them, so inputs are never lost.
- **Gravity flip.** Inverting applies a short kick toward the new ground. Inverted flight accelerates upward to
  16 m/s; above `maxAltitude` the flip ends automatically and the player falls normally. A 0.35 s cooldown stops
  accidental double flips.
- **Skywell.** Inside the column the controller damps horizontal velocity toward zero and drives vertical velocity
  toward the lift speed. At the top you leave the column with upward momentum and steer onto The Veil.
- **Rising Way.** The bell is a proximity prompt with an action. Ringing it plays the swing, ripples and rumble and
  starts the stone rise; each stone's Rapier collider is enabled when it reaches its top height. The state is saved
  at the moment the bell rings.
- **Motes, lanterns, echoes.** Each system checks the player's position each frame against small radii. The first
  hit changes state, emits an event, and `Game` saves it. Collection uses a horizontal radius of 1.25 m and a
  vertical radius of 0.95 m, so a mote can be taken while running past or while inverted.
- **Respawn.** Below `y = -24` the player returns to the last lit lantern (or the start), upright, with zero
  velocity, the camera snaps behind and the screen flashes. Progress is never touched.
- **Saving.** `SaveStore` reads and writes one JSON record, `oddsphere.save.v2`
  (`{ version, motes, lanterns, echoes, bridgeOpen, lastLantern, completed }`). It ignores old `v1` data, rejects
  non-JSON or wrongly typed fields, and swallows storage errors so the game still runs in private mode.
- **Performance and crashes.** There is no post-processing chain and no real-time shadow map. The renderer lowers
  its pixel ratio step by step (down to 0.7) when the frame rate drops below about 44 fps, and raises it again when
  there is headroom. If the WebGL context is lost, the game shows *"Reforming the sky…"* and reloads itself to the
  live title; saved progress is restored and *Click to continue* appears. Start-up failures show a readable message
  with a **Try again** button.

## Getting started

**Requirements:** Node.js `20.19+` or `22.12+` (Vite 7) and npm.

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
# → http://127.0.0.1:5173/

# 3. Type-check and build for production
npm run build

# 4. Preview the production build locally
npm run preview
# → http://127.0.0.1:4173/
```

Other scripts:

| Script | Purpose |
| --- | --- |
| `npm run typecheck` | Run `tsc --noEmit` only |
| `npm run build` | Type-check, then bundle to `dist/` |
| `npm run preview` | Serve the built `dist/` folder locally |

The build uses a relative base path (`base: './'`), so `dist/` can be hosted at a domain root or in any
sub-directory (such as `/odd-sphere/` on GitHub Pages).

## Quality tiers and URL parameters

ODDSPHERE picks a quality tier automatically and lets you override it with URL parameters:

| Parameter | Values | Effect |
| --- | --- | --- |
| `?quality=` | `high` (desktop default), `medium` (mobile default), `low` | `high`: anti-aliasing, pixel ratio up to 1.75 · `medium`: anti-aliasing, up to 1.35 · `low`: no anti-aliasing, up to 1. The pixel ratio still adapts to frame rate unless `dpr` is set. |
| `?dpr=` | `0.5` … `3` | Fixes the pixel ratio and turns adaptive scaling off (crisp on fast machines, or a fixed lower cost on slow ones). |
| `?touch=` | `1` or `0` | Forces touch controls on or off (useful on hybrid devices and for testing). |

Example: `http://127.0.0.1:5173/?quality=low&touch=1`

## Deployment

GitHub Pages deployment is automated with GitHub Actions:

- Workflow: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
- Triggers: every push to `main`, plus manual runs (`workflow_dispatch`)
- Steps: install with `npm ci` → `npm run build` (type-check + Vite build) → configure Pages → upload `dist/` →
  deploy with `actions/deploy-pages`

**Live site:** <https://shahid0219.github.io/odd-sphere/>

To deploy from a fork: in **Settings → Pages**, set **Source** to **GitHub Actions**, then push to `main`.

## Testing

The game was tested in a real Chromium browser driven by Playwright, using real keyboard, mouse and multi-touch input
events. The bots play through the actual controls; the debug hook (`window.__oddsphere`) is used only for snapshots,
aiming the camera and a few shortcuts noted below. Every number below comes from the runs listed under *Where it ran*.

**Desktop playthrough — 95 checks (1280 × 720).** One run from the title to completion, using the real controls:

- **Title and entry:** the live world and drifting camera are already there, the mark shows only the "Click to wake" /
  "Click to continue" line, a click enters and the camera hands over to the follow view. No console errors.
- **Movement feel:** walk speed, sprint speed (9.80 m/s), a held jump (≈ 2.85 m) and a tapped hop (1.99 m), key
  hints retiring as each key is used.
- **Complete route with real jumps and flips:** Threshold → mote 1 and echo → jump to Shard (lantern, mote 2, echo) →
  jump back → flip to The Watcher underside (mote 3) → flip back → the hidden crown (echo, then drop off safely) →
  jump to Ember (lantern, mote 4, echo) → ring the bell with `E` → hop across all four Rising Way stones → jump to the
  Garden (lantern, motes 5 and 6, echo) → ride the Skywell twice (up to The Veil and back) → Veil lantern, sleeping
  door prompt, echo, mote 8 → walk off The Veil and drop safely → walk under The Veil, flip, mote 7 → the eighth
  mote wakes the door → step through: ending orbit, completion card, saved as completed.
- **Checkpoints and persistence:** each lantern lighting and saving, *Keep wandering* resuming with the door open,
  *Begin again* clearing the save and world, a real page reload mid-run restoring motes and the "Click to continue"
  title, falling into the void and returning to the last lantern with motes kept, mute toggle, window resize.

**Mobile — 29 checks (390 × 844 touch context and 844 × 390 landscape, real multi-touch via the DevTools protocol):**

- Title shows "Tap to wake"; a tap wakes the game; the keyboard hints are replaced by the thumbstick and buttons; the
  contextual Interact button starts hidden.
- The thumbstick springs to the thumb (its centre lands under the touch point), walks the wanderer, the knob follows,
  and release stops the player.
- Drag turns and tilts the camera; stick and look work together with two thumbs.
- **Jump** button: a tap is a 1.98 m hop, a hold is a 2.73 m jump. **Flip** turns gravity and the sky returns the
  player safely to the ground.
- **Interact** appears by the bell ("Ring the bell", 58 × 58 px), ringing it opens the Rising Way, and the button
  hides again when nothing is in reach.
- Layout: canvas fills the screen, HUD and buttons stay inside the viewport in portrait and landscape, no overlap,
  no page scrolling, touch targets at least 44 px.

**Crash recovery, reloads and frame rate — 27 checks:**

- **Forced WebGL context loss** (after collecting a mote): the *"Reforming the sky…"* overlay appears, the page
  reloads itself in 1.7 s, the title offers *Click to continue*, progress is intact and the game plays on. No page
  errors.
- Three reload cycles, a reload during start-up, and a full run completed with the `collectAll` shortcut followed by
  *Begin again*: all clean.
- **Frame rate on the test machine (software WebGL, 1280 × 720):** about **30–35 fps average** on every tier (last
  run: low 30.4, medium 34.9, high 33.9), with about **239 draw calls** and **53,600 triangles** per frame and 2
  textures. In these
  conditions adaptive resolution settles at its floor of 0.70 (canvas buffer about 896 × 503). The earlier version of
  the game, with bloom and real-time shadows, measured about 29 fps in the same software renderer at high quality
  before adapting; the new renderer is lighter and scales its resolution, but these are software-rendered numbers,
  not a measurement on a GPU.

**Old and broken saves — 8 checks:** an old `v1` record with foreign fields, a non-JSON `v2` record, a `v2` record with
wrong types, and one with out-of-range ids. All four boot to the title with no errors, and the game plays from a
valid spawn.

**Where it ran:**

| Target | Desktop | Mobile | Crash / perf | Old saves |
| --- | --- | --- | --- | --- |
| Vite dev server | 95/95 | 29/29 | 27/27 | 8/8 |
| Production build served from `/odd-sphere/` (same sub-path as GitHub Pages) | 95/95 | 29/29 | 27/27 | 8/8 |
| Live GitHub Pages site (`a35d913`, same bundle as the local build) | 95/95 | 29/29 | — | — |

## Known limitations

- **No test on a real GPU or phone.** All runs used headless Chromium with SwiftShader (software WebGL). The adaptive
  pixel ratio responds to the slow frames as designed, but frame rate on real phones and graphics cards has not been
  measured.
- **Slow devices run in slow motion, not skipped frames.** The simulation caps catch-up at four 60 Hz steps per frame.
  Below about 15 fps the game slows down instead of skipping, which keeps movement reliable but is noticeable.
- **Audio was not listened to.** All sound is synthesised and the audio code runs without errors, but nothing could
  be heard in the test environment.
- **Saving is per browser.** Progress lives in `localStorage` for the current browser and origin. Clearing site data
  resets it.
- **No gamepad support.** Only keyboard/mouse and touch are supported.
- **Mouse look needs a click or a drag.** With pointer lock captured, the HUD buttons are not clickable; press `Esc`
  or use `M` for sound.
- **One hidden secret.** The echo on The Watcher's crown needs the sky-step described above. It is optional and not
  required to finish.
- **Menus.** The title screen now offers New Game, Continue, Settings, Controls and Credits; `Esc` pauses the game with
  Resume, Restart checkpoint, Settings, Controls and Main menu options.
- **Exploration.** Each island now hides a discovery relic behind traversal or gravity puzzles, ancient switches open
  hidden paths or raise platforms, and small sky creatures circle the islands. Discovery progress is saved.
- **Fixed world layout.** The islands are hand-placed; there is no procedural generation.
- **Rapier bundle size.** The physics engine adds about 830 kB (gzip). It loads before the title appears, behind the
  loading bar.
- **Single completion loop.** After finishing you can keep wandering or begin again; there is no second area.

## Credits

ODDSPHERE is an original game: design, world, characters, user interface, music and sound are all created in code for
this project. Built with [Three.js](https://threejs.org/), [Rapier](https://rapier.rs/), [GSAP](https://gsap.com/) and
[Vite](https://vite.dev/).
