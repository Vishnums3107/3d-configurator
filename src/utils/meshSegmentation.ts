import * as THREE from 'three';

/**
 * Mesh Segmentation Utilities
 * 
 * Provides geometry-based algorithms to split a single mesh into multiple parts
 * for AI-generated models that come as one combined mesh.
 */

export interface SegmentationResult {
    meshes: THREE.Mesh[];
    faceGroups: number[][];
    method: 'connected' | 'color' | 'normal';
}

/**
 * Find connected components in a mesh geometry.
 * Vertices sharing the same position are considered connected.
 */
export function segmentByConnectedComponents(mesh: THREE.Mesh): SegmentationResult {
    const geometry = mesh.geometry;
    if (!geometry.index) {
        // Convert to indexed geometry for analysis
        geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
    }

    const positionAttr = geometry.attributes.position;
    const indexAttr = geometry.index!;
    const vertexCount = positionAttr.count;
    const faceCount = indexAttr.count / 3;

    // Build vertex position map (group vertices at same position)
    const positionMap = new Map<string, number[]>();
    for (let i = 0; i < vertexCount; i++) {
        const key = `${positionAttr.getX(i).toFixed(4)},${positionAttr.getY(i).toFixed(4)},${positionAttr.getZ(i).toFixed(4)}`;
        if (!positionMap.has(key)) {
            positionMap.set(key, []);
        }
        positionMap.get(key)!.push(i);
    }

    // Build adjacency list for faces
    const vertexToFaces = new Map<number, number[]>();
    for (let f = 0; f < faceCount; f++) {
        for (let j = 0; j < 3; j++) {
            const v = indexAttr.getX(f * 3 + j);
            if (!vertexToFaces.has(v)) {
                vertexToFaces.set(v, []);
            }
            vertexToFaces.get(v)!.push(f);
        }
    }

    // Find connected components using BFS
    const visited = new Set<number>();
    const components: number[][] = [];

    for (let startFace = 0; startFace < faceCount; startFace++) {
        if (visited.has(startFace)) continue;

        const component: number[] = [];
        const queue = [startFace];

        while (queue.length > 0) {
            const face = queue.shift()!;
            if (visited.has(face)) continue;
            visited.add(face);
            component.push(face);

            // Find adjacent faces through shared vertices
            for (let j = 0; j < 3; j++) {
                const v = indexAttr.getX(face * 3 + j);

                // Also check merged vertices (same position)
                const pos = `${positionAttr.getX(v).toFixed(4)},${positionAttr.getY(v).toFixed(4)},${positionAttr.getZ(v).toFixed(4)}`;
                const mergedVertices = positionMap.get(pos) || [v];

                for (const mv of mergedVertices) {
                    const adjacentFaces = vertexToFaces.get(mv) || [];
                    for (const adjFace of adjacentFaces) {
                        if (!visited.has(adjFace)) {
                            queue.push(adjFace);
                        }
                    }
                }
            }
        }

        if (component.length > 0) {
            components.push(component);
        }
    }

    console.log(`Found ${components.length} connected components`);

    // Split mesh by components
    const meshes = splitMeshByFaceGroups(mesh, components);

    return {
        meshes,
        faceGroups: components,
        method: 'connected',
    };
}

/**
 * Segment mesh by vertex colors (if available)
 * Groups faces with similar vertex colors together
 */
export function segmentByVertexColors(mesh: THREE.Mesh, threshold = 0.1): SegmentationResult {
    const geometry = mesh.geometry;
    const colorAttr = geometry.attributes.color;

    if (!colorAttr) {
        console.warn('No vertex colors found, falling back to connected components');
        return segmentByConnectedComponents(mesh);
    }

    const indexAttr = geometry.index;
    const faceCount = indexAttr ? indexAttr.count / 3 : geometry.attributes.position.count / 3;

    // Compute average color per face
    const faceColors: THREE.Color[] = [];
    for (let f = 0; f < faceCount; f++) {
        const color = new THREE.Color(0, 0, 0);
        for (let j = 0; j < 3; j++) {
            const idx = indexAttr ? indexAttr.getX(f * 3 + j) : f * 3 + j;
            color.r += colorAttr.getX(idx);
            color.g += colorAttr.getY(idx);
            color.b += colorAttr.getZ(idx);
        }
        color.r /= 3;
        color.g /= 3;
        color.b /= 3;
        faceColors.push(color);
    }

    // Group faces by similar colors using simple clustering
    const groups: number[][] = [];
    const assigned = new Set<number>();

    for (let f = 0; f < faceCount; f++) {
        if (assigned.has(f)) continue;

        const group: number[] = [f];
        assigned.add(f);
        const baseColor = faceColors[f];

        for (let other = f + 1; other < faceCount; other++) {
            if (assigned.has(other)) continue;

            const dist = Math.sqrt(
                Math.pow(baseColor.r - faceColors[other].r, 2) +
                Math.pow(baseColor.g - faceColors[other].g, 2) +
                Math.pow(baseColor.b - faceColors[other].b, 2)
            );

            if (dist < threshold) {
                group.push(other);
                assigned.add(other);
            }
        }

        groups.push(group);
    }

    // Merge very small groups into nearby larger groups
    const minGroupSize = Math.max(10, faceCount * 0.01);
    const mergedGroups: number[][] = [];
    const smallGroups: number[][] = [];

    for (const group of groups) {
        if (group.length >= minGroupSize) {
            mergedGroups.push(group);
        } else {
            smallGroups.push(group);
        }
    }

    // Add small groups to nearest large group
    for (const small of smallGroups) {
        if (mergedGroups.length === 0) {
            mergedGroups.push(small);
            continue;
        }
        // Just add to first large group for simplicity
        mergedGroups[0].push(...small);
    }

    console.log(`Found ${mergedGroups.length} color-based segments`);

    const meshes = splitMeshByFaceGroups(mesh, mergedGroups);

    return {
        meshes,
        faceGroups: mergedGroups,
        method: 'color',
    };
}

