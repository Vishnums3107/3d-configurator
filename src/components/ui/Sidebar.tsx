'use client';

import { useState, useMemo, useEffect } from 'react';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';
import { MATERIAL_PRESETS } from '@/types';
import { GeneratePanel } from './GeneratePanel';
import { SegmentPanel } from './SegmentPanel';
import { MaterialLibrary } from './MaterialLibrary';
import { HistoryControls } from './HistoryControls';

type TabType = 'generate' | 'material' | 'segments';

export function Sidebar() {
    const [activeTab, setActiveTab] = useState<TabType>('generate');
    const {
        selectedMesh,
        meshStates,
        updateMeshMaterial,
        selectMesh,
        autoRotate,
        setAutoRotate,
        loadMaterialLibrary,
    } = useConfiguratorStore();

    const selectedMeshState = selectedMesh ? meshStates.get(selectedMesh) : null;

    // Get list of all parts
    const partsList = useMemo(() => {
        return Array.from(meshStates.keys());
    }, [meshStates]);

    // Apply material to all parts
    const applyToAll = (material: { color?: string; roughness?: number; metalness?: number; name?: string }) => {
        partsList.forEach(partName => {
            updateMeshMaterial(partName, material);
        });
    };

    // Load material library on mount
    useEffect(() => {
        loadMaterialLibrary();
    }, [loadMaterialLibrary]);

    return (
        <aside className="w-80 bg-gray-900/95 backdrop-blur-xl border-l border-gray-800 flex flex-col h-full overflow-hidden">
            {/* Header with History Controls */}
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-white">Configurator</h2>
                    <p className="text-sm text-gray-400 mt-0.5 truncate max-w-[180px]">
                        {selectedMesh ? `${selectedMesh}` : 'Click a part to select'}
                    </p>
                </div>
                <HistoryControls />
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-gray-800">
                <button
                    onClick={() => setActiveTab('generate')}
                    className={`flex-1 py-2.5 text-xs font-medium transition-colors ${activeTab === 'generate'
                            ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-500/5'
                            : 'text-gray-400 hover:text-gray-300'
                        }`}
                >
                    ✨ Generate
                </button>
                <button
                    onClick={() => setActiveTab('material')}
                    className={`flex-1 py-2.5 text-xs font-medium transition-colors ${activeTab === 'material'
                            ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-500/5'
                            : 'text-gray-400 hover:text-gray-300'
                        }`}
                >
                    🎨 Material
                </button>
                <button
                    onClick={() => setActiveTab('segments')}
                    className={`flex-1 py-2.5 text-xs font-medium transition-colors ${activeTab === 'segments'
                            ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-500/5'
                            : 'text-gray-400 hover:text-gray-300'
                        }`}
                >
                    📦 Segments
                </button>
            </div>

            {/* Controls */}
            <div className="p-4 border-b border-gray-800">
                <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative">
                        <input
                            type="checkbox"
                            checked={autoRotate}
                            onChange={(e) => setAutoRotate(e.target.checked)}
                            className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-purple-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                    </div>
                    <span className="text-sm text-gray-300 group-hover:text-white transition-colors">
                        Auto Rotate
                    </span>
                </label>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4">
                {activeTab === 'generate' && (
                    <GeneratePanel />
                )}

                {activeTab === 'segments' && (
                    <SegmentPanel />
                )}

                {activeTab === 'material' && (
                    <>
                        {/* Parts List */}
                        {partsList.length > 0 && (
                            <div className="mb-6">
                                <h3 className="text-sm font-medium text-gray-300 mb-3 flex items-center gap-2">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                    Model Parts ({partsList.length})
                                </h3>
                                <div className="space-y-1 max-h-32 overflow-y-auto bg-gray-800/50 rounded-lg p-2">
                                    {partsList.map((partName) => {
                                        const meshState = meshStates.get(partName);
                                        return (
                                            <button
                                                key={partName}
                                                onClick={() => selectMesh(partName)}
                                                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${selectedMesh === partName
                                                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/50'
                                                        : 'hover:bg-gray-700 text-gray-300'
                                                    }`}
                                            >
                                                <div
                                                    className="w-4 h-4 rounded border border-gray-600"
                                                    style={{ backgroundColor: meshState?.material.color || '#888' }}
                                                />
                                                <span className="truncate flex-1">{partName}</span>
                                                {selectedMesh === partName && (
                                                    <svg className="w-4 h-4 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
                                                        <path d="M16.707 5.293a1 1 0 00-1.414 0L8 12.586 4.707 9.293a1 1 0 00-1.414 1.414l4 4a1 1 0 001.414 0l8-8a1 1 0 000-1.414z" />
                                                    </svg>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {selectedMesh && selectedMeshState ? (
                            <>
                                <h3 className="text-sm font-medium text-gray-300 mb-3">
                                    Edit: <span className="text-purple-400">{selectedMesh}</span>
                                </h3>

                                {/* Color picker */}
                                <div className="mb-4">
                                    <label className="block text-xs text-gray-400 mb-2">Color</label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            value={selectedMeshState.material.color}
                                            onChange={(e) => updateMeshMaterial(selectedMesh, { color: e.target.value })}
                                            className="w-12 h-10 rounded cursor-pointer border border-gray-700 bg-transparent"
                                        />
                                        <input
                                            type="text"
                                            value={selectedMeshState.material.color}
                                            onChange={(e) => updateMeshMaterial(selectedMesh, { color: e.target.value })}
                                            className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-white font-mono"
                                        />
                                    </div>
                                </div>

                                {/* Roughness slider */}
                                <div className="mb-4">
                                    <label className="block text-xs text-gray-400 mb-2">
                                        Roughness: {selectedMeshState.material.roughness.toFixed(2)}
                                    </label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={selectedMeshState.material.roughness}
                                        onChange={(e) => updateMeshMaterial(selectedMesh, { roughness: parseFloat(e.target.value) })}
                                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                    />
                                </div>

                                {/* Metalness slider */}
                                <div className="mb-4">
                                    <label className="block text-xs text-gray-400 mb-2">
                                        Metalness: {selectedMeshState.material.metalness.toFixed(2)}
                                    </label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={selectedMeshState.material.metalness}
                                        onChange={(e) => updateMeshMaterial(selectedMesh, { metalness: parseFloat(e.target.value) })}
                                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                    />
                                </div>

                                {/* Material Presets */}
                                <h3 className="text-sm font-medium text-gray-300 mt-6 mb-3">Presets</h3>
                                <div className="grid grid-cols-4 gap-2">
                                    {MATERIAL_PRESETS.map((preset) => (
                                        <button
                                            key={preset.id}
                                            onClick={() => updateMeshMaterial(selectedMesh, {
                                                color: preset.color,
                                                roughness: preset.roughness,
                                                metalness: preset.metalness,
                                                name: preset.name,
                                            })}
                                            className="flex flex-col items-center p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors border border-gray-700 hover:border-purple-500"
                                            title={preset.name}
                                        >
                                            <div
                                                className="w-7 h-7 rounded-full mb-1 border border-gray-600"
                                                style={{
                                                    background: preset.metalness > 0.5
                                                        ? `linear-gradient(135deg, ${preset.color} 0%, #fff 50%, ${preset.color} 100%)`
                                                        : preset.color
                                                }}
                                            />
                                            <span className="text-[10px] text-gray-400 text-center leading-tight truncate w-full">
                                                {preset.name.split(' ')[0]}
                                            </span>
                                        </button>
                                    ))}
                                </div>

                                {/* Apply to All button */}
                                <button
                                    onClick={() => applyToAll({
                                        color: selectedMeshState.material.color,
                                        roughness: selectedMeshState.material.roughness,
                                        metalness: selectedMeshState.material.metalness,
                                    })}
                                    className="mt-4 w-full py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm rounded-lg transition-colors"
                                >
                                    Apply to All Parts
                                </button>

                                {/* Divider */}
                                <hr className="my-6 border-gray-700" />

                                {/* Material Library */}
                                <MaterialLibrary />
                            </>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-64 text-center">
                                <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mb-4">
                                    <svg className="w-8 h-8 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                                    </svg>
                                </div>
                                <p className="text-gray-400 text-sm">
                                    Click on a part of the model to select it and customize its material.
                                </p>
                                {partsList.length === 0 && (
                                    <p className="text-gray-500 text-xs mt-2">
                                        Load or generate a model first.
                                    </p>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-gray-800 text-center">
                <p className="text-xs text-gray-500">
                    3D Configurator v3.0 • <kbd className="px-1 bg-gray-800 rounded">Ctrl+Z</kbd> Undo
                </p>
            </div>
        </aside>
    );
}
