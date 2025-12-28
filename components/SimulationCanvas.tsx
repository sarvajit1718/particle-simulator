import React, { useEffect, useRef, useState } from 'react';
import { ParticleConfig, HandData, SimulationStats, SimulationMode, GestureType } from '../types';
import { PhysicsEngine } from '../services/PhysicsEngine';

interface SimulationCanvasProps {
  config: ParticleConfig;
  handDataRef: React.MutableRefObject<HandData>;
  onStatsUpdate: (stats: SimulationStats) => void;
  onModeSwitch: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  zoom: number;
  targetImage: string | null;
}

const SimulationCanvas: React.FC<SimulationCanvasProps> = ({ config, handDataRef, onStatsUpdate, onModeSwitch, videoRef, zoom, targetImage }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const physicsRef = useRef<PhysicsEngine>(new PhysicsEngine());
  const requestRef = useRef<number>(0);
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });
  const prevGestureRef = useRef<GestureType>(GestureType.NONE);

  // Handle Image Loading
  useEffect(() => {
    const engine = physicsRef.current;
    if (targetImage) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = targetImage;
        img.onload = () => {
            engine.setTargetImage(img);
        };
    } else {
        engine.setTargetImage(null);
    }
  }, [targetImage]);

  // Handle Zoom Update
  useEffect(() => {
    physicsRef.current.setZoom(zoom);
  }, [zoom]);

  useEffect(() => {
    const engine = physicsRef.current;
    if (dimensions.w > 0) {
        engine.resize(dimensions.w, dimensions.h);
        engine.initParticles(config);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimensions]); 

  useEffect(() => {
    const canvas = canvasRef.current;
    const engine = physicsRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        engine.resize(canvas.width, canvas.height);
        setDimensions({ w: canvas.width, h: canvas.height });
      }
    };
    window.addEventListener('resize', resize);
    resize();

    let lastTime = performance.now();
    let frameCount = 0;
    let lastFpsTime = lastTime;

    const animate = (time: number) => {
      const currentHandData = handDataRef.current;

      // Check for mode switch
      if (currentHandData.gesture === GestureType.PEACE && prevGestureRef.current !== GestureType.PEACE) {
         onModeSwitch();
      }
      prevGestureRef.current = currentHandData.gesture;

      // FPS Calculation
      frameCount++;
      if (time - lastFpsTime >= 1000) {
        onStatsUpdate({
          fps: frameCount,
          particleCount: engine.particles.length,
          activeGesture: currentHandData.gesture
        });
        frameCount = 0;
        lastFpsTime = time;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        engine.updateParticlesCount(config);
        
        // Pass video element to update loop for sampling
        engine.update(config, currentHandData, videoRef.current);
        
        engine.draw(ctx, config);

        // Debug: Draw Hand Marker
        if (currentHandData.isPresent && currentHandData.gesture !== GestureType.TWO_HAND_PINCH) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.beginPath();
            ctx.arc(currentHandData.x * canvas.width, currentHandData.y * canvas.height, 10, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
      }

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(requestRef.current);
    };
  }, [config, handDataRef, onStatsUpdate, videoRef, onModeSwitch]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
};

export default SimulationCanvas;