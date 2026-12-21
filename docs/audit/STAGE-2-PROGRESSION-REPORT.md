# Stage 2 Progression Report — Threshold

Date: December 20, 2026

Scope: repair and verification of the Stage 2 Threshold progression. Stage 3 was not started, other islands were not redesigned, existing audit screenshots were kept, no commit or push was made. All work is uncommitted on branch `threshold-final-polish-review`.

## 1. Original findings (pre-fix baseline)

The original verification run (fresh save, real keyboard and mouse input) found that the intended sequence could be completed only by a player who already knew the layout. The loop was not enforced by the world and several parts were missing or broken. The original screenshots are kept as `stage2_verify_*.png`.

| # | Original finding | Evidence |
| --- | --- | --- |
| B1 | Shrine was not gated. Walked from spawn to the shrine with no relic and no switch and unlocked Resonance Dash. | `stage2_verify_shrine_before.png`, `stage2_verify_shrine_unlocked.png` |
| B2 | Secret switch was not across a gap. It sat on flat walkable ground at about `(5.6, 5.4)`, and the gate was only "dash anywhere recently, then press E within 2.8 m". | `stage2_verify_secret_switch_area.png` |
| B3 | "Secret chamber" was open ground behind a standalone slab door. It could be entered by walking around the door before it opened. | `stage2_verify_secret_chamber.png`, `stage2_verify_secret_chamber_angle.png` |
| B4 | Chamber had no reward: no object, interaction, text or persistent discovery beyond the door id. | `stage2_verify_secret_chamber.png` |
| B5 | "A hidden path opens" was replaced immediately by "Activate hidden mechanism", so the player was not told a path opened. | Fresh walkthrough notice log |
| B6 | Invisible cuboid collider near the secret switch with no mesh blocked and slid the player. | Walk-through slide test |
| B7 | Dash with no movement input always moved toward world +Z, not the camera facing. | Dash at yaw -0.008 moved +2.09 m in Z |
| B8 | Dash use and cooldown were not shown: no R hint, no cooldown display, no "not ready" feedback. | HUD check |
| B9 | Raised Threshold platform was visual only after reload: mesh raised, collider missing, player fell through to y = 0.92. | Seeded v3 reload test |
| B10 | Follow camera was blocked by Threshold architecture near the shrine, obelisk, pillars, stone frame and secret door. | `stage2_verify_chamber_camera_occluded.png`, `stage2_verify_secret_door_occluded_side.png`, `stage2_verify_secret_door_occluded_alt.png` |
| B11 | Mobile 390x844: Interact overlapped the joystick by 32x56 px and the long label was squeezed into a tiny circle. | `stage2_verify_mobile_buttons.png` |
| B12 | Dash lacked a dedicated animation/state, trail and distinct sound; it reused the crystal chime. | Before/after captures |
| B13 | Notices could stack or overwrite each other with no priority. | Notice timing check |

## 2. Corrections made

All Threshold geometry and collider positions are driven by one shared module, `src/world/thresholdLayout.ts`, so visible meshes and collision bodies agree. No invisible walls or invisible ledges were added.

### Progression gating (B1)
- The shrine is now inside an enclosed sanctuary: room `x[-6.6,-2.4]`, `z[1.8,5.4]`, center `(-4.5, 3.6)`, wall and roof thickness 0.3. Its only doorway is the east wall at `x = -2.55`, `z = 3.6` with door `door:threshold` (1.8 x 2.4 x 0.34).
- The sealed door blocks entry before activation. The Threshold mechanism (`switch:threshold`) opens the door, raises the platform and saves the switch. Before the relic is held, activating it is refused with "The mechanism is dormant".
- The logical prerequisite check in `unlockShrine` also requires both `relic:threshold` and `switch:threshold`, so even an already-open legacy save cannot unlock Dash early.

### Resonance Span, tower and secret switch (B2, B6)
- Added a covered corridor along +X at `z = 4.2` (interior z half-width 1.05, walls 0.28, headroom 2.08) from `x = 5.8` to a near edge at `x = 7.8`.
- Moved the tower to `x[10.8,14.7]`, `z[1.9,6.5]`, height 3.1 with only a west doorway. The gap between the corridor edge and tower is 3.0 m, which cannot be crossed by walking, jumping, gliding or holding Space at the edge.
- The secret switch `switch:threshold:secret` is at `(12.7, 0.1, 4.2)` inside the tower, radius 1.4.
- A two-box gravity seal (`corridor` and `tower`) disables gravity flip and jump/glide inside the span. The slow-fall glide while holding Space is also gated by `allowJump`, closing the earlier float-across bypass.
- Removed the old invisible ledge collider near the secret switch. The side areas of the island are no longer sealed, so only the span itself is special.

