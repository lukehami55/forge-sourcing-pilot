import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export async function loadHousing() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return (await loader.loadAsync("/forge-assembly.glb")).scene;
}

export function disposeHousing(model: import("three").Object3D) {
  const geometries = new Set<import("three").BufferGeometry>();
  const materials = new Set<import("three").Material>();
  model.traverse(node => {
    const mesh = node as import("three").Mesh;
    if (!mesh.isMesh) return;
    geometries.add(mesh.geometry);
    const used = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    used.forEach(material => materials.add(material));
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}
