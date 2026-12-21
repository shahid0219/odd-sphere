# Development Challenges

## Gravity inversion and collision handling

- Problem: normal gravity code assumes up is +Y. Inverted play needs ground detection on undersides.
- Solution: the character controller's up vector follows `upSign`. Gravity, jumps, caps and respawn all use the same sign. A kick and cooldown smooth the flip.
- Lesson: one shared sign variable keeps polarity consistent across systems.

## Camera occlusion

- Problem: walls and low ceilings can hide the player.
- Solution: raycast from the target along the camera direction and pull the camera in. Indoors, lower the target to chest height and clamp below the ceiling.
- Lesson: camera safety is part of level readability.

## Dash direction and movement

- Problem: a dash must cross a real gap, not just nudge the player.
- Solution: dash holds a fixed horizontal speed for 0.25 s, freezes gravity and altitude, and uses camera or movement direction.
- Lesson: traversal abilities need clear rules, not just speed.

## Mechanism and ability progression

- Problem: the shrine must not unlock before the world is ready.
- Solution: the shrine checks the saved relic and switch. The mechanism checks the Threshold keepsake. Events keep the UI and world in sync.
- Lesson: gate abilities behind world state, not menus.

## Platform collider synchronisation

- Problem: a moving visual platform with a stale collider breaks trust.
- Solution: `movePlatform` updates the rigid body translation, and the collider enables near the end of the rise.
- Lesson: visual and physics state must move together.

## Mobile interaction layout

- Problem: small screens cannot show every prompt.
- Solution: the Interact button appears only for interactable prompts and is labelled with a short verb.
- Lesson: mobile needs its own affordances.

## Persistent world state

- Problem: restore must not desync doors, platforms and secrets.
- Solution: each system reads its own state from `SaveStore` in its constructor. Echoes, lanterns and bridge are restored in `Game.restoreRun`.
- Lesson: split restore responsibility by system.

## Visual performance and rendering constraints

- Problem: a rich scene must run on phones and integrated GPUs.
- Solution: quality tiers, adaptive DPR, bloom only where affordable, instancing, no real-time shadows on low and medium tiers, and a WebGL context recovery path.
- Lesson: performance is a design constraint from the start.