### Secret vault and reward (B3, B4, B5)
- The vault is now an enclosed room `x[1.4,6.0]`, `z[-10.0,-5.4]`, center `(3.7, -7.7)`, wall and roof thickness 0.3. Its only doorway is on the front wall at `z = -5.55` with door `door:threshold:secret` (1.8 x 2.4 x 0.34). The door collider blocks entry until the secret switch opens it; there is no walk-around.
- Reward: **The Quiet Star** (`secret:threshold:quiet-star`). The room holds a pedestal, an octahedron star, three rings, a halo, a light, a vertical beam and an inscribed stele. Walking within 1.45 m horizontally triggers discovery.
- Discovery: saves the reward id into the existing `secrets` array (no save version bump), emits `secret:discovered`, shows the priority notice "The Quiet Star wakes", shows the whisper "Threshold kept one light back from the sky. It waited for someone who could return.", plays a discovery sound, releases particles and pulses the sky. The completion summary appends "· The Quiet Star found" when the reward is held.
- A light was added to each interior so the vault, shrine, corridor and tower remain legible under the new roofs.

### Resonance Dash (B7, B8, B12)
- Dash direction is now camera-relative: normalized camera-relative movement input, or camera forward when there is no input. The old world +Z fallback is removed.
- Dash speed 18 for 0.25 s (about 4.5 m during the burst), cooldown 2.6 s. Vertical speed is zeroed at the start and gravity is suppressed only during the burst. Airborne and inverted states are preserved.
- The guide shows "Press R to dash across the gap" in the span and the notice "The Resonance Span holds gravity still" when gravity flip is refused.
- Dedicated dash state in `PlayerModel` (lean/pose), restrained trail and energy effect, dedicated dash sound in `AudioEngine`, and a cooldown meter: desktop `#dash-meter` (hidden on touch) and a fill sweep `.cooling` / `--dash-cd` on the mobile Dash button.

### Platform save restoration (B9)
- `Exploration.movePlatform()` now moves the parent fixed body through `item.collider.parent()?.setTranslation({x,y,z}, true)` together with the mesh position. After activation and after reload the visual slab and collider agree.

### Camera (B10)
- `CameraRig` lowers the target to chest height when a ceiling is detected, caps indoor distance to 2.15 m, clamps camera Y to `ceilingY - 0.36`, adds a gentle over-the-shoulder offset of 0.42 indoors and uses a collision distance of `hit.toi - 0.3`. This keeps the view clear around the obelisk, pillars, stone frame, ruined walls and vault entrance.

### Notice priority queue (B5, B13)
- `HUD.showNotice(text, duration, priority)` keeps one active notice and one pending slot, never stacks, enforces at least 2800 ms for priority >= 2, replaces a lower-priority notice with a higher one, and queues a lower-priority notice until the active one fades out.
- `Game` priorities: threshold mechanism 2; dormant 1; "A hidden path opens" 3; "The Quiet Star wakes" 3; shrine locked 1; gravity sealed 0. The dormant check now runs before the threshold wake text.

### Mobile controls (B11)
- Interact is a wide pill spanning the top grid row; Flip, Jump and Dash sit on the bottom row. Breakpoints at <= 380 px shrink the grid and joystick.
- Labels are shortened on the pill: "Activate mechanism", "Touch shrine", "Listen", "Ring bell" (full label kept as aria-label and title).
- Dash cooldown is shown on the Dash button itself. Desktop controls were not changed.

## 3. Corrected screenshots

New captures are in `docs/audit/` with the `stage2_fixed_` prefix. The old `stage2_verify_*.png` files are unchanged for before/after comparison.

