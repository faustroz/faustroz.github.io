import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { nearestSpot, POCUS_SPOTS } from "./pocus-spots.mjs";

// Model units are decimetres (MakeHuman). +y is cranial, +z anterior, -x the patient's right.
const HOME = { eye: [0, 3.7, 19], target: [0, 3.3, 0] };

function buildProbe() {
  const probe = new THREE.Group();
  const handle = new THREE.Group();
  handle.rotation.order = "ZYX"; // tilt about the marker axis, then rotate
  probe.add(handle);
  const shell = new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.6 });
  const part = (geometry, material, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = z;
    handle.add(mesh);
  };
  part(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 24), dark, 0.06);
  part(new THREE.CylinderGeometry(0.16, 0.27, 0.45, 24), shell, 0.34);
  part(new THREE.CylinderGeometry(0.19, 0.16, 0.75, 24), shell, 0.93);
  part(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 12), dark, 1.55);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  marker.position.set(0, 0.24, 0.4); // +y is the patient's head at rotate 0
  handle.add(marker);
  return probe;
}

export function createPocusScene(host, { onError, onSpot, onProbe } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x303038, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-6, 8, 10);
  scene.add(key);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(8, 19, 0.4), new THREE.MeshStandardMaterial({ color: 0x8fa3ad, roughness: 0.95 }));
  bed.position.z = -1.35;
  scene.add(bed);

  // Sheet over the legs, starting just below the suprapubic window.
  const sheet = new THREE.Mesh(
    new RoundedBoxGeometry(5, 7, 2.3, 6, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x5f7f8c, roughness: 0.9 }),
  );
  sheet.position.set(0, -3.7, 0.15);
  scene.add(sheet);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 7;
  controls.maxDistance = 30;
  controls.minAzimuthAngle = -Math.PI / 2;
  controls.maxAzimuthAngle = Math.PI / 2;

  const probe = buildProbe();
  probe.visible = false;
  scene.add(probe);

  const markers = new THREE.Group();
  const positions = {};
  const normals = {};
  scene.add(markers);
  let body = null;
  let active = null;
  let disposed = false;
  let dragging = false;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const render = () => !disposed && renderer.render(scene, camera);

  const reset = () => {
    camera.position.set(...HOME.eye);
    controls.target.set(...HOME.target);
    controls.update();
    render();
  };

  const placeProbe = (hit) => {
    probe.position.copy(hit.point);
    probe.lookAt(hit.point.clone().add(hit.face.normal));
    probe.visible = true;
    onProbe?.({ x: hit.point.x, y: hit.point.y, z: hit.point.z });
    const spot = nearestSpot(hit.point, positions);
    if (spot !== active) {
      active = spot;
      markers.children.forEach((dot) => dot.material.color.set(dot.name === spot ? 0x4ade80 : 0xfbbf24));
      onSpot?.(spot);
    }
    render();
  };

  // Snap each window onto the skin once the mesh is in.
  const locateSpots = () => {
    for (const { id, x, y, angle } of POCUS_SPOTS) {
      const out = angle === undefined ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(angle)), 0, Math.cos(THREE.MathUtils.degToRad(angle)));
      const origin = out.clone().multiplyScalar(angle === undefined ? 8 : 2.4).add(new THREE.Vector3(x ?? 0, y, 0.3));
      raycaster.set(origin, out.clone().negate());
      const hit = raycaster.intersectObject(body, false)[0];
      if (!hit) continue;
      positions[id] = hit.point;
      normals[id] = hit.face.normal;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      dot.name = id;
      dot.position.copy(hit.point).addScaledVector(hit.face.normal, 0.05);
      markers.add(dot);
    }
  };

  const hitBody = (event) => {
    if (!body) return null;
    const box = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(body, false)[0] ?? null;
  };

  // Capture phase on the host runs before OrbitControls, so a drag on skin moves the probe instead.
  const down = (event) => {
    const hit = event.button === 0 && hitBody(event);
    if (!hit) return;
    dragging = true;
    controls.enabled = false;
    placeProbe(hit);
  };
  const move = (event) => {
    if (!dragging) return;
    const hit = hitBody(event);
    if (hit) placeProbe(hit);
  };
  const up = () => {
    dragging = false;
    controls.enabled = true;
  };
  host.addEventListener("pointerdown", down, true);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  controls.addEventListener("change", render);

  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  });
  resize.observe(host);
  reset();

  new OBJLoader().load(
    "/pocus/body.obj",
    (object) => {
      if (disposed) return;
      const raw = object.children[0].geometry;
      raw.deleteAttribute("normal");
      raw.deleteAttribute("uv");
      const geometry = mergeVertices(raw);
      geometry.computeVertexNormals();
      body = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xb98d75, roughness: 0.75 }));
      scene.add(body);
      body.updateMatrixWorld();
      locateSpots();
      render();
    },
    undefined,
    () => onError?.(),
  );

  return {
    reset,
    setAngles(rotate, tilt) {
      const handle = probe.children[0];
      handle.rotation.set(0, THREE.MathUtils.degToRad(-tilt), THREE.MathUtils.degToRad(rotate));
      render();
    },
    setGuide(visible) {
      markers.visible = visible;
      render();
    },
    goTo(id) {
      if (!positions[id]) return;
      // Turn the camera toward the window so flank views are not hidden.
      const facing = Math.atan2(normals[id].x, normals[id].z);
      const azimuth = THREE.MathUtils.clamp(facing, -1.2, 1.2);
      const distance = camera.position.distanceTo(controls.target);
      camera.position.set(Math.sin(azimuth) * distance, HOME.eye[1], Math.cos(azimuth) * distance);
      controls.update();
      placeProbe({ point: positions[id], face: { normal: normals[id] } });
    },
    dispose() {
      disposed = true;
      resize.disconnect();
      controls.dispose();
      host.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
