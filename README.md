# StructuralSketcher

Vector editor for structural geology cross-sections: digitize layers,
faults, topography and dip data over an imported image or from scratch, then
measure, split, extend, transform and export the section.

**Live app:** https://mauricespinoza.github.io/StructuralSketcher/

## Running it

Single self-contained `index.html` — no build step, no dependencies, no
network access except optional features: Google Drive (below), which
loads Google's sign-in and picker scripts only once it is set up, the DEM topography of the shapefile import (below), the Esri basemaps of the map view and the 3D view (three.js from a CDN, DEM and imagery tiles). GeoTIFF, MBTiles and PMTiles rasters on the map are read with built-in code, offline. Open it directly from disk (double-click) or
serve it with any static file server:

```bash
python3 -m http.server 8080   # then open http://localhost:8080
```

## Interface

Oriented for both desktop (mouse + keyboard) and tablet (touch + pencil):

- **Header** — logo, document name, file (new/open/save/save as), image
  import, data import (shapefile/SEG-Y), map, 3D view and DEM topography, **Export** (menu: SVG, PNG,
  JPG, 3D shapefile), **Versions** (drop-down list of
  saved snapshots), and toggles for the tool rail, side panels, fullscreen
  and settings.
- **Second bar** — vertical exaggeration, zoom, zoom-to-extent, icon
  toggles for grid, labels, frame, scale bars and fills, plus a separate
  *measure & build* button bar: Ruler, Fault throw, Calibrate, Image and
  Create beds (layer cake).
- **Tool rail** (left, resizable, collapsible groups) — Pan/Select/Lasso;
  **Add** Layer, Fault or Topography (with snapping); **Dip & Kink**;
  **Edit** (vertices, drag, transform, split, extend, smooth, simplify,
  resample, join, duplicate); **Restore** (Fault Parallel Flow and
  flexural-slip unfolding); **Forward modeling** (Parallel flow, Bend fold,
  Propagation, Trishear, Simple shear). Each tool's options appear only
  while it is active.
- **Canvas** — the section itself; Undo/Redo, Finish/Discard/
  Delete and zoom buttons in a strip on its left, clear of the elevation axis.
- **Side panels** (right, collapsible) — Properties of the current
  selection, Units, Unit polygons, Images & scale and a Line-Length table.
- **Footer** — live readouts: cursor position, elevation, scale status,
  measurement, angle, tool hint and last action.

Drawing and editing helpers:

- **Vertices** (X): drag a vertex; double click, Alt+press or the **Add
  vertices** option inserts one on a segment (press and drag in one
  gesture), and a click past an end extends the line; right click deletes.
- **Faults / Horizons** buttons at the top of the Properties panel hide or
  show every fault or every horizon of the section at once (one undo).
- **Select all** (Ctrl+A): every visible line and dip (the Select filter
  in the rail restricts it to lines or dips). With several lines selected,
  Properties offers **Type (all)** to make them all Fault, Horizon,
  Contact… at once.
- **Copy / cut / paste** (Ctrl+C / Ctrl+X / Ctrl+V, ⌘ on Mac, or the
  context menu) of the selected lines and dips, through the system
  clipboard, so they can go to another tab or project. A paste lands in
  the same section coordinates; pasting again in the same document offsets
  the copies so they don't hide the original. One undo per paste.
- **Drag** (J), as in GISDraw: pull one vertex and its neighbours follow
  less and less along the line (½·(1 + cos πt)); at 100 % reach the
  gradient ends at the line's ends, which stay fixed — less is more local
  ([ and ] keys). Coincident vertices of other lines (a layer ending on a
  fault) move with it (**Move joined**), and the vertex snaps to other
  lines' vertices. One undo per drag.

- **Shift while drawing** a line constrains the active segment to 0°, 45°,
  90°… (true angles in section space, as the angle readout reports them).
- **Transform** on one or more selected lines shows a box with corner
  handles (Shift keeps the proportions, so nothing is distorted), edge
  handles, a circular-arrows handle on top that rotates everything around
  the pivot — by default the centre of the selection; drag it to move the
  axis — with Shift for 15° steps, and a live angle/scale readout.

On touch devices (or a mouse+touchscreen hybrid), controls grow to
44px-class tap targets automatically. The header always fits: below 1240px
it drops the app name, below 1060px the button labels, and below 720px (phones)
it takes two rows and the tool rail and side panels open over the section, one
at a time.

**Settings** (gear) — default symbols grouped by type with a live preview,
keyboard shortcuts and About. Changes apply and are saved as you edit.

## Data

Projects save as `.sketch.json` (Save / Save as…, Ctrl+S / Ctrl+Shift+S);
`Open` loads one back. Dip data exports to CSV.

### Google account and Drive

As in GISDraw, the **Google** button in the header (next to Save as) signs
in with a Google account and opens, imports and saves projects in Google
Drive through the Drive API:

- **Save to Drive…** — the first time, pick a folder (My Drive or a shared
  drive) in the Google picker and a file name; from then on **Save**
  (Ctrl+S) updates that Drive file. **Save in another folder…** makes a new
  copy elsewhere. The file is the same self-contained `.sketch.json`.