/**
 * Segment mesh by face normals
 * Groups adjacent faces with similar normal directions
 */
export function segmentByNormals(mesh: THREE.Mesh, angleThreshold = 30): SegmentationResult {
    const geometry = mesh.geometry;
    geometry.computeVertexNormals();

    const normalAttr = geometry.attributes.normal;
    const positionAttr = geometry.attributes.position;
    const indexAttr = geometry.index;
    const faceCount = indexAttr ? indexAttr.count / 3 : positionAttr.count / 3;

    // Compute face normals
    const faceNormals: THREE.Vector3[] = [];
    for (let f = 0; f < faceCount; f++) {
        const normal = new THREE.Vector3(0, 0, 0);
        for (let j = 0; j < 3; j++) {
            const idx = indexAttr ? indexAttr.getX(f * 3 + j) : f * 3 + j;
            normal.x += normalAttr.getX(idx);
            normal.y += normalAttr.getY(idx);
            normal.z += normalAttr.getZ(idx);
        }
        normal.normalize();
        faceNormals.push(normal);
    }

    // Build face adjacency
    const vertexToFaces = new Map<string, number[]>();
    for (let f = 0; f < faceCount; f++) {
        for (let j = 0; j < 3; j++) {
            const idx = indexAttr ? indexAttr.getX(f * 3 + j) : f * 3 + j;
            const key = `${positionAttr.getX(idx).toFixed(4)},${positionAttr.getY(idx).toFixed(4)},${positionAttr.getZ(idx).toFixed(4)}`;
            if (!vertexToFaces.has(key)) {
                vertexToFaces.set(key, []);
            }
            vertexToFaces.get(key)!.push(f);
        }
    }

    // Region growing based on normal similarity
    const thresholdRad = (angleThreshold * Math.PI) / 180;
    const visited = new Set<number>();
    const groups: number[][] = [];

    for (let startFace = 0; startFace < faceCount; startFace++) {
        if (visited.has(startFace)) continue;

        const group: number[] = [];
        const queue = [startFace];
        const baseNormal = faceNormals[startFace];

        while (queue.length > 0) {
            const face = queue.shift()!;
            if (visited.has(face)) continue;

            // Check if normal is similar enough to base
            const angle = faceNormals[face].angleTo(baseNormal);
            if (angle > thresholdRad && group.length > 0) continue;

            visited.add(face);
            group.push(face);

            // Find adjacent faces
            for (let j = 0; j < 3; j++) {
                const idx = indexAttr ? indexAttr.getX(face * 3 + j) : face * 3 + j;
                const key = `${positionAttr.getX(idx).toFixed(4)},${positionAttr.getY(idx).toFixed(4)},${positionAttr.getZ(idx).toFixed(4)}`;
                const adjacentFaces = vertexToFaces.get(key) || [];
                for (const adjFace of adjacentFaces) {
                    if (!visited.has(adjFace)) {
                        queue.push(adjFace);
                    }
                }
            }
        }

        if (group.length > 0) {
            groups.push(group);
        }
    }

    console.log(`Found ${groups.length} normal-based segments`);

    const meshes = splitMeshByFaceGroups(mesh, groups);

    return {
        meshes,
        faceGroups: groups,
        method: 'normal',
    };
}

/**
 * Split a mesh into multiple meshes based on face groups
 */
