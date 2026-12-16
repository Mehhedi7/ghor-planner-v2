# Ghor Planner V2 — Free CC0 Assets & Licenses

All 3D HDRI skies, PBR surface textures, and 3D furniture models bundled inside `version-2/public/` are free, open **CC0 1.0 Universal (Public Domain)** resources. No paid assets, paid libraries, or copyrighted stock models are used anywhere in this application.

---

## 1. Environment HDRI (`public/hdri/`)

| File | Asset Name | Creator(s) | Source | License |
| --- | --- | --- | --- | --- |
| `public/hdri/sky_1k.hdr` | Kloofendal 48d Partly Cloudy (Pure Sky) — 1k HDR | Greg Zaal (Original), Jarod Guest (Sky edits) | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | CC0 1.0 |

---

## 2. 1K PBR Material Textures (`public/textures/`)

| Directory | Asset Name | Creator(s) | Source | License |
| --- | --- | --- | --- | --- |
| `public/textures/plaster/` | Beige Wall 001 (1k diff, rough, nor_gl) | Dimitrios Savva, Rico Cilliers | https://polyhaven.com/a/beige_wall_001 | CC0 1.0 |
| `public/textures/porcelain_tile/` | Floor Tiles 06 (1k diff, rough, nor_gl) | Rob Tuytel | https://polyhaven.com/a/floor_tiles_06 | CC0 1.0 |
| `public/textures/bath_tile/` | Blue Floor Tiles 01 (1k diff, rough) | Rob Tuytel | https://polyhaven.com/a/blue_floor_tiles_01 | CC0 1.0 |
| `public/textures/wood_plank/` | Hinoki Planks (1k diff, rough, nor_gl) | Charlotte Baglioni | https://polyhaven.com/a/hinoki_planks | CC0 1.0 |
| `public/textures/concrete/` | Concrete Floor 02 (1k diff, rough, nor_gl) | Rob Tuytel | https://polyhaven.com/a/concrete_floor_02 | CC0 1.0 |
| `public/textures/wood_door/` | Ash Veneer (1k diff) | Jenelle van Heerden | https://polyhaven.com/a/ash_veneer | CC0 1.0 |

---

## 3. Furniture 3D GLB Models (`public/models/`)

Web-optimized `KHR_mesh_quantization` `.glb` assets sourced from [3dassets.dev](https://3dassets.dev/) under **CC0 1.0 Universal**, each strictly under 130 KB (~594 KB total across all 16 files), paired with built-in multi-part Three.js primitive fallbacks for offline resilience and crisp wireframe edges.

| File | Asset Title | Pack | Size | Source URL | License |
| --- | --- | --- | --- | --- | --- |
| `bed_double.glb` | Double Bed Upholstered | Bedroom and Living Room Furniture | ~80 KB | https://cdn.3dassets.dev/assets/38770/v1/model.glb | CC0 1.0 |
| `bed_single.glb` | Single Bed Timber | Bedroom and Living Room Furniture | ~80 KB | https://cdn.3dassets.dev/assets/38771/v1/model.glb | CC0 1.0 |
| `sofa.glb` | Sofa Three Seat | Bedroom and Living Room Furniture | ~123 KB | https://cdn.3dassets.dev/assets/38778/v1/model.glb | CC0 1.0 |
| `coffee_table.glb` | Coffee Table Rect | Bedroom and Living Room Furniture | ~21 KB | https://cdn.3dassets.dev/assets/38790/v1/model.glb | CC0 1.0 |
| `dining_table.glb` | Dining Table 6-Seat | Bedroom and Living Room Furniture | ~23 KB | https://cdn.3dassets.dev/assets/38791/v1/model.glb | CC0 1.0 |
| `dining_chair.glb` | Dining Chair Timber | Bedroom and Living Room Furniture | ~29 KB | https://cdn.3dassets.dev/assets/38784/v1/model.glb | CC0 1.0 |
| `wardrobe.glb` | Wardrobe 2 Door | Bedroom and Living Room Furniture | ~40 KB | https://cdn.3dassets.dev/assets/38805/v1/model.glb | CC0 1.0 |
| `study_table.glb` | Desk Writing | Bedroom and Living Room Furniture | ~46 KB | https://cdn.3dassets.dev/assets/38795/v1/model.glb | CC0 1.0 |
| `shoe_rack.glb` | Console Table / Shoe Stand | Bedroom and Living Room Furniture | ~21 KB | https://cdn.3dassets.dev/assets/38800/v1/model.glb | CC0 1.0 |
| `tv_unit.glb` | TV Unit | Cozy Home Interiors | ~14 KB | https://cdn.3dassets.dev/assets/17145/v1/model.glb | CC0 1.0 |
| `kitchen_counter.glb` | Kitchen Island / Counter | Cozy Home Interiors | ~9 KB | https://cdn.3dassets.dev/assets/17176/v1/model.glb | CC0 1.0 |
| `fridge.glb` | Fridge | Cozy Home Interiors | ~8 KB | https://cdn.3dassets.dev/assets/17169/v1/model.glb | CC0 1.0 |
| `sink.glb` | Basin Unit | Cozy Home Interiors | ~28 KB | https://cdn.3dassets.dev/assets/17195/v1/model.glb | CC0 1.0 |
| `commode.glb` | Toilet | Cozy Home Interiors | ~26 KB | https://cdn.3dassets.dev/assets/17194/v1/model.glb | CC0 1.0 |
| `shower.glb` | Shower Cubicle | Cozy Home Interiors | ~18 KB | https://cdn.3dassets.dev/assets/17192/v1/model.glb | CC0 1.0 |
| `book_rack.glb` | Bookcase | Cozy Home Interiors | ~14 KB | https://cdn.3dassets.dev/assets/17146/v1/model.glb | CC0 1.0 |

*Note: Ceiling fan, split AC, prayer mat, car, architectural details (plinths, window sills, frames, skirting, fans/lights/switchboards), procedural ground grain textures, and beveled/RoundedBox procedural fallbacks are generated directly in-browser via MIT-licensed `three` (`Three.js`) geometry & canvas utilities (`Furniture3D.tsx`, `StructureDetails3D.tsx`, `SceneLighting.tsx`, `Realistic3D.tsx`). GLB materials are normalized and multi-instance repeated furniture is GPU-instanced automatically. Three.js GLTF Draco decoders in `public/draco/` come from the MIT-licensed `three` npm package.*
