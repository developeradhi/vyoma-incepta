import { useEffect, useRef } from 'react';

interface CodeRainProps {
  enabled?: boolean;
}

const CODE_TOKENS = ['0x7F', 'fn()', '=>', 'const', 'async', 'await', '01', '::', '[]', '{}', 'λ', 'Σ'];
const COMPANIES = ['Google', 'DeepMind', 'NVIDIA', 'Anthropic', 'OpenAI', 'Vercel', 'Stripe'];
const PEOPLE = ['Ada', 'Turing', 'Shannon', 'Hopper', 'Knuth', 'Lovelace', 'Ramanujan'];

export function CodeRain({ enabled = true }: CodeRainProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastFrame = 0;
    const colWidth = 28;
    let cols = 0;
    let drops: number[] = [];
    let colTypes: ('code' | 'company' | 'person')[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      cols = Math.max(1, Math.floor(canvas.width / colWidth));
      drops = Array.from({ length: cols }, () => Math.random() * -40);
      colTypes = Array.from({ length: cols }, (_, i) =>
        i % 9 === 0 ? 'company' : i % 7 === 0 ? 'person' : 'code'
      );
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - lastFrame < 33) return; // ~30fps cap
      lastFrame = now;

      ctx.fillStyle = 'rgba(7, 7, 10, 0.14)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = '11px "JetBrains Mono", monospace';

      for (let i = 0; i < cols; i++) {
        const kind = colTypes[i];
        let text: string;
        if (kind === 'company') {
          ctx.fillStyle = 'rgba(232, 196, 176, 0.42)'; // champagne
          text = COMPANIES[Math.floor(Math.random() * COMPANIES.length)];
        } else if (kind === 'person') {
          ctx.fillStyle = 'rgba(242, 217, 166, 0.48)'; // warm gold
          text = PEOPLE[Math.floor(Math.random() * PEOPLE.length)];
        } else {
          ctx.fillStyle = 'rgba(138, 107, 115, 0.34)'; // dim rose-gold
          text = CODE_TOKENS[Math.floor(Math.random() * CODE_TOKENS.length)];
        }

        const x = i * colWidth;
        const y = drops[i] * 18;
        if (y > 0 && y < canvas.height) {
          ctx.fillText(text[0] ?? '0', x, y);
        }
        if (y > canvas.height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i] += 0.55;
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-60"
    />
  );
}