- **Open / import from Drive…** — a project (`.json`) opens and stays
  linked to its Drive file; an image is imported to trace over; a
  shapefile (`.shp` + `.dbf`/`.prj`…, several files at once) or a SEG-Y
  goes through the usual data import.

Setup (once): the app ships no keys of its own. In
[Google Cloud Console](https://console.cloud.google.com) create a project,
enable **Google Drive API** and **Google Picker API**, and create an
**OAuth client ID** of type *Web application* whose authorized JavaScript
origin is the app's origin (e.g. `https://mauricespinoza.github.io`). Paste
it in *Google account → Setup*. An optional **API key** lets you open files
shared with "anyone with the link" without signing in. The app requests
the `drive.file` scope: it only sees the files it creates or that you pick.
Sign-in needs the app served over http(s) — it does not work from a
`file://` copy opened by double click. The access token lives in memory
(Google renews it hourly); only the setup, the last folder and the account
name are remembered in the browser. The section exports as a
vector SVG or a PNG image of the current view, including unit-polygon fills.

### Importing georeferenced data

**Import data** (header) or the **Imported data** panel — or drop the files
on the canvas:

- **Shapefiles**, 2D or 3D (PointZ, MultiPointZ, PolyLineZ, PolygonZ and
  their M variants): select the `.shp` with its `.dbf` and `.prj` — several
  layers at once — and optionally an ArcGIS `.lyr` for the symbology. Every
  feature is projected square onto a **section trace** set on a map preview
  (fitted automatically to the polylines/polygons of an exported section,
  or drawn with Shift+drag, its ends dragged or typed): distance along the
  trace becomes the section's horizontal axis and Z (or a numeric attribute
  such as depth) its elevation. A max-distance swath filters scattered
  data (e.g. a seismic catalogue); with a Mercator or geographic `.prj`
  distances are corrected for the scale factor so they are true metres, in
  the same scale as Z. Polylines become editable lines (horizon, fault,
  topography… by name or by choice); points and polygons become reference
  layers drawn under the lines, with size, opacity and per-class colours in
  the Imported data panel. Points with `dip` and `azimuth` (dip direction)
  fields can also become dip symbols with the apparent dip in the section.
  The trace is stored with the section, so later imports share its
  distances. When the polylines/polygons bend in plan view (a kinked
  section, as MOVE builds them) the trace follows them and distance is
  the chainage along it, so data around the kinks is not shifted; points
  can also be projected along a given azimuth instead of square. Each
  layer is reprojected from its own `.prj` (geographic, Mercator,
  UTM/Transverse Mercator; no datum shift) and has its own Z units and
  depth sign (guessed against the section), and the dialog shows each
  layer's median distance to the trace and Z range to catch mismatches.
- **Symbology**: unique-value classes of a `.lyr` (e.g. MOVE's
  `MoveSymbologyForESRI.lyr` on the `Type` field) are read from the file's
  serialized ArcObjects (colours, marker sizes); without one, MOVE's
  `colorval` attribute colours each feature.
- **SEG-Y** (`.sgy`/`.segy`, rev 0/1/2, big- or little-endian, IBM/IEEE
  float, int32/int16/int8 samples) becomes an image of the section with the
  StructuralWorks palettes, clip and gain. Trace spacing comes from the
  trace-header coordinates; if the section has a trace, the line can be
  placed on it by those coordinates. The vertical axis is two-way time,
  depth converted with a constant velocity, or depth.

## Seismic processing (SEG-Y)

For interpretation of 2D post-stack lines, not for re-processing them.
**Images → Process…** on a SEG-Y image opens a panel that runs a chain of
steps on the original amplitudes (kept in the browser's IndexedDB; if they
are missing the panel asks for the `.sgy` again). Every step is a pure
function: the original is never changed, and **Create image** adds the result
as a new image in the same place, named with a 3-letter prefix for the last
step (AGC-, BPF-, ENV-, COS-, COH-, FXD-, FKF-, DIP-, SOF-, DEP-…). A locked
image (🔒) cannot be moved, resized, recalibrated or deleted with Del. Slow steps run in a Web Worker with a
progress bar and can be cancelled.

**Import QC.** The import dialog shows the full text header (EBCDIC or ASCII),
samples, interval, format, CDP / trace / coordinate ranges and trace spacing,
lets you choose the coordinate bytes (auto: CDP X/Y 181/185, else source
73/77; source; group 81/85; or custom bytes, scalar at byte 71) and flip the
display polarity. It also reads the line direction from the first and last traces
(azimuth, e.g. "ESE → WNW") and, unless you choose "As recorded", places the
line with West on the left (South on the left for N–S lines); SEG-Y traces are
stored in acquisition order, which may run East → West. On an existing
section trace the trace sets the direction. **Import data** and **Import image** both accept
`.sgy`/`.segy`.

**Levels.** Steps are labelled by how much they can change the
interpretation:

- **Basic** — polarity, AGC, tⁿ gain, trace normalization, zero-phase
  Butterworth band-pass, envelope, instantaneous phase, cosine of phase,
  instantaneous frequency. They act trace by trace and do not move events.
