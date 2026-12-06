# Mech3D

Interactive 3D mechanical cutaways in the browser: orbit, zoom, pause, scrub the cycle, toggle the cutaway and labels, click a part to read what it does. Built with three.js and Vite. No model files: every part is generated in code, so a lesson is a few hundred lines and the download stays small.

## Run

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # static site in dist/
node scripts/check-gear-mesh.mjs   # gear teeth never overlap for several tooth counts
```

## Lessons

| Id | Kind | What it shows |
|---|---|---|
| `four-stroke` | cycle | Single-cylinder four-stroke engine: piston, rod, crank, cams, valves, spark, gas colour per stroke |
| `gear-train` | cycle | Two meshing spur gears; slider changes the driven tooth count and the ratio |
| `rack-pinion` | cycle | Steering wheel, pinion, rack, tie rods, kingpin wheels; auto sweep or manual angle |
| `overhead-line` | staged | Railway overhead line built up in five steps: sagging wire, two wires with hangers, insulators, tension weights, zig-zag |
| `air-conditioner` | staged | Split air conditioner built up in five steps: cold pipe, coil and fins, fan, refrigerant loop with outdoor unit, drain |

A *cycle* lesson loops one motion. A *staged* lesson adds one part per stage (6 s each) and steers the camera itself.

## Add a device

Create `src/devices/<name>.js` and add it to the list in `src/main.js`.

```js
export default {
  id: 'my-device', title: 'My device', chapter: 'Group',
  intro: 'One sentence.',
  camera: { pos: [4, 3, 9], target: [0, 1, 0] },
  params: [{ key: 'x', label: 'X', min: 0, max: 1, step: 0.01, value: 0.5, fmt: v => v.toFixed(2) }],
  toggles: [{ key: 'flow', label: 'Flow', value: true }],
  period: 6, // seconds for one loop (used by the scrub bar)
  build(stage, st) {
    const g = new THREE.Group();
    // part(mesh, name, description, [labelX, labelY, labelZ]) makes it clickable and labelled
    // cut(mesh, stage) makes it take part in the cutaway
    const update = (t, st) => ({ title: '...', text: '...', tags: [['Step', true]] });
    return { group: g, update };
  },
};
```

### Staged lessons

- Derive everything from `t` with `smooth(a, b, t)` ramps (a part scales in between `a` and `b`). Never keep state between frames: video export jumps to arbitrary times.
- Return `cam: [x, y, z, targetX, targetY, targetZ]` from `update` and add the toggle `{ key: 'tour', label: 'Guided camera', value: true }`. The app follows `cam` until the user drags the view. Blend stage cameras with `mixCam`.
- Portrait video shows a strip only about 22 degrees wide. Check every stage with `node scripts/poster.mjs <lesson> <simFrom> <simTo> <frames> out.png` before rendering a video.
- Keep moving objects away from close-up cameras (the overhead-line close-ups use a mast the train never reaches).
- `wire(n, radius, material)` draws a reshapeable wire; `tag(mesh, name, desc)` makes a part clickable without cloning a shared animated material.

`src/kit.js` has the shared materials, `gearGeometry`, `shaftZ`, `link` (join two points with a rod) and helpers. `src/stage.js` owns the renderer, orbit controls, lighting, cutaway plane and picking.

## Style rules

- Brushed steel for parts, one orange accent for the driving part, blue for the driven part, translucent glass for housings.
- Cutaway removes everything in front of z = 0. Housings use the double-sided clipped material.
- Colour carries meaning (gas colour per stroke, driver vs driven), labels stay short.
