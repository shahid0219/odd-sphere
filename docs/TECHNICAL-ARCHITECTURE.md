# Technical Architecture

## Overview

ODDSPHERE is a single-page Vite application. `src/main.ts` boots a `Game` instance. `Game` owns the render loop and wires independent systems through an `EventBus`. There is no UI framework. All UI is DOM elements styled by `src/style.css`.

## Module layout

```
src/
  main.ts
  style.css
  game/       Game, config, EventBus, SaveStore
  story/      Story, voices, keepsakes, inscriptions, endings
  world/      Sky, Islands, Landmarks, Props, Fauna, Particles, Tallow, thresholdLayout
  gameplay/   Exploration, Inscriptions, Echoes, Checkpoints, RisingWay, Skywell, Portal
  player/     Player, PlayerModel, CameraRig
  physics/    Physics (Rapier wrapper)
  core/       Renderer, Input, Audio
  ui/         HUD, Screens, TouchControls
  utils/      math, rng, textures
```

## Rendering

- `Renderer` owns a `THREE.WebGLRenderer` with ACES filmic tone mapping and sRGB output.
- Quality tier is detected from URL or device profile. High enables PCFSoft shadows and bloom. Medium enables bloom. Low is direct.
- `EffectComposer` adds a restrained `UnrealBloomPass` on high and medium tiers.
- Pixel ratio is adaptive with a floor of 0.70. `?dpr=` disables adaptation.
- WebGL context loss shows a short message and reloads the page.
- `Sky` builds a sky dome shader, stars, a ringed planet, distant mountains and isles, plus a directional sun with shadows on high tier.
- `Props` uses instanced meshes for tufts, trees, mushrooms and debris.
- `Skywell` uses one `Points` object for all rising streaks.

## Physics

- `Physics` wraps a Rapier world with zero gravity.
- Islands are fixed cylinders.
- Threshold structures are fixed cuboids.
- The player is a kinematic capsule driven by Rapier's character controller.
- The controller uses autostep, snap-to-ground, a 52 degree climb limit and a 35 degree slide limit.
- The world steps at 1/60 second.

## Player controller

- Capsule radius 0.35, half height 0.55, total height 1.8.
- Movement speeds 7.6 and 9.8 (sprint).
- Jump speed 13.5. Gravity 32, fall gravity 40, jump-cut gravity 72, inverted gravity 46.
- Coyote time 0.14 s and jump buffer 0.14 s.
- Double jump in the air with 0.82 boost.
- Glide caps descent at 4.2 while holding jump.
- Resonance Dash: speed 18, duration 0.25 s, cooldown 2.6 s, gravity frozen.
- Flip cooldown 0.35 s, kick 4.2, safety revert above 17 units.
- Void threshold -24 returns to the last lantern.

## Gravity system

`Player.setInverted` flips the `inverted` flag, sets a cooldown, kicks velocity, resets timers and emits `gravity:changed`. The character controller's up vector follows `upSign`, so ground detection and snapping work on undersides. All vertical logic uses `upSign`.

## Camera

- Third-person follow with yaw and pitch.
- Distance 6.4, height 1.45, FOV 60 (72 in portrait), sprint adds 5.
- Look-ahead along travel direction.
- Ceiling detection lowers the target to chest height indoors.
- Shoulder offset indoors.
- Occlusion raycast pulls the camera in and never through walls.
- 180-degree roll when gravity inverts.
- Trauma shake scales with trauma squared.
- Title orbit and ending orbit modes.

## Animation

`PlayerModel` is built from primitives and animated in code. It handles walk cycle, run blend, air poses, dash pose, landing squash, scarf ribbons, eye blinks, core pulse, gravity ring and dash trail sprites. No external model files are used.

## Event communication

`EventBus` is a minimal typed event bus. Gameplay systems emit events such as `echo:read`, `lantern:lit`, `bridge:rising`, `ability:unlocked` and `portal:entered`. UI systems listen and react. This keeps gameplay and presentation decoupled.

## Save and load

- `SaveStore` wraps `localStorage`.
- Key is `oddsphere.save.v3`.
- An older `oddsphere.save.v2` is migrated on first load.
- Fields: lanterns, echoes, bridgeOpen, lastLantern, completed, tutorials, visitedIslands, relics, secrets, switches, platforms, abilities.
- Missing or invalid data falls back to empty.
- Private mode or quota errors are ignored and the game keeps running.
- `clear()` removes both v3 and v2 keys.

## UI state

- `Screens` owns loading, title, pause, settings, controls, credits, completion and error layers.
- `HUD` owns voice, prompt, guide, notice, dash meter, gravity glyph and sound.
- `TouchControls` owns mobile input and prompt button visibility.
- GSAP drives transitions and overlays.

## Audio

- Web Audio API only. No audio files and no network requests.
- `AudioEngine` builds an ambient pad with detuned partials and a wind noise bed.
- Portal proximity and updraft modulate filters.
- Synthesised SFX for footsteps, jump, land, flip, dash, bell, lore, discovery, portal, completion, respawn and checkpoint.
- Audio starts after the first user gesture.
- Volume and mute are supported.

## Performance

- No post-processing on low tier.
- Shadows only on high tier.
- Adaptive DPR.
- Instanced geometry for repeated props.
- Single draw call for Skywell streaks.
- Blob shadow texture instead of shadow maps on low and medium tiers.
- Fixed timestep with a cap of four steps.
- Context recovery path.