import { create } from 'zustand';
import { temporal } from 'zundo';
import * as THREE from 'three';
import { Segment, SavedMaterial, SEGMENT_COLORS } from '@/types';

// ==================== TYPES ====================

export interface MaterialConfig {
    color: string;
    roughness: number;
    metalness: number;
    name: string;
}

interface MeshState {
    material: MaterialConfig;
    originalMaterial?: THREE.Material;
}

export interface GenerationTask {
    id: string;
    status: 'pending' | 'processing' | 'succeeded' | 'failed';
    progress: number;
    modelUrl?: string;
    thumbnailUrl?: string;
    error?: string;
    createdAt?: string;
}

// Tracked state (for undo/redo)
interface TrackedState {
    meshStates: Map<string, MeshState>;
    segments: Map<string, Segment>;
}

// Full state interface
interface ConfiguratorState extends TrackedState {
    // Model state
    modelUrl: string | null;
    isLoading: boolean;
    loadError: string | null;

    // Selection state
    selectedMesh: string | null;
    selectedMeshes: string[]; // Multi-select for segments
    hoveredMesh: string | null;

    // Camera controls
    autoRotate: boolean;

    // Generation state
    currentTask: GenerationTask | null;
    isGenerating: boolean;
    generationError: string | null;

    // Material library
    materialLibrary: SavedMaterial[];

    // Auto-segmentation
    segmentedMeshNames: string[];
    isSegmenting: boolean;

    // Actions - Model
    setModelUrl: (url: string | null) => void;
    setLoading: (loading: boolean) => void;
    setLoadError: (error: string | null) => void;

    // Actions - Selection
    selectMesh: (name: string | null) => void;
    toggleMeshSelection: (name: string) => void;
    clearSelection: () => void;
    setHoveredMesh: (name: string | null) => void;
    updateMeshMaterial: (meshName: string, config: Partial<MaterialConfig>) => void;
    initializeMesh: (meshName: string, originalMaterial: THREE.Material) => void;

    // Actions - Segments
    createSegment: (name: string, meshNames?: string[]) => void;
    deleteSegment: (segmentId: string) => void;
    addToSegment: (segmentId: string, meshName: string) => void;
    removeFromSegment: (segmentId: string, meshName: string) => void;
    applyMaterialToSegment: (segmentId: string, material: Partial<MaterialConfig>) => void;
    getSegmentForMesh: (meshName: string) => Segment | undefined;

    // Actions - Material Library
    saveMaterial: (name: string, material: MaterialConfig) => void;
    deleteMaterial: (materialId: string) => void;
    loadMaterialLibrary: () => void;
    saveMaterialLibraryToStorage: () => void;

    // Actions - Camera
    setAutoRotate: (autoRotate: boolean) => void;

    // Actions - Generation
    startGeneration: (taskId: string) => void;
    updateGenerationProgress: (task: Partial<GenerationTask>) => void;
    completeGeneration: (modelUrl: string) => void;
    failGeneration: (error: string) => void;
    clearGeneration: () => void;

    // Actions - Auto-segmentation
    registerSegmentedMeshes: (meshNames: string[]) => void;
    setIsSegmenting: (segmenting: boolean) => void;
    clearSegmentedMeshes: () => void;

    // Actions - General
    resetStore: () => void;
}

// ==================== DEFAULTS ====================

const defaultMaterial: MaterialConfig = {
    color: '#ffffff',
    roughness: 0.5,
    metalness: 0.0,
    name: 'Default',
};

const initialState: TrackedState & Omit<ConfiguratorState, keyof TrackedState | 'temporal'> = {
    modelUrl: null,
    isLoading: false,
    loadError: null,
    selectedMesh: null,
    selectedMeshes: [],
    hoveredMesh: null,
    meshStates: new Map<string, MeshState>(),
    segments: new Map<string, Segment>(),
    autoRotate: false,
    currentTask: null,
    isGenerating: false,
    generationError: null,
    materialLibrary: [],
    segmentedMeshNames: [],
    isSegmenting: false,
} as any;

// ==================== STORE ====================

