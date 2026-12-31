# The Atelier SF

[Visit the virtual tour](https://ouiliame.github.io/atelier/) of the seventh floor at 965 Mission Street in San Francisco. Use this repository to build your own game, walkthrough or 3D scene. It includes the editable Blender model, a Three.js tour and a small example that loads one piece of furniture at a time.

![The Atelier dining area at dusk](Atelier/Previews/Dining-dusk.jpg)

[Browse the 45 models](https://ouiliame.github.io/atelier/example/) in your browser. Drag to turn a model, pinch to zoom and choose **Download GLB** to take it into your own scene.

## Choose a starting point

| To work with | Open |
| --- | --- |
| One chair, table, plant or room | [45 standalone GLBs](Atelier/Modules/) or the [catalog](Atelier/Catalog.json) with dimensions in meters |
| The furnished floor in a game engine | [Atelier.glb](Atelier/Atelier.glb) with 15 top-level groups, Y up |
| The editable architecture, curves and lighting | [Atelier.blend](Atelier/Atelier.blend) in Blender 5.2.5. Keep [Textures](Atelier/Textures/) beside it |
| Animated characters | [Five skinned residents](Atelier/Residents/) and [sword practice](Atelier/Sword-Practice.glb) |
| A 2D floor plan | [Plan.svg](Atelier/Plan.svg) |
| The complete tour, including the city, weather, lighting, people and room sound | [viewer/viewer.js](viewer/viewer.js) |

The browser adds details to the furnished floor, including the side rooms, snack stand and San Francisco skyline. To see the difference, open the tour at **Vegan snacks** and compare it with the [kitchen module](Atelier/Modules/kitchen.glb).

## Run the tour and model library

Use Node.js 24 LTS or newer, npm and a browser with WebGL 2. From a terminal, run the following commands. The build writes the static site to `dist/` and a self-contained tour to `Atelier/Explore.html`.

```sh
git clone https://github.com/ouiliame/atelier.git
cd atelier
npm ci --prefix viewer
npm run build --prefix viewer
npm start --prefix viewer
```

- At [localhost port 4140](http://127.0.0.1:4140/), the **Studio** view opens first. Choose **Tea lounge**, then **Light** to change the time and weather. Use **Layers** to turn off the people.
- At [the model library](http://127.0.0.1:4140/example/), drag to orbit the Chesterfield. Choose another item in the menu and use **Download GLB** to save it. You can also open [Library.html](Atelier/Library.html) directly from the clone to browse thumbnails without installing anything.

Press Ctrl+C to stop the server. To run the full tour offline, open `Atelier/Explore.html` directly after the build. The music control plays a file you choose on your own device through the virtual room speakers.

## Put a sofa in your own scene

Copy [chesterfield.glb](Atelier/Modules/chesterfield.glb) into your app’s static `Modules/` directory. In a Three.js app with a lit scene named `scene`, load the model after setting up the scene.

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const { scene: sofa } = await new GLTFLoader().loadAsync('Modules/chesterfield.glb')
sofa.position.set(0, 0, -2)
scene.add(sofa)
```

At scale 1 the sofa is about 2.16 meters wide. The pivot is at the center of its base, so its feet rest on the Y = 0 plane. You can substitute any path from [Catalog.json](Atelier/Catalog.json). The [library example](viewer/example/main.js) shows how to light the model, fit the camera to it and release the previous model’s GPU resources.

To change furniture placement, rebuild the Blender scene or export new characters, see the [asset and build guide](Atelier/README.md).

## Verify a change

Run `npm test --prefix viewer` to check the module dimensions, embedded assets and rigging. After rebuilding, run `npm run test:browser --prefix viewer` with Chrome installed, or set `CHROME` to your Chromium executable. The browser check visits all 45 models at phone width, opens the streamed tour, moves to the tea lounge and checks the gallery.

The `main` branch contains source. GitHub Pages serves the separate `gh-pages` branch. Building locally leaves the published tour alone.

## Attribution

Original code is under [MIT](LICENSES/MIT.txt). Original 3D assets are under [CC BY 4.0](LICENSES/CC-BY-4.0.txt). Credit William Chen, link back to this repository and describe changes to the assets. Venue branding and third-party material have separate terms. See [license and sample credit](LICENSE.md) and [source credits](Atelier/Credits.md).
