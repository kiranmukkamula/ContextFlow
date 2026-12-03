import React, { useId } from 'react';
import { cn } from '../../utils/cn';

/**
 * ContextFlow Brand Logo Mark
 * Stylized geometric C-arc enclosing diverging flow & branch nodes.
 */
export const BrandLogo = ({ className = 'w-9 h-9', ...props }) => {
  const uid = useId();
  const gradId = `cfBrandGrad-${uid}`;
  const shineId = `cfBrandShine-${uid}`;

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0 drop-shadow-sm', className)}
      aria-label="ContextFlow Logo"
      {...props}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E3815F" />
          <stop offset="55%" stopColor="#D97757" />
          <stop offset="100%" stopColor="#BA5536" />
        </linearGradient>
        <linearGradient id={shineId} x1="20" y1="2" x2="20" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />
      <rect x="2.5" y="2.5" width="35" height="35" rx="9.5" stroke={`url(#${shineId})`} strokeWidth="1" />

      {/* Outer Context Crescent */}
      <path
        d="M 24.8 11.6 A 9.8 9.8 0 1 0 24.8 28.4"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Diverging Branch Streams */}
      <path
        d="M 16.8 20 C 21.2 20, 22.8 15.6, 29.0 15.6"
        stroke="#FFFFFF"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M 16.8 20 C 21.2 20, 22.8 24.4, 29.0 24.4"
        stroke="#FFFFFF"
        strokeOpacity="0.88"
        strokeWidth="2.3"
        strokeLinecap="round"
      />

      {/* Nexus & Endpoint Nodes */}
      <circle cx="16.8" cy="20" r="2.4" fill="#FFFFFF" />
      <circle cx="29.0" cy="15.6" r="2.2" fill="#FFFFFF" />
      <circle cx="29.0" cy="24.4" r="2.2" fill="#FFE6DC" />
    </svg>
  );
};
