import {
  Box3, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, TubeGeometry, Vector3,
} from 'three';
import { parts } from './content';
import type { PartId } from './content';

type Station = [
  axisPosition: number,
  center: number,
  depth: number,
  heightRadius: number,
  depthRadius: number,
];
type Axis = 'torso' | 'leg';

const circumferenceSteps = 64;
const flesh = new MeshStandardMaterial({ vertexColors: true, roughness: 0.63 });
const surfaceColors: Record<PartId, string> = {
  hip: '#b85e61',
  loin: '#d69369',
  shoulder: '#bd6153',
  neck: '#a95470',
  fore: '#ce9262',
  hind: '#8e4862',
};
const cutLine = new MeshStandardMaterial({ color: '#f6dbb7', roughness: 0.85 });

function interpolate(profile: Station[], index: number, t: number, field: number): number {
  const before = profile[Math.max(0, index - 1)][field];
  const start = profile[index][field];
  const end = profile[index + 1][field];
  const after = profile[Math.min(profile.length - 1, index + 2)][field];
  const slopeStart = (end - before) / 2;
  const slopeEnd = (after - start) / 2;
  return start + t * (slopeStart + t * (3 * (end - start) - 2 * slopeStart - slopeEnd
    + t * (2 * (start - end) + slopeStart + slopeEnd)));
}

function ringPoint(station: Station, axis: Axis, angle: number): Vector3 {
  const [along, center, depth, heightRadius, depthRadius] = station;
  const shape = 1 + 0.032 * Math.cos(angle * 4) + 0.016 * Math.cos(angle * 6);
  const across = center + Math.cos(angle) * heightRadius * shape;
  const z = depth + Math.sin(angle) * depthRadius * shape;
  return axis === 'torso' ? new Vector3(along, across, z) : new Vector3(across, along, z);
}

function volume(id: PartId, profile: Station[], axis: Axis): Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const base = new Color(surfaceColors[id]);
  const fat = new Color('#efd4b2');
  const tint = new Color();
  const ringCount = (profile.length - 1) * 9;
  const stride = circumferenceSteps;

  function addVertex(point: Vector3, angle: number, cap = false) {
    positions.push(point.x, point.y, point.z);
    const sine = Math.sin(angle);
    const folds = Math.sin(point.y * 25 + point.x * 4 + point.z * 8)
      + 0.36 * Math.cos(point.x * 29 - point.y * 18);
    const dorsal = axis === 'torso' ? Math.max(0, Math.cos(angle)) ** 11 : 0;
    const flank = Math.abs(sine) ** 8 * Math.max(0, -Math.cos(angle * 3)) * 0.08;
    const grain = 0.975 + 0.026 * folds + 0.014 * Math.sin(point.z * 61 + point.y * 74);
    tint.copy(base).lerp(fat, cap ? 0.37 : dorsal * 0.35 + flank).multiplyScalar(grain);
    colors.push(tint.r, tint.g, tint.b);
  }

  for (let row = 0; row <= ringCount; row++) {
    const index = Math.min(Math.floor(row / 9), profile.length - 2);
    const t = row / 9 - index;
    const station = profile[index].map((_, field) => interpolate(profile, index, t, field)) as Station;
    station[0] = profile[index][0] + (profile[index + 1][0] - profile[index][0]) * t;
    station[3] = Math.max(0.015, station[3]);
    station[4] = Math.max(0.015, station[4]);
    for (let column = 0; column < stride; column++) {
      const angle = column * 2 * Math.PI / stride;
      addVertex(ringPoint(station, axis, angle), angle);
      if (row === ringCount) continue;
      const a = row * stride + column;
      const b = row * stride + (column + 1) % stride;
      indices.push(a, b, a + stride, b, b + stride, a + stride);
    }
  }

  for (const isStart of [true, false]) {
    const station = isStart ? profile[0] : profile[profile.length - 1];
    const center = axis === 'torso'
      ? new Vector3(station[0], station[1], station[2])
      : new Vector3(station[1], station[0], station[2]);
    const centerIndex = positions.length / 3;
    addVertex(center, 0, true);
    for (let column = 0; column < stride; column++) {
      const angle = column * 2 * Math.PI / stride;
      addVertex(ringPoint(station, axis, angle), angle, true);
      const a = centerIndex + 1 + column;
      const b = centerIndex + 1 + (column + 1) % stride;
      if (isStart) indices.push(centerIndex, b, a);
      else indices.push(centerIndex, a, b);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, flesh);
  mesh.userData.partId = id;
  return mesh;
}

