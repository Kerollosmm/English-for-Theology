import { useEffect, useRef } from 'react';

export type ConfettiMode = 'perfect' | 'passed';

interface ConfettiCanvasProps {
  mode: ConfettiMode;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  wobble: number;
  wobbleSpeed: number;
  gravity: number;
  drag: number;
  opacity: number;
  life: number;
  maxLife: number;
  shape: 'ribbon' | 'circle' | 'diamond';
}

const PERFECT_COLORS = [
  '#D4AF37', // Brushed antique gold
  '#FBBF24', // Warm amber gold
  '#FDE68A', // Pale gold foil
  '#B45309', // Burnished bronze gold
  '#991B1B', // Deep burgundy
  '#FFFDF9', // Ivory parchment
  '#10B981', // Emerald accent
];

const PASSED_COLORS = [
  '#D4AF37', // Antique gold
  '#FBBF24', // Warm amber
  '#B45309', // Burnished gold
  '#991B1B', // Deep burgundy
  '#10B981', // Emerald
];

/**
 * Self-contained HTML5 <canvas> confetti burst overlay.
 * - 'perfect': Grand multi-burst golden & vibrant shower (top + dual cannons + follow-up waves)
 * - 'passed': Cheerful, moderate celebratory burst
 * Automatically halts its animation loop once particles settle and respects prefers-reduced-motion.
 */
export function ConfettiCanvas({ mode }: ConfettiCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const palette = mode === 'perfect' ? PERFECT_COLORS : PASSED_COLORS;
    const particles: ConfettiParticle[] = [];

    const spawnBurst = (
      originX: number,
      originY: number,
      count: number,
      angleMinDeg: number,
      angleMaxDeg: number,
      speedMin: number,
      speedMax: number,
      maxLifeMs: number
    ) => {
      const shapes: Array<ConfettiParticle['shape']> = ['ribbon', 'ribbon', 'diamond', 'circle'];
      for (let i = 0; i < count; i += 1) {
        const deg = angleMinDeg + Math.random() * (angleMaxDeg - angleMinDeg);
        const rad = (deg * Math.PI) / 180;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x: originX + (Math.random() - 0.5) * 28,
          y: originY + (Math.random() - 0.5) * 18,
          vx: Math.cos(rad) * speed,
          vy: Math.sin(rad) * speed,
          width: 6 + Math.random() * 6,
          height: 4 + Math.random() * 6,
          color: palette[Math.floor(Math.random() * palette.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.24,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.08 + Math.random() * 0.1,
          gravity: 0.16 + Math.random() * 0.09,
          drag: 0.985 - Math.random() * 0.008,
          opacity: 1,
          life: 0,
          maxLife: maxLifeMs + Math.random() * 800,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
        });
      }
    };

    const timers: number[] = [];

    if (prefersReducedMotion) {
      // Single gentle static celebratory scatter for reduced-motion users
      spawnBurst(width * 0.5, height * 0.25, mode === 'perfect' ? 36 : 20, 0, 360, 4, 14, 1800);
      for (const p of particles) {
        p.x += p.vx * 14;
        p.y += p.vy * 10;
      }
    } else if (mode === 'perfect') {
      // Wave 1: Grand center fountain + dual side cannons
      spawnBurst(width * 0.5, height * 0.34, 64, -155, -25, 6.5, 14.5, 3400);
      spawnBurst(width * 0.12, height * 0.62, 34, -80, -30, 9.5, 16.5, 3500);
      spawnBurst(width * 0.88, height * 0.62, 34, -150, -100, 9.5, 16.5, 3500);

      // Wave 2: Staggered golden shower across upper viewport
      timers.push(
        window.setTimeout(() => {
          spawnBurst(width * 0.28, height * 0.2, 36, -140, -40, 4.5, 11, 3200);
          spawnBurst(width * 0.72, height * 0.2, 36, -140, -40, 4.5, 11, 3200);
        }, 420)
      );

      // Wave 3: Finale sparkle burst at center-top
      timers.push(
        window.setTimeout(() => {
          spawnBurst(width * 0.5, height * 0.22, 46, -165, -15, 5.5, 12.5, 3200);
        }, 900)
      );
    } else {
      // Moderate, cheerful celebratory burst for > 50% score
      spawnBurst(width * 0.5, height * 0.36, 56, -150, -30, 5.5, 12.5, 2900);
    }

    const drawParticle = (p: ConfettiParticle) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.opacity));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      const scaleX = Math.cos(p.wobble);
      ctx.scale(Math.max(0.25, Math.abs(scaleX)), 1);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.width * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'diamond') {
        const halfW = p.width * 0.55;
        const halfH = p.height * 0.65;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(halfW, 0);
        ctx.lineTo(0, halfH);
        ctx.lineTo(-halfW, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
      }

      ctx.restore();
    };

    if (prefersReducedMotion) {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.opacity = 0.7;
        drawParticle(p);
      }
      const fadeTimer = window.setTimeout(() => {
        ctx.clearRect(0, 0, width, height);
      }, 2200);
      return () => {
        window.clearTimeout(fadeTimer);
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    const minActiveWindow = mode === 'perfect' ? 1100 : 100;

    const frame = (now: number) => {
      const dtMs = Math.min(34, Math.max(8, now - lastTime));
      const dtFactor = dtMs / 16.667;
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dtMs;
        p.vx *= Math.pow(p.drag, dtFactor);
        p.vy = p.vy * Math.pow(p.drag, dtFactor) + p.gravity * dtFactor;
        p.x += p.vx * dtFactor + Math.sin(p.wobble) * 0.45 * dtFactor;
        p.y += p.vy * dtFactor;
        p.rotation += p.rotationSpeed * dtFactor;
        p.wobble += p.wobbleSpeed * dtFactor;

        const lifeRatio = p.life / p.maxLife;
        if (lifeRatio > 0.72) {
          p.opacity = Math.max(0, 1 - (lifeRatio - 0.72) / 0.28);
        }

        if (p.life >= p.maxLife || p.y > height + 40) {
          particles.splice(i, 1);
          continue;
        }

        drawParticle(p);
      }

      if (particles.length > 0 || now - startTime < minActiveWindow) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [mode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="quiz-confetti-canvas"
      data-tier={mode}
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
}
