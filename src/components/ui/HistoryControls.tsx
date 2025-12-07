'use client';

import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

export function HistoryControls() {
    const { undo, redo, canUndo, canRedo, undoCount, redoCount } = useKeyboardShortcuts();

    return (
        <div className="flex items-center gap-1">
            {/* Undo Button */}
            <button
                onClick={() => canUndo && undo()}
                disabled={!canUndo}
                className={`p-2 rounded-lg transition-colors ${canUndo
                        ? 'hover:bg-gray-700 text-gray-300 hover:text-white'
                        : 'text-gray-600 cursor-not-allowed'
                    }`}
                title={`Undo (Ctrl+Z)${canUndo ? ` - ${undoCount} actions` : ''}`}
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                </svg>
            </button>

            {/* Redo Button */}
            <button
                onClick={() => canRedo && redo()}
                disabled={!canRedo}
                className={`p-2 rounded-lg transition-colors ${canRedo
                        ? 'hover:bg-gray-700 text-gray-300 hover:text-white'
                        : 'text-gray-600 cursor-not-allowed'
                    }`}
                title={`Redo (Ctrl+Shift+Z)${canRedo ? ` - ${redoCount} actions` : ''}`}
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
                </svg>
            </button>

            {/* History count indicator */}
            {(undoCount > 0 || redoCount > 0) && (
                <span className="text-xs text-gray-500 ml-1">
                    {undoCount}/{undoCount + redoCount}
                </span>
            )}
        </div>
    );
}