export function splitMeshByFaceGroups(originalMesh: THREE.Mesh, faceGroups: number[][]): THREE.Mesh[] {
    const geometry = originalMesh.geometry;
    const positionAttr = geometry.attributes.position;
    const normalAttr = geometry.attributes.normal;
    const uvAttr = geometry.attributes.uv;
    const colorAttr = geometry.attributes.color;
    const indexAttr = geometry.index;

    const meshes: THREE.Mesh[] = [];

    for (let groupIndex = 0; groupIndex < faceGroups.length; groupIndex++) {
        const faces = faceGroups[groupIndex];

        // Collect vertices for this group
        const positions: number[] = [];
        const normals: number[] = [];
        const uvs: number[] = [];
        const colors: number[] = [];
        const indices: number[] = [];
        const vertexMap = new Map<number, number>();

        for (const faceIdx of faces) {
            for (let j = 0; j < 3; j++) {
                const originalIdx = indexAttr ? indexAttr.getX(faceIdx * 3 + j) : faceIdx * 3 + j;

                if (!vertexMap.has(originalIdx)) {
                    const newIdx = positions.length / 3;
                    vertexMap.set(originalIdx, newIdx);

                    positions.push(
                        positionAttr.getX(originalIdx),
                        positionAttr.getY(originalIdx),
                        positionAttr.getZ(originalIdx)
                    );

                    if (normalAttr) {
                        normals.push(
                            normalAttr.getX(originalIdx),
                            normalAttr.getY(originalIdx),
                            normalAttr.getZ(originalIdx)
                        );
                    }

                    if (uvAttr) {
                        uvs.push(uvAttr.getX(originalIdx), uvAttr.getY(originalIdx));
                    }

                    if (colorAttr) {
                        colors.push(
                            colorAttr.getX(originalIdx),
                            colorAttr.getY(originalIdx),
                            colorAttr.getZ(originalIdx)
                        );
                    }
                }

                indices.push(vertexMap.get(originalIdx)!);
            }
        }

        // Create new geometry
        const newGeometry = new THREE.BufferGeometry();
        newGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

        if (normals.length > 0) {
            newGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        } else {
            newGeometry.computeVertexNormals();
        }

        if (uvs.length > 0) {
            newGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        }

        if (colors.length > 0) {
            newGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        }

        newGeometry.setIndex(indices);

        // Clone material for independent editing
        const material = originalMesh.material;
        const newMaterial = Array.isArray(material)
            ? material[0].clone()
            : material.clone();

        const newMesh = new THREE.Mesh(newGeometry, newMaterial);
        newMesh.name = `${originalMesh.name || 'mesh'}_segment_${groupIndex + 1}`;
        newMesh.position.copy(originalMesh.position);
        newMesh.rotation.copy(originalMesh.rotation);
        newMesh.scale.copy(originalMesh.scale);
        newMesh.castShadow = true;
        newMesh.receiveShadow = true;

        meshes.push(newMesh);
    }

    return meshes;
}

/**
 * Merge face groups until we have at most maxSegments
 * Merges smaller groups into larger ones
 */
function mergeToMaxSegments(faceGroups: number[][], maxSegments: number = 5): number[][] {
    if (faceGroups.length <= maxSegments) {
        return faceGroups;
    }

    // Sort groups by size (largest first)
    const sortedGroups = [...faceGroups].sort((a, b) => b.length - a.length);

    // Keep the largest groups, merge the rest into them
    const keptGroups = sortedGroups.slice(0, maxSegments).map(g => [...g]);
    const groupsToMerge = sortedGroups.slice(maxSegments);

    // Distribute smaller groups among the kept groups (round-robin)
    groupsToMerge.forEach((group, index) => {
        const targetIndex = index % maxSegments;
        keptGroups[targetIndex].push(...group);
    });

    console.log(`Merged ${faceGroups.length} segments into ${keptGroups.length}`);
    return keptGroups;
}

/**
 * Auto-detect best segmentation method for a mesh
 * Limits output to MAX_SEGMENTS (5) parts
 */
export function autoSegment(mesh: THREE.Mesh, maxSegments: number = 5): SegmentationResult {
    const geometry = mesh.geometry;

    // Try connected components first (best for most AI models)
    let result = segmentByConnectedComponents(mesh);

    // If we found multiple components, use that
    if (result.meshes.length > 1 && result.meshes.length <= maxSegments) {
        return result;
    }

    // If connected components found too many, merge them
    if (result.faceGroups.length > maxSegments) {
        const mergedGroups = mergeToMaxSegments(result.faceGroups, maxSegments);
        const meshes = splitMeshByFaceGroups(mesh, mergedGroups);
        return { meshes, faceGroups: mergedGroups, method: 'connected' };
    }

    // If model has vertex colors, try color-based
    if (geometry.attributes.color) {
        result = segmentByVertexColors(mesh, 0.15);
        if (result.meshes.length > 1) {
            if (result.faceGroups.length > maxSegments) {
                const mergedGroups = mergeToMaxSegments(result.faceGroups, maxSegments);
                const meshes = splitMeshByFaceGroups(mesh, mergedGroups);
                return { meshes, faceGroups: mergedGroups, method: 'color' };
            }
            return result;
        }
    }

    // Fall back to normal-based segmentation with higher threshold
    result = segmentByNormals(mesh, 60); // Higher angle = fewer parts
    if (result.meshes.length > 1) {
        if (result.faceGroups.length > maxSegments) {
            const mergedGroups = mergeToMaxSegments(result.faceGroups, maxSegments);
            const meshes = splitMeshByFaceGroups(mesh, mergedGroups);
            return { meshes, faceGroups: mergedGroups, method: 'normal' };
        }
        return result;
    }

    // Return original as single segment if nothing worked
    return result;
}

