# ODDSPHERE

**A quiet odyssey in six islands. Six islands kept apart. One light kept back.**

ODDSPHERE is an original browser-based 3D exploration game. You are the bell-ringer's apprentice, the only
person who learned to fall upward. One night the sky came loose and the walled town of Threshold broke into six
islands. You come back to gather the six voices the islands kept and carry them to the door on the Veil.

The world is the interface. There is no intro wall and no objective list. You open the page on a painted loading
screen, arrive at a live title, and click or tap once to step in. Stones, keepsakes and small lines from the
lantern-wisp Tallow tell you what the vale is and what happened to it.

**The twist:** gravity is a choice. Flip it to fall upward, walk on the undersides of islands, and let the sky set
you down on their roofs.

---

## The journey

| Place | Identity | What is there | How you reach it |
| --- | --- | --- | --- |
| **Threshold** (start) | the last wall | Lantern, a keepsake, a stone, the gate echo. The mechanism, the resonance shrine and the hidden vault sit here. | You wake here. |
| **Shard of the Deep** (west) | the town that fell | A broken bell tower, a snapped causeway, a ruined gate. Lantern, keepsake, stone, echo. | One running jump west across the gap. |
| **The Watcher** (above Threshold) | the lamp that kept watch | A crown with a watch-lamp and chains; under the island, a great eye that opens when you come close. Keepsake and echo on the underside. | Stand under it on Threshold, flip gravity and land on its underside. |
| **Ember Shelf** (east) | the forge and the bell | The broken forge with a lit stack, an anvil and coals, the **Resonance Bell**. Lantern, keepsake, stone, echo. | One running jump east from Threshold. |
| **Rising Way** | the stones that remember | Four stepping stones between Ember and the Garden. | Ring the bell on Ember. |
| **Hanging Garden** (north) | the roots that held | The Great Tree with lantern fruit, a still pond, the **Skywell** updraft. Lantern, keepsake, stone, echo. | Cross the Rising Way with a few hops and a last jump onto the Garden. |
| **The Veil** (above the Garden) | the door home | Two tall listening-spires, a broken colonnade and the sleeping door. Lantern, keepsake, echo. | Step into the Skywell updraft and steer onto the Veil. |
| **The Door** (on The Veil) | the way home | The awakened door. | All six echoes wake it. Step through the ring. |

Checkpoints: one lantern per island. Standing near a dormant lantern lights it and makes it your respawn point. If
you fall into the void, a quick dark flash brings you back to your last lantern with all progress kept.

### On Threshold

- **The mechanism** wakes only after you find Threshold's keepsake. It opens the sanctuary door and raises a stone
  from the courtyard floor.
- **The resonance shrine** inside the sanctuary gives you **Resonance Dash**. The dash is the only way across the
  Resonance Span, and the span holds gravity still.
- **The hidden way** is a small mechanism in the old tower. It opens the vault in the north wall, where the Quiet
  Star waits.
- **Five worn stones** (`arch`, `waystone`, `lower`, `forge`, `orchard`) can be read once each. They teach the roads
  and the old rules, and they are kept in the save file.

### Keepsakes and secrets

- Six **echoes** (one voice per island) and six **keepsakes** (one small human object per island).
- Five **inscriptions**.
- The **Quiet Star**: the one light Threshold kept back from the sky.
- One hidden echo on the crown of The Watcher, and the world's undersides, which you can only walk with gravity
  flipped.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk / run | `W A S D`, `Shift` to run | Drag the left side; push the stick further to run |
| Look | Mouse (click to lock the pointer) | Drag the sky |
| Jump | `Space` | Jump |
| Let the ground fall away | `Q` or `F` | Flip |
| Listen, read, touch, ring, wake | `E` | Interact |
| Resonance Dash | `R` (after the shrine wakes) | Dash |
| Pause | `Esc` | Pause glyph in the top-right corner |
| Sound on / off | `M` | Speaker glyph in the top-right corner |