- **Advanced** — coherence (semblance with a dip scan), FX-decon, f-k dip
  filter, local dip (structure tensor), structure-oriented filter (mean,
  median or diffusion along the dip, edge preserving) and time → depth
  (constant, linear or tabulated interval/RMS velocities, Dix). They mix
  traces laterally or change the vertical axis, so they can create or erase
  continuity, faults or dips. Each card in the panel says how.

**Recommended workflow.** QC on import → gain (AGC or tⁿ) → band-pass (check
the mean spectrum) → f-k and/or FX-decon only if coherent or random noise
hides the reflectors → structure-oriented filter if needed → attributes
(cosine of phase for continuity, coherence for faults; coherence can be
overlaid on the amplitude in the preview) → time → depth. Compare each Advanced result with the input before
interpreting it.

**Exports.**
- **Export SEG-Y…** writes the result with the original text, binary and
  trace headers; only the sample interval, number of samples and format (IBM
  if the source was IBM, else IEEE) change. Depth sections store metres ×
  1000 in the interval field, the convention the importer reads as depth.
- **Export figure…** writes PNG or SVG with time/depth and trace/CDP/distance
  axes, a colour bar, a title and the vertical exaggeration written on the
  figure (V.E. at a chosen velocity for time sections).
- **Save chain / Load chain** stores the steps and parameters as JSON, so a
  result can be reproduced.

Tests for the processing code run with `node --test tests/*.test.mjs`
(Node 20+, no dependencies).

## Map view (split screen or second window)

**Map** (header) opens a map **docked above the section** — a horizontal
split; drag the divider to resize it (double click resets). **⧉** moves the
map to **its own window**, which can be dragged to another screen; **Dock**
puts it back, and closing that window hides the map. The map shows:

- **Basemaps**: Esri World Imagery, Topo, Street, National Geographic,
  Hillshade and shaded relief (online), with optional place names — or none,
  offline.
- **Contours** (checkbox): contour lines computed in the browser from the
  free Terrarium DEM (AWS Open Data, ~30 m, needs internet), as in
  FieldDraw. The steps follow the zoom — from zoom 9: 1000/2000 m, 500/1000,
  200/1000, 100/500 (zoom 12–13), 50/250, 20/100 (zoom 15+) — thin lines
  at the first value, thicker and labelled at the second. Tiles are
  contoured with a one-sample margin from their neighbours, so the lines
  join across tile edges. Nice over the Hillshade basemap.
