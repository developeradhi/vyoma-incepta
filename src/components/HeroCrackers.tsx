import { useEffect, useRef } from 'react';

const SINGLE_BLAST_COLORS = [
  '#DC2626', // Crimson
  '#1D4ED8', // Cobalt Blue
  '#15803D', // Emerald
  '#7C3AED', // Royal Purple
  '#D97706', // Golden Amber
  '#DB2777', // Hot Pink
  '#0D9488', // Teal
  '#EA580C', // Flame Orange
];

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
}

interface Ray {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
}

export function HeroCrackers() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || 900;
      const h = rect.height || 180;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const rockets: Rocket[] = [];
    const rays: Ray[] = [];
    let colorIdx = 0;

    const spawnRocket = () => {
      if (document.hidden) return;
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const color = SINGLE_BLAST_COLORS[colorIdx % SINGLE_BLAST_COLORS.length];
      colorIdx++;
      rockets.push({
        x: 50 + Math.random() * Math.max(100, w - 100),
        y: h * 0.78,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -(3.4 + Math.random() * 1.1),
        targetY: 28 + Math.random() * 44,
        color,
      });
    };

    spawnRocket();
    const t1 = setTimeout(spawnRocket, 600);
    const t2 = setTimeout(spawnRocket, 1400);

    // Also trigger on click for fun interactivity without burning continuous CPU
    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      rockets.push({
        x: Math.max(20, Math.min(canvas.width / dpr - 20, x)),
        y: (canvas.height / dpr) * 0.85,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -(3.8 + Math.random() * 1.2),
        targetY: 28 + Math.random() * 50,
        color: SINGLE_BLAST_COLORS[Math.floor(Math.random() * SINGLE_BLAST_COLORS.length)],
      });
    };
    canvas.addEventListener('click', onClick);

    let raf = 0;
    const tick = () => {
      if (!document.hidden) {
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        ctx.clearRect(0, 0, w, h);

        // Ascending rockets
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          const prevX = r.x;
          const prevY = r.y;
          r.x += r.vx;
          r.y += r.vy;

          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY + 9);
          ctx.lineTo(r.x, r.y);
          ctx.stroke();

          if (r.y <= r.targetY) {
            const count = 34;
            for (let j = 0; j < count; j++) {
              const angle = (Math.PI * 2 * j) / count + (Math.random() - 0.5) * 0.14;
              const speed = (j % 2 === 0 ? 2.2 : 1.3) + Math.random() * 1.0;
              rays.push({
                x: r.x,
                y: r.y,
                px: r.x,
                py: r.y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                alpha: 1,
                decay: 0.0075 + Math.random() * 0.005,
                color: r.color,
              });
            }
            rockets.splice(i, 1);
          }
        }

        // Slow-motion spark rays after blast
        for (let i = rays.length - 1; i >= 0; i--) {
          const s = rays[i];
          const tailX = s.x - s.vx * 4.5;
          const tailY = s.y - s.vy * 4.5;
          s.px = tailX;
          s.py = tailY;
          s.x += s.vx;
          s.y += s.vy;
          s.vy += 0.012;
          s.vx *= 0.915;
          s.vy *= 0.925;
          s.alpha -= s.decay;
          if (s.alpha <= 0) {
            rays.splice(i, 1);
          } else {
            ctx.globalAlpha = s.alpha;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 1.35;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(s.px, s.py);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      aria-hidden="true"
    />
  );
}
