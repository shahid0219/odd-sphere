# ODDSPHERE Visual Quality Assessment

Date: December 19, 2026  
Scope: Live game at http://127.0.0.1:5178/. No source files changed.

## Overall impression

The game has a consistent low-poly, flat-shaded look with a violet twilight sky. It runs without real-time shadows. The world is readable and the islands have distinct colours. Most assets are procedural primitives. The style is coherent but simple.

## Island by island

### Threshold (start)

- Colour: green top, brown rim.
- Set piece: stone gateway (two pillars + lintel).
- Landmarks: two to three pillars with glowing caps, a low ring.
- Feel: open and flat. The centre is mostly grass and mushrooms.
- Weakness: large empty centre. Gateway is the only strong landmark.

### Shard of the Deep

- Colour: purple top, dark rim.
- Set piece: tall monolith with glowing octahedron cap.
- Landmarks: pillars and a ring.
- Feel: small and tight. The monolith gives a clear focal point.
- Weakness: very little dressing. Only two stone arches exist in the whole game, and one is here.

### The Watcher

- Colour: teal top, green rim. Underside is walkable.
- Set piece: stone dome with glowing spire.
- Waterfall from high islands.
- Feel: vertical. The underside is a hidden space.
- Weakness: top surface is sparse. The dome is a half-sphere primitive.

### Ember Shelf

- Colour: orange top, dark rim.
- Set piece: stone forge (cylinder).
- The bell sits at the island centre.
- Feel: warm. The forge is low and easy to miss.
- Weakness: the bell and the forge compete for attention. Little vertical interest.

### Hanging Garden

- Colour: teal top, dark rim.
- Set piece: large tree trunk and canopy.
- Skywell on the east side.
- Feel: the largest island. The tree is the strongest landmark in the game.
- Weakness: the far lobe (mote 6) is empty. The Skywell is a glowing ring on the ground with no structure.

### The Veil

- Colour: blue top, purple rim.
- Set piece: two monoliths flanking the portal.
- The door is the focal point.
- Feel: dramatic. The portal membrane shader is the best visual in the game.
- Weakness: the island is small and flat. The portal dominates and the rest is empty.

## Visual strengths

- Consistent palette and flat-shaded style across all islands.
- Sky dome, stars, ringed planet and distant isles create depth.
- Portal membrane shader is attractive and animated.
- Grass, trees and mushrooms use instancing and wind sway.
- Resonance crystals chime and glow when the player passes.
- Water shader and waterfalls add movement.
- Debris drifts around islands.
- Fauna adds small points of light in the sky.
- Blob shadow grounds the player.

## Visual weaknesses

### Empty environments

- Island centres are mostly grass and mushrooms. There are few paths, ruins or props.
- The far lobe of the Hanging Garden and the top of The Watcher are almost empty.
- The Veil has only the portal and two monoliths.

### Repetitive geometry

- All trees use the same trunk and cone foliage.
- All grass tufts use the same cone.
- All crystals use octahedrons.
- All landmarks use cylinders with octahedron caps.
- All islands are cylinders with a flat top.

### Primitive-looking assets

- Set pieces are boxes, cylinders, cones and spheres.
- Doors, switches and platforms are boxes and cylinders.
- Relics are small octahedrons.
- Fauna are spheres.
- There are no textured models or unique meshes.

### Poor lighting

- No real-time shadow maps. Only a blob shadow under the player.
- Directional lights are global. Islands do not have local accent lights except the portal.
- The underside of The Watcher has no special lighting.

### Weak environmental composition

- Landmarks are placed by a formula (angle and radius), not by hand.
- Exclusions keep props away from gameplay spots, but the remaining space is filled by random scatter.
- There are no sight lines, focal points or framing beyond the set pieces.

### Missing environmental details

- Only two stone arches in the whole game.
- No ruins, paths, signs, fences or furniture.
- No weather effects (rain, mist, wind particles).
- No day/night cycle.

### Uninteresting exploration routes

- Most islands are flat discs. Routes are short.
- Vertical play exists only on The Watcher and The Veil.
- The Rising Way stones are a straight line.

### Visual inconsistencies between islands

- Grass colour palette is the same on every island.
- Tree foliage colour is the same on every island.
- Mushroom and crystal styles repeat everywhere.
- Only the island top colour and one set piece change per island.

## Performance notes

- Software WebGL test (headless Chromium, 1280 x 720): about 30-35 fps average on all tiers, ~239 draw calls, ~53,600 triangles, 2 textures.
- Adaptive pixel ratio settles at 0.70 on slow machines.
- No real GPU or phone measurement exists.
- Rapier adds ~830 kB gzipped.

## Conclusion

The visual identity is coherent but shallow. The strongest elements are the sky, the portal shader and the Hanging Garden tree. The weakest elements are the empty island centres, the repeated primitive geometry and the lack of shadows and local lighting.
