# Engineering Decisions

## Why browser-based 3D

The game should be opened and played with one click. A browser build removes install friction and lets the live demo and the source share one artifact. GitHub Pages can host the whole game with no backend.

## Why TypeScript

The project has many small systems that must agree. Typed events, typed save data and typed config catch mistakes early. Strict mode is used.

## Why Three.js, Rapier and GSAP

- Three.js covers rendering, materials, shaders and scene graph.
- Rapier provides reliable collision and a character controller.
- GSAP handles UI and world transitions.
- Vite keeps the build fast.
- There is no UI framework, so the interface stays small.

## Collision reliability

The player uses Rapier's kinematic character controller with a small skin, autostep, snap-to-ground and slope limits. Island bodies are fixed cylinders. Platforms move their rigid body, not only their mesh, so mesh and collision agree. The camera raycasts and pulls in rather than clipping.

## Abilities as progression

Resonance Dash is not a menu unlock. The player finds the Threshold keepsake, wakes the mechanism, opens the sanctuary and touches the shrine. Only then can the sealed Resonance Span be crossed. This ties the ability to place and story.

## Save compatibility

The save key is `oddsphere.save.v3`. An older `oddsphere.save.v2` is migrated on first load. Missing fields fall back to empty lists. The removed `motes` field is ignored in old saves. `Begin again` clears both keys. This keeps old progress usable after updates.

## Desktop and mobile

Input is unified. Touch controls provide a floating joystick, look drag zone and buttons. Quality and DPR adapt to the device. FOV and sensitivity differ for touch. The interact prompt becomes a button on touch. The game works in portrait and landscape.