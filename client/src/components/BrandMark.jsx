import React, { useId } from 'react';

const BrandMark = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `mf-bg-${uid}`;
  const sheenId = `mf-sheen-${uid}`;
  const wingId = `mf-wing-${uid}`;

  return (
    <span aria-hidden="true" className={`brand-mark ${className}`.trim()}>
      <svg
        viewBox="0 0 32 32"
        width="36"
        height="36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full block"
      >
        <defs>
          <linearGradient id={bgId} x1="3" y1="1" x2="29" y2="31" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E2433" />
            <stop offset="100%" stopColor="#0E1118" />
          </linearGradient>
          <radialGradient id={sheenId} cx="0.25" cy="0.15" r="0.85">
            <stop offset="0%" stopColor="#2997FF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#2997FF" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={wingId} x1="16" y1="8" x2="25" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#66B8FF" />
            <stop offset="100%" stopColor="#0071E3" />
          </linearGradient>
        </defs>
        <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill={`url(#${bgId})`} />
        <rect
          x="0.5"
          y="0.5"
          width="31"
          height="31"
          rx="8.5"
          fill={`url(#${sheenId})`}
          stroke="rgba(255,255,255,0.14)"
        />
        <path
          d="M7.5 22.5V10.1C7.5 9.15 8.66 8.68 9.32 9.36L16 16.25V20.65L10.6 15.05V22.5C10.6 23.05 10.15 23.5 9.6 23.5H8.5C7.95 23.5 7.5 23.05 7.5 22.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M16 16.25L22.68 9.36C23.34 8.68 24.5 9.15 24.5 10.1V22.5C24.5 23.05 24.05 23.5 23.5 23.5H22.4C21.85 23.5 21.4 23.05 21.4 22.5V15.05L16 20.65V16.25Z"
          fill={`url(#${wingId})`}
        />
      </svg>
    </span>
  );
};

export default BrandMark;
