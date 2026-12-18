import { useId } from "react";

export function LogoMark({ size = 32, mono = false }: { size?: number; mono?: boolean }) {
  const id = useId().replace(/:/g, "");
  const maskId = `notches-${id}`;

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="Oddsense logo mark"
      className={mono ? "text-current" : undefined}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="#fff" />
          <circle cx="6" cy="32" r="5.5" fill="#000" />
          <circle cx="58" cy="32" r="5.5" fill="#000" />
          {mono && (
            <path d="M22 43 L42 21" stroke="#000" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          )}
        </mask>
      </defs>
      <rect
        x="6"
        y="14"
        width="52"
        height="36"
        rx="8"
        fill={mono ? "currentColor" : "#3F5FFF"}
        mask={`url(#${maskId})`}
      />
      {!mono && (
        <path d="M22 43 L42 21" stroke="#D2FF4A" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      )}
    </svg>
  );
}
