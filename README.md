# ODDSPHERE

**An atmospheric 3D exploration game set in a universe with unusual gravity.**

[![Play ODDSPHERE](https://img.shields.io/badge/▶_Play_ODDSPHERE-shahid0219.github.io-6ef3ff?style=for-the-badge)](https://shahid0219.github.io/odd-sphere/)

![ODDSPHERE — Threshold Isle](docs/screenshots/02-threshold-isle.png)

ODDSPHERE is an original browser-based exploration game. You wake on **Threshold Isle**, a fragment of rock adrift in
a violet sky, with eight energy fragments scattered across six floating islands. Recover them all, wake the ancient
portal on **The Veil**, and step through.

The twist: **gravity here is a choice**. Flip your personal gravity to fall upward, walk on the undersides of islands,
and ride past their roofs to reach places a jump can never reach.

---

## Contents

- [The journey](#the-journey)
- [Features](#features)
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

## The journey

The eight fragments follow a curated route. Each island is visited once, and the last fragment sits beside the
portal, so the game ends where you find it.

| Step | Fragment | Island | How you get there |
| --- | --- | --- | --- |
| 1 | 1 | Threshold Isle | A short walk from the spawn point. |
| 2 | 2 | Shard of the Deep | Jump west across a narrow gap (there is a beacon, a lore stone and a fragment). |
| 3 | 3 | The Watcher — underside | Stand on Threshold under the Watcher, flip gravity and land on its underside. |
| 4 | 4 | The Watcher — top | Stand by the Threshold beacon, face the Watcher, flip gravity and hold forward. The sky sets you down on its roof. |
| 5 | 5 | Ember Shelf | Jump east-north from Threshold. |
| 6 | 6 | Hanging Garden | Jump north from Ember. A lore stone waits near the arrival point and the fragment sits at the far edge. |
| 7 | 7 | The Veil — underside | Walk under The Veil on the Garden, flip gravity and land on its underside. |
| 8 | 8 | The Veil — top | Stand by the Garden beacon, face The Veil, flip gravity and hold forward. |
| — | — | The Veil — portal | The eighth fragment wakes the portal beside you. Step through the ring. |

- **Six islands:** Threshold Isle, Ember Shelf, Shard of the Deep, Hanging Garden, The Veil and The Watcher.
- **Six beacons:** one per island. Stand on solid ground near a dormant beacon to light it and save your respawn point.
  The route ends at the portal with no backtracking.
- **Eight fragments:** six on island tops and two on island undersides. Each recovered fragment lights one glyph on the
  portal ring.
- **Three lore stones:** listening to them reveals the world's story.

## Features

- **Generous movement and jumping**
  - Full jump height about 2.6 m; a short tap gives a lower hop (variable jump height).
  - Coyote time (0.14 s) so a jump still works just after leaving a ledge.
  - Jump buffering (0.14 s) so a jump pressed just before landing fires on touchdown.
  - Strong air control (52 m/s²) so you can steer onto a landing while airborne.
  - Quick, snappy falls and an instant sprint (`Shift`).
- **Running around is fun:** generous movement speed, quick acceleration and forgiving landings on every gap.
- **Gravity shifting that is easy to read**
  - Flip your personal gravity at any time to fall upward. Inverted, the camera rolls 180° and the HUD pill switches to
    **GRAVITY UP**.
  - Land on any island underside to walk on it upside down.
  - Rising inverted stops at the top of the sky: gravity restores, the camera rolls back, and you drop onto whatever is
    below. This "flip lift" is how you reach the roofs of The Watcher and The Veil.
- **Checkpoints and safe respawn**
  - A glowing beacon stands on every island. Standing near one lights it, plays a chime and sets your respawn point.
  - Falling into the void never kills progress: the sphere flashes and returns you to your last lit beacon, with the
    camera snapped cleanly to your new position.
- **Persistent progress in the browser**
  - Collected fragments, lit beacons, read lore stones and your latest checkpoint are stored in `localStorage`
    (`oddsphere.save.v1`).
  - Reload the page at any time: you resume at your latest checkpoint with your fragments and glyphs intact. If you had
    already woken the portal, it stays awake.
  - **Begin again** on the completion screen clears the save and resets the world.
- **Clear objectives**
  - A HUD compass shows the next fragment (or the portal) with its island, whether it is on the **top** or the
    **underside**, the distance in metres and an arrow that points to it relative to the camera. The arrow follows the
    camera roll when gravity is inverted.
  - A soft column of light in the world marks the same target so you can always see where to go next.
  - Contextual hints explain the first gravity flip, the Watcher roof, the Veil lift and the awakened portal.
- **One complete 3D world** — six island meshes with vertex-coloured rock, glowing rims, hanging spikes and underside
  markers; a layered sky dome with aurora ribbons, 1,500 stars, a ringed planet and distant isles; drifting motes,
  embers and pooled pickup bursts.
- **Playable wanderer** — a small hooded figure with a glowing face, chest core and hovering gravity rings, with
  procedural walking bob, lean, landing squash and a full body roll when gravity inverts.
- **Third-person camera** — mouse-look with pointer lock, touch drag look, collision pull-in and a smooth 180° roll
  during flips.
- **Ancient portal** — a stone dais, spinning ring, orbiting glyphs that light with progress, a dormant violet shimmer
  that becomes a cyan-and-gold vortex with a light beam when awakened, plus a proximity prompt that reports how many
  fragments remain.
- **Resonance crystals** — crystal clusters that pulse and chime softly as you pass.
- **Complete UI flow** — loading screen with progress, live 3D title screen with intro and instructions, in-game HUD
  (fragment tracker, objective compass, gravity indicator, prompts, toasts, lore card, help panel, sound toggle),
  cinematic completion screen with run stats, and a friendly error screen.
- **Desktop and mobile controls** — keyboard and mouse with pointer lock on desktop; virtual joystick, drag-to-look zone
  and Jump / Flip / Listen buttons on touch screens. Portrait and landscape layouts are supported.
- **Synthesised audio** — the ambient pad, wind, chimes, collect notes, gravity sweeps and portal swell are all
  generated live with the Web Audio API. No audio files and no network requests.
- **No external assets or services** — every mesh, texture, star, sound and particle is generated in code. The only
  runtime dependencies are bundled at build time; the game works fully offline once loaded.

## Controls

### Desktop

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / arrow keys | Move |
| Mouse (click the world to capture) | Look around |
| `Space` | Jump (hold for a full jump, tap for a short hop) |
| `Shift` | Sprint |
| `Q` or `F` | Flip gravity (`GRAVITY DOWN` ⇄ `GRAVITY UP`) |
| `E` | Listen to a lore stone / check the sleeping portal |
| `H` | Open or close the controls panel |
| `M` | Mute or unmute sound |
| `Esc` | Release the mouse (needed to click HUD buttons) |

### Touch

| Input | Action |
| --- | --- |
| Left joystick | Move |
| Drag on the right side of the screen | Look around |
| **Jump** button | Jump (hold for a full jump, tap for a short hop) |
| **Flip** button | Flip gravity |
| **Listen** button (appears near a stone) | Read the lore stone |

### How to read gravity

- **Gravity Down** (default): you fall toward island tops. Jump between islands.
- **Gravity Up** (after Flip): you fall upward and land on the underside of the island above you. Walk around
  upside down, collect what is hidden there, and Flip again to fall back down.
- **Reaching a high island's roof (the flip lift):** stand on open ground beside the island, face it, flip gravity and
  hold forward. You rise past the roof; at the top of the sky gravity restores and sets you down on top. On the
  Hanging Garden, stand at the beacon and face The Veil. On Threshold, stand at the beacon and face The Watcher.
- **Hints on screen:** the pill in the top-right shows the current gravity, a glowing ring under The Veil and The
  Watcher marks a hidden underside fragment, and the objective panel and light beam always point at the next goal.

## Screenshots

| Title screen | Threshold Isle with objective beam |
| --- | --- |
| ![Title screen](docs/screenshots/01-title.png) | ![Threshold Isle](docs/screenshots/02-threshold-isle.png) |

| Inverted gravity on The Watcher | The sleeping portal |
| --- | --- |
| ![Inverted gravity](docs/screenshots/03-inverted-gravity.png) | ![Dormant portal](docs/screenshots/04-portal-dormant.png) |

| The awakened portal | Completion |
| --- | --- |
| ![Awakened portal](docs/screenshots/05-portal-awakened.png) | ![Completion screen](docs/screenshots/06-completion.png) |

<p>
  <img src="docs/screenshots/07-mobile-title.png" width="230" alt="ODDSPHERE mobile title screen" />
  <img src="docs/screenshots/08-mobile-gameplay.png" width="230" alt="ODDSPHERE mobile gameplay" />
  <img src="docs/screenshots/09-mobile-inverted.png" width="230" alt="ODDSPHERE mobile inverted gravity" />
</p>

## Technology

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript** (strict) | Type-safe gameplay systems and UI contracts |
| Build tool | **Vite 7** | Fast dev server, small production bundles, simple static output |
| Rendering | **Three.js** (`r180`) | Scene graph, materials, shaders, instancing, post-processing |
| Post-processing | `EffectComposer`, `UnrealBloomPass`, `OutputPass` | Soft bloom on glowing crystals, flora, rims and the portal; ACES filmic tone mapping |
| Physics | **Rapier 3D** (`@dimforge/rapier3d-compat`) | Fixed island/stone/portal colliders and a kinematic character controller with autostep and ground snapping |
| Animation | **GSAP** | UI reveals, collectible pop, portal awakening, beacon flashes, screen fade |
| Audio | **Web Audio API** | Fully synthesised ambient soundscape and sound effects |
| Persistence | **`localStorage`** | Fragments, beacons, lore stones and latest checkpoint stored in the browser |
| Fonts and art | System fonts, procedural meshes and canvas-generated glow textures | Zero external requests, original visual identity |

The project uses no paid APIs, no analytics, no backend and no external services.

## Architecture

ODDSPHERE is split into small, focused modules. Gameplay communicates with the UI through a typed event bus, so
no single file controls the whole game.

```text
odd-sphere/
├── index.html                  # App shell and UI markup (loading, intro, HUD, touch, help, completion, error)
├── public/
│   └── favicon.svg
├── docs/screenshots/           # README screenshots
├── src/
│   ├── main.ts                 # Entry point: starts the game, exposes the debug API, shows fatal errors
│   ├── style.css               # Visual identity, responsive HUD, overlays, touch controls
│   ├── game/
│   │   ├── Game.ts             # Orchestrator: lifecycle, fixed-step loop, state machine, objective logic, events
│   │   ├── config.ts           # All tunables, world layout, fragments, checkpoints, portal and lore definitions
│   │   ├── SaveStore.ts        # localStorage save: fragments, checkpoints, lore, last checkpoint
│   │   └── EventBus.ts         # Typed publish/subscribe bus between gameplay and UI
│   ├── core/
│   │   ├── Renderer.ts         # WebGL renderer, quality detection, bloom pipeline, resize
│   │   ├── Input.ts            # Keyboard, pointer lock mouse, virtual touch input (including held buttons)
│   │   └── Audio.ts            # Web Audio ambient bed and synthesised sound effects
│   ├── physics/
│   │   └── Physics.ts          # Rapier world wrapper: fixed colliders, stepping, raycasts
│   ├── player/
│   │   ├── Player.ts           # Character controller: movement, coyote time, jump buffer, variable jump, gravity flip, respawn
│   │   ├── PlayerModel.ts      # Procedural wanderer mesh and animations
│   │   └── CameraRig.ts        # Follow camera, collision pull-in, roll, title and cinematic orbits
│   ├── world/
│   │   ├── Sky.ts              # Sky dome shader, stars, ringed planet, distant floating isles
│   │   ├── Islands.ts          # Procedural island meshes, vertex colours, rims, spikes, underside markers
│   │   ├── Props.ts            # Instanced flora, resonance crystals, drifting debris, lights
│   │   └── Particles.ts        # Drifting motes, embers and pooled collection bursts
│   ├── gameplay/
│   │   ├── Fragments.ts        # Collectible energy fragments, saved-state restore, route order
│   │   ├── Checkpoints.ts      # Beacon meshes, proximity activation, active state
│   │   ├── Wayfinder.ts        # Soft light beam that marks the current objective
│   │   ├── Portal.ts           # Ancient portal visuals, glyph progress, awakening and trigger
│   │   └── Interactables.ts    # Lore monoliths
│   ├── ui/
│   │   ├── Screens.ts          # Loading, intro, completion, help, error overlays and fade flash
│   │   ├── HUD.ts              # Fragment tracker, objective compass, gravity pill, prompt, toasts, lore card
│   │   └── TouchControls.ts    # Joystick, look zone and action buttons
│   └── utils/
│       ├── math.ts             # Clamp, interpolation, damping, angle helpers, time formatting
│       ├── rng.ts              # Deterministic seeded random numbers
│       └── textures.ts         # Canvas-generated glow texture and glow sprites
└── vite.config.ts              # Relative base path, manual vendor chunks (three, rapier, gsap)
```

### How the gameplay works

- **Movement:** `Player` owns a Rapier kinematic capsule and a character controller. Each 60 Hz step it moves the
  controller's **up vector** to match the current gravity polarity, so ground detection, autostep and snap-to-ground
  work on island undersides as well as tops.
- **Jump feel:** a jump is buffered for 0.14 s and also accepted during 0.14 s of coyote time after leaving a ledge.
  Releasing `Space` early (after a short minimum rise) increases gravity for a lower hop. Falling gravity is stronger
  than rising gravity so jumps feel snappy.
- **Gravity flip:** inverting applies a short kick toward the new ground, pulls up at 48 m/s² up to a 15 m/s rise, and
  has a 0.35 s cooldown. Moving away from the current ground disables snap-to-ground so the player is never glued to a
  surface. Above `y = 13` the flip ends automatically and the player drops back down under control.
- **Input latching:** one-shot jump and flip presses are latched in the game loop until a fixed physics step consumes
  them, so presses are never lost on frames with zero physics steps (for example at high frame rates).
- **Checkpoints:** `Checkpoints` watches the player position each frame. When a grounded, upright player enters the
  radius of a dormant beacon, the beacon activates, `Game` saves it and moves the respawn point. `Player.respawn()`
  restores normal gravity, zeroes velocity and returns to that point; `Game` snaps the camera and flashes the screen.
- **Saving:** `SaveStore` reads and writes one JSON record (`oddsphere.save.v1`). All storage errors (private mode,
  quota) are swallowed so the game still runs without persistence.
- **Objectives:** `Game` picks the next uncollected fragment in route order (or the portal once all eight are found),
  places the `Wayfinder` beam on it and emits an objective update about every 0.08 s with the distance and the bearing
  relative to the camera (including camera roll).
- **Islands:** each island is a Rapier cylinder collider; the portal dais, portal pillars and monoliths add cuboid
  colliders. Beacons and presentation props are not solid.

### Game states

`loading` → `intro` (live orbiting title camera, controls hidden) → `playing` (fixed 60 Hz simulation, interpolated
visuals) → `complete` (cinematic camera orbit around the portal, completion overlay). **Keep exploring** returns
to `playing`; **Begin again** clears the save and resets fragments, glyphs, portal, beacons, player and timer.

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

ODDSPHERE picks a quality tier automatically and lets you override it with a URL parameter:

| Parameter | Values | Effect |
| --- | --- | --- |
| `?quality=` | `high` (desktop default), `medium` (mobile default), `low` | `high`: bloom + soft shadows, pixel ratio up to 2 · `medium`: lighter bloom, no shadows, pixel ratio up to 1.5 · `low`: no bloom or shadows, pixel ratio 1 |
| `?touch=` | `1` or `0` | Force touch controls on or off (useful for testing on hybrid devices) |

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

The gameplay rework was tested in a real Chromium browser driven by Playwright, using real keyboard, mouse and touch
input events. The bots play the game through its actual controls; the debug hook (`window.__oddsphere`) is used only
for snapshots, aiming the camera and a few test shortcuts noted below.

**Desktop full playthrough — 105 checks (1280 × 720):** one continuous run from the title screen to the completion
screen, without teleporting:

- **Movement feel:** full jump height (2.6 m), shorter hop on a quick tap, pointer lock and real mouse look.
- **Complete route with real jumps and flips:** Threshold → Shard of the Deep → The Watcher underside → flip lift to
  The Watcher top → Ember Shelf → Hanging Garden → The Veil underside → flip lift to The Veil top → walk through the
  awakened portal. Twelve traversal moves (four gap jumps, two underside landings, two flip lifts, two flip-backs,
  one drop off The Watcher and the final walk through the ring) all completed in one uninterrupted attempt.
- **Fragments and objectives:** each pickup, HUD counter and pip, the objective label, distance and target updating at
  every step, and the portal glyph progress.
- **Checkpoints:** each beacon activating and saving, the void respawn returning the player to the last beacon with the
  camera reset, fragments kept, and the named toast.
- **Persistence:** a real page reload mid-run restores fragments, beacons, lore, the last checkpoint and resumes there.
  A reload after completion restores the awake portal and allows completing again. **Begin again** clears the save.
- **Lore stones, help panel (`H` / `Esc`), mute (`M`), Keep exploring, completion stats, console errors (none).**

**Mobile — 41 checks (390 × 844 touch context, plus 844 × 390 landscape):** raw multi-touch events through the
DevTools protocol:

- **Joystick** moves relative to the camera and stops on release; **look drag** turns and pitches the camera.
- **Jump button**: tap gives a short hop (2.15 m), hold gives a full jump (2.61 m).
- **Multi-touch gameplay:** joystick + Jump clears the Threshold → Ember gap; joystick + Jump returns from Ember;
  joystick walking collects fragments; the **Flip** button lands on The Watcher underside, collects the underside
  fragment and returns to Threshold; the **Listen** button opens the lore card and hides away from stones.
- **Layout:** HUD objective, fragment panel, gravity pill, joystick and buttons fit the viewport in portrait and
  landscape without overlap; touch controls remain usable after rotation.

**Where it ran:**

- Vite dev server: desktop **105/105**, mobile **41/41**.
- Production build (`npm run build`) served from a sub-path (`/odd-sphere/`): desktop **105/105**, mobile **41/41**, no
  console errors.
- Live GitHub Pages deployment: desktop full playthrough re-run against <https://shahid0219.github.io/odd-sphere/>.

## Known limitations

- **Software-rendered test machine.** Browser tests ran with SwiftShader (software WebGL), so frame rate was low in the
  test environment. The game uses adaptive quality tiers, instancing and a lightweight physics world; it has not been
  profiled on low-end mobile hardware or a wide range of GPUs.
- **Audio was not listened to.** All sound is synthesised and the audio engine runs without errors, but audio output
  could not be heard in the headless test environment.
- **Saving is per browser.** Progress lives in `localStorage` for the current browser and origin; there is no account
  or cross-device sync. Clearing site data resets progress.
- **No gamepad support.** Only keyboard/mouse and touch are supported.
- **Keyboard and mouse only via pointer lock.** While the mouse is captured, HUD buttons cannot be clicked; press
  `Esc` (or use `H` / `M`) to reach them.
- **Fixed world layout.** The islands are hand-placed for this release; there is no procedural generation.
- **Rapier bundle size.** The physics engine adds about 830 kB (gzip) to the bundle. It loads before the title
  screen appears, which is covered by the loading screen.
- **Single completion loop.** After completing the game you can keep exploring or begin again; there is no second area
  yet.

## Credits

ODDSPHERE is an original game: design, world, characters, user interface, music and sound are all created in code for
this project. Built with [Three.js](https://threejs.org/), [Rapier](https://rapier.rs/), [GSAP](https://gsap.com/) and
[Vite](https://vite.dev/).
