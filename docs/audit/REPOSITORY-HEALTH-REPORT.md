# ODDSPHERE Repository Health Report

Date: December 19, 2026

Scope: Full inspection and safe cleanup of the `shahid0219/odd-sphere` repository on branch `main`. No redesign, no new gameplay features, no commit or push.

## 1. Root directory and project structure

The real repository root is `odd-sphere/`. The workspace that contains it is one level above and is not part of this repository.

Top-level structure (excluding `node_modules`, `.git`, and build output):

- `.github/workflows/deploy.yml` - GitHub Pages deployment.
- `docs/audit/` - audit reports and screenshots (untracked, preserved).
- `docs/screenshots/` - README screenshots.
- `index.html` - app shell.
- `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`.
- `public/favicon.svg`.
- `src/` - game source (core, game, gameplay, physics, player, ui, utils, world).
- `README.md`.

There are no empty folders. There is no test directory and no test script.

## 2. Explanation of the original file-reading problem

The consolidated audit file exists and is readable. Its correct project-relative path is:

`docs/audit/ODDSPHERE-COMPLETE-AUDIT.md`

Earlier attempts used a path that started with `odd-sphere/`. That prefix is correct only from the workspace root. It is not correct from the project root, which is `odd-sphere/`. A tool that expects a project-relative path rejected `odd-sphere/docs/audit/...` with "Invalid project-relative path". The file itself was never missing. Its contents were verified by reading it with the project-relative path. All five sections are present and readable.

## 3. Complete inventory of removed files and folders

- `src/gameplay/Fragments.ts` (deleted)
- `dist/` (deleted, gitignored build output)

No other files or folders were removed.

## 4. Why each removed item was considered unused

- `src/gameplay/Fragments.ts`: defined `FragmentSystem` (the old mote/fragment pickup system). It was not imported anywhere in `src/`. The current game uses echoes, relics, switches, doors and platforms instead. `debugCollectAll` in `Game.ts` is an intentional no-op for compatibility. Removing this file removed dead code only.
- `dist/`: generated build output, already ignored by `.gitignore`. It is recreated by `npm run build`. Removing it cleaned the workspace without affecting source or deployment.

Related dead code removed from source (not separate files):

- `MoteDef`, `MOTES`, `COLLECT` from `src/game/config.ts` (only used by the removed `Fragments.ts`).
- The `...MOTES.map(...)` entry from `EXCLUSIONS` in `src/game/config.ts`.
- `islandName` from `src/game/config.ts` (no callers).
- `mote:collected` event from `src/game/EventBus.ts` (only emitted by removed `Fragments.ts`).
- `formatTime` from `src/utils/math.ts` (no callers).
- `hashString` from `src/utils/rng.ts` (no callers).

## 5. Files and folders intentionally preserved

- All working gameplay systems: `Echoes`, `Checkpoints`, `Exploration`, `RisingWay`, `Skywell`, `Portal`, `Player`, `Physics`, `CameraRig`, `PlayerModel`, `Fauna`.
- Core systems: `Renderer`, `Input`, `Audio`, `Game`, `SaveStore`, `EventBus`, `config`.
- UI: `Screens`, `HUD`, `TouchControls`.
- World: `Sky`, `Islands`, `Props`, `Particles`.
- Utilities: `math`, `rng`, `textures`.
- All assets under `docs/screenshots/` and `docs/audit/` (including all audit reports and screenshots).
- `docs/audit/ODDSPHERE-COMPLETE-AUDIT.md` and the new `REPOSITORY-HEALTH-REPORT.md`.
- Configuration and deployment files: `package.json`, `tsconfig.json`, `vite.config.ts`, `.github/workflows/deploy.yml`, `.gitignore`.
- `node_modules` (dependencies, not part of cleanup).
- Save data keys and migration code (`oddsphere.save.v3`, v2 fallback) in `SaveStore.ts`.

## 6. Missing features and broken functionality

Confirmed defects (from code and audit):

