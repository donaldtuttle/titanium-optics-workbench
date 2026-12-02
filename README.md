# Titanium Optics Workbench

Explore how a thin oxide film changes the color of titanium. Adjust the coating thickness, refractive index, or viewing angle and see the result on a swatch, a shader ball, and a reflectance graph.

**[Open Titanium Optics Workbench in your browser](https://donaldtuttle.github.io/titanium-optics-workbench/)**

**For offline use:** [Download Titanium Optics Workbench](https://github.com/donaldtuttle/titanium-optics-workbench/raw/refs/heads/main/Titanium-Optics-Workbench.html), then open the saved HTML file in a desktop browser. The shader ball, spectral comparison, KeyShot builder, and illustrated guide work offline.

[Read the illustrated guide](./Titanium-Optics-Workbench-User-Guide.pdf)

## A two-minute classroom demo

1. Open **Color picker**, choose **Shader ball**, and use **Reset** to start at 145 nm thickness, 0° viewing angle, and film IOR 2.60. The swatch reads violet (`#7F53CB`).
2. Choose film IOR **2.00**, leaving the thickness and viewing angle unchanged. The swatch turns gold (`#D6C168`). Tap the shader ball near the rim to see the effect of viewing angle.
3. Use **Reset**, then **Compare IOR 2.00 / 2.60** and **Probe largest change**. At 570 nm the two films reflect about 58% and 3% of the light, respectively. **Save comparison JSON** captures both recipes and spectra.

## KeyShot material export

Open **MLO export** to download a Python builder with your current film settings. Its first run in KeyShot Studio 2026.3 needs two scene materials with the same titanium substrate and matching two-layer Multi-Layer Optics specifications. Set the coating thicknesses to 50 nm and 100 nm. The builder uses that difference to calibrate thickness and save a reusable profile. The PDF walks through the material setup and the **Local test** tab includes the checks.

The browser simulation and file generation run locally. Native `.kmp` creation and re-import still need verification inside KeyShot Studio 2026.3.

## Run offline

Download the repository ZIP from **Code → Download ZIP**, extract it, and open **Titanium-Optics-Workbench.html** in a desktop browser. This self-contained edition includes the shader ball, export builder, and illustrated guide.

## Run the editable source locally

Open a terminal in the folder containing `index.html`. A local web server lets the source edition load its Python template. With Python 3 installed, run the command for your system.

**Windows**

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

**macOS or Linux**

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local workbench](http://127.0.0.1:8000/). Press Ctrl+C in the terminal to stop the server.

## Publish on GitHub Pages

This repository publishes the root of the `gh-pages` branch. To release an update, merge the tested changes from `main` into `gh-pages` and check the **pages build and deployment** run. For your own fork, select the publishing branch and **/ (root)** under **Settings → Pages → Deploy from a branch**.

## Optical data

- The simulation uses measured titanium optical constants from P. B. Johnson and R. W. Christy (1974), via the CC0 refractiveindex.info database. [Original paper](https://doi.org/10.1103/PhysRevB.9.5056) · [Titanium data](https://refractiveindex.info/?shelf=main&book=Ti&page=Johnson)
- The bundled color tables use 5 nm subsets of the CIE 1931 2° standard observer and standard illuminant D65 from CIE (2019), reproduced under CC BY-SA 4.0. [Standard observer](https://doi.org/10.25039/CIE.DS.xvudnb9b) · [D65](https://doi.org/10.25039/CIE.DS.hjfjmt59) · [Dataset license](https://creativecommons.org/licenses/by-sa/4.0/)
