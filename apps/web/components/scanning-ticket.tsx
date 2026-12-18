"use client";

import { useEffect, useId, useRef, useState } from "react";

const messages = [
  "Reading your slip",
  "Matching the games",
  "Checking recent form",
  "Looking at head to head",
  "Doing the maths",
  "Cutting the nonsense",
];

export function ScanningTicket() {
  const [index, setIndex] = useState(0);
  const lineRef = useRef<SVGGElement>(null);
  const id = useId().replace(/:/g, "");
  const maskId = `ticket-notches-${id}`;
  const clipId = `ticket-clip-${id}`;

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % messages.length), 1400);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const period = 2200;

    const tick = (now: number) => {
      const cycle = ((now - start) % (period * 2)) / period;
      const progress = cycle <= 1 ? cycle : 2 - cycle;
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      if (lineRef.current) {
        lineRef.current.style.transform = `translateY(${6 + eased * 134}px)`;
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="rounded-lg border border-line bg-surface p-5" role="status" aria-live="polite">
      <svg
        viewBox="0 0 320 150"
        role="img"
        aria-label="Scanning your slip"
        className="mx-auto block h-[150px] w-full max-w-[320px]"
      >
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="150">
            <rect width="320" height="150" fill="#fff" />
            <circle cx="4" cy="75" r="9" fill="#000" />
            <circle cx="316" cy="75" r="9" fill="#000" />
          </mask>
          <clipPath id={clipId}>
            <rect x="2" y="2" width="316" height="146" rx="14" />
          </clipPath>
        </defs>

        <g mask={`url(#${maskId})`}>
          <rect x="2" y="2" width="316" height="146" rx="14" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
        </g>

        <g aria-hidden>
          <rect x="24" y="20" width="86" height="8" rx="4" fill="var(--line)" />
          <rect x="24" y="34" width="52" height="6" rx="3" fill="var(--line)" opacity="0.6" />
          <rect x="254" y="20" width="42" height="18" rx="9" fill="var(--accent)" opacity="0.22" />
          <text x="275" y="33" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--accent-fg)" fontFamily="var(--font-mono)">
            18+
          </text>

          <line x1="24" y1="52" x2="296" y2="52" stroke="var(--line)" strokeDasharray="4 5" />

          <line x1="238" y1="14" x2="238" y2="136" stroke="var(--line)" strokeDasharray="4 5" />

          {[66, 84, 102].map((y, i) => (
            <g key={y}>
              <circle cx="28" cy={y} r="3" fill="var(--line)" />
              <rect x="38" y={y - 3} width={120 - i * 22} height="6" rx="3" fill="var(--line)" />
              <rect x="170" y={y - 6} width="42" height="12" rx="6" fill="var(--line)" opacity="0.45" />
            </g>
          ))}

          <line x1="24" y1="118" x2="296" y2="118" stroke="var(--line)" strokeDasharray="4 5" />

          <text x="24" y="134" fontSize="8" fill="var(--muted)" fontFamily="var(--font-sans)">
            ODDSENSE SLIP
          </text>
          <text x="214" y="134" textAnchor="end" fontSize="10" fontWeight="700" fill="var(--text)" fontFamily="var(--font-mono)">
            2,013.40
          </text>

          <text x="270" y="72" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text)" fontFamily="var(--font-mono)">
            128.4
          </text>
          <text x="270" y="88" textAnchor="middle" fontSize="8" fill="var(--muted)" fontFamily="var(--font-sans)">
            target odds
          </text>
        </g>

        <g clipPath={`url(#${clipId})`}>
          <g ref={lineRef} className="scan-line">
            <rect x="2" y="0" width="316" height="10" fill="var(--primary)" opacity="0.14" />
            <rect x="2" y="0" width="316" height="3" fill="var(--primary)" opacity="0.45" />
            <rect x="2" y="0" width="316" height="1.5" fill="var(--primary)" />
          </g>
        </g>
      </svg>

      <p className="mt-4 text-center text-sm font-semibold">{messages[index]}</p>
      <p className="mt-1 text-center text-xs text-muted">This usually takes a few seconds.</p>
    </div>
  );
}
