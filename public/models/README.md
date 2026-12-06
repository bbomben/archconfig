# Your 3D models

Put your own component models here, for example `door-french.glb` or `window-round.glb`.

Files in this folder are served as is, so a file here loads from `./models/<name>.glb` in code.

Tips:
- Export as glTF binary (`.glb`). Units in metres, Y axis up.
- Put the origin where the part attaches (for a door, the bottom centre of the opening) so it drops into place.
- Keep textures at 2048 px or smaller and run the file through https://gltf.report or `npx @gltf-transform/cli optimize in.glb out.glb` to keep it light on phones.