| Corrected capture | Shows |
| --- | --- |
| `stage2_fixed_fresh_shrine_locked.png` | Fresh save: closed sanctuary and door in front of the shrine. |
| `stage2_fixed_shrine_open.png` | Sanctuary open after the relic and mechanism; shrine accessible. |
| `stage2_fixed_platform_raised.png` | Platform raised after mechanism activation (fresh run). |
| `stage2_fixed_platform_restored_reload.png` | Player standing on the restored platform after reload at y = 1.28. |
| `stage2_fixed_span_sealed_edge.png` | Covered corridor at the gap with the tower across the 3.0 m span. |
| `stage2_fixed_dash_trail.png` | Dash burst with trail during the fresh run. |
| `stage2_fixed_tower_landed_switch.png` | Player landed in the tower at the secret switch. |
| `stage2_fixed_secret_switch_open_notice.png` | Secret switch activated with "A hidden path opens" visible. |
| `stage2_fixed_vault_closed.png` | Vault exterior with the door closed before the secret switch. |
| `stage2_fixed_vault_open_camera.png` | Open vault entrance with reward glow, camera unobstructed. |
| `stage2_fixed_quiet_star_discovered.png` | Discovery notice, whisper and star at the moment of discovery (fresh run). |
| `stage2_fixed_quiet_star_awake.png` | The Quiet Star, rings, beam, pedestal and stele inside the vault. |
| `stage2_fixed_mobile_390x844_controls.png` | 390x844 controls with Interact pill above, no overlap. |
| `stage2_fixed_mobile_390x844_cooldown.png` | 390x844 Dash button in cooldown sweep. |
| `stage2_fixed_mobile_360x640_shrine.png` | 360x640 "Touch shrine" pill. |
| `stage2_fixed_mobile_320x568_controls.png` | 320x568 smaller viewport, no overlap. |
| `stage2_fixed_desktop_controls.png` | Desktop 1280x800 controls and dash meter unchanged. |

Note on capture method: the `main_*` screenshots and all mobile/desktop captures come from real-input runs. The high-quality `final_*` captures used for `stage2_fixed_shrine_open`, `stage2_fixed_vault_open_camera` and `stage2_fixed_quiet_star_awake` were staged visual captures using the debug teleport/setView helper; they are visual evidence only and were not used for any mechanics result.

## 4. Fresh-save natural run (A–N)

Method: a genuinely fresh local profile, New Game, real keyboard/mouse input only for the main progression run (`main_fresh`). No debug teleport, debug interaction, console helper or save editing was used for progression. `window.__oddsphere.snapshot()` and the existing save were read only for observation. Mechanics were measured at low quality on headless software WebGL. The run exited 0 with no page errors.

