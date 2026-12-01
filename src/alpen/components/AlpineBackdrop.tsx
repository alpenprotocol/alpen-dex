import { motion, useReducedMotion } from 'motion/react';

export function AlpineBackdrop() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#05080A]"
    >
      <motion.img
        src="/alpen-bg.png"
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
        animate={prefersReduced ? { scale: 1 } : { scale: [1, 1.04, 1] }}
        transition={{ duration: 40, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05080A]/55 via-[#05080A]/25 to-[#05080A]/70" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,transparent_30%,rgba(5,8,10,0.45)_100%)]" />
    </div>
  );
}
