import { type CSSProperties, useEffect, useRef } from "react";

/** What the light does: it follows the voice, and then it writes on the paper. */
export type Glow = "off" | "listening" | "writing";

/**
 * The light behind a sheet of paper. It is always there while a note can be recorded, so it can
 * fade in and out. Its colours and movements are in global.css.
 */
export function Aura({
  glow,
  level,
  shape,
}: {
  glow: Glow;
  /** How loud the voice is, from 0 to 1. */
  level: () => number;
  /** The outline of the paper, as a clip-path. */
  shape: string;
}) {
  const voice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (glow !== "listening") return;
    let shown = 0;
    let frame = 0;
    const follow = () => {
      // It rises with the voice and falls slower, so it does not flicker between words.
      const heard = level();
      shown += (heard - shown) * (heard > shown ? 0.3 : 0.06);
      if (voice.current) voice.current.style.opacity = String(0.15 + shown * 0.85);
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [glow, level]);
  return (
    <div className="neon neon-aura" data-glow={glow} aria-hidden>
      <div ref={voice} className="neon-voice">
        <div className="neon-wheel" />
      </div>
      <div className="neon-halo">
        <div className="neon-wheel" />
      </div>
      <div className="neon-rim" style={{ clipPath: shape }}>
        <div className="neon-wheel" />
      </div>
    </div>
  );
}

/** The light over the paper while the note is written on it: the ink takes its colours. */
export function Shimmer({ glow, shape }: { glow: Glow; shape: string }) {
  const style: CSSProperties = { clipPath: shape };
  return (
    <>
      <div className="neon neon-tint" data-glow={glow} style={style} aria-hidden />
      <div className="neon neon-ink" data-glow={glow} style={style} aria-hidden />
    </>
  );
}

/** Passes once over what a note has just written. Give it another key to see it again. */
export function Sparkle({ order = 0 }: { order?: number }) {
  return (
    <div className="neon-sparkle" style={{ animationDelay: `${order * 110}ms` }} aria-hidden />
  );
}