export const useConfiguratorStore = create<ConfiguratorState>()(
    temporal(
        (set, get) => ({
            ...initialState,

            // ==================== MODEL ACTIONS ====================
            setModelUrl: (url) => set({
                modelUrl: url,
                loadError: null,
                selectedMesh: null,
                selectedMeshes: [],
                meshStates: new Map(),
                segments: new Map(),
            }),

            setLoading: (loading) => set({ isLoading: loading }),

            setLoadError: (error) => set({ loadError: error, isLoading: false }),

            // ==================== SELECTION ACTIONS ====================
            selectMesh: (name) => set({
                selectedMesh: name,
                selectedMeshes: name ? [name] : [],
            }),

            toggleMeshSelection: (name) => {
                const { selectedMeshes } = get();
                const newSelection = selectedMeshes.includes(name)
                    ? selectedMeshes.filter(n => n !== name)
                    : [...selectedMeshes, name];
                set({
                    selectedMeshes: newSelection,
                    selectedMesh: newSelection.length > 0 ? newSelection[newSelection.length - 1] : null,
                });
            },

            clearSelection: () => set({ selectedMesh: null, selectedMeshes: [] }),

            setHoveredMesh: (name) => set({ hoveredMesh: name }),

            updateMeshMaterial: (meshName, config) => {
                const { meshStates } = get();
                const currentState = meshStates.get(meshName);

                if (currentState) {
                    const newMeshStates = new Map(meshStates);
                    newMeshStates.set(meshName, {
                        ...currentState,
                        material: { ...currentState.material, ...config },
                    });
                    set({ meshStates: newMeshStates });
                }
            },

            initializeMesh: (meshName, originalMaterial) => {
                const { meshStates } = get();
                if (!meshStates.has(meshName)) {
                    const newMeshStates = new Map(meshStates);

                    let initialColor = '#ffffff';
                    if (originalMaterial instanceof THREE.MeshStandardMaterial) {
                        initialColor = '#' + originalMaterial.color.getHexString();
                    }

                    newMeshStates.set(meshName, {
                        material: { ...defaultMaterial, color: initialColor },
                        originalMaterial: originalMaterial.clone(),
                    });
                    set({ meshStates: newMeshStates });
                }
            },

            // ==================== SEGMENT ACTIONS ====================
            createSegment: (name, meshNames) => {
                const { segments, selectedMeshes } = get();
                const meshesToAdd = meshNames || selectedMeshes;

                if (meshesToAdd.length === 0) return;

                const id = `segment_${Date.now()}`;
                const colorIndex = segments.size % SEGMENT_COLORS.length;

                const newSegment: Segment = {
                    id,
                    name,
                    meshNames: meshesToAdd,
                    color: SEGMENT_COLORS[colorIndex],
                    createdAt: new Date().toISOString(),
                };

                const newSegments = new Map(segments);
                newSegments.set(id, newSegment);
                set({ segments: newSegments });
            },

            deleteSegment: (segmentId) => {
                const { segments } = get();
                const newSegments = new Map(segments);
                newSegments.delete(segmentId);
                set({ segments: newSegments });
            },

            addToSegment: (segmentId, meshName) => {
                const { segments } = get();
                const segment = segments.get(segmentId);

                if (segment && !segment.meshNames.includes(meshName)) {
                    const newSegments = new Map(segments);
                    newSegments.set(segmentId, {
                        ...segment,
                        meshNames: [...segment.meshNames, meshName],
                    });
                    set({ segments: newSegments });
                }
            },

            removeFromSegment: (segmentId, meshName) => {
                const { segments } = get();
                const segment = segments.get(segmentId);

                if (segment) {
                    const newSegments = new Map(segments);
                    newSegments.set(segmentId, {
                        ...segment,
                        meshNames: segment.meshNames.filter(n => n !== meshName),
                    });
                    set({ segments: newSegments });
                }
            },

            applyMaterialToSegment: (segmentId, material) => {
                const { segments, meshStates } = get();
                const segment = segments.get(segmentId);

                if (segment) {
                    const newMeshStates = new Map(meshStates);
                    segment.meshNames.forEach(meshName => {
                        const currentState = newMeshStates.get(meshName);
                        if (currentState) {
                            newMeshStates.set(meshName, {
                                ...currentState,
                                material: { ...currentState.material, ...material },
                            });
                        }
                    });
                    set({ meshStates: newMeshStates });
                }
            },

            getSegmentForMesh: (meshName) => {
                const { segments } = get();
                for (const segment of segments.values()) {
                    if (segment.meshNames.includes(meshName)) {
                        return segment;
                    }
                }
                return undefined;
            },

            // ==================== MATERIAL LIBRARY ACTIONS ====================
            saveMaterial: (name, material) => {
                const { materialLibrary, saveMaterialLibraryToStorage } = get();
                const newMaterial: SavedMaterial = {
                    id: `mat_${Date.now()}`,
                    name,
                    color: material.color,
                    roughness: material.roughness,
                    metalness: material.metalness,
                    createdAt: new Date().toISOString(),
                };
                const newLibrary = [...materialLibrary, newMaterial];
                set({ materialLibrary: newLibrary });
                // Save to localStorage
                setTimeout(() => saveMaterialLibraryToStorage(), 0);
            },

            deleteMaterial: (materialId) => {
                const { materialLibrary, saveMaterialLibraryToStorage } = get();
                const newLibrary = materialLibrary.filter(m => m.id !== materialId);
                set({ materialLibrary: newLibrary });
                setTimeout(() => saveMaterialLibraryToStorage(), 0);
            },

            loadMaterialLibrary: () => {
                if (typeof window !== 'undefined') {
                    try {
                        const stored = localStorage.getItem('3d-configurator-materials');
                        if (stored) {
                            const materials = JSON.parse(stored) as SavedMaterial[];
                            set({ materialLibrary: materials });
                        }
                    } catch (e) {
                        console.warn('Failed to load material library:', e);
                    }
                }
            },

            saveMaterialLibraryToStorage: () => {
                if (typeof window !== 'undefined') {
                    try {
                        const { materialLibrary } = get();
                        localStorage.setItem('3d-configurator-materials', JSON.stringify(materialLibrary));
                    } catch (e) {
                        console.warn('Failed to save material library:', e);
                    }
                }
            },

            // ==================== CAMERA ACTIONS ====================
            setAutoRotate: (autoRotate) => set({ autoRotate }),

            // ==================== GENERATION ACTIONS ====================
            startGeneration: (taskId) => set({
                currentTask: {
                    id: taskId,
                    status: 'pending',
                    progress: 0,
                },
                isGenerating: true,
                generationError: null,
            }),

            updateGenerationProgress: (task) => {
                const { currentTask } = get();
                if (currentTask) {
                    set({
                        currentTask: { ...currentTask, ...task },
                    });
                }
            },

            completeGeneration: (modelUrl) => {
                const { currentTask } = get();
                if (currentTask) {
                    set({
                        currentTask: { ...currentTask, status: 'succeeded', progress: 100, modelUrl },
                        isGenerating: false,
                        modelUrl: modelUrl,
                    });
                }
            },

            failGeneration: (error) => {
                const { currentTask } = get();
                if (currentTask) {
                    set({
                        currentTask: { ...currentTask, status: 'failed', error },
                        isGenerating: false,
                        generationError: error,
                    });
                }
            },

            clearGeneration: () => set({
                currentTask: null,
                isGenerating: false,
                generationError: null,
            }),

            // ==================== SEGMENTATION ACTIONS ====================
            registerSegmentedMeshes: (meshNames) => set({
                segmentedMeshNames: meshNames,
            }),

            setIsSegmenting: (segmenting) => set({
                isSegmenting: segmenting,
            }),

            clearSegmentedMeshes: () => set({
                segmentedMeshNames: [],
                meshStates: new Map(),
            }),

            // ==================== GENERAL ACTIONS ====================
            resetStore: () => set(initialState as any),
        }),
        {
            // Only track meshStates and segments for undo/redo
            partialize: (state) => ({
                meshStates: state.meshStates,
                segments: state.segments,
            }),
            // Limit history to 50 entries
            limit: 50,
        }
    )
);

