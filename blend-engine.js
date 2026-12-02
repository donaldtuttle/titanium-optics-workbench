/* Blend an encoded display-sRGB film color over an opaque display-sRGB swatch.
   Each input and output color is a triplet of unsigned 8-bit channels.
   Blend and source-over definitions: https://www.w3.org/TR/compositing-1/ */
(() => {
  "use strict";
  const modes = [
    ["normal", "Normal"],
    ["add", "Add (Linear Dodge)"],
    ["subtract", "Subtract"],
    ["overlay", "Overlay"],
    ["multiply", "Multiply"],
    ["screen", "Screen"],
    ["soft-light", "Soft Light"],
    ["difference", "Difference"]
  ].map(([id, label]) => Object.freeze({id, label}));

  // Add and Subtract clamp the mode result before the layer opacity is applied.
  const operators = new Map([
    ["normal", (_b, s) => s],
    ["add", (b, s) => Math.min(1, b + s)],
    ["subtract", (b, s) => Math.max(0, b - s)],
    ["overlay", (b, s) => b <= 0.5 ? 2*b*s : 1 - 2*(1-b)*(1-s)],
    ["multiply", (b, s) => b*s],
    ["screen", (b, s) => 1 - (1-b)*(1-s)],
    ["soft-light", (b, s) => {
      if (s <= 0.5) return b - (1-2*s)*b*(1-b);
      const d = b <= 0.25 ? ((16*b-12)*b+4)*b : Math.sqrt(b);
      return b + (2*s-1)*(d-b);
    }],
    ["difference", (b, s) => Math.abs(b-s)]
  ]);

  function checkColor(value) {
    if (!value || value.length !== 3) throw new TypeError("Use an RGB triplet.");
    for (const c of value) {
      if (!Number.isInteger(c) || c < 0 || c > 255) throw new RangeError("Color channels must be bytes.");
    }
  }

  // Compute the blend on normalized channels and round only the final result.
  // An opaque backdrop makes source-over a linear interpolation by layer opacity.
  function pixel(base, film, mode = "normal", opacity = 1) {
    checkColor(base);
    checkColor(film);
    const blend = operators.get(mode);
    if (!blend) throw new RangeError("Unknown blend mode.");
    if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) throw new RangeError("Opacity must be in [0,1].");
    return Array.from(base, (b, i) => {
      const mixed = 255 * blend(b/255, film[i]/255);
      return Math.round(b + opacity * (mixed - b));
    });
  }
  globalThis.BlendEngine = Object.freeze({modes:Object.freeze(modes), pixel});
})();
