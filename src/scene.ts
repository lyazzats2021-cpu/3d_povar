import {
  AmbientLight, Box3, DirectionalLight, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, NormalBlending, OrthographicCamera, Raycaster, RingGeometry, Scene,
  Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { buildCarcass } from './carcass';
import { parts } from './content';
import type { PartId } from './content';

function platform() {
  const group = new Group();
  const border = new Mesh(new RingGeometry(2.65, 2.67, 100), new MeshBasicMaterial({
    color: '#cfb5a3',
  }));
  const inner = new Mesh(new RingGeometry(2.32, 2.329, 100), new MeshBasicMaterial({
    color: '#ddc7b7',
  }));
  group.add(border, inner);
  group.rotation.x = -Math.PI / 2;
  group.position.y = -1.68;
  return group;
}

export function createViewer(
  viewport: HTMLElement,
  onPick: (id: PartId) => void,
  onUnavailable: () => void,
) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(-4, 4, 2.5, -2.5, 0.1, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = Math.PI - 0.06;
  controls.minZoom = 0.64;
  controls.maxZoom = 3.6;
  controls.zoomSpeed = 0.95;

  const { root, sections, pickMeshes, markers, bounds } = buildCarcass();
  const stand = platform();
  scene.add(root, stand, new AmbientLight('#fff0e8', 0.36));
  scene.add(new HemisphereLight('#fff9ed', '#956f77', 2.0));
  const key = new DirectionalLight('#fff3e4', 2.1);
  key.position.set(-3, 5, 4);
  const fill = new DirectionalLight('#fff0e3', 1.3);
  fill.position.set(3, 2, -4);
  scene.add(key, fill);

  const size = new Vector2();
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const hoverOutline = new OutlinePass(size, scene, camera);
  hoverOutline.edgeStrength = 3;
  hoverOutline.edgeThickness = 1;
  hoverOutline.visibleEdgeColor.set('#fff1d6');
  hoverOutline.hiddenEdgeColor.set(0x000000);
  composer.addPass(hoverOutline);
  const selectionOutline = new OutlinePass(size, scene, camera);
  selectionOutline.edgeStrength = 4.5;
  selectionOutline.edgeThickness = 1.5;
  selectionOutline.visibleEdgeColor.set('#4e1f35');
  selectionOutline.hiddenEdgeColor.set(0x000000);
  // The default additive blend can lighten edges only. Use alpha for a dark selection contour.
  selectionOutline.overlayMaterial.blending = NormalBlending;
  selectionOutline.overlayMaterial.fragmentShader = selectionOutline.overlayMaterial.fragmentShader.replace(
    'gl_FragColor = finalColor;',
    'gl_FragColor = vec4(finalColor.rgb / max(finalColor.a, 0.0001), clamp(finalColor.a, 0.0, 1.0) * step(0.001, length(finalColor.rgb)));',
  );
  composer.addPass(selectionOutline);
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const labelLayer = document.createElement('div');
  labelLayer.className = 'label-layer';
  const labels = new Map<PartId, HTMLElement>();
  for (const part of parts) {
    const label = document.createElement('span');
    label.className = 'model-label';
    label.textContent = part.name;
    label.hidden = true;
    labelLayer.append(label);
    labels.set(part.id, label);
  }
  viewport.append(renderer.domElement, labelLayer);

  let requested = 0;
  let width = 1;
  let height = 1;
  let frameBounds = bounds;
  let selected: PartId | null = null;
  let isolated: PartId | null = null;
  let hovered: PartId | null = null;
  let showLabels = false;
  let labelSelection = false;
  let unavailable = false;

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const projected = new Vector3();
  const initialDirection = new Vector3(2.5, 2.15, 9.3);
  const labelRects: Array<{ left: number; top: number; right: number; bottom: number }> = [];

  function layoutLabels() {
    labelRects.length = 0;
    for (const [id, label] of labels) {
      label.hidden = (!showLabels && (!labelSelection || selected !== id))
        || (isolated !== null && isolated !== id);
      if (label.hidden) continue;
      const points = markers.get(id)!;
      const anchor = points[camera.position.z >= 0 ? 0 : 1];
      projected.copy(anchor).project(camera);
      const x = (1 + projected.x) * width / 2;
      const y = (1 - projected.y) * height / 2;
      if (projected.z < -1 || projected.z > 1 || x < 0 || x > width || y < 0 || y > height) {
        label.hidden = true;
        continue;
      }
      const labelWidth = label.offsetWidth;
      const labelHeight = label.offsetHeight;
      const left = Math.max(5, Math.min(width - labelWidth - 5, x - labelWidth / 2));
      const preferredTop = y - labelHeight - 12;
      const top = [0, -31, 35, -62, 66, 97, -93]
        .map(offset => Math.max(4, Math.min(height - labelHeight - 4, preferredTop + offset)))
        .find(value => !labelRects.some(rect => (
          left < rect.right + 4 && left + labelWidth + 4 > rect.left
          && value < rect.bottom + 4 && value + labelHeight + 4 > rect.top
        ))) ?? preferredTop;
      label.style.transform = 'translate(' + left + 'px,' + top + 'px)';
      labelRects.push({ left, top, right: left + labelWidth, bottom: top + labelHeight });
    }
  }

  function invalidate() {
    if (requested || unavailable) return;
    requested = requestAnimationFrame(() => {
      requested = 0;
      const outlined = selectionOutline.selectedObjects.length || hoverOutline.selectedObjects.length;
      if (outlined) composer.render();
      else renderer.render(scene, camera);
      layoutLabels();
    });
  }

  function setFrustum() {
    const aspect = width / height;
    const modelSize = frameBounds.getSize(new Vector3());
    const room = isolated ? 1.36 : 1.17;
    const diameter = Math.hypot(modelSize.x, modelSize.z);
    const vertical = Math.max(modelSize.y + (isolated ? 0.7 : 1.0), diameter * room / aspect);
    camera.top = vertical / 2;
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }

  function fitToStage() {
    width = Math.max(viewport.clientWidth, 1);
    height = Math.max(viewport.clientHeight, 1);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    setFrustum();
    invalidate();
  }

  function reset() {
    frameBounds.getCenter(controls.target);
    if (!isolated) controls.target.y -= 0.19;
    camera.position.copy(controls.target).add(initialDirection);
    camera.zoom = 1;
    setFrustum();
    controls.update();
    invalidate();
  }

  function outline() {
    selectionOutline.selectedObjects = selected ? [sections.get(selected)!] : [];
    hoverOutline.selectedObjects = hovered && hovered !== selected ? [sections.get(hovered)!] : [];
    invalidate();
  }

  function hit(event: PointerEvent): PartId | null {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    const meshes = isolated ? pickMeshes.filter(mesh => mesh.userData.partId === isolated) : pickMeshes;
    return raycaster.intersectObjects(meshes, false)[0]?.object.userData.partId ?? null;
  }

  const canvas = renderer.domElement;
  const activePointers = new Set<number>();
  let press: { id: number; x: number; y: number; moved: boolean } | null = null;

  function hover(id: PartId | null) {
    if (id === hovered) return;
    hovered = id;
    canvas.classList.toggle('can-pick', Boolean(id));
    outline();
  }

  canvas.addEventListener('pointerdown', event => {
    activePointers.add(event.pointerId);
    if (event.button === 0 && activePointers.size === 1) {
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    } else {
      press = null;
    }
    hover(null);
  });
  canvas.addEventListener('pointermove', event => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) press.moved = true;
    if (!activePointers.size && event.pointerType === 'mouse') hover(hit(event));
  });
  canvas.addEventListener('pointerup', event => {
    if (press?.id === event.pointerId && !press.moved && activePointers.size === 1) {
      const part = hit(event);
      if (part) onPick(part);
    }
    activePointers.delete(event.pointerId);
    press = null;
  });
  function clearPointer(event: PointerEvent) {
    activePointers.delete(event.pointerId);
    if (press?.id === event.pointerId) press = null;
  }
  canvas.addEventListener('pointercancel', clearPointer);
  canvas.addEventListener('lostpointercapture', clearPointer);
  canvas.addEventListener('pointerleave', () => hover(null));

  const observer = new ResizeObserver(fitToStage);
  observer.observe(viewport);
  controls.addEventListener('change', invalidate);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    unavailable = true;
    cancelAnimationFrame(requested);
    controls.dispose();
    observer.disconnect();
    onUnavailable();
  });

  fitToStage();
  reset();

  return {
    select(id: PartId | null) {
      selected = id;
      outline();
    },
    isolate(id: PartId | null) {
      if (isolated === id) return;
      isolated = id;
      hover(null);
      for (const [part, group] of sections) group.visible = !id || part === id;
      stand.visible = !id;
      frameBounds = id ? new Box3().setFromObject(sections.get(id)!) : bounds;
      reset();
    },
    setLabels(visible: boolean, showSelection: boolean) {
      showLabels = visible;
      labelSelection = showSelection;
      invalidate();
    },
    rotate(direction: -1 | 1) {
      controls.rotateLeft(direction * Math.PI / 8);
    },
    zoom(multiplier: number) {
      camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * multiplier));
      camera.updateProjectionMatrix();
      invalidate();
    },
    reset,
  };
}
