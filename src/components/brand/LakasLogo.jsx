import React from 'react';

export default function LakasLogo({ className = "w-32" }) {
  return (
    <svg 
      viewBox="0 0 440 210" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg" 
      className={className}
      aria-label="LAKAS Crew logo"
      role="img"
    >
      <defs>
        <linearGradient id="boltGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e879f9" />
          <stop offset="55%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#5b21b6" />
        </linearGradient>

        <linearGradient id="kasGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#d946ef" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>

        <linearGradient id="laGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#c4c4d4" />
        </linearGradient>

        <linearGradient id="ruleLeft" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7c3aed" stopOpacity="0" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.7" />
        </linearGradient>

        <linearGradient id="ruleRight" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
        </linearGradient>

        <filter id="halo" x="-120%" y="-80%" width="340%" height="260%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="10" />
        </filter>

        <filter id="bloom" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <filter id="crewGlow" x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <path
        d="M 225 28 L 205 76 L 221 76 L 203 112 L 235 64 L 219 64 Z"
        fill="#a855f7"
        opacity="0.45"
        filter="url(#halo)"
      />

      <text
        x="196" y="104"
        textAnchor="end"
        fontSize="96"
        fontWeight="900"
        fontStyle="italic"
        fontFamily="'Barlow Condensed', sans-serif"
        fill="url(#laGrad)"
        letterSpacing="-2"
      >LA</text>

      <path
        d="M 225 28 L 205 76 L 221 76 L 203 112 L 235 64 L 219 64 Z"
        fill="url(#boltGrad)"
        filter="url(#bloom)"
      />

      <text
        x="244" y="104"
        textAnchor="start"
        fontSize="96"
        fontWeight="900"
        fontStyle="italic"
        fontFamily="'Barlow Condensed', sans-serif"
        fill="url(#kasGrad)"
        letterSpacing="-2"
      >KAS</text>

      {/* Left rule */}
      <line x1="100" y1="132" x2="188" y2="132" stroke="url(#ruleLeft)" strokeWidth="1" />

      {/* CREW */}
      <text
        x="220" y="140"
        textAnchor="middle"
        fontSize="22"
        fontWeight="700"
        fontStyle="normal" /* Changed from italic to normal as per new SVG */
        fontFamily="'Barlow Condensed', sans-serif"
        fill="#c084fc"
        letterSpacing="12"
        filter="url(#crewGlow)"
      >CREW</text>

      {/* Right rule */}
      <line x1="252" y1="132" x2="340" y2="132" stroke="url(#ruleRight)" strokeWidth="1" />

      {/* Tagline */}
      <text
        x="220" y="168"
        textAnchor="middle"
        fontSize="11"
        fontWeight="500"
        fontFamily="'JetBrains Mono', monospace"
        fill="#52525b"
        letterSpacing="4"
      >TRAINING SYSTEM</text>
    </svg>
  );
}