Touch screens also show the Interact button only when something is in reach. The game works on desktop browsers
and on phones in portrait or landscape.

## Presentation

- **Loading:** a painted vale (landscape and portrait versions), a quiet wordmark, a chapter line that follows the
  six loading steps, a percentage and a hairline progress rule, then a slow dissolve into the live world.
- **Title:** the live world behind a typographic menu. `Continue` returns to your last lantern; `Begin again`
  clears saved progress. Settings, controls and credits live here.
- **Pause:** the menu on one side, the voices carried on the other: echoes with their speaker, stones read and
  keepsakes found.
- **HUD:** a hairline Resonance rule once the dash wakes, a gravity glyph, a sound glyph, one contextual prompt
  without a box, one quiet guide line that disappears once you learn the move, a small-caps notice at the top, and
  spoken lines with a speaker label in Cormorant Garamond italic.
- **Design language:** bone ink on deep night, hairline rules, amber and tide accents, no pill buttons, no glass
  cards, light film grain. Cormorant Garamond for titles and voices, Karla in small caps for labels.

## Quality tiers and URL parameters

- `?quality=high|medium|low` forces a quality tier. Without it the game picks one from the device.
- `?dpr=0.5..2` clamps the pixel ratio.
- `?touch=1|0` forces or hides the touch controls.
- `R` or `F` flips gravity. On the title screen any click, tap or key enters the game.

Mid-range devices use the `medium` tier; the `low` tier turns off shadows and lowers the render scale. The scene
keeps about ten point lights, one shadowed sun and instanced grass, trees and debris.

## Technology

- **Three.js** for rendering, **Rapier** for physics, **GSAP** for transitions, **Vite** and **TypeScript** for the
  build. No UI framework and no other runtime dependencies.
- Fonts: **Cormorant Garamond** and **Karla**, both under the SIL Open Font License (licence files sit next to the
  `.woff2` files in `public/fonts/`).
- Loading art: two painted images in `public/art/`.

## Project layout

```
odd-sphere/
  index.html               markup for loading, title, menus, HUD, touch controls, ending
  src/
    main.ts                boot and loading progress
    style.css              the whole interface
    game/
      Game.ts              loop, state changes, events, journal
      config.ts            islands, echoes, lanterns, bridge, skywell, portal, tuning
      EventBus.ts          typed events between systems
      SaveStore.ts         localStorage save (version 3), v2 migration
    story/Story.ts         all written text: voices, keepsakes, inscriptions, Tallow, endings, credits
    world/                 Sky, Islands, Landmarks, Props, Fauna, Particles, Tallow, thresholdLayout
    gameplay/              Exploration, Inscriptions, Echoes, Checkpoints, RisingWay, Skywell, Portal
    player/                Player, PlayerModel, CameraRig
    physics/Physics.ts     Rapier wrapper
    core/                  Renderer, Input, Audio
    ui/                    HUD, Screens, TouchControls
  public/                  art, fonts and favicon
```

## Save data

Progress is stored in `localStorage` under `oddsphere.save.v3`: echoes, lanterns, relics, switches, secrets,
platforms, abilities, visited islands, tutorials and completion. An older `oddsphere.save.v2` is migrated on first
load. `Begin again` and `Wake on Threshold again` clear the save. Inscriptions are stored in `secrets` as
`inscription:<id>`.

## Getting started

```bash
cd odd-sphere
npm install
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
```

## Debug surface

`window.__oddsphere` exposes `snapshot()`, `teleport(x, y, z)`, `look(dx, dy)`, `setView(yaw, pitch)`, `flip()`,
`interact()`, `collectAll()`, `respawn()`, `stats()`, `enter()`, `continue()` and `restart()` for the test harness.

## Known limits

- The save and progress meter keep the old field names `motes` in the snapshot for compatibility; echoes are the
  only progress currency now.
- Audio starts after the first click or tap, as browsers require.
- If the WebGL context is lost, the page shows a short message and reloads itself.
