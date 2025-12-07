'use client';

import { Suspense, useRef, useEffect, useState, Component, ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import {
    OrbitControls,
    Stage,
    Environment,
    ContactShadows,
    PerspectiveCamera,
    Center
} from '@react-three/drei';
import { Model } from './Model';
import { useConfiguratorStore } from '@/stores/useConfiguratorStore';
import * as THREE from 'three';

function LoadingFallback() {
    return (
        <mesh>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#4a5568" wireframe />
        </mesh>
    );
}

// Error Boundary for model loading errors
interface ErrorBoundaryProps {
    children: ReactNode;
    fallback: ReactNode;
    onError?: () => void;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error?: Error;
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error('Model loading error:', error, errorInfo);
        if (this.props.onError) {
            this.props.onError();
        }
    }

    render() {
        if (this.state.hasError) {
            return this.props.fallback;
        }
        return this.props.children;
    }
}

function Scene() {
    const { modelUrl, autoRotate, selectMesh, setModelUrl } = useConfiguratorStore();
    const controlsRef = useRef(null);

    const handleModelError = () => {
        console.warn('Model failed to load, clearing URL');
        setModelUrl(null);
    };

    console.log('Scene rendering, modelUrl:', modelUrl);

    return (
        <>
            <PerspectiveCamera makeDefault position={[5, 3, 5]} fov={50} />

            {/* Environment lighting */}
            <Environment preset="city" />
            <ambientLight intensity={0.5} />
            <directionalLight
                position={[10, 10, 5]}
                intensity={1.5}
                castShadow
                shadow-mapSize={[1024, 1024]}
            />

            {/* Ground */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
                <planeGeometry args={[20, 20]} />
                <meshStandardMaterial color="#1a1a2e" />
            </mesh>

            {/* Model or placeholder */}
            <Suspense fallback={<LoadingFallback />}>
                {modelUrl ? (
                    <ModelErrorBoundary fallback={<DemoModel />} onError={handleModelError}>
                        <Center>
                            <Model url={modelUrl} />
                        </Center>
                    </ModelErrorBoundary>
                ) : (
                    <Stage
                        intensity={0.5}
                        environment="city"
                        shadows={{ type: 'contact', opacity: 0.4, blur: 2 }}
                        adjustCamera={false}
                    >
                        <DemoModel />
                    </Stage>
                )}
            </Suspense>

            {/* Camera controls */}
            <OrbitControls
                ref={controlsRef}
                makeDefault
                autoRotate={autoRotate}
                autoRotateSpeed={0.5}
                enablePan={true}
                enableZoom={true}
                enableRotate={true}
                minDistance={0.5}
                maxDistance={50}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 1.5}
                dampingFactor={0.05}
                enableDamping
            />
        </>
    );
}

function DemoModel() {
    const { selectedMesh, selectMesh, setHoveredMesh } = useConfiguratorStore();

    const handleClick = (e: React.PointerEvent, name: string) => {
        e.stopPropagation();
        selectMesh(name);
    };

    const parts = [
        { name: 'base', position: [0, 0, 0] as [number, number, number], args: [2, 0.3, 2] as [number, number, number], color: '#6366f1' },
        { name: 'body', position: [0, 0.9, 0] as [number, number, number], args: [1.2, 1.2, 1.2] as [number, number, number], color: '#8b5cf6' },
        { name: 'top', position: [0, 1.8, 0] as [number, number, number], args: [0.8, 0.6, 0.8] as [number, number, number], color: '#a855f7' },
    ];

    return (
        <group>
            {parts.map((part) => (
                <mesh
                    key={part.name}
                    position={part.position}
                    onClick={(e) => handleClick(e as unknown as React.PointerEvent, part.name)}
                    onPointerOver={(e) => {
                        e.stopPropagation();
                        setHoveredMesh(part.name);
                        document.body.style.cursor = 'pointer';
                    }}
                    onPointerOut={() => {
                        setHoveredMesh(null);
                        document.body.style.cursor = 'auto';
                    }}
                >
                    <boxGeometry args={part.args} />
                    <meshStandardMaterial
                        color={selectedMesh === part.name ? '#22c55e' : part.color}
                        roughness={0.4}
                        metalness={0.3}
                    />
                </mesh>
            ))}
        </group>
    );
}

export function Experience() {
    const { selectMesh } = useConfiguratorStore();
    const [canvasKey, setCanvasKey] = useState(0);
    const [contextLost, setContextLost] = useState(false);

    // Force remount the canvas to recover from context loss
    const handleContextLoss = () => {
        console.warn('Context lost detected - will remount canvas');
        setContextLost(true);
    };

    const handleRecovery = () => {
        console.log('Attempting canvas recovery...');
        setContextLost(false);
        setCanvasKey(prev => prev + 1);
    };

    // Auto-recover after a delay
    useEffect(() => {
        if (contextLost) {
            const timer = setTimeout(handleRecovery, 500);
            return () => clearTimeout(timer);
        }
    }, [contextLost]);

    if (contextLost) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-gray-900">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-400">Recovering 3D view...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-full" id="canvas-container">
            <Canvas
                key={canvasKey}
                shadows
                dpr={[1, 1.5]}
                gl={{
                    antialias: true,
                    alpha: false, // Disable alpha for better performance
                    powerPreference: 'high-performance',
                    preserveDrawingBuffer: true,
                    failIfMajorPerformanceCaveat: false,
                }}
                onCreated={({ gl }) => {
                    console.log('Canvas created, WebGL context ready');
                    gl.domElement.addEventListener('webglcontextlost', (e) => {
                        e.preventDefault();
                        console.warn('WebGL context lost!');
                        handleContextLoss();
                    });
                    gl.domElement.addEventListener('webglcontextrestored', () => {
                        console.log('WebGL context restored');
                        handleRecovery();
                    });
                }}
                onPointerMissed={() => selectMesh(null)}
            >
                <color attach="background" args={['#0f0f23']} />
                <Scene />
            </Canvas>
        </div>
    );
}
