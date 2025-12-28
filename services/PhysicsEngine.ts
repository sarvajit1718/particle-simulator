import { ParticleConfig, HandData, GestureType, SimulationMode } from '../types';
import { SimplexNoise } from './Noise';

class SpiritParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  baseX: number; 
  baseY: number;
  // Color properties
  r: number = 255;
  g: number = 255;
  b: number = 255;

  constructor(w: number, h: number) {
    this.x = Math.random() * w;
    this.y = Math.random() * h;
    this.baseX = this.x;
    this.baseY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.life = 0;
    this.maxLife = Math.random() * 100 + 50;
  }
}

export class PhysicsEngine {
  particles: SpiritParticle[] = [];
  width: number = 0;
  height: number = 0;
  noise: SimplexNoise;
  
  // Offscreen canvas for webcam analysis
  videoCanvas: HTMLCanvasElement;
  videoCtx: CanvasRenderingContext2D | null;
  videoBuffer: Uint8ClampedArray | null = null;
  
  targetImage: HTMLImageElement | null = null;
  
  // Simulation time
  time: number = 0;
  
  // Zoom state
  zoom: number = 1;

  constructor() {
    this.noise = new SimplexNoise();
    this.videoCanvas = document.createElement('canvas');
    this.videoCanvas.width = 160; // Low res for performance
    this.videoCanvas.height = 120;
    this.videoCtx = this.videoCanvas.getContext('2d', { willReadFrequently: true });
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }
  
  setTargetImage(img: HTMLImageElement | null) {
    this.targetImage = img;
  }
  
  setZoom(z: number) {
    this.zoom = z;
  }

  initParticles(config: ParticleConfig) {
    const targetCount = Math.min(config.count * 2, 8000);
    
    if (this.particles.length !== targetCount) {
        this.particles = [];
        for (let i = 0; i < targetCount; i++) {
            this.particles.push(new SpiritParticle(this.width, this.height));
        }
    }
  }

  updateParticlesCount(config: ParticleConfig) {
    const targetCount = config.count * 2; 
    if (this.particles.length < targetCount) {
        for(let i=this.particles.length; i<targetCount; i++) {
             this.particles.push(new SpiritParticle(this.width, this.height));
        }
    } else if (this.particles.length > targetCount) {
        this.particles.length = targetCount;
    }
  }