| ID | Check | Result |
| --- | --- | --- |
| A | Shrine locked before prerequisites | Pass. Fresh save has empty arrays; walked to the closed shrine sanctuary at `(-1.93, 3.41)`, no prompt; pressing E changed nothing; abilities stayed `[]`. |
| A2 | Mechanism before relic | Pass. At the Threshold mechanism before the relic, E showed "The mechanism is dormant"; switches, secrets and platforms stayed empty. |
| B | Relic + mechanism unlock shrine | Pass. Collected `relic:threshold`; mechanism then activated: saved `switch:threshold`, `door:threshold`, `platform:threshold`; notice "The Threshold mechanism wakes. The shrine opens." displayed about 3.0 s. Walked through the open door to the shrine at `(-3.51, 3.59)`, prompt "Touch the resonance shrine". E unlocked `ability:unlocked`, notice "Resonance Dash unlocked — press R", save `abilities: ["dash"]`, dash meter at 100%, secrets still only `door:threshold`. |
| C | Dash required for the gap | Pass. At the corridor edge guide read "Press R to dash across the gap"; Space did not raise the player (jump sealed); Q showed "The Resonance Span holds gravity still" and stayed upright. Separate edge test: running or sprint+mashing Space fell and respawned; Space alone at the edge kept y = 0.960 and max x = 7.35, never crossed. Dash from `x ≈ 7.25` with camera forward landed in the tower at `x ≈ 14.02`, grounded. |
| D | Secret switch unreachable around the gap | Pass. Tower has only the west doorway; no route around the gap. Return dash from the tower at `x = 12.70` facing west landed at `x = 7.35`, settled `x = 6.24`, grounded. |
| E | Secret door blocks entry before activation | Pass. Before the secret switch, pushing into the closed vault stopped at `z = -5.01` in front of the door, secretFound false, secrets only `door:threshold`, no prompt. |
| F | Reward discoverable | Pass. Entering the open vault triggered proximity discovery at `z ≈ -7.6`: notice "The Quiet Star wakes", whisper "Threshold kept one light back from the sky. It waited for someone who could return.", secretFound true, save added `secret:threshold:quiet-star`. After settling the notice hid and the guide returned to "Q to invert gravity". |
| G | Reward persists after reload | Pass. Final reload restored secretFound true, `abilities: ["dash"]` and the reward id in secrets. Revisiting the vault kept secretFound true and did not re-trigger notice or whisper. |
| H | Platform collision persists after reload | Pass. Ground before activation y ≈ 0.92; after activation y ≈ 1.28; after reload y ≈ 1.28; after final reload y ≈ 1.27. |
| I | Camera-relative Dash | Pass. With camera forward (east) the dash moved +X; with camera facing west the dash moved -X; the old world +Z fallback is removed and the fallback is camera forward. Airborne dash: jumped to y ≈ 1.54, dashed along -Z by 2.70 m, remained airborne (grounded false). Inverted dash: dashed along -Z by 2.70 m while inverted true, grounded false. |
| J | No invisible ledge | Pass. The old invisible cuboid was removed; geometry and colliders come from `thresholdLayout.ts`; walking across the former ledge location no longer slides. |
| K | Camera not severely obstructed near secret entrance | Pass in the reviewed captures and fresh run: the vault approach and open entrance are visible with the indoor camera adjustment (`stage2_fixed_vault_open_camera.png`). |
| L | Notices display correctly | Pass. Mechanism notice: "The Threshold mechanism wakes. The shrine opens." visible from about 108 ms to 3411 ms with no stacking. Secret-switch notice "A hidden path opens" visible from about 137 ms to 3742 ms and not immediately overwritten. Reward notice "The Quiet Star wakes" visible and readable in the fresh run. The lower-priority platform notice is replaced by the higher-priority mechanism notice because the events fire platform:raised then switch:activated; this is intentional priority replacement. |
| M | Legacy v3 without abilities | Pass. See migration table below. |
| N | Mobile no overlap | Pass. See mobile table below. |

## 5. Additional gameplay and bypass checks

- Full edge-climb check: running into the gap falls and respawns at START; sprint + repeated Space falls (`landedTower: null`); standing at the edge and pressing Space repeatedly never rises (max Y = 0.960) and never passes x = 7.35.
- Slow-fall glide in the span: disabled when `allowJump` is false; the jump mash at the gap no longer floats across.
- Dash collision: the dash respects solid colliders and does not pass through the closed secret door or the sealed sanctuary door.
- Airborne and inverted dashes preserved their state as listed in row I.

## 6. Mobile results

Measured with seeded saves (layout tests only; seeding used to reach states quickly) and real touch taps, software WebGL, no page errors.

| Viewport | Controls overlap | Out of bounds | Horizontal scroll | Interact label | Dash | Desktop |
| --- | --- | --- | --- | --- | --- | --- |
| 390x844 | None (joystick/Interact overlap area 0) | None | 390 = 390 | "Activate mechanism" fits (x168 w208); shrine "Touch shrine" (x168 w208), overlapArea 0 | Tap starts cooldown: `.cooling`, `--dash-cd ≈ 0.91`, snapshot cooldown matches; after ~3.8 s `.ready`, `--dash-cd = 0` | — |
| 360x640 | None (area 0) | None | 360 = 360 | "Activate mechanism" (x174 w176); "Touch shrine" (x174 w176), overlapArea 0 | Same cooldown behavior | — |
| 320x568 | None (area 0) | None | 320 = 320 | "Activate mechanism" (x134 w176) | Same cooldown behavior | — |
| 1280x800 | Touch layer hidden | — | — | — | Dash meter visible (display flex, fill 100%, dashReady true) | Unchanged |

## 7. Save and migration results

