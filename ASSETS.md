# Asset register

All six mesh identities come from labeled armatures and source properties in the supplied shared Water Street scene. No face matching was used. The source is preserved. The private Blender working copy is `private/Water Street.blend`, ignored by Git and excluded from the production build.

| Roster | Labeled Blender source | Export under public/cast | Height including hair or cap | Triangles |
|---|---|---|---:|---:|
| Brandon | Brandon - Rigged.blend | Brandon.glb | 1.913 m | 105,924 |
| Dominic | Bay 07 - Action.blend | Dominic.glb | 1.840 m | 71,161 |
| Brody | Brodie - Heavier.blend | Brody.glb | 1.828 m | 93,572 |
| Cameron | Cameron - Leaner.blend | Cameron.glb | 1.804 m | 68,476 |
| Grant | Grant - Rigged.blend | Grant.glb | 1.906 m | 79,372 |
| Vince | Vincent - Rigged.blend | Vince.glb | 1.924 m | 80,854 |

**Found** — 499,359 triangles and 13,041,016 bytes in six exported models. Each has a 23-joint skin and vertex colours. `public/cast/manifest.json` records the source labels, scales, joints, forward direction, motions and slots. Geometry is right-handed with +Y up and +Z forward. Local scale is 1 unit per metre. The original scene includes a different storyline. The browser uses its six labeled friends and the part-separated cargo van. Brandon has a custom sculpted head with a fixed open smile, swept hair and a single earbud. The other five heads use the same sculpted features and vertex colours, with individual proportions, expressions, hair, glasses and caps. All six keep their own bodies and skeletons.

**Missing** — No roster member needed a replacement. The four comparison sheets 36216.jpg, 36201.jpg, 36187.jpg and 36183.jpg were unavailable during the asset search. No reference screenshots or raw photos are shipped. The simulator audit also used nine sampled frames from the 26.5-second Water Street.mp4 and a read-only inspection of the Blender scene. The clip informed the street scale, sunlight, green side stripe and cab layout. There is no recording of a friend's voice or new partner likeness.

**Generated** — Three.js body poses, garment colours, accessories, title harbour, backdrop buildings, karts, props, venue kits, partner, baby, bedroom and wedding arch are original runtime constructions in `src/actors.ts`, `src/wardrobe.ts`, `src/art.ts`, `src/venues.ts` and `src/stage.ts`. `src/street-people.ts` and `src/patrol.ts` build articulated adult pedestrians, phones, cameras, SWAT officers and their equipment. The officers wear helmets, face coverings, vests and patches and carry non-firing AK-style props. These original runtime meshes use simpler faces and materials than the six supplied character models. No new real likenesses or external weapon assets are included. Web Audio synthesizes the instrument samples and music in `src/instruments.ts` and `src/soundtrack.ts`. It also mixes the effects, ambience and voices independently. The new street and call clips in `public/voices` are synthetic readings of the scripted dialogue using local Windows voices. `shared/voiceClips.ts` pairs them with captions. Dynamic directions can use the browser's built-in speech voices. Wedding portraits, personal postcards and the optional photo-job images are renders of the game itself. Fontsource packages provide Barlow Condensed and Nunito Sans under their included OFL licences. Some signs, props and cards use browser emoji. They may vary by device.

## First-person world

The new vehicle file `public/world/panel-van.glb` is 747,164 bytes. Its eight meshes are Body, Driver, Passenger, Slider and Wheel0 through Wheel3. Source dimensions including exterior trim are approximately 5.71 × 2.51 × 2.33 metres. The browser export uses metres, Y up, forward along −Z and vertex colour. The GLB keeps the dashboard, steering wheel and cab. The two hinge pivots, sliding door motion, bench pads and mounting positions are applied at runtime. The separate driver's leaf was split from the source geometry and may show small seams. Run the following on the prepared project to regenerate just this file with Blender in background mode.

```powershell
& $env:BLENDER --background 'private/Water Street.blend' --python tools/export-van.py
```

The private scene and MP4 stay outside the served directory. Street surfaces, shopfronts, indoor circuit, rental karts, food counters, tag arena, targets, pier, moored boat, mechanical bulls, house and handheld objects use original runtime meshes. See `src/town.ts`, `src/circuit.ts`, `src/stops.ts` and `src/equipment.ts`. The client includes the circuit and venue builders and constructs nearby scenery during play. All six avatars load in the lobby. The nine additional playable rides are original procedural meshes in `src/fleet.ts`. Patrol transport and cover geometry are built in `src/raid.ts`. The first-person hands and collectible display are in `src/party.ts`.

## Rebuilding the five matching heads

Start with the original five exports from commit `a66f5f9`. Keep Brandon’s finished GLB intact. The script expects the original packed attributes, 16-bit indices and joint order. It fits each head to its own bind pose, blends the neck weights and stages the five GLBs and updated manifest in a separate directory.

```powershell
git archive --format=zip --output=private/cast-source.zip a66f5f9 public/cast
Expand-Archive -LiteralPath private/cast-source.zip -DestinationPath private/original
node tools/sculpt-crew.mjs private/original/public/cast .tmp/cast
```

Review the staged models from several angles before copying the five GLBs and manifest to `public/cast/`. Run `npm run test:assets` after copying. The browser uses the finished files directly.

## Replace or regenerate

1. Work on a copy of the source under `private/`. Keep source photos and personal media out of `public/`. Source is never required by the game server.
2. For the original scene format, set `$env:BLENDER` to a compatible Blender executable if the default D-drive path in `tools/assets.mjs` differs. Run `npm.cmd run assets -- "D:\path\to\scene.blend"`. The default input is `private/Water Street.blend`. The exporter reads named rest meshes, groups nearby vertices, preserves skin influence and colours, writes binary glTF and regenerates the manifest. It overwrites generated exports. Back up custom GLBs first.
3. For a direct replacement, drop a self-contained GLB into `public/cast/<RosterName>.glb` and update its manifest entry. Use the existing centred rest pose, units, vertex colour attribute and hierarchy. Bone names in the file are listed in the manifest. The runtime removes periods, for example `upper_arm.L` becomes `upper_armL`. A missing file or missing head gets a marked stand-in. Remap other nonstandard rigs in Actor.load before use.
4. Pose drivers use head, chest, upper arms, forearms, thighs and shins. Props follow head, face, neck, back, waist, hands or feet. Hats get extra cap clearance, face pieces shift, back and waist items offset outward or upward, and hand items alternate. Base garments recolour body vertices with extra geometry for collars, ears, etc. Repeated slots can still clip. Check `/?wardrobe` on the dev server for ordinary and overloaded looks. The shipped GLBs contain no embedded action clips or facial morph targets. Expressions rely on posture and the supplied faces.
5. Update `shared/data.ts` with stable catalog positions. Append items or preserve existing IDs. Keep matching builders and the rendered icons in sync. Run `npm.cmd run test:assets`, `npm.cmd test` and `npm.cmd run build`. Inspect all poses in the developer scenarios before sharing the build with trusted players.
