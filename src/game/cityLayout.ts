export interface BuildingSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  accentColor?: string;
  kind: 'skyscraper' | 'commercial' | 'residential' | 'mall' | 'gas_station' | 'restaurant';
  label?: string;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  palm: boolean;
}

export interface StreetLightSpec {
  x: number;
  z: number;
  rotY: number;
}

export interface TrafficSignalSpec {
  id: string;
  x: number;
  z: number;
  rotY: number;
  phaseOffset: number; // 0 or 1
}

export const BUILDINGS: BuildingSpec[] = [
  // Downtown Skyscrapers (West & North-West blocks)
  { id: 'sky-1', x: -34, z: -34, w: 14, d: 14, h: 42, color: '#1e293b', accentColor: '#38bdf8', kind: 'skyscraper', label: 'Azure Tower' },
  { id: 'sky-2', x: -54, z: -34, w: 14, d: 14, h: 56, color: '#0f172a', accentColor: '#0ea5e9', kind: 'skyscraper', label: 'Apex HQ' },
  { id: 'sky-3', x: -34, z: -56, w: 15, d: 14, h: 36, color: '#334155', accentColor: '#22d3ee', kind: 'skyscraper' },
  { id: 'sky-4', x: -54, z: -56, w: 14, d: 15, h: 48, color: '#1e293b', accentColor: '#818cf8', kind: 'skyscraper' },

  // Commercial & Shopping District (Center-West)
  { id: 'mall-1', x: -36, z: 32, w: 22, d: 16, h: 12, color: '#334155', accentColor: '#f59e0b', kind: 'mall', label: 'Harbor Mall' },
  { id: 'comm-1', x: -58, z: 32, w: 12, d: 14, h: 16, color: '#475569', accentColor: '#38bdf8', kind: 'commercial' },
  { id: 'rest-1', x: 26, z: -32, w: 12, d: 10, h: 6.5, color: '#7c2d12', accentColor: '#fb923c', kind: 'restaurant', label: 'Bayfront Bistro' },
  { id: 'gas-1', x: 26, z: 32, w: 14, d: 12, h: 5.5, color: '#0f172a', accentColor: '#10b981', kind: 'gas_station', label: 'EcoFuel Station' },

  // Residential District (South-West & North)
  { id: 'res-1', x: -34, z: 62, w: 11, d: 10, h: 9, color: '#475569', kind: 'residential' },
  { id: 'res-2', x: -52, z: 62, w: 11, d: 10, h: 11, color: '#64748b', kind: 'residential' },
  { id: 'res-3', x: -72, z: -28, w: 12, d: 12, h: 10, color: '#475569', kind: 'residential' },
  { id: 'res-4', x: -72, z: 28, w: 12, d: 12, h: 12, color: '#334155', kind: 'residential' },
  { id: 'res-5', x: 26, z: -60, w: 13, d: 12, h: 14, color: '#475569', accentColor: '#38bdf8', kind: 'commercial' },
  { id: 'res-6', x: 26, z: 62, w: 13, d: 11, h: 10, color: '#64748b', kind: 'residential' },
];

export const CITY_COLLIDERS: ColliderBox[] = BUILDINGS.map((b) => ({
  id: b.id,
  minX: b.x - b.w / 2 - 0.4,
  maxX: b.x + b.w / 2 + 0.4,
  minZ: b.z - b.d / 2 - 0.4,
  maxZ: b.z + b.d / 2 + 0.4,
  height: b.h,
}));

export const TREES: TreeSpec[] = [
  // Beach & Coastal palm trees (x ~ 58..66)
  { x: 60, z: -70, scale: 1.1, palm: true },
  { x: 62, z: -50, scale: 1.25, palm: true },
  { x: 60, z: -30, scale: 1.0, palm: true },
  { x: 61, z: -12, scale: 1.15, palm: true },
  { x: 61, z: 14, scale: 1.2, palm: true },
  { x: 60, z: 34, scale: 1.05, palm: true },
  { x: 62, z: 54, scale: 1.3, palm: true },
  { x: 60, z: 74, scale: 1.1, palm: true },

  // Central Park trees (around x: -34, z: 0)
  { x: -24, z: -10, scale: 1.1, palm: false },
  { x: -32, z: -12, scale: 1.3, palm: false },
  { x: -42, z: -8, scale: 1.0, palm: false },
  { x: -26, z: 8, scale: 1.2, palm: false },
  { x: -38, z: 10, scale: 1.15, palm: false },
  { x: -46, z: 4, scale: 0.95, palm: false },
];

export const STREET_LIGHTS: StreetLightSpec[] = [
  { x: -7.5, z: -60, rotY: Math.PI / 2 },
  { x: -7.5, z: -30, rotY: Math.PI / 2 },
  { x: -7.5, z: 0, rotY: Math.PI / 2 },
  { x: -7.5, z: 30, rotY: Math.PI / 2 },
  { x: -7.5, z: 60, rotY: Math.PI / 2 },
  { x: 7.5, z: -45, rotY: -Math.PI / 2 },
  { x: 7.5, z: 15, rotY: -Math.PI / 2 },
  { x: 7.5, z: 45, rotY: -Math.PI / 2 },
  { x: 42, z: -45, rotY: Math.PI / 2 },
  { x: 42, z: -15, rotY: Math.PI / 2 },
  { x: 42, z: 15, rotY: Math.PI / 2 },
  { x: 42, z: 45, rotY: Math.PI / 2 },
];

export const TRAFFIC_SIGNALS: TrafficSignalSpec[] = [
  { id: 'sig-1', x: -8.5, z: -19, rotY: 0, phaseOffset: 0 },
  { id: 'sig-2', x: 8.5, z: 19, rotY: Math.PI, phaseOffset: 0 },
  { id: 'sig-3', x: -8.5, z: 21, rotY: 0, phaseOffset: 1 },
  { id: 'sig-4', x: 41, z: -19, rotY: 0, phaseOffset: 1 },
];

export const ROAD_BOUNDS = {
  minX: -110,
  maxX: 74, // Shoreline starts around x = 74
  minZ: -110,
  maxZ: 110,
};
