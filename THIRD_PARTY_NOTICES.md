# Optical data sources and licenses

The workbench uses measured optical constants for its titanium substrate and CIE tables to convert the modeled reflectance spectrum into display colors. Both the editable source and the standalone HTML include these datasets.

## Titanium optical constants · CC0 1.0

The substrate uses room-temperature refractive index and extinction coefficient measurements (n, k) from P. B. Johnson and R. W. Christy, “Optical constants of transition metals” (1974). The workbench selects entries from the titanium table and linearly interpolates them across the modeled wavelengths. The refractiveindex.info database provides the data under CC0 1.0.

[Original paper](https://doi.org/10.1103/PhysRevB.9.5056) · [Titanium dataset](https://refractiveindex.info/?shelf=main&book=Ti&page=Johnson) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

## Color matching and daylight · CC BY-SA 4.0

The International Commission on Illumination (CIE), Vienna, published both datasets in 2019. The workbench combines their values in one table, selecting every fifth nanometer from 380 through 780 nm. These 5 nm subsets are distributed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/).

- [Colour-matching functions of CIE 1931 standard colorimetric observer (2°)](https://doi.org/10.25039/CIE.DS.xvudnb9b)
- [CIE standard illuminant D65](https://doi.org/10.25039/CIE.DS.hjfjmt59)
