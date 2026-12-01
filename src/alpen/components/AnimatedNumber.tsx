import { useEffect, useState } from 'react';
import { useReducedMotion, useSpring } from 'motion/react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const spring = useSpring(value, { stiffness: 90, damping: 20, mass: 0.8 });
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const jump = prefersReduced || Math.abs(spring.get() - value) / Math.max(Math.abs(value), 1) > 0.08;
    if (jump) {
      spring.jump(value);
      setDisplayValue(value);
      return;
    }
    spring.set(value);
  }, [value, spring, prefersReduced]);

  useEffect(() => {
    if (prefersReduced) return;
    const unsubscribe = spring.on('change', (latest) => {
      setDisplayValue(latest);
    });
    return () => unsubscribe();
  }, [spring, prefersReduced]);

  const formatted = displayValue.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