function seam(station: Station, axis: Axis): Mesh {
  const points = Array.from({ length: 64 }, (_, index) => ringPoint(station, axis, index * Math.PI / 32));
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points, true), 64, 0.014, 6, true), cutLine);
}

export function buildCarcass() {
  const root = new Group();
  const sections = new Map(parts.map(({ id }) => [id, new Group()]));
  const pickMeshes: Mesh[] = [];
  const markers = new Map<PartId, Vector3[]>();
  const add = (id: PartId, profile: Station[], axis: Axis, firstSeam = false) => {
    const mesh = volume(id, profile, axis);
    const group = sections.get(id)!;
    group.add(mesh);
    pickMeshes.push(mesh);
    if (firstSeam) group.add(seam(profile[0], axis));
  };

  const neckCut: Station = [-2.1, 0.64, 0, 0.265, 0.227];
  const ribsCut: Station = [0.30, 0.37, 0, 0.60, 0.56];
  const loinCut: Station = [1.00, 0.44, 0, 0.49, 0.48];

  add('neck', [
    [-2.57, 0.78, 0, 0.155, 0.146],
    [-2.47, 0.78, 0, 0.18, 0.167],
    [-2.28, 0.71, 0, 0.214, 0.183],
    neckCut,
  ], 'torso');
  add('shoulder', [
    neckCut,
    [-1.84, 0.54, 0, 0.40, 0.30],
    [-1.54, 0.37, 0, 0.56, 0.47],
    [-1.15, 0.29, 0, 0.69, 0.59],
    [-0.72, 0.31, 0, 0.72, 0.65],
    [-0.17, 0.35, 0, 0.66, 0.61],
    ribsCut,
  ], 'torso', true);
  add('loin', [
    ribsCut,
    [0.54, 0.40, 0, 0.53, 0.53],
    [0.80, 0.42, 0, 0.47, 0.47],
    loinCut,
  ], 'torso', true);
  add('hip', [
    loinCut,
    [1.32, 0.39, 0, 0.59, 0.62],
    [1.71, 0.35, 0, 0.62, 0.66],
    [2.00, 0.30, 0, 0.57, 0.58],
    [2.20, 0.27, 0, 0.42, 0.45],
    [2.34, 0.24, 0, 0.27, 0.27],
    [2.39, 0.21, 0, 0.12, 0.12],
  ], 'torso', true);

  for (const side of [1, -1]) {
    const foreCut: Station = [-0.74, -1.40, side * 0.42, 0.174, 0.124];
    const hindCut: Station = [-0.81, 1.67, side * 0.49, 0.216, 0.15];
    add('shoulder', [
      [0.39, -1.30, side * 0.23, 0.30, 0.19],
      [-0.02, -1.32, side * 0.33, 0.36, 0.23],
      [-0.36, -1.36, side * 0.39, 0.28, 0.18],
      [-0.59, -1.40, side * 0.41, 0.196, 0.14],
      foreCut,
    ], 'leg');
    add('fore', [
      foreCut,
      [-0.94, -1.42, side * 0.45, 0.147, 0.115],
      [-1.19, -1.35, side * 0.49, 0.103, 0.092],
      [-1.43, -1.26, side * 0.52, 0.095, 0.079],
      [-1.50, -1.23, side * 0.52, 0.080, 0.071],
    ], 'leg', true);
    add('hip', [
      [0.50, 1.70, side * 0.26, 0.40, 0.27],
      [0.14, 1.76, side * 0.36, 0.47, 0.32],
      [-0.27, 1.73, side * 0.45, 0.425, 0.27],
      [-0.60, 1.62, side * 0.48, 0.267, 0.19],
      hindCut,
    ], 'leg');
    add('hind', [
      hindCut,
      [-1.02, 1.82, side * 0.51, 0.168, 0.132],
      [-1.21, 1.95, side * 0.55, 0.128, 0.11],
      [-1.42, 2.02, side * 0.57, 0.105, 0.09],
      [-1.56, 1.99, side * 0.59, 0.093, 0.082],
    ], 'leg', true);
  }

  function label(id: PartId, x: number, y: number, z: number) {
    markers.set(id, [new Vector3(x, y, z), new Vector3(x, y, -z)]);
  }
  label('neck', -2.35, 0.76, 0.18);
  label('shoulder', -0.86, 0.43, 0.65);
  label('loin', 0.65, 0.51, 0.52);
  label('hip', 1.69, 0.26, 0.68);
  label('fore', -1.38, -1.12, 0.58);
  label('hind', 1.89, -1.10, 0.65);

  root.add(...sections.values());
  return { root, sections, pickMeshes, markers, bounds: new Box3().setFromObject(root) };
}
