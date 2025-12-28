import React, { useState, useCallback, useRef } from 'react';
import { ParticleConfig, SimulationMode, HandData, GestureType, SimulationStats } from './types';
import SimulationCanvas from './components/SimulationCanvas';
import Controls from './components/Controls';
import WebcamOverlay from './components/WebcamOverlay';
import { generateObjectImage } from './services/GenAI';

const App: React.FC = () => {
  const [config, setConfig] = useState<ParticleConfig>({
    count: 2000,
    gravity: 1.0, 
    forceStrength: 1.5, 
    color: '#00ffff', 
    speed: 1.0,
    mode: SimulationMode.FLUID,
  });

  // Use a Ref for high-frequency updates to avoid re-rendering the whole tree 60 times a second
  const handDataRef = useRef<HandData>({
    x: 0,
    y: 0,
    gesture: GestureType.NONE,
    isPresent: false
  });

  // Only update this state when gesture *changes* for UI display
  const [activeGesture, setActiveGesture] = useState<GestureType>(GestureType.NONE);

  const [stats, setStats] = useState<SimulationStats>({
    fps: 0,
    particleCount: 0,
    activeGesture: GestureType.NONE
  });

  const [isWebcamActive, setWebcamActive] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [targetImage, setTargetImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);

  const resetSimulation = useCallback(() => {
    setConfig(prev => ({ ...prev, count: prev.count - 1 }));
    setTargetImage(null);
    setZoom(1);
    setTimeout(() => setConfig(prev => ({ ...prev, count: prev.count + 1 })), 10);
  }, []);

  const switchMode = useCallback(() => {
      setConfig(prev => {
          const modes = Object.values(SimulationMode);
          const currentIndex = modes.indexOf(prev.mode);
          const nextIndex = (currentIndex + 1) % modes.length;
          return { ...prev, mode: modes[nextIndex] };
      });
  }, []);
  
  const handleZoom = useCallback((delta: number) => {
      setZoom(prev => {
          const next = prev + delta;
          return Math.max(0.5, Math.min(3.0, next));
      });
  }, []);

  const handleGenerateObject = async (query: string) => {
      setIsGenerating(true);
      const imageUrl = await generateObjectImage(query);
      if (imageUrl) {
          setTargetImage(imageUrl);
      }
      setIsGenerating(false);
  };

  return (
    <div className="flex h-screen w-screen bg-black overflow-hidden relative">
      
      {/* Simulation Layer */}
      <div className="absolute inset-0 z-0">
        <SimulationCanvas 
            config={config} 
            handDataRef={handDataRef} 
            onStatsUpdate={setStats}
            onModeSwitch={switchMode}
            videoRef={videoRef}
            zoom={zoom}
            targetImage={targetImage}
        />
      </div>

      {/* Controls Sidebar */}
      <div className="relative z-10 h-full">
        <Controls 
            config={config} 
            setConfig={setConfig} 
            stats={{...stats, activeGesture}}
            isWebcamActive={isWebcamActive}
            setWebcamActive={setWebcamActive}
            resetSimulation={resetSimulation}
            onGenerateObject={handleGenerateObject}
            isGenerating={isGenerating}
            zoom={zoom}
        />
      </div>

      {/* Webcam Overlay (Fixed bottom right) */}
      <div className="absolute bottom-4 right-4 z-20 pointer-events-none">
        <div className="pointer-events-auto">
            <WebcamOverlay 
                handDataRef={handDataRef}
                onGestureChange={setActiveGesture}
                onZoom={handleZoom}
                isWebcamActive={isWebcamActive}
                onWebcamStatusChange={setWebcamActive}
                showDebug={isWebcamActive}
                videoRef={videoRef} 
            />
        </div>
      </div>

      {/* Instructions Overlay */}
      {!isWebcamActive && !targetImage && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none z-0 opacity-40">
            <h2 className="text-4xl font-bold text-gray-700 tracking-widest uppercase">The Spirit</h2>
            <p className="text-gray-600 mt-2">Activate camera to materialize or Search to create objects</p>
        </div>
      )}

      {/* Hand Gesture Helper Tooltip */}
      {isWebcamActive && handDataRef.current.isPresent && (
          <div className="absolute top-6 right-6 z-10 bg-black/50 backdrop-blur text-white p-4 rounded-xl border border-gray-700/50 max-w-xs transition-opacity duration-500">
             <h3 className="font-bold text-cyan-400 mb-2 border-b border-gray-700 pb-1">Spirit Guide</h3>
             <ul className="text-xs space-y-1 text-gray-300">
                 <li><span className="font-bold text-white">✋ Open Palm:</span> Attract Spirit</li>
                 <li><span className="font-bold text-white">✊ Fist:</span> Dispel Smoke</li>
                 <li><span className="font-bold text-white">🤌 Two Hands:</span> Pinch to Zoom</li>
             </ul>
          </div>
      )}

    </div>
  );
};

export default App;