# Ruin column

The editable Blender scene contains a fluted stone shaft and two moldings.
The game uses the exported geometry in `src/world/ruin-column-data.js` for
floating ruins. The shaft and moldings receive their colors in Three.js.

To edit the scene, open `ruin-column.blend`, edit the three meshes in Edit Mode,
and save. Keep their object names and local coordinate system. Export the
saved mesh data from the project root with

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b design/blender/ruin-column.blend -P design/blender/ruin_column.py -- "$PWD" --export-existing
```

The exporter reads mesh vertices directly, so apply any object transforms
and modifiers before exporting. Running the script without opening the scene
and without `--export-existing` rebuilds the original scene and overwrites
the saved asset. Blender may require normal desktop GPU access on macOS.
