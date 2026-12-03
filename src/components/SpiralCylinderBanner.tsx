import { useEffect, useRef } from 'react';

interface SpiralCylinderBannerProps {
  items: string[];
}

export function SpiralCylinderBanner({ items }: SpiralCylinderBannerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const itemsKey = items.join('|');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const text1 = `${items.join('  ✦  ')}  ✦  `;
    const text2 = `${[...items].reverse().join('  •  ')}  •  `;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || 1100;
      const h = rect.height || 56;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let scroll1 = 0;
    let scroll2 = 0;
    let phase = 0;
    let raf = 0;
    let last = performance.now();

    const charStep = 10;
    const loopW1 = text1.length * charStep;
    const loopW2 = text2.length * charStep;

    const draw = (now: number) => {
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      if (!reduced && !document.hidden) {
        scroll1 = (scroll1 + 52 * dt) % loopW1;
        scroll2 = (scroll2 - 52 * dt + loopW2) % loopW2;
        phase += dt * 0.25;
      }

      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.clearRect(0, 0, w, h);

      const centerY = h / 2;
      const radius = h * 0.22;

      type Glyph = {
        ch: string;
        x: number;
        y: number;
        z: number;
        color: string;
      };
      const glyphs: Glyph[] = [];

      // Strand 1: sub-pixel smooth left flow along DNA strand 1
      const count1 = Math.ceil(w / charStep) + 4;
      const startIdx1 = Math.floor(scroll1 / charStep);
      const frac1 = scroll1 % charStep;
      for (let i = -1; i < count1; i++) {
        const x = i * charStep - frac1;
        const idx = ((startIdx1 + i) % text1.length + text1.length) % text1.length;
        const ch = text1[idx];
        if (ch === ' ') continue;
        const theta = (x / w) * Math.PI * 5 + phase;
        glyphs.push({
          ch,
          x,
          y: centerY + Math.sin(theta) * radius,
          z: Math.cos(theta),
          color: '#D94E28',
        });
      }

      // Strand 2: sub-pixel smooth right flow (opposite direction) along DNA strand 2 (always 180deg opposite)
      const count2 = Math.ceil(w / charStep) + 4;
      const startIdx2 = Math.floor(scroll2 / charStep);
      const frac2 = scroll2 % charStep;
      for (let i = -1; i < count2; i++) {
        const x = i * charStep - frac2;
        const idx = ((startIdx2 + i) % text2.length + text2.length) % text2.length;
        const ch = text2[idx];
        if (ch === ' ') continue;
        const theta = (x / w) * Math.PI * 5 + phase + Math.PI;
        glyphs.push({
          ch,
          x,
          y: centerY + Math.sin(theta) * radius,
          z: Math.cos(theta),
          color: '#1D4ED8',
        });
      }

      // Back-to-front painter's sort
      glyphs.sort((a, b) => a.z - b.z);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 12px "JetBrains Mono", monospace';

      for (const g of glyphs) {
        const depth = (g.z + 1) / 2;
        const scale = 0.64 + depth * 0.38;
        ctx.globalAlpha = 0.16 + depth * 0.84;
        ctx.fillStyle = g.color;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.scale(scale, scale);
        ctx.fillText(g.ch, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [itemsKey]);

  return (
    <canvas
      ref={canvasRef}
      className="mb-6 h-10 w-full"
      aria-hidden="true"
    />
  );
}
