import { useEffect, useRef } from 'react';

interface Pose {
  hipX: number;
  hipY: number;
  shX: number;
  shY: number;
  lElbX: number;
  lElbY: number;
  lHandX: number;
  lHandY: number;
  rElbX: number;
  rElbY: number;
  rHandX: number;
  rHandY: number;
  lKneeX: number;
  lKneeY: number;
  lFootX: number;
  lFootY: number;
  rKneeX: number;
  rKneeY: number;
  rFootX: number;
  rFootY: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const s = smooth(t);
  return {
    hipX: lerp(a.hipX, b.hipX, s),
    hipY: lerp(a.hipY, b.hipY, s),
    shX: lerp(a.shX, b.shX, s),
    shY: lerp(a.shY, b.shY, s),
    lElbX: lerp(a.lElbX, b.lElbX, s),
    lElbY: lerp(a.lElbY, b.lElbY, s),
    lHandX: lerp(a.lHandX, b.lHandX, s),
    lHandY: lerp(a.lHandY, b.lHandY, s),
    rElbX: lerp(a.rElbX, b.rElbX, s),
    rElbY: lerp(a.rElbY, b.rElbY, s),
    rHandX: lerp(a.rHandX, b.rHandX, s),
    rHandY: lerp(a.rHandY, b.rHandY, s),
    lKneeX: lerp(a.lKneeX, b.lKneeX, s),
    lKneeY: lerp(a.lKneeY, b.lKneeY, s),
    lFootX: lerp(a.lFootX, b.lFootX, s),
    lFootY: lerp(a.lFootY, b.lFootY, s),
    rKneeX: lerp(a.rKneeX, b.rKneeX, s),
    rKneeY: lerp(a.rKneeY, b.rKneeY, s),
    rFootX: lerp(a.rFootX, b.rFootX, s),
    rFootY: lerp(a.rFootY, b.rFootY, s),
  };
}