- **Your rasters** (**+ Raster**, **Layers**, or drop the files on the map
  or the section), read from disk — nothing is uploaded. **They are saved
  inside the project**: Save / Save as / Drive embed the original files
  (the `.tif` with its `.tfw` / `.prj`, the `.mbtiles`, the `.pmtiles`) as
  base64 in the `.sketch.json` (`map_rasters`), with each layer's
  visibility, opacity, style and order, and opening the project brings
  them back (the map opens if it was closed). The embedded total is capped
  at ~200 MB — a JSON text can't hold much more — so a bigger raster is
  not embedded: it is listed in the status bar and must be loaded again
  after opening. **They also come back when the app is reopened**: the
  autosave (localStorage, a few MB) can't hold them, so the original files
  are kept as well in the browser's IndexedDB storage (hundreds of MB, no
  base64), with the order, visibility, opacity, style and CRS, and are
  restored at start-up. That copy always mirrors the open project — adding,
  removing or restyling a raster updates it, opening another project or a
  new one replaces it — and a raster that can't be read at start-up is kept
  for the next time rather than dropped. (A project too large for
  localStorage is likewise autosaved to IndexedDB instead of switching
  autosave off.) Formats:
  - **GeoTIFF** (`.tif`, plus its `.tfw` world file and `.prj` if it has
    them): classic or BigTIFF, strips or tiles, uncompressed, LZW,
    Deflate, PackBits, JPEG or WebP, predictors 2 and 3, 8–64-bit integer
    or float samples. It is read in parts (a multi-GB file is not loaded
    whole) into an image of at most ~4096 px, from the smallest internal
    overview that is detailed enough. The coordinate system comes from the
    GeoKeys (EPSG, or a user-defined Transverse Mercator) or the `.prj`; if
    neither tells, the map asks for an EPSG code (default: the trace's).
    A single-band DEM is drawn as hillshade, color relief or a gray
    stretch; GDAL's nodata is transparent.
  - **MBTiles** (raster: PNG/JPEG/WebP): an SQLite reader of its own looks
    each tile up through the `(zoom_level, tile_column, tile_row)` index —
    plain `tiles` table or the normalized `map` + `images` schema — reading
    only the pages it needs, so big files open instantly.
  - **PMTiles** v3 (raster; gzip or uncompressed directories): read by
    ranges straight from the file.

  Vector tiles (MVT/pbf) are not supported. Each layer has visibility,
  opacity, order and zoom-to.
- **The section trace** (red) with its end labels; the stretch of the
  section currently on screen is highlighted in yellow.

**Synchronized cursors**: moving the cursor over the section moves a cyan
marker along the trace, at the same distance *s* (with a tick square to
the trace); with **Follow** on, the map pans to keep it in view. Moving the
cursor over the map projects it onto the trace and marks that *s* on the
section with a dashed vertical line (the readout under the map gives the
distance off the trace). And what the map is **looking at** — the centre
of the map view, marked with a magenta crosshair — is projected onto the
trace and shown on the section as a **magenta dot**, on the topography line
when there is one (otherwise on the top edge); it follows as you pan the
map.

**Contacts and faults on the map**: with **Add Layer** or **Add Fault**
active (the same rail buttons as on the section), clicking on the map
draws the line there instead — double click, Enter, right click or a long
press finishes; Backspace removes the last point; Esc cancels; on a tablet
the *Finish line* bar does the same. Map lines belong to the project (not
to a section), are stored in lon/lat (`map_lines` in the `.sketch.json`)
and every change is undoable. Click one to select it (Del deletes it);
right-click (long-press) for **Rename…**, **Make it a fault / contact**,
**Project onto a section…** and **Delete**. The **Lines** checkbox shows or
hides them.

- **Map crossings** (button in the visibility group of the second bar):
  where each visible map line crosses the active section's trace — a
  triangle on the topography line (or at the top edge without one), a short
  dashed seed below it and the line's name. A folded contact crosses
  several times, and each crossing is marked. The marks go into the **SVG**
  (as a `map-crossings` group) and **PNG** exports while the button is on.
- **Project** (second bar) gets a *Source*: the selected lines and dips of
  the section (as before) or the **contacts & faults drawn on the map**,
  onto any section with a trace, the active one included. Each map line is
  densified and the parts within the *max. distance* of the trace are
  projected — **orthogonally**, or **along a trend/plunge** (plunge positive
  downwards; the elevation changes by distance travelled × tan plunge, the
  same convention as between sections). Elevations come from a single-band
  DEM GeoTIFF loaded on the map where it covers the line, otherwise from the
  online DEM chosen in **Topo** (Terrarium or OpenTopography); points with
  no elevation cut the line rather than being invented. The result is new
  editable layers/faults named "… (map)", with the fault's sense, in one
  undo step.

**Point layers with 3D data** (**Points…** in the map bar, the map's
right-click menu, **Import data**, or drop the files on the map or the
section): earthquake catalogues, stations, samples, wells…

- **Import** a CSV / TXT (a header row; comma, semicolon, tab or space
  separated), a GeoJSON (Point / MultiPoint) or a point shapefile
  (`.shp` + `.dbf` + `.prj`). The dialog guesses the X / longitude,
  Y / latitude and Z columns, the coordinate system (EPSG code or WKT:
  geographic, Mercator, UTM / Transverse Mercator), whether Z is a depth
  (+ down) or an elevation (+ up) and its units (km / m); Z can also be
  left out or taken from the DEM. **Depth from the surface** turns depths
  measured from the ground into real elevations: the DEM elevation at each
  point's X, Y minus its depth (the elevation used is kept as a
  `surface elev (m)` field; at sea the reference is the sea surface).
  A **filter** keeps only the points inside a longitude / latitude range
  (typed, the data extent or the map view) or inside a polygon drawn on
  the map (the map frames the file's points and shows them while you
  draw; click the vertices, then Use polygon, double-click, Enter or
  right-click closes it); its outline stays on the map with the layer. A date column also gives a numeric
  "… (year)" field. Points are stored in lon/lat with Z in metres
  (`map_points` in the `.sketch.json`) and every change is undoable.
- **Symbology** by a numeric field (or Z / depth): colour ramp (Turbo,
  Viridis, Magma, Inferno, heat, Spectral, Blues, Greys), size range, or
  both, with min/max, opacity and outline. Click a point to read its
  attributes in the status bar.
- **Project onto a section** (right-click a point, the ⟂ button of the
  Points box, or **Project map points…** in the Imported data panel): the
  points within a swath half-width of the chosen section's trace are moved
  onto it — orthogonally or along a trend/plunge — and keep their Z. The
  dialog counts them live. The result is a reference layer of the section
  that keeps the points' numeric attributes and the distance to the trace;
  **Re-project** repeats it after the trace changes.
- On the profile, that layer can be **symbolized by a field** (colour and/or
  size, with a legend in the corner) and its **density interpolated**: a
  Gaussian kernel density estimate of the points' position in real metres
  (not affected by the vertical exaggeration), with an automatic
  (Silverman) or chosen bandwidth and cell, optionally **weighted** by a
  field or by the energy of a magnitude (10^1.5·M), drawn with a colour
  ramp and optional isolines. Points, density, isolines and legends go into
  the PNG and SVG exports.
  **Export PNG…** (under the density options) writes only the interpolated
  density — with its isolines, the section's topography and, if ticked,
  the points with their symbology — on a transparent background, without
  frame or axes, to lay it over
  another figure; choose the extent (section frame, current view of the
  profile or density extent, optionally cropped between two depths in km),
  the size (pixels, or a print width in cm), the resolution in dpi (written
  in the PNG) and the vertical exaggeration; the dialog reports the extent
  in metres.

