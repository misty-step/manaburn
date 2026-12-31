# Print

Give a canvas a CSS width, height and color. Import mountPrint from the package root.

```js
const print = mountPrint(canvas, {
  tone: (x,y) => Math.max(0, 1 - 2 * Math.hypot(x-.5, y-.5)),
  process: 'am', pitch: 5, forces: { ripple: 1, lens: 1, curl: .3 }
})
print.setProcess('particles')
print.setTone((x,y) => x*y)
```

Tone ranges from bare paper (0) to ink (1) across unit coordinates. Use am for variable area, fm for variable density, bayer for ordered squares, atkinson for diffusion or particles for continuous retargeting. Pitch is in CSS pixels. Provide a pause button, call refresh() on ink changes and destroy() on removal. Under reduced motion the print is still.

For custom drawing import createPlate from the package root. Call draw(mark, elapsedSeconds, force) with a displacement function returning [dx,dy]. The mark callback gets center and radius for circles or top left, side and true for squares. Advance createForces().step once per frame before sharing its sample function.
