'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';
import { MATERIAL_PRESETS } from '@/types';
import { SegmentationResult } from '@/utils/meshSegmentation';

type SegmentMethod = 'auto' | 'connected' | 'normals' | 'colors';

export function SegmentPanel() {
    const {
        segments,
        meshStates,
        selectedMeshes,
        isSegmenting,
        createSegment,
        deleteSegment,
        removeFromSegment,
        applyMaterialToSegment,
        toggleMeshSelection,
        setIsSegmenting,
        registerSegmentedMeshes,
    } = useConfiguratorStore();

    const [newSegmentName, setNewSegmentName] = useState('');
    const [expandedSegment, setExpandedSegment] = useState<string | null>(null);
    const [segmentMethod, setSegmentMethod] = useState<SegmentMethod>('auto');
    const [normalThreshold, setNormalThreshold] = useState(45);
    const [segmentationResult, setSegmentationResult] = useState<SegmentationResult | null>(null);

    const segmentList = useMemo(() => Array.from(segments.values()), [segments]);
    const meshList = useMemo(() => Array.from(meshStates.keys()), [meshStates]);

    const handleCreateSegment = () => {
        if (newSegmentName.trim() && selectedMeshes.length > 0) {
            createSegment(newSegmentName.trim(), selectedMeshes);
            setNewSegmentName('');
        }
    };

    const handleSelectAllInSegment = (segmentId: string) => {
        const segment = segments.get(segmentId);
        if (segment) {
            segment.meshNames.forEach(meshName => {
                if (!selectedMeshes.includes(meshName)) {
                    toggleMeshSelection(meshName);
                }
            });
        }
    };

    // Auto-segment the model
    const handleAutoSegment = useCallback(() => {
        console.log('Dispatching requestAutoSegment event');
        const event = new CustomEvent('requestAutoSegment', {
            detail: { method: segmentMethod, threshold: normalThreshold }
        });
        window.dispatchEvent(event);
        setIsSegmenting(true);
    }, [segmentMethod, normalThreshold, setIsSegmenting]);

    // Listen for segmentation results
    useEffect(() => {
        const handleSegmentResult = (e: Event) => {
            const customEvent = e as CustomEvent;
            const { meshNames, result } = customEvent.detail;
            console.log('Segmentation result received:', meshNames?.length || 0, 'segments');

            if (meshNames && meshNames.length > 0) {
                registerSegmentedMeshes(meshNames);
                setSegmentationResult(result);

                // Auto-create segments from the result
                meshNames.forEach((name: string, index: number) => {
                    createSegment(`Part ${index + 1}`, [name]);
                });
            } else {
                console.log('No segments found or segmentation failed');
            }
            setIsSegmenting(false);
        };

        window.addEventListener('segmentationComplete', handleSegmentResult);
        return () => {
            window.removeEventListener('segmentationComplete', handleSegmentResult);
        };
    }, [registerSegmentedMeshes, setIsSegmenting, createSegment]);

    const isSingleMesh = meshList.length <= 1;

    return (
        <div className="space-y-4">
            <h3 className="text-sm font-medium text-gray-300 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                Segments ({segmentList.length})
            </h3>

            {/* Auto-Segment Section - Only show for single mesh models */}
            {isSingleMesh && meshList.length > 0 && (
                <div className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-purple-400">✨</span>
                        <h4 className="text-sm font-medium text-white">Auto-Segment</h4>
                    </div>
                    <p className="text-xs text-gray-400 mb-3">
                        Automatically split this single mesh into parts for individual editing.
                    </p>

                    {/* Method selector */}
                    <div className="mb-3">
                        <label className="block text-xs text-gray-400 mb-1">Method</label>
                        <select
                            value={segmentMethod}
                            onChange={(e) => setSegmentMethod(e.target.value as SegmentMethod)}
                            className="w-full px-2 py-1.5 bg-gray-700 border border-gray-600 rounded text-sm text-white"
                        >
                            <option value="auto">Auto-detect (recommended)</option>
                            <option value="connected">Connected Components</option>
                            <option value="normals">By Surface Normals</option>
                            <option value="colors">By Vertex Colors</option>
                        </select>
                    </div>

                    {/* Threshold for normals */}
                    {segmentMethod === 'normals' && (
                        <div className="mb-3">
                            <label className="block text-xs text-gray-400 mb-1">
                                Angle Threshold: {normalThreshold}°
                            </label>
                            <input
                                type="range"
                                min="10"
                                max="90"
                                value={normalThreshold}
                                onChange={(e) => setNormalThreshold(parseInt(e.target.value))}
                                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                            />
                            <div className="flex justify-between text-xs text-gray-500 mt-1">
                                <span>More parts</span>
                                <span>Fewer parts</span>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={handleAutoSegment}
                        disabled={isSegmenting}
                        className="w-full py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-600/50 text-white text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                        {isSegmenting ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Analyzing...
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5" />
                                </svg>
                                Auto-Segment Model
                            </>
                        )}
                    </button>
                </div>
            )}

            {/* Create new segment manually */}
            <div className="bg-gray-800/50 rounded-lg p-3">
                <p className="text-xs text-gray-400 mb-2">
                    {isSingleMesh
                        ? "Or manually select parts on the model to create a segment."
                        : "Select parts on the model, then create a segment to group them."}
                </p>
                <div className="flex gap-2">
                    <input
                        type="text"
                        value={newSegmentName}
                        onChange={(e) => setNewSegmentName(e.target.value)}
                        placeholder="Segment name..."
                        className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded text-sm text-white placeholder-gray-400"
                        onKeyDown={(e) => e.key === 'Enter' && handleCreateSegment()}
                    />
                    <button
                        onClick={handleCreateSegment}
                        disabled={!newSegmentName.trim() || selectedMeshes.length === 0}
                        className="px-3 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm rounded transition-colors"
                    >
                        Create
                    </button>
                </div>
                {selectedMeshes.length > 0 && (
                    <p className="text-xs text-purple-400 mt-2">
                        {selectedMeshes.length} part{selectedMeshes.length > 1 ? 's' : ''} selected
                    </p>
                )}
            </div>

            {/* Segment list */}
            {segmentList.length > 0 ? (
                <div className="space-y-2">
                    {segmentList.map((segment) => (
                        <div
                            key={segment.id}
                            className="bg-gray-800/50 rounded-lg overflow-hidden"
                        >
                            {/* Segment header */}
                            <div
                                className="flex items-center gap-2 p-3 cursor-pointer hover:bg-gray-700/50"
                                onClick={() => setExpandedSegment(expandedSegment === segment.id ? null : segment.id)}
                            >
                                <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: segment.color }}
                                />
                                <span className="flex-1 text-sm text-white font-medium truncate">
                                    {segment.name}
                                </span>
                                <span className="text-xs text-gray-400">
                                    {segment.meshNames.length} parts
                                </span>
                                <svg
                                    className={`w-4 h-4 text-gray-400 transition-transform ${expandedSegment === segment.id ? 'rotate-180' : ''}`}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>

                            {/* Expanded content */}
                            {expandedSegment === segment.id && (
                                <div className="px-3 pb-3 border-t border-gray-700">
                                    {/* Parts list */}
                                    <div className="mt-2 mb-3 max-h-32 overflow-y-auto space-y-1">
                                        {segment.meshNames.map((meshName) => {
                                            const meshState = meshStates.get(meshName);
                                            return (
                                                <div
                                                    key={meshName}
                                                    className="flex items-center gap-2 text-xs text-gray-300 py-1 px-2 rounded hover:bg-gray-700/50"
                                                >
                                                    <div
                                                        className="w-3 h-3 rounded border border-gray-600"
                                                        style={{ backgroundColor: meshState?.material.color || '#888' }}
                                                    />
                                                    <span className="flex-1 truncate">{meshName}</span>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            removeFromSegment(segment.id, meshName);
                                                        }}
                                                        className="text-gray-500 hover:text-red-400"
                                                        title="Remove from segment"
                                                    >
                                                        ✕
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Quick material presets */}
                                    <div className="mb-3">
                                        <p className="text-xs text-gray-400 mb-2">Quick apply:</p>
                                        <div className="flex flex-wrap gap-1">
                                            {MATERIAL_PRESETS.slice(0, 6).map((preset) => (
                                                <button
                                                    key={preset.id}
                                                    onClick={() => applyMaterialToSegment(segment.id, {
                                                        color: preset.color,
                                                        roughness: preset.roughness,
                                                        metalness: preset.metalness,
                                                    })}
                                                    className="w-6 h-6 rounded border border-gray-600 hover:border-white transition-colors"
                                                    style={{
                                                        background: preset.metalness > 0.5
                                                            ? `linear-gradient(135deg, ${preset.color} 0%, #fff 50%, ${preset.color} 100%)`
                                                            : preset.color
                                                    }}
                                                    title={preset.name}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Segment actions */}
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleSelectAllInSegment(segment.id)}
                                            className="flex-1 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 rounded transition-colors"
                                        >
                                            Select All
                                        </button>
                                        <button
                                            onClick={() => deleteSegment(segment.id)}
                                            className="px-3 py-1.5 text-xs bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded transition-colors"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-8 text-gray-500">
                    <svg className="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    <p className="text-sm">No segments yet</p>
                    <p className="text-xs mt-1">
                        {isSingleMesh
                            ? "Use Auto-Segment above or select parts manually"
                            : "Select parts and create a segment to group them"}
                    </p>
                </div>
            )}

            {/* Tip */}
            <div className="text-xs text-gray-500 bg-gray-800/30 rounded p-2">
                💡 Tip: Use <kbd className="px-1 py-0.5 bg-gray-700 rounded">Ctrl+G</kbd> to quickly create a segment from selection
            </div>
        </div>
    );
}
