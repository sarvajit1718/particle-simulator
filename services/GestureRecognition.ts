import { GestureType } from '../types';

// Helper to calculate distance between two landmarks
const distance = (p1: any, p2: any) => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

export class GestureRecognizer {
  private lastModeSwitchTime: number = 0;
  private waveHistory: { x: number; time: number }[] = [];
  
  detect(landmarks: any[]): GestureType {
    if (!landmarks || landmarks.length === 0) return GestureType.NONE;

    const wrist = landmarks[0];
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const middleTip = landmarks[12];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];

    // MCP Joints (Knuckles) - used for reference
    const middleMcp = landmarks[9];
    const pinkyMcp = landmarks[17];

    // PIP Joints (Lower finger joints)
    const indexPip = landmarks[6];
    const middlePip = landmarks[10];
    const ringPip = landmarks[14];
    const pinkyPip = landmarks[18];

    // Reference Hand Size (Wrist to Middle MCP)
    const handSize = distance(wrist, middleMcp);
    if (handSize < 0.01) return GestureType.NONE;

    // --- Strict Finger Extension Logic ---
    // A finger is "Open" if the tip is significantly further from the wrist than the PIP joint
    // AND the distance from Tip to MCP is large enough (straightness).
    
    const isFingerExtended = (tip: any, pip: any) => {
        return distance(tip, wrist) > distance(pip, wrist) * 1.2; 
        // 1.2 factor ensures it's definitely extended, not just loose
    };

    const isIndexOpen = isFingerExtended(indexTip, indexPip);
    const isMiddleOpen = isFingerExtended(middleTip, middlePip);
    const isRingOpen = isFingerExtended(ringTip, ringPip);
    const isPinkyOpen = isFingerExtended(pinkyTip, pinkyPip);

    // Thumb is open if tip is far from pinky base
    const isThumbOpen = distance(thumbTip, pinkyMcp) > handSize * 0.9;

    const openFingersCount = [isIndexOpen, isMiddleOpen, isRingOpen, isPinkyOpen, isThumbOpen].filter(Boolean).length;
    const fourFingersOpen = isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen;
    const fourFingersClosed = !isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen;

    // --- Priority 1: PINCH (Grab) ---
    // Thumb and Index tips are very close
    const pinchDist = distance(thumbTip, indexTip);
    if (pinchDist < handSize * 0.25) {
        return GestureType.PINCH;
    }

    // --- Priority 2: MODE SWITCH (Peace Sign) ---
    // Index and Middle Open, Ring and Pinky Closed
    if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen) {
        const now = Date.now();
        // Simple debounce
        if (now - this.lastModeSwitchTime > 1000) {
            this.lastModeSwitchTime = now;
            return GestureType.PEACE;
        }
        return GestureType.NONE;
    }

    // --- Priority 3: ATTRACT (Open Palm) ---
    // Strict: All 5 fingers must be open
    if (fourFingersOpen && isThumbOpen) {
        return GestureType.OPEN_PALM;
    }

    // --- Priority 4: REPEL (Closed Fist) ---
    // Strict: All 4 main fingers must be curled. Thumb state can vary in a fist.
    if (fourFingersClosed) {
        return GestureType.CLOSED_FIST;
    }

    // --- Priority 5: WAVE (Lateral Force) ---
    // Only check wave if hand is roughly open (not a fist)
    if (openFingersCount >= 3) {
        const now = Date.now();
        this.waveHistory.push({ x: wrist.x, time: now });
        const timeWindow = 300;
        this.waveHistory = this.waveHistory.filter(h => now - h.time < timeWindow);
        
        if (this.waveHistory.length > 3) {
            const earliest = this.waveHistory[0];
            const latest = this.waveHistory[this.waveHistory.length - 1];
            const dx = Math.abs(latest.x - earliest.x);
            
            // Fast movement requirement
            if (dx > handSize * 1.5) {
                this.waveHistory = []; 
                return GestureType.WAVE;
            }
        }
    }

    // Default: Resting / Ambiguous state
    return GestureType.NONE;
  }
}