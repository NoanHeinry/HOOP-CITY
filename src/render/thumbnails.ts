import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BuildingId } from '../data/buildings';
import { createBuilding } from './models';

/**
 * Photos des bâtiments pour l'interface : chaque modèle 3D est rendu une fois, au démarrage,
 * dans un petit canevas hors écran, puis gardé en image (data URL). Rien n'est redessiné ensuite.
 */
export function renderThumbnails(ids: BuildingId[], size = 256): Map<BuildingId, string> {
  const out = new Map<BuildingId, string>();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return out; // pas de WebGL : l'interface garde ses icônes
  }
  renderer.setSize(size, size, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.6;
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(6, 10, 4);
  scene.add(sun, new THREE.HemisphereLight(0xdfefff, 0x5a4a3a, 1.1));

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const box = new THREE.Box3();
  const sphere = new THREE.Sphere();
  const dir = new THREE.Vector3(1, 0.85, 1).normalize();

  for (const id of ids) {
    const model = createBuilding(id);
    scene.add(model);
    box.setFromObject(model).getBoundingSphere(sphere);
    const r = sphere.radius * 0.92;
    camera.left = camera.bottom = -r;
    camera.right = camera.top = r;
    camera.position.copy(sphere.center).addScaledVector(dir, 50);
    camera.lookAt(sphere.center);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    out.set(id, renderer.domElement.toDataURL('image/png'));
    scene.remove(model);
  }

  env.dispose();
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
