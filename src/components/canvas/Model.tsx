'use client';

import { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { useThree, ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';
import {
    autoSegment,
    segmentByConnectedComponents,
    segmentByNormals,
    segmentByVertexColors
} from '@/utils/meshSegmentation';

interface ModelProps {
    url: string;
}

export function Model({ url }: ModelProps) {
    // === HOOKS ORDER: Non-suspending hooks first, then suspending hooks ===

    // 1. Refs (never suspend)
    const groupRef = useRef<THREE.Group>(null);
    const meshRefs = useRef<Map<string, THREE.Mesh>>(new Map());
    const originalMeshRef = useRef<THREE.Mesh | null>(null);
    const isInitialized = useRef(false);

    // 2. State (never suspend)
    const [segmentedMeshes, setSegmentedMeshes] = useState<THREE.Mesh[]>([]);

    // 3. R3F context hooks (never suspend but need context)
    const { camera } = useThree();

    // 4. Store hooks
    const selectMesh = useConfiguratorStore((s) => s.selectMesh);
    const setHoveredMesh = useConfiguratorStore((s) => s.setHoveredMesh);
    const initializeMesh = useConfiguratorStore((s) => s.initializeMesh);
    const setLoading = useConfiguratorStore((s) => s.setLoading);
    const setIsSegmenting = useConfiguratorStore((s) => s.setIsSegmenting);
    const meshStates = useConfiguratorStore((s) => s.meshStates);

    // 5. GLTF loader (this suspends! Must be after other hooks)
    const { scene } = useGLTF(url);

    // 6. Callbacks (stable references)
    const handleClick = useCallback((e: ThreeEvent<MouseEvent>, meshName?: string) => {
        e.stopPropagation();
        selectMesh(meshName || (e.object as THREE.Mesh).name);
    }, [selectMesh]);

    const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>, meshName?: string) => {
        e.stopPropagation();
        setHoveredMesh(meshName || (e.object as THREE.Mesh).name);
        document.body.style.cursor = 'pointer';
    }, [setHoveredMesh]);

    const handlePointerOut = useCallback(() => {
        setHoveredMesh(null);
        document.body.style.cursor = 'auto';
    }, [setHoveredMesh]);

    // 7. Effects - Initialize meshes
    useEffect(() => {
        if (!scene || isInitialized.current) return;

        console.log('=== Initializing scene...');
        setLoading(true);
        meshRefs.current.clear();
        isInitialized.current = true;

        let meshCount = 0;
        scene.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                meshCount++;

                if (!originalMeshRef.current) {
                    originalMeshRef.current = child;
                }

                if (!child.name) {
                    child.name = `mesh_${child.uuid.slice(0, 8)}`;
                }

                meshRefs.current.set(child.name, child);

                if (child.material) {
                    const material = Array.isArray(child.material) ? child.material[0] : child.material;
                    initializeMesh(child.name, material);
                }

                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        console.log('=== Total meshes:', meshCount);

        // Auto-fit camera
        const box = new THREE.Box3().setFromObject(scene);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);

        if (maxDim > 0 && isFinite(maxDim)) {
            const fov = (camera as THREE.PerspectiveCamera).fov * (Math.PI / 180);
            const cameraDistance = maxDim / (2 * Math.tan(fov / 2)) * 2.5;
            camera.position.set(center.x + cameraDistance, center.y + cameraDistance * 0.5, center.z + cameraDistance);
            camera.lookAt(center);
        }

        setLoading(false);
    }, [scene, camera, initializeMesh, setLoading]);

    // 8. Effect - Listen for segmentation requests
    useEffect(() => {
        const handleSegmentRequest = (e: Event) => {
            const customEvent = e as CustomEvent;
            const { method, threshold } = customEvent.detail;

            if (!originalMeshRef.current) {
                console.warn('No mesh available for segmentation');
                setIsSegmenting(false);
                return;
            }

            console.log(`Starting segmentation: method=${method}, threshold=${threshold}`);

            try {
                let result;
                const mesh = originalMeshRef.current;

                switch (method) {
                    case 'connected':
                        result = segmentByConnectedComponents(mesh);
                        break;
                    case 'normals':
                        result = segmentByNormals(mesh, threshold);
                        break;
                    case 'colors':
                        result = segmentByVertexColors(mesh, 0.15);
                        break;
                    default:
                        result = autoSegment(mesh);
                        break;
                }

                console.log(`Segmentation found ${result.meshes.length} segments`);

                if (result.meshes.length > 1) {
                    setSegmentedMeshes(result.meshes);

                    const meshNames = result.meshes.map((m, i) => {
                        const name = m.name || `segment_${i + 1}`;
                        const material = m.material as THREE.MeshStandardMaterial;
                        initializeMesh(name, material);
                        return name;
                    });

                    window.dispatchEvent(new CustomEvent('segmentationComplete', {
                        detail: { meshNames, result }
                    }));
                } else {
                    console.log('Could not segment into multiple parts');
                    setIsSegmenting(false);
                    window.dispatchEvent(new CustomEvent('segmentationComplete', {
                        detail: { meshNames: [], result: null }
                    }));
                }
            } catch (error) {
                console.error('Segmentation error:', error);
                setIsSegmenting(false);
            }
        };

        window.addEventListener('requestAutoSegment', handleSegmentRequest);
        return () => window.removeEventListener('requestAutoSegment', handleSegmentRequest);
    }, [initializeMesh, setIsSegmenting]);

    // 9. useFrame - Apply material changes every frame
    useFrame(() => {
        // Apply to segmented meshes
        if (segmentedMeshes.length > 0) {
            segmentedMeshes.forEach((mesh) => {
                const meshState = meshStates.get(mesh.name);
                if (meshState && mesh.material instanceof THREE.MeshStandardMaterial) {
                    mesh.material.color.set(meshState.material.color);
                    mesh.material.roughness = meshState.material.roughness;
                    mesh.material.metalness = meshState.material.metalness;
                }
            });
            return;
        }

        // Apply to original scene meshes
        meshRefs.current.forEach((mesh, name) => {
            const meshState = meshStates.get(name);
            if (meshState && mesh.material) {
                const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
                if (material instanceof THREE.MeshStandardMaterial) {
                    material.color.set(meshState.material.color);
                    material.roughness = meshState.material.roughness;
                    material.metalness = meshState.material.metalness;
                }
            }
        });
    });

    // === RENDER ===

    if (!scene) return null;

    // Render segmented meshes if available
    if (segmentedMeshes.length > 0) {
        return (
            <group ref={groupRef}>
                {segmentedMeshes.map((mesh) => (
                    <primitive
                        key={mesh.uuid}
                        object={mesh}
                        onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, mesh.name)}
                        onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, mesh.name)}
                        onPointerOut={handlePointerOut}
                    />
                ))}
            </group>
        );
    }

    return (
        <group ref={groupRef}>
            <primitive
                object={scene}
                onClick={handleClick}
                onPointerOver={handlePointerOver}
                onPointerOut={handlePointerOut}
            />
        </group>
    );
}
