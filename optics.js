/* Offline specular thin-film preview. No KeyShot calls or file-format assumptions. */
(function () {
  "use strict";

  // Wavelength (nm), n, k. Room-temperature Ti, Johnson & Christy (1974),
  // https://doi.org/10.1103/PhysRevB.9.5056 . Data from refractiveindex.info (CC0).
  // https://refractiveindex.info/database/data/main/Ti/nk/Johnson.yml
  const metal = [
    [368, 1.9, 2.9],
    [381, 1.99, 2.93],
    [397, 2.08, 2.95],
    [413, 2.14, 2.98],
    [431, 2.21, 3.01],
    [451, 2.27, 3.04],
    [471, 2.32, 3.1],
    [496, 2.36, 3.19],
    [521, 2.44, 3.3],
    [549, 2.54, 3.43],
    [582, 2.6, 3.58],
    [617, 2.67, 3.72],
    [659, 2.76, 3.84],
    [704, 2.86, 3.96],
    [756, 3, 4.01],
    [821, 3.21, 4.01]
  ];

  // [wavelength in nm, CIE 1931 2-degree x-bar, y-bar, z-bar, illuminant D65]
  // Subset at 5 nm spacing of datasets by CIE (2019), reproduced under CC BY-SA 4.0.
  // https://doi.org/10.25039/CIE.DS.xvudnb9b | https://doi.org/10.25039/CIE.DS.hjfjmt59
  // https://creativecommons.org/licenses/by-sa/4.0/
  const colorimetricData = [
    [380, 0.001368, 0.000039, 0.006450001, 49.9755],
    [385, 0.002236, 0.000064, 0.01054999, 52.3118],
    [390, 0.004243, 0.00012, 0.02005001, 54.6482],
    [395, 0.00765, 0.000217, 0.03621, 68.7015],
    [400, 0.01431, 0.000396, 0.06785001, 82.7549],
    [405, 0.02319, 0.00064, 0.1102, 87.1204],
    [410, 0.04351, 0.00121, 0.2074, 91.486],
    [415, 0.07763, 0.00218, 0.3713, 92.4589],
    [420, 0.13438, 0.004, 0.6456, 93.4318],
    [425, 0.21477, 0.0073, 1.0390501, 90.057],
    [430, 0.2839, 0.0116, 1.3856, 86.6823],
    [435, 0.3285, 0.01684, 1.62296, 95.7736],
    [440, 0.34828, 0.023, 1.74706, 104.865],
    [445, 0.34806, 0.0298, 1.7826, 110.936],
    [450, 0.3362, 0.038, 1.77211, 117.008],
    [455, 0.3187, 0.048, 1.7441, 117.41],
    [460, 0.2908, 0.06, 1.6692, 117.812],
    [465, 0.2511, 0.0739, 1.5281, 116.336],
    [470, 0.19536, 0.09098, 1.28764, 114.861],
    [475, 0.1421, 0.1126, 1.0419, 115.392],
    [480, 0.09564, 0.13902, 0.8129501, 115.923],
    [485, 0.05795001, 0.1693, 0.6162, 112.367],
    [490, 0.03201, 0.20802, 0.46518, 108.811],
    [495, 0.0147, 0.2586, 0.3533, 109.082],
    [500, 0.0049, 0.323, 0.272, 109.354],
    [505, 0.0024, 0.4073, 0.2123, 108.578],
    [510, 0.0093, 0.503, 0.1582, 107.802],
    [515, 0.0291, 0.6082, 0.1117, 106.296],
    [520, 0.06327, 0.71, 0.07824999, 104.79],
    [525, 0.1096, 0.7932, 0.05725001, 106.239],
    [530, 0.1655, 0.862, 0.04216, 107.689],
    [535, 0.2257499, 0.9148501, 0.02984, 106.047],
    [540, 0.2904, 0.954, 0.0203, 104.405],
    [545, 0.3597, 0.9803, 0.0134, 104.225],
    [550, 0.4334499, 0.9949501, 0.008749999, 104.046],
    [555, 0.5120501, 1, 0.005749999, 102.023],
    [560, 0.5945, 0.995, 0.0039, 100],
    [565, 0.6784, 0.9786, 0.002749999, 98.1671],
    [570, 0.7621, 0.952, 0.0021, 96.3342],
    [575, 0.8425, 0.9154, 0.0018, 96.0611],
    [580, 0.9163, 0.87, 0.001650001, 95.788],
    [585, 0.9786, 0.8163, 0.0014, 92.2368],
    [590, 1.0263, 0.757, 0.0011, 88.6856],
    [595, 1.0567, 0.6949, 0.001, 89.3459],
    [600, 1.0622, 0.631, 0.0008, 90.0062],
    [605, 1.0456, 0.5668, 0.0006, 89.8026],
    [610, 1.0026, 0.503, 0.00034, 89.5991],
    [615, 0.9384, 0.4412, 0.00024, 88.6489],
    [620, 0.8544499, 0.381, 0.00019, 87.6987],
    [625, 0.7514, 0.321, 0.0001, 85.4936],
    [630, 0.6424, 0.265, 0.00004999999, 83.2886],
    [635, 0.5419, 0.217, 0.00003, 83.4939],
    [640, 0.4479, 0.175, 0.00002, 83.6992],
    [645, 0.3608, 0.1382, 0.00001, 81.863],
    [650, 0.2835, 0.107, 0, 80.0268],
    [655, 0.2187, 0.0816, 0, 80.1207],
    [660, 0.1649, 0.061, 0, 80.2146],
    [665, 0.1212, 0.04458, 0, 81.2462],
    [670, 0.0874, 0.032, 0, 82.2778],
    [675, 0.0636, 0.0232, 0, 80.281],
    [680, 0.04677, 0.017, 0, 78.2842],
    [685, 0.0329, 0.01192, 0, 74.0027],
    [690, 0.0227, 0.00821, 0, 69.7213],
    [695, 0.01584, 0.005723, 0, 70.6652],
    [700, 0.01135916, 0.004102, 0, 71.6091],
    [705, 0.008110916, 0.002929, 0, 72.979],
    [710, 0.005790346, 0.002091, 0, 74.349],
    [715, 0.004109457, 0.001484, 0, 67.9765],
    [720, 0.002899327, 0.001047, 0, 61.604],
    [725, 0.00204919, 0.00074, 0, 65.7448],
    [730, 0.001439971, 0.00052, 0, 69.8856],
    [735, 0.0009999493, 0.0003611, 0, 72.4863],
    [740, 0.0006900786, 0.0002492, 0, 75.087],
    [745, 0.0004760213, 0.0001719, 0, 69.3398],
    [750, 0.0003323011, 0.00012, 0, 63.5927],
    [755, 0.0002348261, 0.0000848, 0, 55.0054],
    [760, 0.0001661505, 0.00006, 0, 46.4182],
    [765, 0.000117413, 0.0000424, 0, 56.6118],
    [770, 0.00008307527, 0.00003, 0, 66.8054],
    [775, 0.00005870652, 0.0000212, 0, 65.0941],
    [780, 0.00004150994, 0.00001499, 0, 63.3828]
  ];

  // Build a 5 nm grid. Interpolate n and k independently between the
  // surrounding measured titanium data points. Endpoints use trapezoid weights.
  const white = [0, 0, 0];
  const grid = colorimetricData.map(([nm, x, y, z, d65], i) => {
    const right = metal.findIndex(row => row[0] >= nm);
    const lo = metal[right - 1];
    const hi = metal[right];
    const t = (nm - lo[0]) / (hi[0] - lo[0]);
    const n = lo[1] + t * (hi[1] - lo[1]);
    const k = lo[2] + t * (hi[2] - lo[2]);
    const weight = i === 0 || i === colorimetricData.length - 1 ? 0.5 : 1;
    const xyz = [x, y, z].map((v, c) => {
      const value = weight * d65 * v;
      white[c] += value;
      return value;
    });
    return {nm, epsilonRe: n*n - k*k, epsilonIm: 2*n*k, xyz};
  });

  // Reflectance of one smooth, lossless isotropic film on a semi-infinite
  // absorbing substrate using the characteristic matrix, exp(-i*omega*t).
  // See S. Byrnes, Multilayer optical calculations, 2016 (rev. 2020).
  // https://arxiv.org/abs/1603.02720
  function polarizedPower(y0, y2Re, y2Im, cosDelta, sinOverY1, y1Sin) {
    // Transfer substrate fields [1, Y2] to the front face. For evanescent
    // waves a common cosh factor has already been removed from all fields.
    const eRe = cosDelta + y2Im*sinOverY1;
    const eIm = -y2Re*sinOverY1;
    const hRe = y2Re*cosDelta;
    const hIm = y2Im*cosDelta - y1Sin;
    const nr = y0*eRe - hRe, ni = y0*eIm - hIm;
    const dr = y0*eRe + hRe, di = y0*eIm + hIm;
    return (nr*nr + ni*ni) / (dr*dr + di*di);
  }

  function reflectance(row, filmN, thickness, transverse2, y0s, y0p) {
    const longitudinal2 = filmN*filmN - transverse2;
    const length = 2 * Math.PI * thickness / row.nm;
    // sin(delta)/q remains finite at the critical angle, q = kz/k0.
    const q = Math.sqrt(Math.abs(longitudinal2));
    let cosDelta, sinOverQ;
    if (longitudinal2 < 0) {
      cosDelta = 1;
      sinOverQ = Math.tanh(length*q) / q;
    } else {
      cosDelta = Math.cos(length*q);
      sinOverQ = q === 0 ? length : Math.sin(length*q) / q;
    }

    // sqrt(epsilon_substrate - transverse^2), positive imaginary branch.
    const a = row.epsilonRe - transverse2;
    const magnitude = Math.hypot(a, row.epsilonIm);
    const qRe = Math.sqrt((magnitude + a) / 2);
    const qIm = row.epsilonIm / (2*qRe);
    const rs = polarizedPower(y0s, qRe, qIm, cosDelta, sinOverQ, longitudinal2*sinOverQ);
    // p-admittance of the substrate = epsilon/q = q + transverse^2 / q.
    const pRe = qRe * (1 + transverse2/magnitude);
    const pIm = qIm * (1 - transverse2/magnitude);
    const rp = polarizedPower(y0p, pRe, pIm, cosDelta,
      sinOverQ * longitudinal2/(filmN*filmN), sinOverQ * filmN*filmN);
    return (rs + rp) / 2;
  }

  function displayValues(xyz) {
    const [x, y, z] = xyz.map(v => v/white[1]);
    const linear = [
      3.2404542*x - 1.5371385*y - 0.4985314*z,
      -0.9692660*x + 1.8760108*y + 0.0415560*z,
      0.0556434*x - 0.2040259*y + 1.0572252*z
    ];
    const clipped = linear.some(c => c < 0 || c > 1);
    const rgb = linear.map(c => {
      const bounded = Math.max(0, Math.min(1, c));
      const encoded = bounded <= 0.0031308 ? 12.92*bounded : 1.055*bounded**(1/2.4) - 0.055;
      return Math.round(255*encoded);
    });
    const hex = "#" + rgb.map(c => c.toString(16).padStart(2, "0")).join("").toUpperCase();
    const [r, g, b] = rgb;
    const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
    let h = 0;
    if (delta) {
      if (max === r) h = (g - b)/delta;
      else if (max === g) h = (b - r)/delta + 2;
      else h = (r - g)/delta + 4;
    }
    const hsv = [(h*60 + 360)%360, max === 0 ? 0 : 100*delta/max, 100*max/255];
    // Lab is taken from the integrated XYZ, using the identically sampled
    // D65 perfect reflector for the reference white, before sRGB clipping.
    const epsilon = (6/29)**3;
    const [fx, fy, fz] = xyz.map((v, i) => {
      const relative = v/white[i];
      return relative > epsilon ? Math.cbrt(relative) : relative/(3*(6/29)**2) + 4/29;
    });
    return {hex, rgb, hsv, lab: [116*fy - 16, 500*(fx - fy), 200*(fy - fz)], clipped};
  }

  function sample({thickness, n, abbe = 50, angle = 0, outside = 1, dispersion = false}) {
    if (![n, thickness, angle, outside].every(Number.isFinite) || n <= 0 ||
        outside <= 0 || thickness < 0 || angle < 0 || angle >= 90 ||
        (dispersion && (!Number.isFinite(abbe) || abbe <= 0))) {
      throw new RangeError("Use finite positive indices, a nonnegative film thickness, an angle from 0 to below 90 degrees, and a positive Abbe number for dispersion.");
    }
    const radians = angle * Math.PI/180;
    const transverse2 = (outside * Math.sin(radians))**2;
    const y0s = outside*Math.cos(radians), y0p = outside/Math.cos(radians);
    // Two-term Cauchy approximation fitted to n_d and V_d (F,d,C lines).
    // The exact KeyShot dispersion function is outside this model.
    const invD2 = 1/587.6**2;
    const cauchyB = dispersion ? ((n-1)/abbe)/(1/486.1**2 - 1/656.3**2) : 0;
    const xyz = [0, 0, 0];
    const spectrum = grid.map(row => {
      const filmN = n + cauchyB*(1/row.nm**2 - invD2);
      if (filmN <= 0) throw new RangeError("This dispersion fit gives a nonpositive film index in the visible spectrum.");
      const power = reflectance(row, filmN, thickness, transverse2, y0s, y0p);
      for (let c = 0; c < 3; c++) xyz[c] += power * row.xyz[c];
      return [row.nm, power];
    });
    return {...displayValues(xyz), spectrum};
  }

  window.FilmOptics = Object.freeze({sample});
})();

