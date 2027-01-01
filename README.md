# Uttara · Northern Light

A continuous 40-second 3D flight across Uttara, Dhaka. Start over the lake, pass Gausul Azam Avenue and Sonargaon Janapath, then bank west toward Diabari and the elevated MRT Line 6 at Uttara North. This is separate from the older Uttara city and standalone-building projects.

The camera and simulation are independent. **Street views** opens lakefront, construction, station and neighborhood shop close-ups without advancing the simulation. Pause at 00:18, choose **Explore**, orbit, move the light to night, and choose **Rejoin**. The water, cars, and metro stay at the same simulation time. No account, Google tiles or API key is needed at runtime.

## Run

Requires Python 3.11+ and Shapely 2.2.0 to build and a recent WebGL 2 browser for playback.

```sh
python -m pip install shapely==2.2.0
python tools/bootstrap.py
python tests/map.py
python tests/roads.py
python -m http.server 8783 --bind 127.0.0.1 --directory site
```

Open [localhost:8783](http://127.0.0.1:8783/). To make one file you can double-click and open offline:

```sh
python tools/standalone.py Uttara-Northern-Light.html
```

**Controls:** Space plays or pauses. E detaches or rejoins the camera. Drag to orbit; wheel or pinch to zoom. Orbit also supports arrow keys and +/–. Use the timeline or four chapter buttons to jump to a location. The flight starts paused if reduced motion is preferred.

## What is real

- **Mapped:** 67,067 building polygons, 7,866 road segments, 292 water polygons and 18 sector labels in the study window, not official sector boundaries. MRT-6 track centerlines and three station outlines use separate OpenStreetMap exports. Gausul Azam Avenue uses the mapped bridge span.
- **Reconstructed:** Architectural detail, untagged building heights, station elevations and roofs, traffic and train movements, landscaping, water level, and materials. The train is animation, not live service. Footprints are not survey-grade; illustrative façades do not identify specific properties. No Google Maps or Street View imagery was copied.

See [credits, IDs and limitations](CREDITS.md). Counts describe the complete study window, not one camera frame.

## Streets and buildings

Road ribbons, intersections, markings and pavement are clipped into mutually exclusive surfaces by grade before rendering. A shorter depth range stabilizes shallow views; markings no longer float above overlapping quads. The two Gausul Azam bridge joints share the approach surface. Road widths, sidewalk details and markings are illustrative.

Ordinary mapped buildings get an estimated ground-level entrance; buildings along the close-up corridors get actual recessed door geometry. Parks, three illustrative construction plots, pedestrians, shops and balcony detail are designed for the scene. OSM shop associations influence storefront form but are not a claim about actual signage, tenants or entrances. Full navigable building interiors are not included. The North station uses public DMTCL dimensions and a native lightweight model with connected median, concourse and platform stairs; it does not vendor the separate Metro Train model.

## Film pipeline

The interactive viewer plays the flight directly. The frame exporter uses the same camera and world, then returns to 00:18 for a second, 20-second frozen-world orbit and relight.

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/film.py frames --fps 24 --width 1920 --height 1080
python tools/ambience.py ambience.wav
ffmpeg -framerate 24 -i frames/%06d.jpg -i ambience.wav -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart Uttara-Northern-Light.mp4
```

Use --fast to reduce shadows and reflection resolution; --swiftshader selects software WebGL on compatible Chromium builds. Give workers nonoverlapping ranges with --start and --stop. Carry the map attribution in each film, still or accompanying credits.

## How it compares to Perth

[Perth · Synthetic Reality](https://github.com/elcronos/perth-synthetic-reality/tree/6ce2c86cae85772dccbfe506d787943fdc86a80c) inspired the uncut route, swappable camera and relighting test. This implementation uses WebGL 2 (Three.js plus custom geometry, shading and planar water reflections), not Perth's C++/Metal renderer. It is a stylized map reconstruction, not photogrammetry or a claim of matching Perth’s native output.

GPT-6.3 Astra Ultra independently inspected the Perth brief, renderer and browser views, and compared Uttara’s proof against the reference.
