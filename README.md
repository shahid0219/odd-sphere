# ODDSPHERE

**An atmospheric 3D exploration game set in a universe with unusual gravity.**

[![Play ODDSPHERE](https://img.shields.io/badge/▶_Play_ODDSPHERE-shahid0219.github.io-6ef3ff?style=for-the-badge)](https://shahid0219.github.io/odd-sphere/)

![ODDSPHERE — Threshold Isle](docs/screenshots/02-threshold-isle.png)

ODDSPHERE is an original browser-based exploration experience. You wake on **Threshold Isle**, a fragment of rock
adrift in a violet sky, with eight energy fragments scattered across six floating islands. Recover them all, wake
the ancient portal on **The Veil**, and step through.

The twist: **gravity here is a choice**. Flip your personal gravity to fall upward, walk on the undersides of
islands, and rise past their tops to reach places a jump can never reach.

---

## Contents

- [The experience](#the-experience)
- [Features](#features)
- [Controls](#controls)
- [Screenshots](#screenshots)
- [Technology](#technology)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Quality tiers and URL parameters](#quality-tiers-and-url-parameters)
- [Deployment](#deployment)
- [Testing](#testing)
- [Known limitations](#known-limitations)
- [Credits](#credits)

---

## The experience

1. **Threshold Isle** — your landing point. A lore stone, a glowing crystal cluster and the first fragment wait
   here. **The Watcher** hangs above the island; its underside glows amber, marking a hidden fragment.
2. **Ember Shelf** — a short jump east across a narrow gap, with a warm, rust-coloured top and a fragment in the
   open.
3. **Hanging Garden** — a wider island further north with a second lore stone and a fragment at its far edge.
4. **The Veil** — the high island above the Garden. Its underside hides a fragment, its top holds the portal, the
   eighth fragment and the final approach.
5. **Shard of the Deep** — a violet island west of Threshold Isle with the third lore stone and a fragment.
6. **The Watcher** — a small island overlapping Threshold Isle's north-west edge, with fragments on both its top
   and its underside.

Each recovered fragment lights one of eight glyphs around the portal ring. When the eighth glyph lights, the
portal awakens. Walk through the ring to complete the first journey.

## Features

- **One complete 3D environment** — six hand-placed floating islands, a layered sky dome with drifting aurora
  ribbons, 1,500 stars, a ringed planet, distant floating isles, fog, floating rock debris and drifting light
  motes.
- **Playable character** — a small hooded wanderer with a glowing face, chest core and hovering gravity rings,
  with procedural walking bob, lean, landing squash and a full body roll when gravity inverts.
- **Smooth third-person camera** — mouse-look with pointer lock, camera collision pull-in, and a dramatic 180°
  camera roll when gravity flips.
- **Jumping, gravity and collision** — a kinematic capsule character controller with autostep, ground snapping,
  edge falls and a safe-ground respawn if you fall into the void.
- **Energy fragments** — eight collectible crystals (four on island tops, two on tops reachable only by gravity
  flipping, two on island undersides). Collecting one triggers a particle burst, a rising musical note and a HUD
  pip.
- **The gravity mechanic** — invert your personal gravity at any time to fall upward. Land on island undersides,
  or rise beside a high island and flip back above its top to drop onto it. Inverted flight auto-reverts above the
  play space, so you cannot drift away forever.
- **Ancient portal** — a stone dais, spinning ring, orbiting glyphs that light with progress, a dormant violet
  shimmer that becomes a cyan-and-gold vortex with a light beam when awakened, plus a proximity prompt that
  reports how many fragments remain.
- **Lore monoliths** — three glowing stones that speak when you listen, revealing the world's story.
- **Resonance crystals** — crystal clusters that pulse and chime softly as you pass.
- **Complete UI flow** — loading screen with progress, live 3D title screen, intro and instructions, in-game HUD
  (fragment tracker, gravity indicator, prompts, toasts, lore card, help panel, sound toggle), cinematic completion
  screen with run stats, and a friendly error screen.
- **Completion state** — the camera orbits the awakened portal while a completion overlay reports time, fragments
  and gravity shifts. Choose **Keep exploring** or **Begin again**.
- **Desktop and mobile controls** — keyboard and mouse with pointer lock on desktop; virtual joystick, drag-to-look
  zone and Jump / Flip / Listen buttons on touch screens. Portrait and landscape layouts are supported.
- **Synthesised audio** — the ambient pad, wind, chimes, collect notes, gravity sweeps and portal swell are all
  generated live with the Web Audio API. No audio files and no network requests.
- **No external assets or services** — every mesh, texture, star, sound and particle is generated in code. The
  only runtime dependencies are bundled at build time; the game works fully offline once loaded.

## Controls

### Desktop

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / arrow keys | Move |
| Mouse (click the world to capture) | Look around |
| `Space` | Jump |
| `Shift` | Sprint |
| `Q` or `F` | Invert gravity (`GRAVITY UP` ⇄ `GRAVITY DOWN`) |
| `E` | Listen to a lore stone / check the sleeping portal |
| `H` | Open or close the controls panel |
| `M` | Mute or unmute sound |
| `Esc` | Release the mouse (needed to click HUD buttons) |

### Touch

| Input | Action |
| --- | --- |
| Left joystick | Move |
| Drag on the right side of the screen | Look around |
| **Jump** button | Jump |
| **Flip** button | Invert gravity |
| **Listen** button (appears near a stone) | Read the lore stone |

### How to read gravity

- **Gravity Down** (default): you fall toward island tops. Jump between islands.
- **Gravity Up** (after Flip): you fall upward and land on the underside of the island above you. Walk around
  upside down, collect what is hidden there, and Flip again to fall back down.
- **Reaching high islands**: Flip while standing *beside* a high island (not underneath it), rise past its top,
  move over it, then Flip back to drop onto it.
- **Hints on screen**: the pill in the top-right shows the current gravity direction, and glowing rings under The
  Veil and The Watcher mark hidden fragments.

## Screenshots

| Title screen | Inverted gravity |
| --- | --- |
| ![Title screen](docs/screenshots/01-title.png) | ![Inverted gravity](docs/screenshots/03-inverted-gravity.png) |

| The sleeping portal | The awakened portal |
| --- | --- |
| ![Dormant portal](docs/screenshots/04-portal-dormant.png) | ![Awakened portal](docs/screenshots/05-portal-awakened.png) |

| Completion | Mobile |
| --- | --- |
| ![Completion screen](docs/screenshots/06-completion.png) | ![Mobile gameplay](docs/screenshots/08-mobile-gameplay.png) |

<p>
  <img src="docs/screenshots/07-mobile-title.png" width="250" alt="ODDSPHERE mobile title screen" />
  <img src="docs/screenshots/09-mobile-inverted.png" width="250" alt="ODDSPHERE mobile inverted gravity" />
</p>

## Technology

| Layer | Choice | Why |
| --- | --- | --- |
| Language | **TypeScript** (strict) | Type-safe gameplay systems and UI contracts |
| Build tool | **Vite 7** | Fast dev server, small production bundles, simple static output |
| Rendering | **Three.js** (`r180`) | Scene graph, materials, shaders, instancing, post-processing |
| Post-processing | `EffectComposer`, `UnrealBloomPass`, `OutputPass` | Soft bloom on glowing crystals, flora, rims and the portal; ACES filmic tone mapping |
| Physics | **Rapier 3D** (`@dimforge/rapier3d-compat`) | Fixed island/stone/portal colliders and a kinematic character controller with autostep and ground snapping |
| Animation | **GSAP** | UI reveals, collectible pop, portal awakening, rune flashes, screen fade |
| Audio | **Web Audio API** | Fully synthesised ambient soundscape and sound effects |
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
│   │   ├── Game.ts             # Orchestrator: lifecycle, fixed-step loop, state machine, event wiring
│   │   ├── config.ts           # All tunables, world layout, fragments, portal and lore definitions
│   │   └── EventBus.ts         # Typed publish/subscribe bus between gameplay and UI
│   ├── core/
│   │   ├── Renderer.ts         # WebGL renderer, quality detection, bloom pipeline, resize
│   │   ├── Input.ts            # Keyboard, pointer lock mouse, virtual touch input
│   │   └── Audio.ts            # Web Audio ambient bed and synthesised sound effects
│   ├── physics/
│   │   └── Physics.ts          # Rapier world wrapper: fixed colliders, stepping, raycasts
│   ├── player/
│   │   ├── Player.ts           # Character controller, movement, jump, gravity polarity, respawn
│   │   ├── PlayerModel.ts      # Procedural wanderer mesh and animations
│   │   └── CameraRig.ts        # Follow camera, collision pull-in, roll, title and cinematic orbits
│   ├── world/
│   │   ├── Sky.ts              # Sky dome shader, stars, ringed planet, distant floating isles
│   │   ├── Islands.ts          # Procedural island meshes, vertex colours, rims, spikes, underside markers
│   │   ├── Props.ts            # Instanced flora, resonance crystals, drifting debris, lights
│   │   └── Particles.ts        # Drifting motes, embers and pooled collection bursts
│   ├── gameplay/
│   │   ├── Fragments.ts        # Collectible energy fragments
│   │   ├── Portal.ts           # Ancient portal visuals, glyph progress, awakening and trigger
│   │   └── Interactables.ts    # Lore monoliths
│   ├── ui/
│   │   ├── Screens.ts          # Loading, intro, completion, help, error overlays and fade flash
│   │   ├── HUD.ts              # Fragment tracker, gravity pill, prompt, toasts, lore card
│   │   └── TouchControls.ts    # Joystick, look zone and action buttons
│   └── utils/
│       ├── math.ts             # Clamp, interpolation, damping, angle helpers, time formatting
│       ├── rng.ts              # Deterministic seeded random numbers
│       └── textures.ts         # Canvas-generated glow texture and glow sprites
└── vite.config.ts              # Relative base path, manual vendor chunks (three, rapier, gsap)
```

### How the gravity mechanic works

- `Player` owns a Rapier kinematic capsule and a character controller. Each fixed step it sets the controller's
  **up vector** to match the current gravity polarity, so ground detection, autostep and snap-to-ground work on
  island undersides as well as tops.
- Inverting applies a short kick toward the new ground direction, lowers gravity (15 m/s² upward, terminal rise
  9.6 m/s) and starts a 0.4 s cooldown.
- Moving away from the current ground (jumping or rising after a flip) temporarily disables snap-to-ground so the
  player is not glued to the surface.
- Inverted flight auto-reverts above `y = 25` unless the player is standing on an underside. Falling below
  `y = -26` returns the player to the last stable ground with a short fade.
- Islands are Rapier cylinder colliders; the portal dais, portal pillars and monoliths add cuboid colliders.
- The camera follows the smoothed flip value: its height offset crosses to the other side of the player and the
  view rolls 180° around the view axis.

### Game states

`loading` → `intro` (live orbiting title camera, controls hidden) → `playing` (fixed 60 Hz simulation, interpolated
visuals) → `complete` (cinematic camera orbit around the portal, completion overlay). **Keep exploring** returns
to `playing`; **Begin again** resets fragments, glyphs, portal, player and timer.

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

The first playable milestone was tested in a real Chromium browser driven by Playwright, against both the Vite
development server and the production build served from the `/odd-sphere/` sub-path.

- **Desktop (37 checks):** load to intro, start via the Enter button, landing on the island, pointer-lock mouse
  look, `W` `A` `S` `D` movement, sprint speed, jump and landing, collision with a monolith, falling off an island
  and respawning, gravity inversion, landing on and collecting from an underside, flipping back to the ground,
  automatic reversion at maximum altitude, collecting a top-side fragment, lore prompt and lore card, reaching
  The Veil's top with the gravity flip, dormant and awake portal prompts, portal completion while walking through
  the ring, completion stats, **Keep exploring**, **Begin again**, help panel (button and `H` / `Esc`), and the
  sound toggle.
- **Mobile (16 checks, 390 × 844 touch context and 844 × 390 landscape):** touch-mode detection, intro layout,
  joystick movement and stop, drag-to-look, Jump button, Flip button (invert, land on underside, flip back),
  Listen button and lore card, HUD fit, and control placement in portrait and landscape.
- **Production build:** the same 37 desktop checks pass against `dist/` served under `/odd-sphere/`, with no
  console errors.
- **Rendering:** screenshots were reviewed for the title screen, gameplay, inverted gravity, dormant and awakened
  portal, completion screen, and mobile layouts.

These tests were run locally during development. The game's debug hook (`window.__oddsphere`) exposes snapshots
and test helpers used by the harness.

## Known limitations

- **Software-rendered test machine.** Browser tests ran with SwiftShader (software WebGL), so frame rate was low in
  the test environment. The game uses adaptive quality tiers, instancing and a lightweight physics world, but it
  has not been profiled on low-end mobile hardware or a wide range of GPUs.
- **Audio was not listened to.** All sound is synthesised and the audio engine runs without errors, but audio
  output could not be heard in the headless test environment.
- **Keyboard and mouse only via pointer lock.** While the mouse is captured, HUD buttons cannot be clicked; press
  `Esc` (or use `H` / `M`) to reach them.
- **No gamepad support.** Only keyboard/mouse and touch are supported.
- **Fixed world layout.** The islands are hand-placed for this first release; there is no procedural generation,
  save system, or persistent progress between sessions.
- **Rapier bundle size.** The physics engine adds about 830 kB (gzip) to the bundle. It loads before the title
  screen appears, which is covered by the loading screen.
- **Single completion loop.** After completing the game you can keep exploring or begin again; there is no second
  area yet.

## Credits

ODDSPHERE is an original game: design, world, characters, user interface, music and sound are all created in
code for this project. Built with [Three.js](https://threejs.org/), [Rapier](https://rapier.rs/),
[GSAP](https://gsap.com/) and [Vite](https://vite.dev/).
