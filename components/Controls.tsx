import React, { useState } from 'react';
import { ParticleConfig, SimulationMode, SimulationStats, GestureType } from '../types';
import { Camera, Settings2, RotateCcw, Hand, Search, Loader2 } from 'lucide-react';

interface ControlsProps {
  config: ParticleConfig;
  setConfig: React.Dispatch<React.SetStateAction<ParticleConfig>>;
  stats: SimulationStats;
  isWebcamActive: boolean;
  setWebcamActive: (active: boolean) => void;
  resetSimulation: () => void;
  onGenerateObject: (query: string) => Promise<void>;
  isGenerating: boolean;
  zoom: number;
}

const Controls: React.FC<ControlsProps> = ({ 
  config, 
  setConfig, 
  stats, 
  isWebcamActive, 
  setWebcamActive,
  resetSimulation,
  onGenerateObject,
  isGenerating,
  zoom
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const updateConfig = (key: keyof ParticleConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const handleSearch = (e: React.FormEvent) => {
      e.preventDefault();
      if(searchQuery.trim()) {
          onGenerateObject(searchQuery);
          setSearchQuery('');
      }
  };

  const getGestureDesc = (g: GestureType) => {
      switch(g) {
          case GestureType.OPEN_PALM: return "Attract";
          case GestureType.CLOSED_FIST: return "Repel";
          case GestureType.PINCH: return "Drag";
          case GestureType.PEACE: return "Switch Mode";
          case GestureType.WAVE: return "Wave Force";
          case GestureType.TWO_HAND_PINCH: return "Zooming";
          default: return "None";
      }
  };

  return (
    <div className="bg-gray-900/90 backdrop-blur-md border-r border-gray-800 h-full w-80 p-6 flex flex-col gap-6 overflow-y-auto text-gray-100 shadow-xl z-20">
      
      {/* Header */}
      <div className="flex items-center gap-3 pb-4 border-b border-gray-800">
        <div className="w-8 h-8 rounded bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center">
            <Settings2 size={18} className="text-white" />
        </div>
        <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
          NeonFlow
        </h1>
      </div>
      
      {/* Object Generation */}
      <div>
         <label className="text-xs uppercase text-gray-500 font-semibold mb-2 block">Generate Object</label>
         <form onSubmit={handleSearch} className="relative">
             <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Cat, Skull, Tree"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 pl-3 pr-10 text-sm focus:outline-none focus:border-cyan-500"
             />
             <button type="submit" disabled={isGenerating} className="absolute right-2 top-2 text-gray-400 hover:text-cyan-400">
                 {isGenerating ? <Loader2 size={16} className="animate-spin"/> : <Search size={16} />}
             </button>
         </form>
      </div>

      {/* Stats Panel */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="bg-gray-800 rounded p-3 text-center">
            <div className="text-gray-400 text-xs uppercase tracking-wider">FPS</div>
            <div className="text-xl font-mono text-cyan-400">{stats.fps}</div>
        </div>
        <div className="bg-gray-800 rounded p-3 text-center">
            <div className="text-gray-400 text-xs uppercase tracking-wider">Zoom</div>
            <div className="text-xl font-mono text-cyan-400">{zoom.toFixed(1)}x</div>
        </div>
        <div className="col-span-2 bg-gray-800 rounded p-3 flex items-center justify-between">
             <div className="flex items-center gap-2">
                <Hand size={16} className={stats.activeGesture !== GestureType.NONE ? "text-green-400" : "text-gray-500"} />
                <span className="text-gray-400 text-xs uppercase">Gesture</span>
             </div>
             <span className={`font-bold ${stats.activeGesture !== GestureType.NONE ? "text-green-400" : "text-gray-500"}`}>
                {getGestureDesc(stats.activeGesture)}
             </span>
        </div>
      </div>

      {/* Modes */}
      <div>
        <label className="text-xs uppercase text-gray-500 font-semibold mb-3 block">Simulation Mode</label>
        <div className="grid grid-cols-3 gap-2">
          {Object.values(SimulationMode).map(mode => (
            <button
              key={mode}
              onClick={() => updateConfig('mode', mode)}
              className={`p-2 rounded text-xs font-bold transition-all ${
                config.mode === mode 
                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30' 
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-5">
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-xs text-gray-400">Particle Count</label>
            <span className="text-xs font-mono text-cyan-300">{config.count}</span>
          </div>
          <input 
            type="range" min="100" max="4000" step="100"
            value={config.count}
            onChange={(e) => updateConfig('count', Number(e.target.value))}
            className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>

        <div>
           <div className="flex justify-between mb-1">
            <label className="text-xs text-gray-400">Gravity</label>
            <span className="text-xs font-mono text-cyan-300">{config.gravity.toFixed(1)}</span>
          </div>
          <input 
            type="range" min="-2" max="2" step="0.1"
            value={config.gravity}
            onChange={(e) => updateConfig('gravity', Number(e.target.value))}
            className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>

        <div>
           <div className="flex justify-between mb-1">
            <label className="text-xs text-gray-400">Force Strength</label>
            <span className="text-xs font-mono text-cyan-300">{config.forceStrength.toFixed(1)}</span>
          </div>
          <input 
            type="range" min="0.1" max="5" step="0.1"
            value={config.forceStrength}
            onChange={(e) => updateConfig('forceStrength', Number(e.target.value))}
            className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>
        
         <div>
           <div className="flex justify-between mb-1">
            <label className="text-xs text-gray-400">Speed</label>
            <span className="text-xs font-mono text-cyan-300">{config.speed.toFixed(1)}x</span>
          </div>
          <input 
            type="range" min="0.1" max="3" step="0.1"
            value={config.speed}
            onChange={(e) => updateConfig('speed', Number(e.target.value))}
            className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />
        </div>
      </div>

      {/* Color Picker */}
      <div>
         <label className="text-xs text-gray-400 mb-2 block">Particle Color</label>
         <div className="flex items-center gap-3">
            <input 
                type="color" 
                value={config.color}
                onChange={(e) => updateConfig('color', e.target.value)}
                className="w-10 h-10 rounded cursor-pointer bg-transparent border-0 p-0"
            />
            <span className="text-xs font-mono text-gray-500">{config.color}</span>
         </div>
      </div>

      {/* Actions */}
      <div className="mt-auto flex flex-col gap-3 pt-4 border-t border-gray-800">
        <button 
          onClick={() => setWebcamActive(!isWebcamActive)}
          className={`flex items-center justify-center gap-2 w-full p-3 rounded-lg font-bold transition-all ${
            isWebcamActive 
            ? 'bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30' 
            : 'bg-green-500/20 text-green-400 border border-green-500/50 hover:bg-green-500/30'
          }`}
        >
          <Camera size={18} />
          {isWebcamActive ? 'Stop Webcam' : 'Start Webcam'}
        </button>

        <button 
          onClick={resetSimulation}
          className="flex items-center justify-center gap-2 w-full p-3 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 font-bold transition-all"
        >
          <RotateCcw size={18} />
          Reset Particles
        </button>
      </div>
    </div>
  );
};

export default Controls;