- `debugCollectAll` is a no-op. It is exposed on `window.__oddsphere` but does nothing.
- Relics are collected by proximity alone. There is no challenge to reach most of them.
- Switches open doors and sometimes raise platforms, but the result does not create new routes.
- Echoes are collected by walking into them. There is no interaction prompt.
- The Watcher crown secret needs an unexplained inverted-gravity step. It is easy to miss.
- The Rising Way bridge stays open after one use. There is no way to close or reopen it.
- The Skywell works both ways, so vertical traversal is forgiving.
- The portal wakes only after all six echoes. There is no intermediate milestone.
- Creature behaviour is the same on every island.
- There is no map, compass or objective list.
- `restoreRun()` in `Game.ts` does not restore relics, switches, platforms or secrets into the world. It restores echoes, lanterns and bridge only. Discovery state is loaded by each system from `SaveStore` directly, but the world state for doors and platforms is restored in `Exploration` constructor from save. This is partially consistent but should be verified.
- `Game.snapshot()` returns `motes: []`, `motesCount: 0`, `motesTotal: 0` because motes are no longer used. This is stale debug output, not a gameplay defect.

Subjective visual improvements (not defects):

- Empty island centres, primitive repeated geometry, no shadows or local lighting, uniform art across islands, decorative fauna. These are art-direction items, not broken code.

## 7. Gameplay and visual weaknesses

From the audit reports:

- Character: articulated limbs and walk cycle exist; idle pose is static; no facial expression changes.
- Movement and controls: responsive; coyote time and jump buffering active; gravity flip subtle on screen.
- Islands: flat discs with sparse centres; landmarks placed by formula, not by hand.
- Exploration: relics, switches, doors and platforms run but do not change progression.
- Puzzles: single-button switches; no multi-step or spatial puzzles.
- Creatures: decorative only; no interaction or role.
- Visual effects and lighting: no real-time shadows; global directional lights; portal shader is the strongest visual.
- UI: menus, HUD, pause, settings, controls, credits and completion screen all present and working.
- Sound: synthesised; volume and mute work; not listened to on real speakers.
- Progression and rewards: only required goal is six echoes; discoveries are cosmetic.
- Save/load: v3 save with migration from v2; verified during audit.
- Mobile controls: present (joystick, look zone, buttons); not tested with real touch during this cleanup.
- Performance: software WebGL about 30-35 fps; adaptive pixel ratio floor 0.70; no real GPU or phone measurement.

## 8. Build and test results

- TypeScript check (`npm run typecheck`): passed, no errors. Run before and after cleanup.
- Production build (`npm run build`): passed before and after cleanup. Output: about 142 kB (gzip 41.6 kB) for the main chunk, plus three, rapier and gsap chunks.
- Automated tests: none configured in the repository (no test script, no test files). The README describes external Playwright runs, but those are not in the repo and were not run here.
- Import/reference checks: no broken imports; all relative imports resolve; TypeScript strict mode passes.
- Asset-loading checks: only external asset reference is `public/favicon.svg` (served as `./favicon.svg`); audio is synthesised; no missing asset files.
- Browser smoke tests: not rerun during this cleanup. The audit reports confirm they passed earlier.

## 9. Remaining risks and unverified areas

- No real GPU or phone performance measurement exists.
- Audio was not listened to on real speakers.
- Mobile touch gameplay was not retested during this cleanup.
- `restoreRun()` and discovery state restoration should be reviewed for full consistency (relics, switches, platforms, secrets).
- `Game.snapshot()` still reports zero motes because motes were removed from progression; this is stale debug output.
- The `docs/audit/` folder is untracked. It is preserved locally but is not yet committed.
- Git line-ending warnings (CRLF) appeared during edits. This is a Windows environment issue and does not affect functionality.

## 10. Recommended next development priorities

1. Art direction and asset upgrade (replace primitives, add shadows and local lights).
2. Environmental design and level dressing (hand-place landmarks, fill empty centres).
3. Gameplay objectives and progression (make relics and switches affect progression).
4. Puzzle depth (multi-step and gravity-based puzzles).
5. Environmental storytelling (expand echo lines, add lore objects).
6. Discovery and rewards (unlockables, cosmetic rewards).
7. Fauna and life (interaction, roles, ecosystems).
8. Performance and platform support (real GPU and phone tests).
9. Testing and polish (full playthrough, mobile touch, audio review).
10. Release and documentation (update README, capture screenshots, ship).

---

Original audit documents remain intact and unchanged. No source files other than those listed were modified. No commit or push was made.
