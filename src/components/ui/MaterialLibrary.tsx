'use client';

import { useState, useEffect } from 'react';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';

export function MaterialLibrary() {
    const {
        materialLibrary,
        selectedMesh,
        meshStates,
        saveMaterial,
        deleteMaterial,
        updateMeshMaterial,
        loadMaterialLibrary,
    } = useConfiguratorStore();

    const [newMaterialName, setNewMaterialName] = useState('');
    const [showSaveDialog, setShowSaveDialog] = useState(false);

    // Load material library on mount
    useEffect(() => {
        loadMaterialLibrary();
    }, [loadMaterialLibrary]);

    const selectedMeshState = selectedMesh ? meshStates.get(selectedMesh) : null;

    const handleSaveMaterial = () => {
        if (newMaterialName.trim() && selectedMeshState) {
            saveMaterial(newMaterialName.trim(), selectedMeshState.material);
            setNewMaterialName('');
            setShowSaveDialog(false);
        }
    };

    const handleApplyMaterial = (material: { color: string; roughness: number; metalness: number }) => {
        if (selectedMesh) {
            updateMeshMaterial(selectedMesh, {
                color: material.color,
                roughness: material.roughness,
                metalness: material.metalness,
            });
        }
    };

    const handleExportLibrary = () => {
        const data = JSON.stringify(materialLibrary, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'material-library.json';
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleImportLibrary = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const imported = JSON.parse(event.target?.result as string);
                    if (Array.isArray(imported)) {
                        imported.forEach((mat) => {
                            if (mat.name && mat.color) {
                                saveMaterial(mat.name, mat);
                            }
                        });
                    }
                } catch (err) {
                    console.error('Failed to import materials:', err);
                }
            };
            reader.readAsText(file);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-gray-300 flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                    </svg>
                    Material Library ({materialLibrary.length})
                </h3>

                {/* Import/Export buttons */}
                <div className="flex gap-1">
                    <label className="p-1.5 rounded hover:bg-gray-700 cursor-pointer text-gray-400 hover:text-white transition-colors" title="Import">
                        <input type="file" accept=".json" onChange={handleImportLibrary} className="hidden" />
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                    </label>
                    <button
                        onClick={handleExportLibrary}
                        disabled={materialLibrary.length === 0}
                        className="p-1.5 rounded hover:bg-gray-700 disabled:opacity-50 text-gray-400 hover:text-white transition-colors"
                        title="Export"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Save current material button */}
            {selectedMeshState && !showSaveDialog && (
                <button
                    onClick={() => setShowSaveDialog(true)}
                    className="w-full py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Save Current Material
                </button>
            )}

            {/* Save dialog */}
            {showSaveDialog && selectedMeshState && (
                <div className="bg-gray-800 rounded-lg p-3 border border-purple-500/50">
                    <div className="flex items-center gap-2 mb-3">
                        <div
                            className="w-8 h-8 rounded border border-gray-600"
                            style={{
                                background: selectedMeshState.material.metalness > 0.5
                                    ? `linear-gradient(135deg, ${selectedMeshState.material.color} 0%, #fff 50%, ${selectedMeshState.material.color} 100%)`
                                    : selectedMeshState.material.color
                            }}
                        />
                        <div className="flex-1">
                            <input
                                type="text"
                                value={newMaterialName}
                                onChange={(e) => setNewMaterialName(e.target.value)}
                                placeholder="Material name..."
                                className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-white placeholder-gray-400"
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleSaveMaterial()}
                            />
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={handleSaveMaterial}
                            disabled={!newMaterialName.trim()}
                            className="flex-1 py-1.5 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm rounded transition-colors"
                        >
                            Save
                        </button>
                        <button
                            onClick={() => {
                                setShowSaveDialog(false);
                                setNewMaterialName('');
                            }}
                            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 text-sm rounded transition-colors"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Material library grid */}
            {materialLibrary.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                    {materialLibrary.map((material) => (
                        <div
                            key={material.id}
                            className="relative group"
                        >
                            <button
                                onClick={() => handleApplyMaterial(material)}
                                disabled={!selectedMesh}
                                className={`w-full flex flex-col items-center p-2 rounded-lg bg-gray-800 border border-gray-700 transition-colors ${selectedMesh ? 'hover:bg-gray-700 hover:border-purple-500' : 'opacity-50 cursor-not-allowed'
                                    }`}
                            >
                                <div
                                    className="w-10 h-10 rounded-lg mb-1 border border-gray-600"
                                    style={{
                                        background: material.metalness > 0.5
                                            ? `linear-gradient(135deg, ${material.color} 0%, #fff 50%, ${material.color} 100%)`
                                            : material.color
                                    }}
                                />
                                <span className="text-xs text-gray-300 text-center leading-tight truncate w-full">
                                    {material.name}
                                </span>
                            </button>

                            {/* Delete button */}
                            <button
                                onClick={() => deleteMaterial(material.id)}
                                className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 hover:bg-red-400 rounded-full text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                                title="Delete material"
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-6 text-gray-500">
                    <svg className="w-10 h-10 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                    </svg>
                    <p className="text-sm">No saved materials</p>
                    <p className="text-xs mt-1">Select a part and save its material to the library</p>
                </div>
            )}

            {!selectedMesh && materialLibrary.length > 0 && (
                <p className="text-xs text-gray-500 text-center">
                    Select a part to apply saved materials
                </p>
            )}
        </div>
    );
}
