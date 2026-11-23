import React from 'react';

interface AgustaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Kept for existing call sites; the official logo is always shown whole. */
  compact?: boolean;
}

/** Official Agusta logo (red ball + wordmark + navy "Business & Office Equipment"), trimmed, transparent PNG. */
export const AGUSTA_LOGO_SRC = '/brand/agusta-logo.png';
/** The red ball alone (favicon, square spots). */
export const AGUSTA_MARK_SRC = '/brand/agusta-mark.png';
/** width / height of the trimmed logo file. */
export const AGUSTA_LOGO_RATIO = 3037 / 559;

const HEIGHT = { sm: 26, md: 34, lg: 46 } as const;

/** The official Agusta logo. Always on a light surface: the red does not show on the red hero. */
export function AgustaLogo({ size = 'md', className = '' }: AgustaLogoProps) {
  const h = HEIGHT[size];
  return (
    <img
      src={AGUSTA_LOGO_SRC}
      alt="Agusta Business & Office Equipment"
      width={Math.round(h * AGUSTA_LOGO_RATIO)}
      height={h}
      draggable={false}
      className={`block shrink-0 select-none self-start object-contain ${className}`}
      // Never stretched by a flex/grid parent: fixed height, width from the file's own ratio.
      style={{ height: h, width: Math.round(h * AGUSTA_LOGO_RATIO), maxWidth: '100%' }}
    />
  );
}
