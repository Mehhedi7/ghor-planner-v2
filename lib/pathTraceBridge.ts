"use client";

import * as THREE from "three";

interface SceneBridgeSnapshot {
  scene: THREE.Scene;
  camera: THREE.Camera;
}

let activeSnapshot: SceneBridgeSnapshot | null = null;

export function registerSceneSnapshot(
  scene: THREE.Scene,
  camera: THREE.Camera
) {
  activeSnapshot = { scene, camera };
}

export function clearSceneSnapshot() {
  activeSnapshot = null;
}

export function getActiveSceneSnapshot(): SceneBridgeSnapshot | null {
  return activeSnapshot;
}

/**
 * Builds a clean standalone Scene + Camera clone suitable for WebGPUPathTracer,
 * skipping custom WebGL ShaderMaterials and wireframe line helpers.
 */
export function cloneForPathTracer(): {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dispose: () => void;
} | null {
  if (!activeSnapshot) return null;

  const { scene: srcScene, camera: srcCam } = activeSnapshot;
  const dstScene = new THREE.Scene();
  dstScene.background = new THREE.Color("#dcecf7");
  if (srcScene.environment) {
    dstScene.environment = srcScene.environment;
  }

  const disposableMats: THREE.Material[] = [];
  const disposableGeoms: THREE.BufferGeometry[] = [];

  srcScene.updateMatrixWorld(true);
  srcScene.traverse((obj) => {
    if (!obj.visible) return;

    if (obj instanceof THREE.DirectionalLight) {
      const dl = new THREE.DirectionalLight(obj.color.clone(), obj.intensity);
      dl.position.copy(obj.getWorldPosition(new THREE.Vector3()));
      dstScene.add(dl);
      return;
    }

    if (obj instanceof THREE.Mesh) {
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat || mat instanceof THREE.ShaderMaterial) return;
      // Skip ContactShadows / huge sky spheres (>200 ft radius)
      if (obj.geometry?.boundingSphere && obj.geometry.boundingSphere.radius > 190) {
        return;
      }

      const geom = obj.geometry.clone();
      disposableGeoms.push(geom);

      const newMat =
        mat instanceof THREE.MeshStandardMaterial
          ? mat.clone()
          : new THREE.MeshStandardMaterial({
              color: "#e5e7eb",
              roughness: 0.75,
            });
      disposableMats.push(newMat);

      const mesh = new THREE.Mesh(geom, newMat);
      obj.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.updateMatrix();
      dstScene.add(mesh);
    }
  });

  // Soft fill light so interiors stay readable
  const hemi = new THREE.HemisphereLight("#e2f1ff", "#d9d4c9", 0.65);
  dstScene.add(hemi);

  const dstCam = new THREE.PerspectiveCamera(45, 16 / 10, 0.5, 900);
  if (srcCam instanceof THREE.PerspectiveCamera) {
    dstCam.fov = srcCam.fov;
  }
  dstCam.position.copy(srcCam.getWorldPosition(new THREE.Vector3()));
  dstCam.quaternion.copy(srcCam.getWorldQuaternion(new THREE.Quaternion()));
  dstCam.updateProjectionMatrix();

  return {
    scene: dstScene,
    camera: dstCam,
    dispose: () => {
      disposableGeoms.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