// 8-beat choreography sequences (offsets relative to cx, groundY)
const CHOREO: Record<string, Pose[]> = {
  cool: [
    // 1. Dip & cross arms
    { hipX: -2, hipY: -13, shX: -1, shY: -23, lElbX: -6, lElbY: -19, lHandX: 1, lHandY: -19, rElbX: 5, rElbY: -19, rHandX: -1, rHandY: -20, lKneeX: -5, lKneeY: -6, lFootX: -4, lFootY: -1, rKneeX: 3, rKneeY: -6, rFootX: 4, rFootY: -1 },
    // 2. Step out right & pump
    { hipX: 3, hipY: -15, shX: 4, shY: -25, lElbX: -2, lElbY: -21, lHandX: -4, lHandY: -16, rElbX: 9, rElbY: -26, rHandX: 11, rHandY: -33, lKneeX: -1, lKneeY: -8, lFootX: -3, lFootY: -1, rKneeX: 7, rKneeY: -8, rFootX: 9, rFootY: -1 },
    // 3. Lean left & wave
    { hipX: -3, hipY: -14, shX: -5, shY: -24, lElbX: -10, lElbY: -26, lHandX: -12, lHandY: -32, rElbX: 1, rElbY: -20, rHandX: 5, rHandY: -17, lKneeX: -7, lKneeY: -7, lFootX: -8, lFootY: -1, rKneeX: 1, rKneeY: -7, rFootX: 3, rFootY: -1 },
    // 4. Clap / bounce up
    { hipX: 0, hipY: -16, shX: 0, shY: -26, lElbX: -5, lElbY: -24, lHandX: -1, lHandY: -29, rElbX: 5, rElbY: -24, rHandX: 1, rHandY: -29, lKneeX: -3, lKneeY: -8, lFootX: -3, lFootY: -1, rKneeX: 3, rKneeY: -8, rFootX: 3, rFootY: -1 },
    // 5. Moonwalk slide back
    { hipX: -4, hipY: -14, shX: -2, shY: -24, lElbX: -7, lElbY: -19, lHandX: -10, lHandY: -14, rElbX: 3, rElbY: -20, rHandX: 7, rHandY: -23, lKneeX: -6, lKneeY: -7, lFootX: -9, lFootY: -1, rKneeX: 1, rKneeY: -8, rFootX: 2, rFootY: -3 },
    // 6. Shoulder pop right
    { hipX: 2, hipY: -14, shX: 4, shY: -24, lElbX: -1, lElbY: -20, lHandX: -2, lHandY: -14, rElbX: 8, rElbY: -22, rHandX: 11, rHandY: -18, lKneeX: -2, lKneeY: -7, lFootX: -2, lFootY: -1, rKneeX: 6, rKneeY: -7, rFootX: 7, rFootY: -1 },
    // 7. Side kick left
    { hipX: 1, hipY: -15, shX: 2, shY: -25, lElbX: -4, lElbY: -22, lHandX: -9, lHandY: -25, rElbX: 7, rElbY: -23, rHandX: 10, rHandY: -27, lKneeX: -6, lKneeY: -11, lFootX: -12, lFootY: -8, rKneeX: 3, rKneeY: -8, rFootX: 3, rFootY: -1 },
    // 8. Drop low groove
    { hipX: 0, hipY: -11, shX: 0, shY: -21, lElbX: -6, lElbY: -17, lHandX: -9, lHandY: -22, rElbX: 6, rElbY: -17, rHandX: 9, rHandY: -22, lKneeX: -6, lKneeY: -5, lFootX: -5, lFootY: -1, rKneeX: 6, rKneeY: -5, rFootX: 5, rFootY: -1 },
  ],
  bharatanatyam: [
    // 1. Aramandi center mudra
    { hipX: 0, hipY: -13, shX: 0, shY: -23, lElbX: -6, lElbY: -21, lHandX: -9, lHandY: -27, rElbX: 6, rElbY: -21, rHandX: 9, rHandY: -27, lKneeX: -6, lKneeY: -7, lFootX: -3, lFootY: -1, rKneeX: 6, rKneeY: -7, rFootX: 3, rFootY: -1 },
    // 2. Nataraja-style side lift
    { hipX: -1, hipY: -14, shX: 1, shY: -24, lElbX: -5, lElbY: -23, lHandX: -10, lHandY: -25, rElbX: 6, rElbY: -25, rHandX: 4, rHandY: -31, lKneeX: -5, lKneeY: -7, lFootX: -3, lFootY: -1, rKneeX: 7, rKneeY: -10, rFootX: 4, rFootY: -5 },
    // 3. Opposite side graceful sway
    { hipX: 2, hipY: -13, shX: -1, shY: -23, lElbX: -6, lElbY: -25, lHandX: -4, lHandY: -31, rElbX: 5, rElbY: -22, rHandX: 10, rHandY: -24, lKneeX: -6, lKneeY: -9, lFootX: -4, lFootY: -4, rKneeX: 5, rKneeY: -7, rFootX: 4, rFootY: -1 },
    // 4. Namaste / center bow
    { hipX: 0, hipY: -14, shX: 0, shY: -24, lElbX: -4, lElbY: -21, lHandX: 0, lHandY: -25, rElbX: 4, rElbY: -21, rHandX: 0, rHandY: -25, lKneeX: -4, lKneeY: -7, lFootX: -3, lFootY: -1, rKneeX: 4, rKneeY: -7, rFootX: 3, rFootY: -1 },
    // 5. Alapadma high reach
    { hipX: 0, hipY: -15, shX: 0, shY: -25, lElbX: -6, lElbY: -27, lHandX: -8, lHandY: -33, rElbX: 6, rElbY: -27, rHandX: 8, rHandY: -33, lKneeX: -5, lKneeY: -8, lFootX: -3, lFootY: -1, rKneeX: 5, rKneeY: -8, rFootX: 3, rFootY: -1 },
    // 6. Deep aramandi diagonal
    { hipX: -2, hipY: -11, shX: 1, shY: -21, lElbX: -5, lElbY: -18, lHandX: -9, lHandY: -15, rElbX: 6, rElbY: -23, rHandX: 10, rHandY: -28, lKneeX: -7, lKneeY: -5, lFootX: -5, lFootY: -1, rKneeX: 5, rKneeY: -5, rFootX: 4, rFootY: -1 },
    // 7. Reverse diagonal
    { hipX: 2, hipY: -11, shX: -1, shY: -21, lElbX: -6, lElbY: -23, lHandX: -10, lHandY: -28, rElbX: 5, rElbY: -18, rHandX: 9, rHandY: -15, lKneeX: -5, lKneeY: -5, lFootX: -4, lFootY: -1, rKneeX: 7, rKneeY: -5, rFootX: 5, rFootY: -1 },
    // 8. Heel tap pose
    { hipX: 0, hipY: -14, shX: 0, shY: -24, lElbX: -7, lElbY: -22, lHandX: -11, lHandY: -22, rElbX: 7, rElbY: -22, rHandX: 11, rHandY: -22, lKneeX: -4, lKneeY: -7, lFootX: -4, lFootY: -1, rKneeX: 5, rKneeY: -8, rFootX: 8, rFootY: -3 },
  ],
  breakdance: [
    // 1. Drop to hand
    { hipX: 2, hipY: -11, shX: -5, shY: -8, lElbX: -6, lElbY: -4, lHandX: -7, lHandY: -1, rElbX: -3, rElbY: -13, rHandX: -1, rHandY: -17, lKneeX: 7, lKneeY: -14, lFootX: 13, lFootY: -10, rKneeX: 6, rKneeY: -8, rFootX: 10, rFootY: -1 },
    // 2. High kick up
    { hipX: 0, hipY: -14, shX: -6, shY: -7, lElbX: -7, lElbY: -4, lHandX: -7, lHandY: -1, rElbX: -10, rElbY: -11, rHandX: -12, rHandY: -15, lKneeX: 5, lKneeY: -21, lFootX: 9, lFootY: -28, rKneeX: 6, rKneeY: -14, rFootX: 13, rFootY: -16 },
    // 3. Flare switch
    { hipX: -1, hipY: -13, shX: 5, shY: -8, lElbX: 3, lElbY: -13, lHandX: 1, lHandY: -17, rElbX: 6, rElbY: -4, rHandX: 7, rHandY: -1, lKneeX: -7, lKneeY: -15, lFootX: -13, lFootY: -18, rKneeX: -6, rKneeY: -9, rFootX: -11, rFootY: -2 },
    // 4. Freeze
    { hipX: 1, hipY: -15, shX: -5, shY: -8, lElbX: -6, lElbY: -4, lHandX: -6, lHandY: -1, rElbX: -1, rElbY: -14, rHandX: 3, rHandY: -18, lKneeX: 6, lKneeY: -20, lFootX: 2, lFootY: -26, rKneeX: 8, rKneeY: -15, rFootX: 14, rFootY: -14 },
    // 5. Inverted V-kick
    { hipX: 0, hipY: -18, shX: 0, shY: -9, lElbX: -4, lElbY: -5, lHandX: -5, lHandY: -1, rElbX: 4, rElbY: -5, rHandX: 5, rHandY: -1, lKneeX: -6, lKneeY: -25, lFootX: -11, lFootY: -32, rKneeX: 6, rKneeY: -25, rFootX: 11, rFootY: -32 },
    // 6. Low sweep
    { hipX: -3, hipY: -9, shX: 4, shY: -10, lElbX: 6, lElbY: -5, lHandX: 7, lHandY: -1, rElbX: 1, rElbY: -15, rHandX: -2, rHandY: -19, lKneeX: -9, lKneeY: -6, lFootX: -15, lFootY: -2, rKneeX: -6, rKneeY: -12, rFootX: -10, rFootY: -17 },
    // 7. Pop up crouch
    { hipX: 0, hipY: -12, shX: 0, shY: -20, lElbX: -6, lElbY: -18, lHandX: -9, lHandY: -14, rElbX: 6, rElbY: -18, rHandX: 9, rHandY: -14, lKneeX: -6, lKneeY: -6, lFootX: -4, lFootY: -1, rKneeX: 6, rKneeY: -6, rFootX: 4, rFootY: -1 },
    // 8. Toprock cross
    { hipX: 2, hipY: -15, shX: 1, shY: -25, lElbX: -5, lElbY: -22, lHandX: 2, lHandY: -21, rElbX: 7, rElbY: -22, rHandX: 0, rHandY: -23, lKneeX: 2, lKneeY: -8, lFootX: 5, lFootY: -1, rKneeX: -2, rKneeY: -8, rFootX: -5, rFootY: -1 },
  ],
  disco: [
    // 1. Point high right
    { hipX: -1, hipY: -15, shX: 1, shY: -25, lElbX: -4, lElbY: -20, lHandX: -6, lHandY: -15, rElbX: 6, rElbY: -28, rHandX: 10, rHandY: -34, lKneeX: -4, lKneeY: -8, lFootX: -4, lFootY: -1, rKneeX: 4, rKneeY: -8, rFootX: 6, rFootY: -1 },
    // 2. Point low left
    { hipX: 1, hipY: -13, shX: -1, shY: -23, lElbX: -5, lElbY: -19, lHandX: -9, lHandY: -14, rElbX: 4, rElbY: -20, rHandX: 6, rHandY: -16, lKneeX: -5, lKneeY: -7, lFootX: -7, lFootY: -1, rKneeX: 3, rKneeY: -7, rFootX: 3, rFootY: -1 },
    // 3. Both arms wide joy
    { hipX: 0, hipY: -16, shX: 0, shY: -26, lElbX: -6, lElbY: -27, lHandX: -11, lHandY: -31, rElbX: 6, rElbY: -27, rHandX: 11, rHandY: -31, lKneeX: -5, lKneeY: -9, lFootX: -7, lFootY: -4, rKneeX: 4, rKneeY: -8, rFootX: 4, rFootY: -1 },
    // 4. Kick right
    { hipX: -1, hipY: -15, shX: -2, shY: -25, lElbX: -7, lElbY: -23, lHandX: -10, lHandY: -28, rElbX: 4, rElbY: -21, rHandX: 8, rHandY: -22, lKneeX: -3, lKneeY: -8, lFootX: -3, lFootY: -1, rKneeX: 5, rKneeY: -11, rFootX: 11, rFootY: -8 },
    // 5. Point high left
    { hipX: 1, hipY: -15, shX: -1, shY: -25, lElbX: -6, lElbY: -28, lHandX: -10, lHandY: -34, rElbX: 4, rElbY: -20, rHandX: 6, rHandY: -15, lKneeX: -4, lKneeY: -8, lFootX: -6, lFootY: -1, rKneeX: 4, rKneeY: -8, rFootX: 4, rFootY: -1 },
    // 6. Hip roll right
    { hipX: 4, hipY: -14, shX: 1, shY: -24, lElbX: -4, lElbY: -21, lHandX: -7, lHandY: -25, rElbX: 6, rElbY: -20, rHandX: 8, rHandY: -15, lKneeX: -1, lKneeY: -7, lFootX: -3, lFootY: -1, rKneeX: 6, rKneeY: -7, rFootX: 5, rFootY: -1 },
    // 7. Jump star
    { hipX: 0, hipY: -18, shX: 0, shY: -28, lElbX: -6, lElbY: -30, lHandX: -10, lHandY: -34, rElbX: 6, rElbY: -30, rHandX: 10, rHandY: -34, lKneeX: -5, lKneeY: -11, lFootX: -8, lFootY: -5, rKneeX: 5, rKneeY: -11, rFootX: 8, rFootY: -5 },
    // 8. Kick left
    { hipX: 1, hipY: -15, shX: 2, shY: -25, lElbX: -4, lElbY: -21, lHandX: -8, lHandY: -22, rElbX: 7, rElbY: -23, rHandX: 10, rHandY: -28, lKneeX: -5, lKneeY: -11, lFootX: -11, lFootY: -8, rKneeX: 3, rKneeY: -8, rFootX: 3, rFootY: -1 },
  ],
};

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number
) {
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawChoreoDancer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  t: number,
  style: keyof typeof CHOREO,
  color: string
) {
  const frames = CHOREO[style];
  const stepDur = 0.65;
  const total = frames.length;
  const raw = ((t / stepDur) % total + total) % total;
  const i0 = Math.floor(raw) % total;
  const i1 = (i0 + 1) % total;
  const p = lerpPose(frames[i0], frames[i1], raw - Math.floor(raw));

  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  // Head
  const headX = cx + (style === 'breakdance' ? p.shX - 3 : p.shX);
  const headY = groundY + (style === 'breakdance' ? p.shY - 4 : p.shY - 4.5);
  ctx.beginPath();
  ctx.arc(headX, headY, 3, 0, Math.PI * 2);
  ctx.fill();

  if (style === 'cool') {
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(headX, headY, 4.2, Math.PI, 0);
    ctx.stroke();
  }

  // Torso
  drawCapsule(ctx, cx + p.hipX, groundY + p.hipY, cx + p.shX, groundY + p.shY, 4);
  // Left & right arms
  drawCapsule(ctx, cx + p.shX, groundY + p.shY, cx + p.lElbX, groundY + p.lElbY, 2.4);
  drawCapsule(ctx, cx + p.lElbX, groundY + p.lElbY, cx + p.lHandX, groundY + p.lHandY, 2.1);
  drawCapsule(ctx, cx + p.shX, groundY + p.shY, cx + p.rElbX, groundY + p.rElbY, 2.4);
  drawCapsule(ctx, cx + p.rElbX, groundY + p.rElbY, cx + p.rHandX, groundY + p.rHandY, 2.1);
  // Left & right legs
  drawCapsule(ctx, cx + p.hipX, groundY + p.hipY, cx + p.lKneeX, groundY + p.lKneeY, 2.7);
  drawCapsule(ctx, cx + p.lKneeX, groundY + p.lKneeY, cx + p.lFootX, groundY + p.lFootY, 2.3);
  drawCapsule(ctx, cx + p.hipX, groundY + p.hipY, cx + p.rKneeX, groundY + p.rKneeY, 2.7);
  drawCapsule(ctx, cx + p.rKneeX, groundY + p.rKneeY, cx + p.rFootX, groundY + p.rFootY, 2.3);
}

