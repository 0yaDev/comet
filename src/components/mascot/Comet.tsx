"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export interface CometProps {
  /** When true, shows the busy animation (small dots while a task runs). */
  busy?: boolean;
  /** Size in px (default 60). Scales the whole mascot. */
  size?: number;
  /** Speech bubble text shown next to Comet. */
  speech?: string;
}

export function Comet({ busy = false, size = 60, speech }: CometProps) {
  const [blink, setBlink] = useState(false);
  const [glance, setGlance] = useState(0);
  const [pressed, setPressed] = useState(false);
  const blinkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const glanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reduceMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const scheduleBlink = useCallback(() => {
    if (reduceMotion || blinkTimer.current) return;
    blinkTimer.current = setTimeout(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 130);
      blinkTimer.current = null;
      scheduleBlink();
    }, 3000 + Math.random() * 3000);
  }, [reduceMotion]);

  const scheduleGlance = useCallback(() => {
    if (reduceMotion || glanceTimer.current) return;
    glanceTimer.current = setTimeout(() => {
      setGlance(Math.random() > 0.5 ? 4 : -4);
      setTimeout(() => setGlance(0), 400);
      glanceTimer.current = null;
      scheduleGlance();
    }, 2000 + Math.random() * 4000);
  }, [reduceMotion]);

  useEffect(() => {
    if (!reduceMotion) {
      scheduleBlink();
      scheduleGlance();
    }
    return () => {
      if (blinkTimer.current) clearTimeout(blinkTimer.current);
      if (glanceTimer.current) clearTimeout(glanceTimer.current);
    };
  }, [reduceMotion, scheduleBlink, scheduleGlance]);

  const s = size;
  const eyeW = Math.max(2, s / 20);
  const eyeH = Math.max(2, s / 14);
  const eyeY = s * 0.38;
  const eyeLeftX = s * 0.32;
  const eyeRightX = s * 0.56;

  return (
    <div
      className="comet-wrapper"
      style={{ width: s, height: s }}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      onTouchStart={() => setPressed(true)}
      onTouchEnd={() => setPressed(false)}
    >
      {/* Glow pulse (behind the body) */}
      <div
        className="comet-glow"
        style={{
          width: s * 1.6,
          height: s * 1.6,
          left: s * -0.3,
          top: s * -0.3,
        }}
      />

      {/* Comet body */}
      <div
        className={`comet-body ${pressed ? "comet-pressed" : ""} ${
          reduceMotion ? "comet-reduced" : ""
        }`}
        style={{
          width: s,
          height: s,
          borderWidth: Math.max(1, Math.round(s / 30)),
        }}
      >
        {/* Eyes */}
        <div
          className="comet-eyes"
          style={{
            transform: glance ? `translateX(${glance}px)` : "",
          }}
        >
          <div
            className={`comet-eye ${blink ? "comet-eye-blink" : ""}`}
            style={{
              left: eyeLeftX,
              top: eyeY,
              width: eyeW,
              height: eyeH,
            }}
          />
          <div
            className={`comet-eye ${blink ? "comet-eye-blink" : ""}`}
            style={{
              left: eyeRightX,
              top: eyeY,
              width: eyeW,
              height: eyeH,
            }}
          />
        </div>

        {/* Antenna (level 2) */}
        <div className="comet-antenna" style={{ left: s * 0.48 }}>
          <div className="comet-antenna-tip" />
        </div>
      </div>

      {/* Busy dots */}
      {busy && (
        <div className="comet-busy">
          <div className="comet-busy-dot" />
          <div className="comet-busy-dot" />
          <div className="comet-busy-dot" />
        </div>
      )}

      {/* Speech bubble */}
      {speech && (
        <div className="comet-speech" aria-live="polite">
          {speech}
        </div>
      )}
    </div>
  );
}
