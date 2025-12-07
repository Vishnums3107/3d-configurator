export interface ModelPart {
    name: string;
    uuid: string;
    type: string;
    visible: boolean;
    children: ModelPart[];
}

export interface MaterialPreset {
    id: string;
    name: string;
    color: string;
    roughness: number;
    metalness: number;
    icon?: string;
}

// Segment for grouping model parts
export interface Segment {
    id: string;
    name: string;
    meshNames: string[];
    color: string; // For visual identification in UI
    createdAt: string;
}

// Saved material for material library
export interface SavedMaterial {
    id: string;
    name: string;
    color: string;
    roughness: number;
    metalness: number;
    createdAt: string;
}

// Segment colors for visual distinction
export const SEGMENT_COLORS = [
    '#ef4444', // red
    '#f97316', // orange
    '#eab308', // yellow
    '#22c55e', // green
    '#14b8a6', // teal
    '#3b82f6', // blue
    '#8b5cf6', // violet
    '#ec4899', // pink
];

export const MATERIAL_PRESETS: MaterialPreset[] = [
    { id: 'matte-white', name: 'Matte White', color: '#ffffff', roughness: 0.9, metalness: 0.0 },
    { id: 'matte-black', name: 'Matte Black', color: '#1a1a1a', roughness: 0.9, metalness: 0.0 },
    { id: 'glossy-red', name: 'Glossy Red', color: '#e53935', roughness: 0.2, metalness: 0.0 },
    { id: 'glossy-blue', name: 'Glossy Blue', color: '#1e88e5', roughness: 0.2, metalness: 0.0 },
    { id: 'chrome', name: 'Chrome', color: '#e0e0e0', roughness: 0.1, metalness: 1.0 },
    { id: 'gold', name: 'Gold', color: '#ffd700', roughness: 0.3, metalness: 1.0 },
    { id: 'brushed-steel', name: 'Brushed Steel', color: '#b0bec5', roughness: 0.5, metalness: 0.9 },
    { id: 'copper', name: 'Copper', color: '#b87333', roughness: 0.4, metalness: 0.9 },
    { id: 'plastic-white', name: 'Plastic White', color: '#f5f5f5', roughness: 0.4, metalness: 0.0 },
    { id: 'rubber-black', name: 'Rubber Black', color: '#212121', roughness: 1.0, metalness: 0.0 },
    { id: 'leather-brown', name: 'Leather Brown', color: '#6d4c41', roughness: 0.8, metalness: 0.0 },
    { id: 'wood-oak', name: 'Oak Wood', color: '#a1887f', roughness: 0.7, metalness: 0.0 },
];
