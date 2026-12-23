import { useEffect, useState } from 'react';

const JAGA_PHRASES = ['Hi, I’m Jaga', 'Here to help', 'Find your gift'];

interface JagaSlidingLabelProps {
  compact?: boolean;
}

export function JagaSlidingLabel({ compact = false }: JagaSlidingLabelProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % JAGA_PHRASES.length);
    }, 2400);

    return () => window.clearInterval(timer);
  }, []);

  const heightClass = compact ? 'h-[18px] leading-[18px]' : 'h-[20px] leading-[20px]';

  return (
    <span
      className={`inline-flex items-center overflow-hidden align-middle shrink-0 ${heightClass}`}
      aria-hidden="true"
    >
      <span key={index} className={`inline-block whitespace-nowrap animate-jaga-phrase ${heightClass}`}>
        {JAGA_PHRASES[index]}
      </span>
    </span>
  );
}
