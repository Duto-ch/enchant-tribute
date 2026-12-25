# Greta idle, 8 frames

Made with PixelLab PixMiniMax (MiniMax H3) from Greta's idle frame 0 (body only); first and last frame pinned to that frame.

- `greta_idle8.png`: use this. 8 frames of 56x40 in one row, transparent, same 12 colours and same origin (`pv`, `foot`) as `game/rtd/body.png`.
- `greta_idle8_raw.png`: the generator's output. Frames 2, 3, 6, 7 had a pink coat hem and two missing outline pixels; frame 8 had two hair pixels off.
- `compare_28_vs_8.gif`: left the current 28-frame idle, right this one at the same 1260 ms loop.

Order: blink, up, up, down, down, up, up, down (= idle frame 0). 3 distinct poses; the hat tip does not sway, unlike the current idle.

Later fix: the hair buns had one grey pixel too many at their inner lower corner in the frames that are not frame 0; it is outline again, as in frame 0.
