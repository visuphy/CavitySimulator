# Cavity Simulator

**Interactive design and analysis of standing-wave Gaussian optical cavities, in the browser.**

Cavity Simulator lets you build a laser resonator by dragging optical elements onto a canvas. It then computes the cavity's stability, its fundamental Gaussian eigenmode and its round-trip ABCD matrices as you edit. Tangential and sagittal planes are solved independently, so astigmatism from tilted mirrors, tilted plates and Brewster-angled media is handled automatically.

No installation or build step is needed. The simulator is a static web page that runs entirely in your browser.

➡️ **[Launch the simulator](https://visuphy.github.io/CavitySimulator/)** ⬅️

![Cavity Simulator screenshot](Screenshot.webp)

---

## Contents

- [Features](#features)
- [Getting started](#getting-started)
- [Using the simulator](#using-the-simulator)
- [Physics model](#physics-model)
- [Model scope](#model-scope)
- [File formats](#file-formats)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Third-party software](#third-party-software)
- [License](#license)

---

## Features

- **Drag-and-drop cavity builder:** mirrors, lenses, plates, crystals and user-defined ABCD elements.
- **Multi-mirror cavities:** any number of folding mirrors between the two end mirrors.
- **Live analysis:** stability, eigenmode, beam caustic and repetition rate update while you drag or type.
- **Astigmatic treatment:** separate tangential (T) and sagittal (S) solutions throughout.
- **Beam caustic plot:** beam radius along the full one-way path for both planes, with waist size and position.
- **Stability scans:** any number of 1D stability curves and 2D stability maps over any cavity parameter.
- **Matrix inspection:** round-trip, per-element and per-distance ABCD matrices.
- **Editable setup table:** every position, clear distance and element property in one place.
- **Undo and redo:** a 100-step history in which continuous drags and edits count as single steps.
- **Data export:** cavities as JSON, plot data as CSV, and plots as PNG images.
- **Pop-out plots:** the beam caustic and each stability plot can open in its own resizable window.

---

## Getting started

### Requirements

- A current version of Chrome, Edge, Firefox or Safari.
- Python 3, or any other static file server.
- An internet connection, used to load the [Plotly](https://plotly.com/javascript/) charting library (version 2.35.2) from its CDN.

### Using it online

The simulator is hosted on the VisuPhy website at **https://visuphy.github.io/CavitySimulator/**. The landing page gives an overview and hosts comments and discussion. Click the play button to open the simulator.

### Running locally

The simulator uses JavaScript modules, which browsers do not load from `file://` URLs. Serve the project folder over HTTP instead:

```bash
# from the project folder
python -m http.server 8000
```

Then open **http://localhost:8000/cavitysimulator.html** in your browser. The landing page is at **http://localhost:8000**.

Any static server works equally well (for example `npx serve`, or VS Code's Live Server extension).

The VisuPhy site header, footer and comments are loaded from the VisuPhy website, so they appear only on the hosted pages. A local copy runs the full simulator without them.

On first load you will see a two-mirror demo cavity: two spherical mirrors with R = 200 mm at 5° angle of incidence, 380 mm apart, at λ = 800 nm.

---

## Using the simulator

### Workspace layout

| Area | Purpose |
|---|---|
| **Title bar** | Undo/redo and JSON export/import |
| **Element bar** | Palette of optical elements to drag onto the canvas |
| **Cavity canvas** | Visual layout of the optical path, with the beam envelope overlaid |
| **Setup** | Wavelength (nm) and exact numerical editing of every element and distance |
| **Beam caustic** | Beam radius along the cavity for both planes |
| **Stability plots** | 1D scans and 2D maps of the stability parameter |
| **Credits** (bottom of the page) | Links to the about and discussion page, the source code and the original author |

### Building a cavity

1. Drag an element from the **element bar** onto the canvas.
2. Drag elements along the axis to reposition them, or type exact values into the setup table.
3. A valid cavity needs **at least two mirrors**. The first and last mirrors along the path are the **end mirrors**, and any mirror between them is a **fold mirror**. The canvas labels each one accordingly.
4. Every other element must sit between the end mirrors without overlapping a neighbour. If the layout is invalid, a message explains what needs fixing.

To change an element's type without deleting it, use the type button in its table row. Parameters the two types share keep their values.

### Setup table

The **λ** field in the Setup header sets the cavity wavelength in nanometres (default 800 nm).

The table lists elements in path order. Between each pair of elements is a **clear-distance row** (`d₁`, `d₂`, …) that you can edit directly.

- **z (mm):** the element's absolute position. For plates and crystals this is the entrance face.
- **Parameters:** every property of the element, such as radius of curvature, focal length, thickness, refractive index and angle of incidence.
- **Clear distance d:** the edge-to-edge gap from one element's exit face to the next element's entrance face. Editing `dᵢ` moves the next element and everything after it by the same amount, so all other gaps stay unchanged.
- **Actions:** change type, show the element's ABCD matrix, or delete the element.

### Canvas navigation

| Action | How |
|---|---|
| Pan | Drag on empty canvas space |
| Zoom | Mouse wheel (zooms around the pointer), or the `−` / `+` buttons |
| Frame all elements | **Fit** |
| Set the exact visible range | **Canvas settings** (gear icon) → Min / Max in mm (minimum span 10 mm) |
| Show or hide the beam envelope | **Canvas settings** → **Beam ±w** |
| Read the beam size at any point | Hover over the canvas to see position, w<sub>t</sub> and w<sub>s</sub> |
| Extend the workspace | Drag an element toward the left or right edge of the canvas |
| Multi-select | Ctrl/Cmd-click or Shift-click elements on the canvas or in the table |
| Remove everything | **Clear setup** |

When several elements are selected, dragging any one of them moves the whole selection.

### Beam caustic

The caustic plot shows the tangential and sagittal beam radii, w(z), along the one-way path from the first end mirror to the last. Element positions are marked on the plot. Summary labels report each plane's stability parameter and the waist size w₀ and its position. The **Points** field (20 to 5000, default 260) sets the sampling density. If a plane is unstable, it has no confined eigenmode and is left out of the plot.

### Stability plots

Click **+ Plot** to add a stability plot. You can add as many as you like. The scan parameter can be any element position, any clear distance or any element property.

- **1D scan:** plots P<sub>t</sub> and P<sub>s</sub> against one parameter. The stable band |P| < 1 is shaded, and a dotted line marks the parameter's current value. Uses 10 to 2000 samples (default 140).
- **2D map:** a heatmap of P over two parameters for the plane you choose. Unstable or invalid configurations appear as dark cells, and a marker shows the current setup. The grid is 8 to 120 points on each axis (defaults 58 × 42).

### Round-trip matrix

The **Round-trip matrix** button opens a summary of the full cavity:

- one-way and round-trip optical path length,
- repetition rate,
- the tangential and sagittal round-trip ABCD matrices, each with its stability parameter P and determinant.

The reference plane is immediately after reflection at the first end mirror. The matrix buttons in the setup table show the transform of a single element or a single free-space distance.

### Status bar

Labels under the canvas give a summary at a glance: overall stability (both planes must be stable), repetition rate f<sub>rep</sub>, and the stability parameters P<sub>t</sub> and P<sub>s</sub>. If the layout is invalid, **Needs attention** appears instead.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` or `Ctrl/Cmd + Y` | Redo |
| `Delete` / `Backspace` | Delete the selected elements (ignored while you are typing in a field) |

---

## Physics model

### Unfolded standing-wave path

The cavity is a one-dimensional sequential optical path. A cavity such as

```text
M1 → E1 → M2 → E2 → M3
```

is evaluated as one full round trip:

```text
M1 → E1 → M2 → E2 → M3 → E2 → M2 → E1 → M1
```

Fold mirrors therefore act on both the forward and the return pass. For each transverse plane the round-trip matrix is

```text
M_rt = M_first · M_backward · M_last · M_forward
```

with the reference plane immediately after reflection at the first end mirror.

### Element matrices

Inside media the simulator uses reduced ABCD matrices (free-space-equivalent distance L/n), so the vacuum wavelength applies everywhere. θ is the external angle of incidence and θ′ = arcsin(sin θ / n) is the internal angle.

| Element | Parameters | Matrix |
|---|---|---|
| Spherical mirror | R, θ | C<sub>T</sub> = −2 / (R cos θ), C<sub>S</sub> = −2 cos θ / R |
| Flat mirror | θ | Identity |
| Thin lens | f | C = −1 / f |
| Generic ABCD matrix | A, B, C, D | As entered; zero thickness; the same in both planes |
| Plane-parallel plate | L, n | B = L / n |
| Tilted crystal | L (along the beam), n, θ | B<sub>S</sub> = L / n, B<sub>T</sub> = (L / n)(cos θ / cos θ′)² |
| Tilted plate | t (face-normal thickness), n, θ | As tilted crystal, with path length L = t / cos θ′ |
| Brewster crystal | L (along the beam), n | θ = arctan n, giving B<sub>S</sub> = L / n, B<sub>T</sub> = L / n³ |
| Brewster plate | t (face-normal thickness), n | As Brewster crystal, with L = t·√(1 + n²) / n |

### Stability and eigenmode

For each plane the stability parameter is

```text
P = (A + D) / 2
```

and the plane is stable when |P| < 1. For a stable plane, the fundamental (TEM₀₀) Gaussian eigenmode is the self-consistent solution of

```text
q = (A q + B) / (C q + D)
```

The mode is then propagated through the cavity to give the beam radius

```text
w = √( −λ / (π · Im(1/q)) )
```

### Optical path length and repetition rate

```text
OPL_one-way = Σ free-space gaps + Σ n · (along-beam path in each medium)
f_rep       = c / (2 · OPL_one-way)
```

f<sub>rep</sub> is also the cavity's free spectral range.

### Distance convention

For adjacent elements *i* and *i + 1* in path order:

```text
dᵢ = z₍ᵢ₊₁₎ − (zᵢ + extentᵢ)
```

Mirrors, thin lenses and generic matrices have zero extent. Plates and crystals extend over their along-beam length. For tilted and Brewster plates, that length comes from the face-normal thickness and the internal propagation angle.

---

## Model scope

Cavity Simulator computes the **fundamental Gaussian mode of linear, standing-wave cavities in the paraxial approximation**. Keep the following in mind when you interpret results:

- **Unfolded geometry:** the cavity is an unfolded 1D path. Fold angles enter only through each element's angle of incidence; the physical 2D/3D layout is not computed.
- **Fold mirrors:** a fold mirror applies the same angle of incidence on the forward and return passes.
- **Generic matrices:** a generic ABCD element applies the same matrix in both planes.
- **Not modelled:** apertures and diffraction loss, gain, thermal lensing, polarization, coating phase, higher-order transverse modes, and ring (travelling-wave) cavities.

---

## File formats

### Cavity files (JSON)

The **Export** button in the title bar saves the current cavity as `cavity-simulator.json`, and **Import** loads one back. All quantities are in SI units: metres, and degrees for angles.

```json
{
  "wavelength": 8e-7,
  "view": { "min": 0, "max": 0.47 },
  "elements": [
    { "id": "…", "type": "sphericalMirror", "label": "M1", "z": 0.04, "props": { "R": 0.2, "angleDeg": 5 } },
    { "id": "…", "type": "sphericalMirror", "label": "M2", "z": 0.42, "props": { "R": 0.2, "angleDeg": 5 } }
  ]
}
```

| Element `type` | `props` |
|---|---|
| `sphericalMirror` | `R`, `angleDeg` |
| `flatMirror` | `angleDeg` |
| `thinLens` | `f` |
| `genericMatrix` | `A`, `B`, `C`, `D` |
| `plate` | `L`, `n` |
| `tiltedCrystal`, `tiltedPlate` | `L`, `n`, `angleDeg` |
| `brewsterCrystal`, `brewsterPlate` | `L`, `n` |

A file must contain an `elements` array and a positive `wavelength`. Fields not listed here are ignored on import.

### Plot data (CSV)

| Plot | Columns |
|---|---|
| Beam caustic | position (mm), w_t (µm), w_s (µm) |
| 1D stability scan | scan parameter, P_t, P_s |
| 2D stability map | X parameter, Y parameter, P for the selected plane, stable (true/false) |

To save any plot as a PNG image, use the camera icon in its toolbar.

---

## Project structure

```text
index.html             Landing page: overview, launch button, comments
intro_style.css        Landing page styling
cavitysimulator.html   Simulator page layout and dialogs
styles.css             Simulator styling
Screenshot.png/.webp   Preview image for the landing page and README
ThirdPartyLicenses.txt Licenses of third-party software
LICENSE                MIT license
js/
  app.js               Start-up, undo/redo and wavelength controls, status bar, matrix dialogs, import/export
  model.js             Element definitions, cavity state, selection, undo/redo history
  physics.js           ABCD matrices, cavity validation, stability, eigenmode, caustic, parameter scans
  canvas.js            Interactive SVG cavity canvas
  ui.js                Element palette and setup table
  plots.js             Beam caustic and stability plots (Plotly)
  docking.js           Pop-out plot windows
```

The code is plain JavaScript (ES modules) with no framework, and it needs no build tools or package installation.

---

## Contributing

Contributions are welcome. Please open an [issue](https://github.com/visuphy/CavitySimulator/issues) to report a bug or suggest a feature, or submit a pull request. For significant changes, please open an issue first to discuss them.

---

## Third-party software

Cavity Simulator uses [Plotly.js](https://plotly.com/javascript/) for plotting and [Font Awesome](https://fontawesome.com) for icons. Their licenses are listed in [ThirdPartyLicenses.txt](ThirdPartyLicenses.txt).

---

## License

This project is distributed under the [MIT License](LICENSE). See the `LICENSE` file for details.