**3D view** (**3D** in the header or the map bar), as in the DEM 3D Viewer
plugin: the area of the project's data (or what the map shows) with the
DEM — a DEM GeoTIFF loaded on the map where it covers, otherwise the free
Terrarium tiles — and Esri World Imagery / Topo / Hillshade draped on it
(or a colour relief computed offline); the point layers at their 3D
position with their symbology (hover one for its attributes); the map's
contacts and faults on the DEM; and every section with a trace standing
along it, bends included: its frame, its lines and its images (a SEG-Y
or a scanned section). Labelled longitude / latitude / elevation box,
vertical exaggeration, surface transparency, point size, X / Y / Z
clipping, light or dark background and PNG export. It uses three.js
(r128), loaded from a CDN the first time the view opens — like the
basemaps and the online DEM, it needs internet.

**Draw trace** draws a new profile trace with clicks (bends allowed;
double click or Enter finishes, Backspace removes the last point, Esc
cancels) and **Use as section trace** makes it the section's — optionally
with its length, end labels and the DEM topography.

## Structural algorithms

Ported from the [SectionWorks](https://example.com/repo) QGIS plugin (the
project this app descends from) and adapted to StructuralSketcher's own
plain (distance, elevation) section space — no world coordinates or map
trace involved:

- **Unit polygons** — the visible horizons, faults, topography and the
  **model boundary** form a planar arrangement (every crossing is a node);
  each closed area is one body, filled with the unit of the horizon that
  bounds it from above. The basal unit therefore reaches the bottom of the
  boundary, layers that stop short of the sides reach them, a unit cut by a
  fault becomes one polygon per fault block, and curved layers that cross
  or partly overlap are resolved without assuming which one is "below".
  Loose layer ends are carried (for the fill only) along their own
  direction to the first line they meet (optionally up to a maximum gap);
  closed lenses become holes. The boundary is automatic (the horizons'
  extent with a floor below the lowest one) until edited with **Edit
  boundary** in the Unit polygons panel: drag corners or sides (sides move
  square to themselves), double click a side to add a corner, right click
  or Del to remove one, Shift+drag to draw a new rectangle; the fills are
  rebuilt on every change. Rebuild from the panel after editing the
  horizons.
- **Tidy** (Edit rail, Properties, context menu) — each end of the
  selected lines is extended along its own direction until it meets the
  next visible line (horizon, fault, topography…); an end that already
  crossed a line by a short overshoot (~24 px) is trimmed at the crossing,
  and an end that already touches one is left alone. Duplicate vertices
  are removed. **Tidy max distance** caps how far an end may grow (empty =
  up to the first line it meets). One undo step.
- **Layer–fault topology** — forward-modeling cuts end exactly on the
  fault (each piece is carried along its own direction to the trace), and
  every layer end close to the active fault, a backthrust, a splay or a
  passive fault is seated on it after each step. **To faults** (Edit rail,
  Properties, context menu) does the same on drawn lines: an end within the
  Tidy max distance of a visible fault is trimmed where it crossed or
  extended until it touches.
- **Fault Parallel Flow restoration** — moves the hanging-wall side of a
  fault by a given slip, carrying points along flow lines parallel to the
  fault (an unclamped offset of the fault trace), the standard 2D
  restoration technique for removing displacement across a fault. Lines
  that end on the fault (horizon cutoffs, a backthrust or splay rooted on
  it) slide along it with their block and stay on it instead of being left
  behind. **Join cutoffs** then welds each layer back across the restored
  fault (pieces of the same unit, or of the same base name — "Top K" and
  "Top K (2)" — whose cutoffs meet within the tolerance); larger gaps are
  not bridged but reported as the restoration's misfit, so the slip can be
  corrected.
- **Flexural-slip unfolding** — flattens a folded "template" bed onto a
  horizontal datum through a pin point of zero slip, carrying every other
  selected line with it at the same perpendicular distance from the
  template (constant bed length). The unfold amount can be partial (0–100%).
