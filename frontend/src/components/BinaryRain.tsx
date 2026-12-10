import { useEffect, useRef } from "react";

// Only a tone or two above the page background (#151719), so it reads as texture, not content
const TRAIL_RGB = "38, 42, 47";
const HEAD_RGB = "52, 58, 64";
const FONT_SIZE = 14;
const COLUMN_WIDTH = 20;
const FPS = 20;

type Column = {
  /** Row of the leading digit; starts above the screen so columns enter at different times */
  head: number;
  /** Rows per frame */
  speed: number;
  trail: number;
  digits: string[];
};

const randomDigit = () => (Math.random() < 0.5 ? "0" : "1");

function newColumn(rows: number, fromTop: boolean): Column {
  return {
    head: fromTop ? -Math.random() * rows * 0.6 : Math.random() * rows,
    speed: 0.06 + Math.random() * 0.14,
    trail: 8 + Math.floor(Math.random() * 14),
    digits: Array.from({ length: rows + 30 }, randomDigit),
  };
}

/**
 * Falling 0s and 1s behind the whole site, like the old site's matrix rain but much quieter.
 * Fixed, behind everything, ignores the mouse. Pauses with the tab hidden; a still frame
 * for people who prefer reduced motion.
 */
export default function BinaryRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let columns: Column[] = [];
    let rows = 0;
    let frame = 0;
    let last = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rows = Math.ceil(window.innerHeight / FONT_SIZE);
      columns = Array.from({ length: Math.ceil(window.innerWidth / COLUMN_WIDTH) }, () => newColumn(rows, false));
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.font = `${FONT_SIZE}px ui-monospace, Consolas, "Courier New", monospace`;
      ctx.textBaseline = "top";
      columns.forEach((column, i) => {
        const x = i * COLUMN_WIDTH + 4;
        const head = Math.floor(column.head);
        for (let k = 0; k < column.trail; k++) {
          const row = head - k;
          if (row < 0 || row > rows) continue;
          // Brightest at the head, fading out along the trail
          const alpha = k === 0 ? 1 : 0.85 * (1 - k / column.trail);
          ctx.fillStyle = `rgba(${k === 0 ? HEAD_RGB : TRAIL_RGB}, ${alpha})`;
          ctx.fillText(column.digits[row % column.digits.length], x, row * FONT_SIZE);
        }
      });
    };

    const step = () => {
      columns.forEach((column, i) => {
        column.head += column.speed;
        // Occasionally flip a digit in the trail so it shimmers
        if (Math.random() < 0.05) column.digits[Math.floor(Math.random() * column.digits.length)] = randomDigit();
        if (column.head - column.trail > rows) columns[i] = newColumn(rows, true);
      });
    };

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      if (time - last < 1000 / FPS) return;
      last = time;
      step();
      draw();
    };

    resize();
    window.addEventListener("resize", resize);
    // requestAnimationFrame already stops in hidden tabs, so this pauses on its own
    if (!reducedMotion) frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}
