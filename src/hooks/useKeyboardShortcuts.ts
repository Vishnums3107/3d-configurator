'use client';

import { useEffect, useCallback, useState } from 'react';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';
import { useStoreWithEqualityFn } from 'zustand/traditional';
import type { TemporalState } from 'zundo';

// Create a hook to access the temporal store reactively
interface TrackedState {
    meshStates: Map<string, unknown>;
    segments: Map<string, unknown>;
}

export function useKeyboardShortcuts() {
    const {
        selectedMesh,
        selectedMeshes,
        selectMesh,
        clearSelection,
        createSegment,
    } = useConfiguratorStore();

    // Access the temporal store for reactive changes
    const temporalStore = useConfiguratorStore.temporal;

    // Use the vanilla store for reactive state
    const { pastStates, futureStates } = useStoreWithEqualityFn(
        temporalStore,
        (state) => ({
            pastStates: state.pastStates,
            futureStates: state.futureStates,
        })
    );

    // Get undo/redo functions from the temporal store
    const undo = useCallback(() => {
        temporalStore.getState().undo();
    }, [temporalStore]);

    const redo = useCallback(() => {
        temporalStore.getState().redo();
    }, [temporalStore]);

    const canUndo = pastStates.length > 0;
    const canRedo = futureStates.length > 0;

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        // Ignore if user is typing in an input
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }

        const isCtrlOrCmd = e.ctrlKey || e.metaKey;

        // Undo: Ctrl+Z
        if (isCtrlOrCmd && e.key === 'z' && !e.shiftKey) {
            e.preventDefault();
            if (canUndo) {
                undo();
                console.log('Undo performed');
            }
            return;
        }

        // Redo: Ctrl+Shift+Z or Ctrl+Y
        if ((isCtrlOrCmd && e.key === 'z' && e.shiftKey) || (isCtrlOrCmd && e.key === 'y')) {
            e.preventDefault();
            if (canRedo) {
                redo();
                console.log('Redo performed');
            }
            return;
        }

        // Create segment from selection: Ctrl+G
        if (isCtrlOrCmd && e.key === 'g') {
            e.preventDefault();
            if (selectedMeshes.length > 0) {
                const name = `Group ${Date.now().toString().slice(-4)}`;
                createSegment(name, selectedMeshes);
                console.log('Created segment:', name);
            }
            return;
        }

        // Escape: Deselect
        if (e.key === 'Escape') {
            e.preventDefault();
            clearSelection();
            return;
        }

        // Delete: Could be used for removing from segment (future)
        if (e.key === 'Delete' || e.key === 'Backspace') {
            // Reserved for future functionality
            return;
        }
    }, [undo, redo, canUndo, canRedo, selectedMeshes, createSegment, clearSelection]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    return {
        undo,
        redo,
        canUndo,
        canRedo,
        undoCount: pastStates.length,
        redoCount: futureStates.length,
    };
}