- **Forward modeling** — deforms the selected lines (or every horizon and
  contact when nothing is selected) over a fault, with a live preview drawn
  over the current section before anything is written. There is no
  vergence setting: the fault geometry (its dip) defines the hanging wall —
  always the block above the fault — and the sign of the slip says where it
  goes: positive up (reverse), negative down (normal; Suppe's kink-band
  models only take reverse slip). The fault is a
  parametric flat–ramp(–flat) (base, detachment elevation, dip and dip
  direction, height or initial tip; "Place" puts the base with a click and
  "From fault" reads it from a drawn fault) or, for Parallel flow and Simple
  shear, any fault line clicked on the section. Methods:
  - *Fault Parallel Flow* (Egan et al., 1997) — hanging wall carried along
    flow lines parallel to the fault, axial surfaces on the bisectors of the
    fault bends. Where two bisectors meet (above the curvature radius of a
    listric fault) they merge into one, so laminae never cross.
  - *Fault-bend fold* (Suppe, 1983), mode I — kink-band velocity domains
    bounded by the lower-bend bisector and the upper-bend axial surface of
    Suppe's equation (slip ratio R = sin(γ−θ)/sin γ); once the slip exceeds
    the ramp length the crest widens and the forelimb is carried along.
  - *Fault-propagation fold* (Suppe & Medwedeff, 1990), constant thickness —
    kink-band solution for a ramp of dip θ off a bedding-parallel
    detachment: (1 + 2cos²γ*)/sin 2γ* = (2 − cos θ)/sin θ, i.e.
    tan γ* = 3 tan(θ/2); P/S = 1/(1 − sin θ/sin 2γ*) (1.5 for a very gentle
    ramp, 1.7 at 20°, 2.05 at 30°, 5.3 at 50°); backlimb length = 2 × slip;
    forelimb dip = 180° − 2γ* − θ. By default it runs on the drawn fault
    (the only drawn fault, the selected one or the one you click); the
    parametric ramp is the alternative. The solution ends at 60°, where P/S
    is infinite; the tool accepts dips up to 55°. Steeper faults, or a drawn
    fault that turns vertical or overturned where the tip passes, give an
    error message with the angle.
  - *Trishear* (Erslev, 1991; Zehnder & Allmendinger, 2000) with apical
    angle, P/S and concentration factor, plus the backlimb trishear fan of
    Cristallini & Allmendinger (2002) at the fault bend (0° = sharp kink).
    The fan and the triangle are narrowed when they would overlap each other
    or the axial surface of another bend, where the field stops preserving
    area; the panel shows the angle used.
  - *Inclined simple shear* (White et al., 1986) — hanging-wall collapse
    over any fault shape with a shear direction inclined from the vertical,
    which has to be steeper than every stretch of the fault.

  By default the tool works on the **selected fault** (the ramp is fitted to
  its geometry; Parallel flow and Simple shear move directly over its trace)
  and on the **selected layers**. Interactive handles on the section set
  the ramp base, the ramp top or fault tip (angle and height/initial tip),
  the slip (blue arrow dragged along the fault), splay branch points and
  tips, and the syncline datum; every numeric field also has a slider.
  The slip is split into **n steps**: *Step* writes the next one, *Play*
  animates them in the preview (a scrub slider picks any step) and *Apply*
  writes all that remain. Options per stage:
  - **Syntectonic strata** — after every step a horizontal stratum is
    deposited at datum + k × rise and onlaps the relief, so the growth
    wedge is folded by the following steps.
  - **Splay faults** — one or more splays branching from the main fault at
    a given distance/spacing, dip and length, each taking a share of the
    slip, in sequence after the main fault or synchronously.
  - **Backthrust (structural wedge)** — Parallel flow only. A structural
    wedge / triangle zone with a passive roof (Banks & Warburton, 1986;
    Medwedeff, 1992; Shaw et al., 2005). The backthrust is rooted at the
    wedge tip on the main fault and rises toward the hinterland; it is
    either drawn (any shape, listric included — mark it in Properties as
    *Forward role → Active backthrust*) or straight from a root distance
    and a dip β. Blocks: footwall (fixed); the **wedge** below the
    backthrust; the **roof** above it; the **block ahead** of the tip.
    **Slip past the tip (a)** is the share of the main-fault slip S that
    goes on along the main fault beyond the tip (the block ahead slides
    a·S on it); the rest, (1 − a)·S, is taken by the wedge under a roof
    that does not move horizontally relative to the block ahead (passive
    roof). The velocity field is therefore
    `v = a·v(fault-parallel flow) + (1 − a)·v(passive-roof wedge)`, and
    across every boundary the normal velocity is continuous (area is
    conserved) while the tangential jump is the slip:
    - backthrust slip **k = (1 − a)·cos θ / cos β** per unit of S
      (θ = main fault dip at the tip, β = backthrust dip at its root);
    - roof uplift over the wedge (1 − a)·(sin θ + cos θ·tan β), taken up by
      a frontal axial surface through the tip — vertical for a straight
      backthrust, bent on the bisectors of a listric one — which forms the
      roof's forelimb.
    a = 0: the main fault ends at the tip; a = 100 %: no backthrust slip
    (plain Parallel flow). The tip and the backthrust are material lines of
    the wedge: the tip advances S along the main fault and the backthrust
    never cuts it. If the main fault bends behind the tip, the wedge folds
    over the bend and carries the backthrust with it. The roof rises
    vertically over a straight or folded backthrust, and flows parallel to a
    curved one on an unbent main fault (Egan et al., 1997). Both faults cut and
    offset the layers. **Negative slip restores** (the same field run
    backward) and **Join cutoffs** welds the layers back across the main
    fault and the backthrust. Each stage updates the drawn main fault (its
    new tip; what is drawn beyond it is kept) and the backthrust line, and
    moves the root for the next stage.
    Why the backthrust is rooted at the tip: a material backthrust rooted
    on a main fault that keeps the same slip on both sides of the root
    cannot slip (the relative velocity of the blocks on either side would
    be parallel to the main fault); rooted at a bend it is stationary and
    the rock flows through it, i.e. it is an axial surface, not a fault
    (the same velocity-boundary condition as Suppe's slip ratio). The wedge
    tip is the configuration in which both faults slip and offset layers.
  - **Fault roles** — in Properties, *Forward role*: **Active backthrust**
    (above) or **Passive (carried)**: a passive fault is always carried
    with the layers, without slip of its own, its root sliding along the
    main fault. The canvas labels the **Active fault**, the
    **Backthrust** (in its own colour) and **Passive** faults.

  Checkboxes show the **axial surfaces** (active, fixed to the fault, and
  inactive, carried by the hanging wall) and **strain markers** — a grid of
  circles deformed with the rock into strain ellipses, with their long axis
  and the maximum strain ratio. The velocity-field models (bend,
  propagation, trishear) conserve area to a fraction of a percent. Apply
  writes the result in one undo step, cutting lines where the fault offsets
  them, and can also add the fault, the axial surfaces and the markers.
  Lines that end on the main fault (cutoffs, or a backthrust or splay drawn
  rooted on it) travel with their block and stay on the fault instead of
  being cut against it.
- **Resample / Join** — Resample densifies a line's vertices without
  changing its trace (segments longer than the given spacing are split into
  equal parts); Join chains the selected lines end to end, welding endpoints
  within tolerance and bridging farther ones with a straight segment.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which checks the
inline script's syntax and publishes `index.html` to GitHub Pages — no
build step involved.

## Info / version log

Settings → **About** shows the logo, author, contact, disclaimer and the
**last two versions** only. On each release bump `SW.APP.version` and prepend
an entry to `SW.APP.changelog` in `index.html`; older entries can stay in the
array, the view only lists the first two.

## Language

`EN / ES` button in the header. The UI is written in English; the Spanish
dictionary is the `#i18n-es` JSON block (`{}` marks a variable part). Text drawn
on canvas or exported SVG goes through `SW.t("…")`. The engine is shared with
FieldDraw and GISDraw (`src/i18n/i18n.js`). Check with
`node tests/i18n.test.mjs`.

## Tablet gestures

- Hold 1 s on empty space with finger or pencil, then drag: lasso selection
  (the context menu opens on release if you do not drag).
- Lifting the pencil/finger, or tapping outside, always closes the current
  move/transform/vertex edit.
- With a pencil connected, a finger tap anywhere finishes the current shape
  (like Done). With finger only, use the green tick (Done).
- Hold one finger on the screen and tap items with another finger to
  multi-select (like Ctrl+click); a lasso also works.
- When a tool finishes a shape it hands control back to Select.
- Extend, Transform, etc. act on the whole selection.

## Propagation fold on the drawn fault

With the Propagation tool the hanging wall flows parallel to each segment of
the drawn trace (axial surfaces on the bisectors of the bends) and the
Suppe & Medwedeff fold grows ahead of the tip with the dip of the segment the
tip is on. The tip starts at the drawn end (editable: *Initial tip*, or drag
its handle) and advances P/S × slip along the trace, P/S being the one of the
dip under it, straight beyond the drawn end. On a planar ramp bed length and
thickness are exact; on a fault with bends area is exact and the panel shows
how much the bed length changes.
If the drawn fault dips more than 55° anywhere the tip travels, the model
reports the angle and where it occurs instead of drawing a wrong fold.

## Trishear on the selected fault

Select a fault and pick Trishear: the hanging wall moves over the exact
drawn trace. Only P/S, trishear angle, symmetry (hanging-wall share), initial
tip, backlimb angle and backlimb bend position are adjusted.
Outside the trishear triangle the hanging wall moves either by
fault-parallel flow (axial surfaces on the bisectors of the fault bends;
where two bisectors meet they merge into one) or by inclined simple shear
(axial surfaces along the shear direction).

Splay faults are exact copies of the main fault repeated at a given
horizontal spacing on the same detachment; in sequence each new fault
carries the earlier ones.

**Follow line** (fault lines, Properties panel or context menu): where the
fault crosses — or, extended, reaches — another line, it continues along
that line up to its end.

## Topography from a free DEM (shapefile import)

In the shapefile import dialog, **Add topography (DEM)** samples the ground
surface along the section trace and adds it as an editable *Topography*
line (distances share the trace's scale, elevations in metres). Sources, as
in FieldDraw:

- **Terrarium** (Mapzen / AWS Open Data, ~30 m, no key) — the default.
- **Copernicus GLO-30** or **SRTM GL1** through OpenTopography — needs a
  free API key (portal.opentopography.org/myopentopo), kept only in the
  browser.

If the shapefile was imported without it, the **Topo** button in the header
(next to SVG / PNG) does the same on the existing trace.

The trace needs a known coordinate system (a `.prj`, or coordinates that
are plain lon/lat). Only this option goes online.

## Georeferenced section: Topo and SHP 3D (header)

**Topo** and **SHP 3D** sit next to the SVG / PNG exports and are enabled
only when the section is georeferenced — it has a trace from an imported 3D
shapefile or from a SEG-Y with header coordinates (also when such a project
is reopened).

- **SEG-Y with coordinates on a section without a trace**: choose
  *Georeference from header coordinates* in the import dialog. It creates
  the trace (with its bends) from the trace headers; give the coordinate
  system — lon/lat headers are taken as WGS 84, otherwise a UTM zone, a
  pasted `.prj`, or unknown. What you then draw over the seismic line is
  georeferenced.
- **SHP 3D** exports the visible lines as 3D shapefiles (PolyLineZ) in a
  `.zip` — one shapefile per line type (horizon, fault, topography…) with
  `.shp .shx .dbf .cpg` and the `.prj` when the CRS is known. Each
  vertex (distance, elevation) goes back to (x, y, z) along the trace, with
  the trace's bends inserted so the 3D line stays in the section plane.
  Attributes: `NAME`, `TYPE`, `ID`, `COLORVAL` (hex). Unzip and open it in
  MOVE (or QGIS/ArcGIS). Dip symbols and reference layers are not exported.

## Several sections in one project

A project holds any number of sections. The **selector** at the left of the
second bar switches between them (**+** adds a blank one, **✕** deletes the
current one, with a confirmation; a ⌖ marks the ones that have a trace on the
map). Each section is complete and independent — its lines, dips, units,
images, trace, versions — and remembers its own **undo history and view** while
you work on another, in memory. The project file is still one `.sketch.json`:
`section` is the active section (as in single-section files) and the others go
in `other_sections`, with `section_order`; old files open as one section.

On the **map**, every section's trace is drawn (the active one in red with its
end labels, the others in their own colour with their name):

- **Click a trace** to make that section the active one.
- **Right-click a trace** (long-press with a finger or pencil) for its menu:
  - **Add vertical image…** — choose a picture of a vertical section. The
    section opens and the picture lands on its view, stretched to the trace's
    length (keeping its proportions, hanging from the section's top). Fit it
    with the tools you already have: the Image tool (I) to move and resize,
    Transform, and Calibrate (G) when you know a length.
  - **Open section view**, **Rename…**, **Delete section…**.
  - On empty map: **Draw a new trace**.
- **Draw trace** then **Add as new section** starts another section on the
  drawn trace and leaves the current one and its trace alone (**Use as section
  trace** still replaces the current section's trace).

Rasters on the map belong to the project, not to a section.

**Renaming a section**: the pencil (✎) next to the selector, a double click on
the section name at the top, or *Rename…* in the trace's menu all open a small
box with the name selected — type, Enter accepts, Esc cancels.

### Pictures of sections (image formats)

The Image button, drag and drop on the section, Google Drive and the trace's
*Add vertical image…* all go through the same importer, which recognises the
format from the file's first bytes (so a PNG named `.jpg`, a `.JPEG`, or a
TIFF with no extension still load):

- **PNG, JPG, GIF, WebP, BMP, SVG** (and AVIF/HEIC where the browser decodes
  them) — decoded by the browser and checked before accepting.
- **TIFF** — no browser shows it, so it is decoded here: RGB, gray, palette
  and bilevel (1/2/4 bits), CMYK, 16-bit, with alpha; classic or BigTIFF, either
  byte order, strips or tiles; uncompressed, LZW, Deflate, PackBits, JPEG and
  **CCITT fax** (Huffman, Group 3, Group 4 — what a black-and-white scanner
  writes). It is stored in the project as PNG (JPEG for very large opaque
  ones), at most 5000 px on the longest side.
- A **TIFF dropped on the section** goes to the map if it is georeferenced (GeoTIFF
  tags or a `.tfw` alongside); otherwise it is the section's picture.
- A file that can't be read is reported in a dialog, with the reason (e.g.
  *damaged CCITT data*, *CMYK JPEG*), not just in the status bar.

## Profile traces from the map

In the map view (see *Map view* above), **Draw trace** + **Use as section
trace** makes a new trace the section's — in the CRS of the previous trace
when it can be converted, otherwise UTM WGS 84 of its zone — and can also
set the section length, the end labels from the azimuth and add the DEM
topography. Lines already drawn keep their distance along the section.
*Go to* takes "lat, lon". The Esri basemaps need the internet (tiles © Esri
and its data providers); your own rasters don't.

Coordinate systems read from a `.prj`: WKT1 (ESRI/OGC) and WKT2
(`PROJCRS`/`GEOGCRS`, as written by recent QGIS/GDAL), a bare EPSG code
(WGS 84, PSAD56 and SIRGAS UTM zones, Web Mercator) or a "UTM zone 19S"
name. Geographic, Mercator and Transverse Mercator/UTM can be reprojected;
if the trace's CRS still can't be read, **Topo** asks for it (UTM zone, a
pasted `.prj`/EPSG code or lon/lat) and saves it with the trace.

## Select by

**Select by…** (tool rail, under the selection filter) selects lines — and
dips, for unit and color — by **type**, **unit**, **color**, **name**
(contains) or **origin** (drawn / imported). Tick one or several values;
the selection can be new, added to the current one, or made within it.
Hidden lines are left out unless asked.
