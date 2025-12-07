'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';

const POLL_INTERVAL = 2000; // 2 seconds

export function GeneratePanel() {
    const {
        currentTask,
        isGenerating,
        generationError,
        startGeneration,
        updateGenerationProgress,
        completeGeneration,
        failGeneration,
        clearGeneration,
    } = useConfiguratorStore();

    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const pollingRef = useRef<NodeJS.Timeout | null>(null);

    // Poll for task status
    const pollStatus = useCallback(async (taskId: string) => {
        try {
            const response = await fetch(`/api/generate/${taskId}/status`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to check status');
            }

            updateGenerationProgress({
                status: data.status,
                progress: data.progress,
                thumbnailUrl: data.thumbnailUrl,
            });

            if (data.status === 'succeeded' && data.modelUrl) {
                // Save the model locally for reliable loading
                try {
                    console.log('Saving model locally...');
                    const saveResponse = await fetch(`${data.modelUrl}&save=true`);
                    const saveData = await saveResponse.json();

                    if (saveData.localUrl) {
                        console.log('Model saved locally:', saveData.localUrl);
                        completeGeneration(saveData.localUrl);
                    } else {
                        // Fall back to proxy URL
                        console.log('Using proxy URL:', data.modelUrl);
                        completeGeneration(data.modelUrl);
                    }
                } catch (saveError) {
                    console.warn('Could not save locally, using proxy:', saveError);
                    completeGeneration(data.modelUrl);
                }

                if (pollingRef.current) {
                    clearInterval(pollingRef.current);
                    pollingRef.current = null;
                }
            } else if (data.status === 'failed') {
                failGeneration(data.error || 'Generation failed');
                if (pollingRef.current) {
                    clearInterval(pollingRef.current);
                    pollingRef.current = null;
                }
            }
        } catch (error) {
            console.error('Polling error:', error);
        }
    }, [updateGenerationProgress, completeGeneration, failGeneration]);

    // Cleanup polling on unmount
    useEffect(() => {
        return () => {
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
            }
        };
    }, []);

    const handleFileChange = useCallback((file: File) => {
        if (file && file.type.startsWith('image/')) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFileChange(file);
    }, [handleFileChange]);

    const handleGenerate = async () => {
        if (!imageFile) return;

        setIsUploading(true);
        clearGeneration();

        try {
            const formData = new FormData();
            formData.append('image', imageFile);

            const response = await fetch('/api/generate', {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to start generation');
            }

            startGeneration(data.taskId);

            // Start polling for status
            pollingRef.current = setInterval(() => {
                pollStatus(data.taskId);
            }, POLL_INTERVAL);

        } catch (error) {
            console.error('Generation error:', error);
            failGeneration(error instanceof Error ? error.message : 'Generation failed');
        } finally {
            setIsUploading(false);
        }
    };

    const handleClear = () => {
        setImagePreview(null);
        setImageFile(null);
        clearGeneration();
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
    };

    const getStatusLabel = () => {
        if (!currentTask) return '';
        switch (currentTask.status) {
            case 'pending': return 'Queued...';
            case 'processing': return 'Generating 3D model...';
            case 'succeeded': return 'Complete!';
            case 'failed': return 'Failed';
            default: return currentTask.status;
        }
    };

    return (
        <div className="space-y-4">
            <h3 className="text-sm font-medium text-gray-300">Generate from Image</h3>

            {/* Upload Area */}
            {!imagePreview && !isGenerating && (
                <div
                    onDrop={handleDrop}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onClick={() => fileInputRef.current?.click()}
                    className={`
            relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all
            ${isDragging
                            ? 'border-purple-500 bg-purple-500/10'
                            : 'border-gray-700 hover:border-gray-600 hover:bg-gray-800/50'
                        }
          `}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => e.target.files?.[0] && handleFileChange(e.target.files[0])}
                        className="hidden"
                    />
                    <div className="flex flex-col items-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center">
                            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <p className="text-sm text-gray-400">
                            {isDragging ? 'Drop image here' : 'Drop image or click to upload'}
                        </p>
                        <p className="text-xs text-gray-500">PNG, JPG up to 10MB</p>
                    </div>
                </div>
            )}

            {/* Image Preview */}
            {imagePreview && !isGenerating && (
                <div className="relative">
                    <img
                        src={imagePreview}
                        alt="Upload preview"
                        className="w-full h-40 object-cover rounded-lg"
                    />
                    <button
                        onClick={handleClear}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-gray-900/80 hover:bg-gray-800 flex items-center justify-center transition-colors"
                    >
                        <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            )}

            {/* Generate Button */}
            {imagePreview && !isGenerating && (
                <button
                    onClick={handleGenerate}
                    disabled={isUploading}
                    className="w-full py-3 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 text-white font-medium hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/25"
                >
                    {isUploading ? (
                        <span className="flex items-center justify-center gap-2">
                            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Uploading...
                        </span>
                    ) : (
                        '✨ Generate 3D Model'
                    )}
                </button>
            )}

            {/* Progress UI */}
            {isGenerating && currentTask && (
                <div className="space-y-4">
                    {/* Thumbnail or skeleton */}
                    <div className="relative h-40 rounded-lg overflow-hidden bg-gray-800">
                        {currentTask.thumbnailUrl ? (
                            <img
                                src={currentTask.thumbnailUrl}
                                alt="Generation preview"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center">
                                <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
                            </div>
                        )}

                        {/* Overlay with status */}
                        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/90 to-transparent flex flex-col justify-end p-4">
                            <p className="text-white font-medium">{getStatusLabel()}</p>
                            <p className="text-sm text-gray-300">{currentTask.progress}% complete</p>
                        </div>
                    </div>

                    {/* Progress bar */}
                    <div className="relative h-2 bg-gray-700 rounded-full overflow-hidden">
                        <div
                            className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500 ease-out"
                            style={{ width: `${currentTask.progress}%` }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
                    </div>

                    {/* Progress stages */}
                    <div className="flex justify-between text-xs">
                        <span className={currentTask.progress >= 0 ? 'text-purple-400' : 'text-gray-500'}>Upload</span>
                        <span className={currentTask.progress >= 25 ? 'text-purple-400' : 'text-gray-500'}>Process</span>
                        <span className={currentTask.progress >= 50 ? 'text-purple-400' : 'text-gray-500'}>Generate</span>
                        <span className={currentTask.progress >= 100 ? 'text-purple-400' : 'text-gray-500'}>Complete</span>
                    </div>
                </div>
            )}

            {/* Error state */}
            {generationError && (
                <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30">
                    <p className="text-red-400 text-sm">{generationError}</p>
                    <button
                        onClick={handleClear}
                        className="mt-2 text-xs text-red-300 hover:text-red-200 underline"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* Success state */}
            {currentTask?.status === 'succeeded' && (
                <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/30">
                    <p className="text-green-400 text-sm font-medium">🎉 Model generated successfully!</p>
                    <p className="text-green-300/70 text-xs mt-1">The model has been loaded into the viewer.</p>

                    {/* Download Button */}
                    {currentTask.modelUrl && (
                        <a
                            href={currentTask.modelUrl}
                            download="generated-model.glb"
                            className="mt-3 w-full py-2 rounded-lg bg-green-600 hover:bg-green-500 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Download 3D Model
                        </a>
                    )}

                    <button
                        onClick={handleClear}
                        className="mt-2 w-full text-xs text-green-300 hover:text-green-200 underline"
                    >
                        Generate another
                    </button>
                </div>
            )}
        </div>
    );
}
