# The ponderdev.app page

GitHub Pages serves `docs/`. The page is `docs/index.html` and `docs/style.css`; edit those directly.
The live 3D Pip and everything that moves come from this folder:

| File | What |
|---|---|
| `main.js` | Scrolling, the story, the question to try, and where Pip flies |
| `pip.js` | Draws and poses Pip (three.js) |
| `export_pip.py` | Makes `docs/pip/pip.bin.gz` from the launch film's `pip_char.py` (needs Blender) |

After changing a `.js` file: `npm install` once, then `npm run build` here. Commit the result, `docs/pip/site.js`.

A perch is a `.perch` element: Pip stands on its bottom edge and is as tall as the element. `data-state` picks what Pip does
(`idle`, `read`, `think`, `ask`, `hint`, `yay`, `snooze`, `away`). Pip flies to the perch of the last `data-scene` on screen.
Without WebGL the perches show `images/pip.webp`. With "reduce motion" on, Pip doesn't fly or move by itself.
