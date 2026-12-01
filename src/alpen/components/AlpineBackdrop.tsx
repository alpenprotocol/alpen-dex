import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const ALPEN_LOGO_URL = '/alpen-mark.png';

export function AlpineBackdrop() {
  const prefersReduced = useReducedMotion();
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#05080A]"
    >
      {/* 2D Sky & Emerald Horizon Aura */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#040708] via-[#071611] to-[#040A08]" />
      <motion.div
        className="absolute inset-x-0 top-[10%] h-[58%] bg-[radial-gradient(ellipse_at_50%_45%,rgba(16,185,129,0.28),rgba(6,78,59,0.12)_45%,transparent_72%)] will-change-transform"
        animate={
          prefersReduced
            ? { opacity: 0.8 }
            : {
                opacity: [0.55, 1, 0.45, 0.95, 0.55],
                scale: [0.98, 1.05, 0.99, 1.04, 0.98],
              }
        }
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Floating 2D Alpen Emblem Rising Behind the Mountain Horizon */}
      {!logoFailed && (
        <motion.div
          className="absolute inset-x-0 top-[14%] flex justify-center items-center will-change-transform"
          animate={
            prefersReduced
              ? { opacity: 0.22, y: 0 }
              : {
                  opacity: [0.12, 0.34, 0.1, 0.3, 0.12],
                  y: [8, -8, 4, -6, 8],
                  scale: [0.96, 1.03, 0.98, 1.02, 0.96],
                }
          }
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        >
          <img
            src={ALPEN_LOGO_URL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="w-[340px] sm:w-[460px] h-auto object-contain mix-blend-screen opacity-90 drop-shadow-[0_0_28px_rgba(52,211,153,0.4)]"
          />
        </motion.div>
      )}

      {/* Layer 1: Far 2D Emerald Peaks (Smooth horizontal parallax glide + fade) */}
      <motion.div
        className="absolute inset-x-[-10%] bottom-0 h-[76vh] min-h-[480px] will-change-transform"
        animate={
          prefersReduced
            ? { x: '0%', opacity: 0.65 }
            : {
                x: ['-3%', '3%', '-3%'],
                y: [6, -6, 6],
                opacity: [0.45, 0.82, 0.45],
              }
        }
        transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg
          viewBox="0 0 1440 520"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="farPeakGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
              <stop offset="45%" stopColor="#065F46" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#041E17" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <path
            d="M-80 520 L-80 310 L110 215 L240 275 L395 140 L560 250 L720 95 L885 235 L1050 130 L1210 245 L1360 175 L1520 280 L1520 520 Z"
            fill="url(#farPeakGrad)"
          />
          <path
            d="M-80 310 L110 215 L240 275 L395 140 L560 250 L720 95 L885 235 L1050 130 L1210 245 L1360 175 L1520 280"
            fill="none"
            stroke="#34D399"
            strokeOpacity="0.38"
            strokeWidth="1.5"
          />
        </svg>
      </motion.div>

      {/* Layer 2: Stratified 2D Contour Lines (Echoing the Alpen emblem across the valley) */}
      <motion.div
        className="absolute inset-x-[-6%] bottom-[18vh] h-[22vh] will-change-transform"
        animate={
          prefersReduced
            ? { opacity: 0.25 }
            : {
                x: ['2.5%', '-2.5%', '2.5%'],
                opacity: [0.16, 0.42, 0.16],
              }
        }
        transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg viewBox="0 0 1440 160" preserveAspectRatio="none" className="w-full h-full">
          {[22, 46, 70, 94, 118, 142].map((y, idx) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="1440"
              y2={y}
              stroke="#34D399"
              strokeOpacity={0.22 - idx * 0.025}
              strokeWidth="1"
              strokeDasharray={idx % 2 === 0 ? '14 8' : '24 12'}
            />
          ))}
        </svg>
      </motion.div>

      {/* Layer 3: Mid 2D Mountain Range (Counter-glide parallax + glowing ridge) */}
      <motion.div
        className="absolute inset-x-[-10%] bottom-0 h-[58vh] min-h-[360px] will-change-transform"
        animate={
          prefersReduced
            ? { x: '0%', opacity: 0.85 }
            : {
                x: ['3.5%', '-3.5%', '3.5%'],
                y: [-4, 6, -4],
                opacity: [0.68, 0.96, 0.68],
              }
        }
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg
          viewBox="0 0 1440 420"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="midPeakGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.62" />
              <stop offset="50%" stopColor="#064E3B" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#031611" stopOpacity="0.98" />
            </linearGradient>
          </defs>
          <path
            d="M-80 420 L-80 265 L95 165 L265 245 L445 125 L625 235 L790 145 L970 250 L1145 120 L1320 220 L1520 175 L1520 420 Z"
            fill="url(#midPeakGrad)"
          />
          <path
            d="M-80 265 L95 165 L265 245 L445 125 L625 235 L790 145 L970 250 L1145 120 L1320 220 L1520 175"
            fill="none"
            stroke="#6EE7B7"
            strokeOpacity="0.35"
            strokeWidth="1.6"
          />
        </svg>
      </motion.div>

      {/* Layer 4: Near 2D Emerald Foothills & Geometric Pine Ridge */}
      <motion.div
        className="absolute inset-x-[-8%] bottom-0 h-[36vh] min-h-[240px] will-change-transform"
        animate={
          prefersReduced
            ? { x: '0%', opacity: 0.95 }
            : {
                x: ['-2%', '2%', '-2%'],
                opacity: [0.82, 1, 0.82],
              }
        }
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="nearPeakGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#047857" stopOpacity="0.72" />
              <stop offset="40%" stopColor="#05382B" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#04080A" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            d="M-60 280 L-60 170 L60 115 L145 155 L230 95 L325 148 L430 105 L535 168 L660 120 L765 178 L890 105 L995 162 L1115 95 L1235 155 L1365 110 L1500 168 L1500 280 Z"
            fill="url(#nearPeakGrad)"
          />
          <path
            d="M-60 170 L60 115 L145 155 L230 95 L325 148 L430 105 L535 168 L660 120 L765 178 L890 105 L995 162 L1115 95 L1235 155 L1365 110 L1500 168"
            fill="none"
            stroke="#34D399"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
        </svg>
      </motion.div>

      {/* Soft top & bottom contrast vignette preserving crisp text legibility */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#07090C]/55 via-transparent to-[#07090C]/75" />
    </div>
  );
}
