/* Color and spectral comparison for the titanium workbench.
   CIEDE2000 equations (2)–(22): Sharma, Wu & Dalal (2005), doi:10.1002/col.20070.
   The two samples use the same illuminant/observer and kL = kC = kH = 1. */
(() => {
  "use strict";

  const radians = Math.PI / 180;
  function chromaFactor(chroma) {
    return 1 / Math.sqrt(1 + (25 / chroma) ** 7);
  }
  function hueDegrees(a, b) {
    if (a === 0 && b === 0) return 0;
    const hue = Math.atan2(b, a) / radians;
    return hue < 0 ? hue + 360 : hue;
  }

  function deltaE00(lab1, lab2) {
    for (const lab of [lab1, lab2]) {
      if (!lab || lab.length !== 3 || !Array.from(lab).every(Number.isFinite)) {
        throw new TypeError("A color difference requires two finite Lab triplets.");
      }
    }
    const [l1, a1, b1] = lab1;
    const [l2, a2, b2] = lab2;
    const meanChroma = (Math.hypot(a1,b1) + Math.hypot(a2,b2)) / 2;
    const aScale = 1 + (1 - chromaFactor(meanChroma)) / 2;
    const c1 = Math.hypot(aScale*a1,b1);
    const c2 = Math.hypot(aScale*a2,b2);
    const h1 = hueDegrees(aScale*a1,b1);
    const h2 = hueDegrees(aScale*a2,b2);
    const hueSum = h1 + h2;
    let deltaHue = h2 - h1;
    let meanHue = hueSum / 2;
    if (c1 === 0 || c2 === 0) {
      deltaHue = 0;
      meanHue = hueSum;
    } else if (Math.abs(deltaHue) > 180 + 1e-12) {
      // Exactly opposite hues follow the inclusive 180-degree rule.
      deltaHue -= Math.sign(deltaHue) * 360;
      meanHue += hueSum < 360 ? 180 : -180;
    }

    const meanC = (c1 + c2) / 2;
    const t = 1 - 0.17*Math.cos((meanHue-30)*radians)
                + 0.24*Math.cos(2*meanHue*radians)
                + 0.32*Math.cos((3*meanHue+6)*radians)
                - 0.20*Math.cos((4*meanHue-63)*radians);
    const lightnessOffset2 = ((l1 + l2)/2 - 50) ** 2;
    const lightness = (l2-l1) / (1 + 0.015*lightnessOffset2/Math.sqrt(20+lightnessOffset2));
    const chroma = (c2-c1) / (1 + 0.045*meanC);
    const hue = 2*Math.sqrt(c1*c2)*Math.sin(deltaHue*radians/2) / (1 + 0.015*meanC*t);
    const rotation = -2*chromaFactor(meanC)*Math.sin(60*radians*Math.exp(-(((meanHue-275)/25)**2)));
    return Math.sqrt(Math.max(0,lightness**2 + chroma**2 + hue**2 + rotation*chroma*hue));
  }

  function summarize(a, b) {
    if (!a?.spectrum?.length || a.spectrum.length !== b?.spectrum?.length) {
      throw new RangeError("Compare spectra sampled on the same wavelength grid.");
    }
    let peak = null, sumSquared = 0;
    for (let i = 0; i < a.spectrum.length; i++) {
      const [nm, ra] = a.spectrum[i];
      const [otherNm, rb] = b.spectrum[i];
      if (nm !== otherNm || ![nm,ra,rb].every(Number.isFinite)) {
        throw new RangeError("Compare finite reflectances at matching wavelengths.");
      }
      const signedPP = 100 * (rb-ra);
      sumSquared += signedPP**2;
      const difference = peak ? Math.abs(signedPP) - Math.abs(peak.signedPP) : Infinity;
      if (difference > 1e-12 || (Math.abs(difference) <= 1e-12 && nm < peak.nm)) {
        peak = {nm,signedPP};
      }
    }
    return {deltaE00:deltaE00(a.lab,b.lab),peak,rmsPP:Math.sqrt(sumSquared/a.spectrum.length)};
  }

  globalThis.OpticsCompareMath = Object.freeze({deltaE00,summarize});
})();
