'use client';

import dynamic from 'next/dynamic';
import { Header } from '@/components/ui/Header';
import { Sidebar } from '@/components/ui/Sidebar';

// Dynamically import the Experience component to avoid SSR issues with Three.js
const Experience = dynamic(
  () => import('@/components/canvas/Experience').then((mod) => ({ default: mod.Experience })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-gray-950">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-400 text-sm">Loading 3D Engine...</p>
        </div>
      </div>
    ),
  }
);

export default function Home() {
  return (
    <div className="flex flex-col h-screen bg-gray-950 overflow-hidden">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        {/* 3D Canvas Area */}
        <main className="flex-1 relative">
          <Experience />

          {/* Overlay instructions */}
          <div className="absolute bottom-6 left-6 pointer-events-none">
            <div className="bg-gray-900/80 backdrop-blur-sm rounded-lg px-4 py-3 border border-gray-800">
              <p className="text-sm text-gray-300">
                <span className="text-gray-500">Controls:</span> Left-click drag to rotate • Scroll to zoom • Right-click drag to pan
              </p>
            </div>
          </div>
        </main>

        {/* Sidebar */}
        <Sidebar />
      </div>
    </div>
  );
}
