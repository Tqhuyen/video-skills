# Example breakdown: railway overhead-line explainer

Source: a public Facebook reel by a Vietnamese science page (104 s, 720x1280, 30 fps). This file records how it is built. It contains no footage and no transcript; beat descriptions are paraphrased.

## Verdict

All 33 shots are a stylised 3D render (stable geometry, the same low-poly assets and lighting in every shot, crisp in-scene 3D text). Vietnamese voice-over, music at about 148 BPM, and captions burned in. Whether the voice is synthetic and where the music comes from were not confirmed.

## Structure

| Time (s) | Beat | What happens |
|---|---|---|
| 0 to 6 | Naive version | One wire over the track; its weight makes it sag |
| 6 to 11 | Introduce the part | A sprung arm on the roof touches the wire; it gets its name |
| 11 to 18 | BUT | At speed the arm bounces off the sag, loses contact and sparks |
| 18 to 29 | SO | A second wire above, with hangers of different lengths, keeps the lower wire level |
| 29 to 32 | Name it | The system gets its technical name |
| 32 to 41 | BUT, then SO | 25,000 volts and steel masts; the wire hangs from glass discs |
| 41 to 43 | Name it | Insulators |
| 43 to 49 | BUT | Summer slack, winter tension |
| 49 to 61 | SO | 1 km sections tied to pulleys with weights |
| 61 to 63 | Name it | Counterweight system |
| 63 to 69 | BUT | At 300 km/h metal on copper wears the wire |
| 69 to 77 | SO, name it | A softer carbon strip takes the wear instead |
| 77 to 88 | BUT ("a more serious problem") | A straight wire rubs one spot and saws through the strip |
| 88 to 94 | SO | One mast pulls the wire 20 cm left, the next 20 cm right |
| 94 to 104 | Payoff | The wire sweeps across the strip, so wear is even; that is why the wire zig-zags |

Pattern: naive version, then five rounds of BUT, SO and a naming line. The title question is answered only in the last ten seconds.

## Shots and camera

- 33 shots, 3.2 s on average, hard cuts. Each shot shows only the part being talked about.
- Wide side views for context, close-ups for each new part, and straight-down views for the zig-zag.
- A winter variant of the scene (snow falling) appears for the cold case.

## Captions and callouts

- About 125 caption chunks, at most two rows, 2 to 4 words each, in the lower middle of the frame.
- White bold serif with a black outline. The key phrase of a sentence sits on a red rounded box.
- Numbers ("1 km", "20 cm") are 3D text objects inside the scene, shown while the number is spoken.
- The analysis tool reported three stickers. All three were parts of the 3D scene (a weight stack, a glowing wear spot, a spring). Check tool-reported stickers against frames.

## What to reuse

The beat structure, the naming line after each fix, numbers shown in the scene, and one close-up per new part. Write your own script and build your own models; `skills/explainer-3d-mechanical` has a worked version (`examples/overhead-line.json`).
