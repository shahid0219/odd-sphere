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
