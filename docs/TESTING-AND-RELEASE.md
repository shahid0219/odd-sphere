# Testing and Release

## Verification performed

| Check | Status | Notes |
| --- | --- | --- |
| `npm run typecheck` | Passed | `tsc --noEmit` for app and node configs |
| `npm run build` | Passed | Type-check plus Vite production build |
| Gameplay progression | Verified | Six echoes, bell, bridge, Skywell, portal, Quiet Star |
| Desktop viewport | Tested in browser | Chrome at 1280x720 |
| Mobile viewport | Layout tested | Portrait screenshots at 780x1688 |
| Save/load | Verified | v3 save, v2 migration, clear and reload |
| GitHub Actions deployment | Passed | Workflow on push to main |
| Public deployment | Verified | https://shahid0219.github.io/odd-sphere/ |

## Automated checks

- TypeScript checks.
- Production build.
- There is no test suite in the repository.

## Manual checks

- Gameplay progression through all six islands.
- Desktop keyboard and mouse controls.
- Mobile control layout in portrait and landscape.
- Save, reload and `Begin again`.
- Settings, controls, credits and completion screens.

## Real-device limits

- Mobile layout was checked in a browser viewport, not on a physical phone.
- Audio was not listened to on real speakers.
- Performance was not measured on real GPU or phone hardware.
- The audit reports software WebGL at about 30-35 fps.

## Release process

- Push to `main` triggers `.github/workflows/deploy.yml`.
- The workflow installs dependencies, runs `npm run build`, uploads `dist` and deploys to GitHub Pages.
- The live demo is https://shahid0219.github.io/odd-sphere/.