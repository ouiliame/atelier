# Asset and build guide

For a walkthrough or a single GLB, start with the [tour and model library](../README.md). The steps below are for editing the scene and generating new assets. Run commands from the repository root.

## Edit the Blender master

Open [Atelier.blend](Atelier.blend) with Blender 5.2.5. Keep [Textures](Textures/) next to the file. The daylight, blue hour and sword practice scenes share the main architecture and furnishings. Moving a sofa in one scene also moves it in the other two.

- Move a parent such as **Salon**, **Coffee island** or **Bench 04** to move its contents together.
- Search the Outliner for **Cord winding** to adjust the dining pendants, **Outer reveal** for the arched window trim and **Rolled hem** for the textile edges.
- Enable **17 Plan splines** or **18 Camera paths** to inspect the structural axes, walls and a route from the desks to the tea lounge. These guides are hidden in renders.
- Use **03 Sword practice** for the performers and their two cameras. The loop runs from frame 0 through 719 at 60 fps.

## Export furniture and room changes

The Python generators use Blender as a Python module. The pinned [requirements](../src/requirements.txt) match CPython 3.13 on Apple silicon. In a macOS shell, start in a disposable copy of the repo. **The generators replace the corresponding files in this checkout.** Save a separate copy of any work you want to keep.

```sh
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install -r src/requirements.txt
```

If you edited the Blender master by hand, go straight to export. If you changed the Python definitions instead, run `python src/build.py` first. That command replaces the master with a fresh daylight and blue hour scene. The [shell](../src/shell.py), [studio](../src/studio.py), [kitchen](../src/kitchen.py), [lounge](../src/lounge.py) and [tea area](../src/tea.py) all use the [shared material and spline definitions](../src/kit.py).

```sh
python src/export.py
python src/plan.py
python src/cards.py chesterfield
python src/library.py
```

The exporter reads the authored hierarchy and [material records](Materials.json). Keep module parents and layer names intact. Register new materials in the generator before exporting. The example refreshes the Chesterfield thumbnail. Substitute the ID of the module you changed. To make thumbnails for new modules, run `python src/cards.py` without arguments. Add any new IDs to the groups in [library.py](../src/library.py) for the static thumbnail index. The interactive example reads the catalog directly.

[Atelier.glb](Atelier.glb) uses meters and keeps the floor layout. The [standalone models](Modules/) use local origins. A room module can already contain furniture that is also available separately. In [Catalog.json](Catalog.json), `dimensions_xyz_m` gives width, height and depth in that order. The exporter maps Blender coordinates (x, y, z) to glTF (x, z, −y) and turns curves into meshes. The tour’s streaming packer expects this exporter’s interleaved vertex layout and 16-bit indices. For a general GLB, use the [Three.js example](../viewer/example/main.js) directly.

## Refresh the tour

After changing the layout or material colors, update the baked daylight probes from the exported room. The probe baker writes `viewer/field.js`. It uses up to eight workers by default. To reduce memory use, run `ATELIER_JOBS=1 python src/irradiance.py`.

```sh
python src/irradiance.py
npm run build --prefix viewer
```

For changes confined to JavaScript, CSS or the interface, only run the npm command. The browser adds [weather](../viewer/weather.js), [daylight](../viewer/daylight.js), [room details](../viewer/rooms.js), [people](../viewer/people.js) and [skies](../viewer/atmosphere.js). Direct sunlight remains adjustable in the viewer. The city data and hill elevations are already included. The optional terrain generator expects a separate tile cache containing `meta.json` and `height.bin`.

The ten camera positions and targets in [Views.json](Views.json) use Blender coordinates and millimeter focal lengths. The gallery adds dusk views for four cameras. To rerender the gallery with Cycles, use the following commands before the npm build. The two numbers specify image width and samples.

```sh
python src/render.py 2048 48
DUSK=1 python src/render.py 2048 48 Dining Tea Kitchen Studio
```

## Characters and props

The [pianist](Residents/Pianist.glb), [painter](Residents/Painter.glb), [designer](Residents/Designer.glb), [maker](Residents/Maker.glb) and [guest](Residents/Guest.glb) have 59-bone armatures and eight-second clips at 30 fps. The clips begin and end in different poses. The browser adds eye motion. Import the furniture and equipment separately. [Vegan-Snacks.glb](Vegan-Snacks.glb) has a countertop pivot.

With the viewer dependencies and Chrome installed, regenerate the standalone characters, snack stand and practice scene with the following commands. The final command restores attribution metadata after the Three.js exports.

```sh
node viewer/resident-export.mjs Atelier
node viewer/snack-export.mjs Atelier
node viewer/check-duel.mjs
node viewer/bake.mjs Atelier
python src/credit.py
```

The bake produces [Sword-Practice.glb](Sword-Practice.glb) with its origin between the two performers and a larger `Atelier-Animated.glb` with the pair in the room. Both use the same 12-second loop. After generating a new two-scene master, run `python src/practice.py` once to add the practice scene to Blender. The supplied master already has it.

Before sharing a modified master, run `python src/prepare.py` on a copy with the `zstd` executable installed. This writes relative texture references, removes the local home path and reopens the file to check the links. Keep the textures together with the master.

## Accuracy

The footprint is roughly 49 × 20.45 meters with a recess at the kitchen. Layout and material estimates come from the [floor plan](https://www.theateliersf.com/studies/scrolls/space/floor-plan.png), walkthroughs and photographs. The piano, easel and printer locations are inferred. Service areas and some neighboring buildings are schematic. The animated people are fictional. The opening night and sword practice scenes interpret recorded events. Check dimensions at the venue before planning an installation.

The original photographs and recordings stay separate. See [credits](Credits.md) and [license](../LICENSE.md).