| Case | Result |
| --- | --- |
| Fresh save | New Game: all progression arrays empty, no errors. |
| Before unlock (fresh run) | After relic and mechanism: `relics: [relic:threshold]`, `switches: [switch:threshold]`, `secrets: [door:threshold]`, `platforms: [platform:threshold]`, `abilities: []`. Reload restored all arrays; platform y ≈ 1.28; shrine still had its prompt and Dash was not granted. |
| After unlock (fresh run) | Reload restored `abilities: ["dash"]`, platform y ≈ 1.28, and no unexpected secrets. |
| After secret discovery (fresh run) | Reload restored both switches, both doors, the reward `secret:threshold:quiet-star`, `abilities: ["dash"]`, `secretFound: true`, platform y ≈ 1.27. Vault remains open and the reward remains found with no duplicate notice. |
| Legacy v3 shape with no new fields | Loaded with defaults: all progression arrays empty, platform lowered at y ≈ 0.92. After a move, the save migrated to version 3 with the new arrays present, keeping `motes`, `lanterns` and old fields. |
| Legacy v3, open door, no abilities | Restored relic, switch, open door and raised platform (y ≈ 1.275). Shrine prompt shown; E unlocked Dash with the correct notice; `secretFound: false`, secrets only `door:threshold`. |
| Shrine guard fixtures | With relic only, and with mechanism only plus open door: E refused both times, abilities stayed `[]`, notice "The shrine sleeps. Wake the Threshold mechanism first.", no reward. |
| v2 migration | Title hint "Click to continue". Loaded without errors, preserved motes `[0,1,2]`, lanterns `["threshold","ember"]`, echoes `["threshold"]`, `bridgeOpen: true`, `lastLantern: "threshold"`. Wrote v3 defaults with new arrays on first save action; the v2 key was left untouched. No page errors. |

## 8. Checks run

- `npm run typecheck`: passed (exit 0).
- `npm run build`: passed (exit 0), run after the final code change.
- `main_fresh`: full fresh-save real-input progression run, exit 0, no page errors (re-run after the final gravity and notice-order changes).
- `edgeclimb`: exit 0, no page errors.
- `bypass` (airborne/inverted dash and jump-mash diagnostics): exit 0, no page errors.
- `returndiag`: return dash from the tower landed at x ≈ 6.34, grounded.
- `mobile` and `mobile_shrine`: exit 0, no page errors.
- `legacy`: exit 0, no page errors.
- `noticecheck`: exit 0, no page errors.
- Note: the test harness lives outside the repository in a temporary folder and is not a project dependency. No project dependency or config was changed for testing.

## 9. Remaining limitations and tests not performed

- Blind first-time discoverability was not tested with a new player. The natural run followed coordinates from the source, so signposting quality is inferred from the prompts, guide text, notices and whisper, not from observing a first-time player.
- Full-game completion through the portal and ending was not exercised end-to-end. The completion summary now accepts and appends "· The Quiet Star found" when `secretsFound > 0`, but that ending was not reached in this session's runs.
- A pending lower-priority notice that becomes visible after a higher-priority notice finishes was not exercised through a live gameplay event. The queue logic is implemented and priority replacement was observed; the queued-display path was only reviewed in code.
- Real-GPU frame rate, input latency and feel were not measured; all gameplay timings come from headless software WebGL.
- Audio was not checked by ear. Dash and discovery sound paths were checked in code only.
- A full touch-only playthrough using joystick, drag-to-look, Dash and Interact together was not performed. Mobile verification covered layout geometry, real taps on buttons and cooldown state.
- High-quality screenshots run at low software-WebGL frame rate; the three staged captures noted in section 3 are visual-only.
- The other five islands were not re-verified. The platform movement fix is in shared code (`movePlatform`), but only Threshold's platform was tested.
- Existing v3 saves that already contain `abilities: ["dash"]` from before this fix are not revoked; only the unlock path is guarded.

## 10. Final polish re-verification (December 21, 2026)

A focused character pass followed by a full re-check found and corrected one more progression defect.

