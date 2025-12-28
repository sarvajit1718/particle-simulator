import React, { useEffect, useRef, useState } from 'react';
import { GestureType, HandData } from '../types';
import { GestureRecognizer } from '../services/GestureRecognition';

interface WebcamOverlayProps {
  handDataRef: React.MutableRefObject<HandData>;
  onGestureChange: (gesture: GestureType) => void;
  onZoom: (zoom: number) => void;
  isWebcamActive: boolean;
  onWebcamStatusChange: (active: boolean) => void;
  showDebug: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

const WebcamOverlay: React.FC<WebcamOverlayProps> = ({ 
  handDataRef,
  onGestureChange,
  onZoom,
  isWebcamActive, 
  onWebcamStatusChange,
  showDebug,
  videoRef
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string>('');
  const gestureRecognizer = useRef(new GestureRecognizer());
  const handsRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  
  // Track state locally to diff against updates
  const lastGestureRef = useRef<GestureType>(GestureType.NONE);
  const prevPinchDistRef = useRef<number | null>(null);

  useEffect(() => {
    if (!(window as any).Hands || !(window as any).Camera) {
      setError("MediaPipe libraries failed to load.");
      return;
    }

    const hands = new (window as any).Hands({locateFile: (file: string) => {
       return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`;
    }});

    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    hands.onResults((results: any) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      // Draw webcam debug feed
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      if (showDebug) {
         ctx.translate(canvas.width, 0);
         ctx.scale(-1, 1); 
         ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      }
      
      let gesture = GestureType.NONE;
      let handX = 0;
      let handY = 0;
      let isPresent = false;

      // Check for 2 hands (Zoom Logic)
      if (results.multiHandLandmarks && results.multiHandLandmarks.length === 2) {
          const hand1 = results.multiHandLandmarks[0];
          const hand2 = results.multiHandLandmarks[1];
          
          const g1 = gestureRecognizer.current.detect(hand1);
          const g2 = gestureRecognizer.current.detect(hand2);

          if ((g1 === GestureType.PINCH || g1 === GestureType.CLOSED_FIST) && 
              (g2 === GestureType.PINCH || g2 === GestureType.CLOSED_FIST)) {
              
              gesture = GestureType.TWO_HAND_PINCH;
              
              const h1X = hand1[9].x; const h1Y = hand1[9].y;
              const h2X = hand2[9].x; const h2Y = hand2[9].y;
              
              const currDist = Math.sqrt(Math.pow(h1X - h2X, 2) + Math.pow(h1Y - h2Y, 2));
              
              if (prevPinchDistRef.current !== null) {
                  const delta = currDist - prevPinchDistRef.current;
                  onZoom(delta * 2); 
              }
              prevPinchDistRef.current = currDist;
              isPresent = true;
          } else {
              prevPinchDistRef.current = null;
          }
          
          if (showDebug) {
              (window as any).drawConnectors(ctx, hand1, (window as any).HAND_CONNECTIONS, {color: '#00FF00', lineWidth: 2});
              (window as any).drawConnectors(ctx, hand2, (window as any).HAND_CONNECTIONS, {color: '#00FF00', lineWidth: 2});
          }
      } else {
          prevPinchDistRef.current = null;
      }

      // Single Hand Logic
      if (gesture !== GestureType.TWO_HAND_PINCH && results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        isPresent = true;
        const landmarks = results.multiHandLandmarks[0];
        
        if (showDebug) {
             (window as any).drawConnectors(ctx, landmarks, (window as any).HAND_CONNECTIONS, {color: '#00FF00', lineWidth: 2});
             (window as any).drawLandmarks(ctx, landmarks, {color: '#FF0000', lineWidth: 1});
        }

        gesture = gestureRecognizer.current.detect(landmarks);

        const p1 = landmarks[0];
        const p2 = landmarks[5];
        const p3 = landmarks[17];
        handX = 1 - (p1.x + p2.x + p3.x) / 3; 
        handY = (p1.y + p2.y + p3.y) / 3;
      }
      
      ctx.restore();

      // Update Ref directly (No re-render)
      if (handDataRef.current) {
          handDataRef.current.x = handX;
          handDataRef.current.y = handY;
          handDataRef.current.gesture = gesture;
          handDataRef.current.isPresent = isPresent;
      }

      // Only notify parent if gesture type changed (Low frequency)
      if (gesture !== lastGestureRef.current) {
          lastGestureRef.current = gesture;
          onGestureChange(gesture);
      }
    });

    handsRef.current = hands;

    return () => {
        if(handsRef.current) handsRef.current.close();
    };
  }, [showDebug, onZoom, handDataRef, onGestureChange]);

  useEffect(() => {
    const videoElement = videoRef.current;
    if (isWebcamActive && videoElement && handsRef.current) {
      const camera = new (window as any).Camera(videoElement, {
        onFrame: async () => {
          if (videoElement && handsRef.current) {
            await handsRef.current.send({image: videoElement});
          }
        },
        width: 640,
        height: 480
      });
      camera.start().then(() => setError('')).catch((err: any) => {
            console.error(err);
            setError("Camera access denied.");
            onWebcamStatusChange(false);
        });
      cameraRef.current = camera;
    } else {
      if (cameraRef.current) {
        cameraRef.current.stop();
        cameraRef.current = null;
      }
    }
  }, [isWebcamActive, onWebcamStatusChange, videoRef]);

  return (
    <div className={`absolute bottom-4 right-4 rounded-xl overflow-hidden shadow-2xl border-2 border-gray-700 ${showDebug ? 'w-48 h-36' : 'w-0 h-0 opacity-0'} transition-all duration-300 bg-black`}>
       {error && <div className="absolute inset-0 flex items-center justify-center text-red-500 text-xs p-2 text-center bg-black/80 z-10">{error}</div>}
       <video ref={videoRef} className="hidden" />
       <canvas ref={canvasRef} className="w-full h-full" width={640} height={480} />
    </div>
  );
};

export default WebcamOverlay;