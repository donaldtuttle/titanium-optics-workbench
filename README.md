# Titanium Optics Workbench

How can the same 145 nm coating on titanium look gold or violet? Change the oxide film’s refractive index and watch the reflected spectrum shift. Use the shader ball to see how the same finish changes from the center to the rim.

**[Open the workbench](https://donaldtuttle.github.io/titanium-optics-workbench/)** · [Download the offline edition](https://github.com/donaldtuttle/titanium-optics-workbench/raw/refs/heads/main/Titanium-Optics-Workbench.html) · [Read the illustrated guide (PDF)](./Titanium-Optics-Workbench-User-Guide.pdf)

![Two simulated titanium shader balls with the same 145 nm oxide coating. Film IOR 2.00 gives gold (#D6C168), and 2.60 gives violet (#7F53CB).](docs/workbench-preview.png)

## Try it in two minutes

1. In **Color picker**, choose **Original film** under **Swatch blend**, select **Shader ball**, and click **Reset**. With a 145 nm film at 0° and a refractive index (IOR) of 2.60, the swatch reads violet (`#7F53CB`).
2. Click the **2.00** film-index preset. The swatch turns gold (`#D6C168`). Tap near the rim of the ball to sample the finish at a steeper angle.
3. Click **Reset**, then **Compare IOR 2.00 / 2.60** and **Probe largest change**. At 570 nm, the gold film reflects 58.1% of the light and the violet film reflects 3.3%. **Save comparison JSON** records both film recipes and their spectra.

For a class without internet access, download the offline edition above and open the saved HTML file in a desktop browser. The shader ball, spectral comparison, KeyShot builder, and illustrated guide are all included.

## Take a finish into KeyShot

In **MLO export**, download the Python builder for your current film settings. On the first run in **KeyShot Studio 2026.3**, give it two independent Multi-Layer Optics materials with the same titanium substrate and named coating. Set one coating to **50 nm** and the other to **100 nm**, keeping everything else identical. The builder uses the pair to calibrate thickness and save a reusable profile.

The browser preview and builder download work locally. Creating a native `.kmp` and re-importing it still need verification in KeyShot Studio 2026.3. The [illustrated guide](./Titanium-Optics-Workbench-User-Guide.pdf) walks through the material setup.

## Contributing and reuse

[Report an issue](https://github.com/donaldtuttle/titanium-optics-workbench/issues) or [read the contributor guide](CONTRIBUTING.md) to run the editable source and check a change.

The original workbench code is available under the [MIT License](LICENSE). The titanium measurements and CIE color tables have their own terms. See [optical data sources and licenses](THIRD_PARTY_NOTICES.md).