### Character pass
- `src/player/PlayerModel.ts` was rebuilt: a sand-coloured hood with a pointed peak and a dark face with two glowing eyes, a linen shoulder mantle, an indigo road coat with a flared hem, a brass belt and hem trim, an ember scarf with two trailing ribbon tails, a hip satchel, articulated arms with gloves, articulated legs with boots, an amber chest core in a brass bezel, and one thin gravity ring with two orbiting shards. All parts are primitives with materials; no external assets were added.
- Animation states: idle breathing with weight shift, hood look-around, eye blinks, scarf sway and ring spin; walk and run cycles with thigh/shin knee bend, counter-swinging arms, body bob, forward lean and streaming scarf; turn lean and head lead; airborne tuck, inverted pose, landing squash with a planted-boot compensation and knee crouch; dash lean with swept-back arms and legs, body stretch, scarf streaming and the existing trail pool.
- The character was inspected in a browser against the dev server across idle, walk, run, turn, jump, landing, dash (front and side), airborne and inverted poses. The first pass exposed a squat silhouette, a doughnut-shaped collar, arms buried in the coat and no visible hood or face; the rebuilt model fixes these. A redundant `turnRate` computation and an unused import were removed.

### Defect found during re-verification: duplicate Threshold door
- The Threshold sanctuary door (`door:threshold`) was spawned twice: once from `buildDoorDefs` in the `Exploration` constructor and again from `buildThreshold`. The door map only kept the second copy, so activating the mechanism in the live session opened the second copy while the first copy stayed closed and kept blocking the doorway. After a page reload both copies were opened during construction, which hid the problem in reload-based checks.
- Correction: `buildDoorDefs` no longer creates the Threshold door (the other islands keep their original indices and positions). The shrine door now opens immediately when the mechanism wakes, without a reload.

### Fresh-save real-input re-run (after both changes)
- Method: cleared local storage, loaded the dev server at low quality in headless Chrome (software WebGL), entered with a real click and played with real keyboard and mouse drag input only. No debug teleport, debug interaction, console helper or save editing was used. `snapshot()` and the DOM prompt, guide, notice and whisper text were read for observation only.
- Result: 14 of 14 checks passed, exit 0, no page errors.

| Check | Result |
| --- | --- |
| Fresh save arrays empty | Pass. |
| Shrine locked before prerequisites | Pass. Pressing E at the closed door changed nothing; pushing into the door stopped at x = -2.01, abilities stayed empty. |
| Mechanism dormant before relic | Pass. Prompt "Activate Threshold mechanism"; notice "The mechanism is dormant"; no switch, secret or platform saved. |
| Relic collected | Pass. `relic:threshold` saved. |
| Mechanism wakes | Pass. Notice "The Threshold mechanism wakes. The shrine opens."; switch, door and platform saved and raised. |
| Shrine unlocks Dash without reload | Pass. Walked through the opened door to x = -3.05; prompt "Touch the resonance shrine"; E unlocked `dash`; notice "Resonance Dash unlocked — press R". |
| Vault door blocks entry before activation | Pass. Pushing into the closed vault stopped at z = -5.01; `secretFound` false. |
| Gap edge sealed | Pass. Space did not change y (0.96), Q was refused and showed "The Resonance Span holds gravity still". |
| Span guide | Pass. After the look and jump hints were learned, the guide at the edge read "Press R to dash across the gap". |
| Forward dash across the gap | Pass. Landed in the tower at x = 13.22, grounded, inside the resonance seal. |
| Secret switch | Pass. Prompt "Activate hidden mechanism"; notice "A hidden path opens"; secret switch and door saved. |
| Return dash | Pass. From x = 12.04 the dash landed in the span corridor at x = 5.91, grounded. A separate position sweep (start x = 11.0 to 13.0) landed safely on the corridor floor every time. |
| Reward discovery | Pass. Entering the open vault showed "The Quiet Star wakes" and the whisper; `secret:threshold:quiet-star` saved. |
| Persistence after reload | Pass. Reload restored `secretFound: true`, `abilities: ["dash"]` and all three secrets. |
| Platform collision after reload | Pass. Stood on the restored platform at y = 1.28, grounded. |

Note: the section 4 run predates the duplicate-door correction. The hidden first door copy was present in the working tree and could leave the live door shut until a reload; the re-run above is the current result for the live door opening.

### Final checks
- `npm run typecheck`: passed (exit 0) after the character rework and the door fix.
- `npm run build`: passed (exit 0) after both changes.
- Browser visual inspection of the character used the dev server in headless Chrome; staged character screenshots were inspection-only and are not stored in the repository; the existing audit screenshots in section 3 are unchanged.
- Limitation: the character animation was inspected from still frames and short live sessions, not from video capture, and only on one desktop viewport. Touch controls were not re-tested in this pass because no input or layout code changed.