  update(config: ParticleConfig, hand: HandData, videoElement: HTMLVideoElement | null) {
    this.time += 0.01 * config.speed;
    
    // 1. Capture Data (Webcam OR Target Image)
    let hasData = false;
    
    // Clear the analysis canvas first
    if (this.videoCtx) {
        this.videoCtx.fillStyle = 'black';
        this.videoCtx.fillRect(0, 0, this.videoCanvas.width, this.videoCanvas.height);
        
        // Priority: Target Image > Webcam
        if (this.targetImage) {
            // Draw Generated Image
            this.videoCtx.drawImage(this.targetImage, 0, 0, this.videoCanvas.width, this.videoCanvas.height);
            hasData = true;
        } else if (videoElement && videoElement.readyState === 4) {
            // Draw Webcam
            this.videoCtx.drawImage(videoElement, 0, 0, this.videoCanvas.width, this.videoCanvas.height);
            hasData = true;
        }
        
        if (hasData) {
            const frame = this.videoCtx.getImageData(0, 0, this.videoCanvas.width, this.videoCanvas.height);
            this.videoBuffer = frame.data;
        }
    }

    const noiseScale = 0.003; 
    // If we have a target image, disable upward drift so particles stay in shape
    const upwardDrift = this.targetImage ? 0 : -0.5 * config.gravity; 
    const handForceRadius = 250 / this.zoom; // Adjust interaction radius based on zoom
    
    // Adjust hand position for zoom to keep interaction accurate
    // Center of zoom is width/2, height/2
    const centerX = this.width / 2;
    const centerY = this.height / 2;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      
      // -- Flow Field --
      const n = this.noise.noise3D(p.x * noiseScale, p.y * noiseScale, this.time);
      const angle = n * Math.PI * 4;
      
      // Reduce turbulence if forming a static image to make it more stable
      const flowStrength = this.targetImage ? 0.005 : 0.1;
      
      p.vx += Math.cos(angle) * flowStrength * config.forceStrength;
      p.vy += Math.sin(angle) * flowStrength * config.forceStrength + upwardDrift;

      // -- Hand Interaction --
      if (hand.isPresent && hand.gesture !== GestureType.NONE && hand.gesture !== GestureType.TWO_HAND_PINCH) {
          // Map hand to world space considering zoom
          const hxScreen = hand.x * this.width;
          const hyScreen = hand.y * this.height;
          
          const hx = (hxScreen - centerX) / this.zoom + centerX;
          const hy = (hyScreen - centerY) / this.zoom + centerY;

          const dx = p.x - hx;
          const dy = p.y - hy;
          const distSq = dx*dx + dy*dy;
          
          if (distSq < handForceRadius * handForceRadius) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / handForceRadius) * 2;
              
              if (hand.gesture === GestureType.CLOSED_FIST) {
                  p.vx += (dx / dist) * force * 5;
                  p.vy += (dy / dist) * force * 5;
              } else if (hand.gesture === GestureType.OPEN_PALM) {
                  p.vx -= (dx / dist) * force * 1;
                  p.vy -= (dy / dist) * force * 1;
              } else if (hand.gesture === GestureType.PINCH) {
                  p.vx -= (dx / dist) * force * 2;
                  p.vy -= (dy / dist) * force * 2;
              } else {
                  p.vx += (dx / dist) * force * 0.5;
                  p.vy += (dy / dist) * force * 0.5;
              }
          }
      }

      // -- Brightness & Color Mapping --
      let brightness = 0;
      if (hasData && this.videoBuffer) {
          let vX, vY;
          if (this.targetImage) {
               // Standard mapping for image
               vX = Math.floor((p.x / this.width) * this.videoCanvas.width);
               vY = Math.floor((p.y / this.height) * this.videoCanvas.height);
          } else {
               // Mirror x for webcam
               vX = Math.floor(((this.width - p.x) / this.width) * this.videoCanvas.width);
               vY = Math.floor((p.y / this.height) * this.videoCanvas.height);
          }
          
          if (vX >= 0 && vX < this.videoCanvas.width && vY >= 0 && vY < this.videoCanvas.height) {
              const index = (vY * this.videoCanvas.width + vX) * 4;
              const r = this.videoBuffer[index];
              const g = this.videoBuffer[index + 1];
              const b = this.videoBuffer[index + 2];
              
              p.r = r;
              p.g = g;
              p.b = b;
              
              brightness = (r + g + b) / 3 / 255;
          }
      } 

      // -- Life Cycle --
      if (brightness > 0.15) {
          // If forming an image, high friction to stop them in place (STABILITY FIX)
          // Friction 0.92 is much heavier than 0.98, stops jitter
          const friction = this.targetImage ? 0.92 : 0.9;
          p.vx *= friction;
          p.vy *= friction;
          p.life += 1;
      } else {
          p.vx *= 0.98;
          p.vy *= 0.98;
          p.life += 2;
      }

      p.x += p.vx;
      p.y += p.vy;

      if (p.life > p.maxLife || p.x < 0 || p.x > this.width || p.y < 0 || p.y > this.height) {
          p.x = Math.random() * this.width;
          if (this.targetImage) {
              p.y = Math.random() * this.height; // Scatter random for image
              // Reduce spawn velocity for stability
              p.vx = (Math.random() - 0.5) * 0.5;
              p.vy = (Math.random() - 0.5) * 0.5;
          } else {
              p.y = this.height + 10; 
              if (Math.random() > 0.5) p.y = Math.random() * this.height;
              p.vx = 0;
              p.vy = -1 - Math.random();
          }
          p.life = 0;
      }
      
      (p as any).brightness = brightness;
    }
  }

  draw(ctx: CanvasRenderingContext2D, config: ParticleConfig) {
    ctx.save();
    
    // Apply Zoom Transformation
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    ctx.translate(centerX, centerY);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-centerX, -centerY);

    // Trail effect
    ctx.globalCompositeOperation = 'source-over';
    // If target image, less trail to keep image sharp
    ctx.fillStyle = this.targetImage ? 'rgba(0, 0, 0, 0.25)' : 'rgba(0, 0, 0, 0.1)'; 
    ctx.fillRect(0, 0, this.width, this.height);
    
    ctx.globalCompositeOperation = 'lighter';
    
    // Parse config color for webcam/default mode
    const hex = config.color.replace('#', '');
    const rBase = parseInt(hex.substring(0, 2), 16);
    const gBase = parseInt(hex.substring(2, 4), 16);
    const bBase = parseInt(hex.substring(4, 6), 16);

    for (const p of this.particles) {
      const brightness = (p as any).brightness || 0;
      
      if (brightness > 0.1) {
          const baseSize = Math.max(0.5, brightness * 2.5);
          const zoomAdjustedSize = baseSize / Math.max(1, this.zoom * 0.5);
          
          const alpha = brightness * (1 - (p.life / p.maxLife));
          
          if (this.targetImage) {
             // Use Sampled Image Color
             ctx.fillStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${alpha})`;
          } else {
             // Use Config Color (Spirit Mode)
             ctx.fillStyle = `rgba(${rBase}, ${gBase}, ${bBase}, ${alpha})`;
          }
          
          ctx.beginPath();
          ctx.arc(p.x, p.y, zoomAdjustedSize, 0, Math.PI * 2);
          ctx.fill();
      }
    }
    
    ctx.restore();
  }
}