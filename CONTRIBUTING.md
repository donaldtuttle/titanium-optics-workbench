# Contributing to Titanium Optics Workbench

## Report a problem

[Open an issue](https://github.com/donaldtuttle/titanium-optics-workbench/issues) with the steps you took, what you expected, and what you saw. Include your browser and whether you used the live site or the offline HTML. For a color discrepancy, include your film settings or comparison JSON.

## Run the editable source

From the folder containing `index.html`, start a local server to preview the editable source.

**Windows**

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

**macOS or Linux**

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local workbench](http://127.0.0.1:8000/). Press Ctrl+C in the terminal to stop the server.

## Check a change

- For optics or display changes, run the [two-minute demo](README.md#try-it-in-two-minutes) and compare the HEX values and the 570 nm readings.
- For changes that affect the standalone edition, update `Titanium-Optics-Workbench.html` alongside the editable source. Open the saved HTML directly, disconnect from the network, and try the feature again.

Open a pull request against `main` with the change and the checks you ran.

## Publish a site update

The live workbench is served from the root of `gh-pages`. After testing a site change on `main`, merge it into `gh-pages` and check the **pages build and deployment** run under **Actions**. Open the [live workbench](https://donaldtuttle.github.io/titanium-optics-workbench/) and try the changed feature.

To host a fork, choose **Deploy from a branch** under **Settings → Pages**, then select the branch containing the app and **/ (root)**.