export function HeroLineStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || 900;
      const h = rect.height || 44;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t = 0;
    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.max(0, Math.min(now - last, 50)) / 1000;
      last = now;
      if (!reduced && !document.hidden) {
        t += dt;
      }

      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.clearRect(0, 0, w, h);

      const groundY = h;
      const positions = [
        { x: w * 0.10, style: 'cool' as const, color: '#1D4ED8', offset: 0 },
        { x: w * 0.25, style: 'bharatanatyam' as const, color: '#D94E28', offset: 0.4 },
        { x: w * 0.50, style: 'breakdance' as const, color: '#7C3AED', offset: 0.9 },
        { x: w * 0.75, style: 'disco' as const, color: '#DB2777', offset: 0.2 },
        { x: w * 0.90, style: 'cool' as const, color: '#15803D', offset: 1.1 },
      ];

      for (const p of positions) {
        if (w < 520 && p.style === 'breakdance') continue;
        drawChoreoDancer(ctx, p.x, groundY, t + p.offset, p.style, p.color);
      }

      // 3 conical Flower Pot (Anaar) crackers on the floor erupting upward fountain sparks
      const pots = [
        { x: w * 0.37, phase: 0, body: '#D94E28', sparks: ['#F59E0B', '#EA580C', '#DC2626', '#FDE047'] },
        { x: w * 0.63, phase: 0.9, body: '#7C3AED', sparks: ['#DB2777', '#7C3AED', '#60A5FA', '#F59E0B'] },
        { x: w * 0.83, phase: 1.7, body: '#15803D', sparks: ['#15803D', '#0D9488', '#FBBF24', '#1D4ED8'] },
      ];

      for (const pot of pots) {
        // Conical flower pot body sitting on the line
        ctx.fillStyle = pot.body;
        ctx.beginPath();
        ctx.moveTo(pot.x - 5.5, groundY);
        ctx.lineTo(pot.x + 5.5, groundY);
        ctx.lineTo(pot.x + 1.8, groundY - 10);
        ctx.lineTo(pot.x - 1.8, groundY - 10);
        ctx.closePath();
        ctx.fill();

        // Continuous glowing nozzle flame
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(pot.x, groundY - 11, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Dense continuous fire fountain (32 arcing sparks)
        for (let k = 0; k < 32; k++) {
          const life = (t * 1.5 + pot.phase + k * 0.097) % 1;
          const spread = (((k * 7) % 13) - 6) * 0.22;
          const speedY = 42 + (k % 5) * 4;
          const sx = pot.x + spread * life * 34;
          const sy = (groundY - 11) - (life * speedY - life * life * 30);
          const alpha = life < 0.15 ? life / 0.15 : 1 - (life - 0.15) / 0.85;
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.strokeStyle = pot.sparks[k % pot.sparks.length];
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx - spread * 3, sy + 4);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none mt-3 h-16 w-full"
      aria-hidden="true"
    />
  );
}
