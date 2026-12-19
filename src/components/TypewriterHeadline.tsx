import { useEffect, useState } from 'react';

const PHRASES = ['daily expenses', 'groceries', 'bills', 'tea & snacks'];

export function TypewriterHeadline() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayText, setDisplayText] = useState(PHRASES[0]);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      return;
    }

    const currentPhrase = PHRASES[phraseIndex];
    let delay = 80;

    if (!isDeleting && displayText === currentPhrase) {
      delay = 2400;
    } else if (isDeleting && displayText.length === 0) {
      delay = 420;
    } else if (isDeleting) {
      delay = 48;
    }

    const timeoutId = window.setTimeout(() => {
      if (!isDeleting && displayText === currentPhrase) {
        setIsDeleting(true);
      } else if (!isDeleting) {
        setDisplayText(currentPhrase.slice(0, displayText.length + 1));
      } else if (displayText.length > 0) {
        setDisplayText(currentPhrase.slice(0, displayText.length - 1));
      } else {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % PHRASES.length);
      }
    }, delay);

    return () => window.clearTimeout(timeoutId);
  }, [displayText, isDeleting, phraseIndex]);

  return (
    <h2 className="flex flex-col items-center justify-center text-[28px] font-medium leading-[1.3] tracking-[-0.02em] text-[#E8EAED]">
      <span className="whitespace-nowrap">Track your</span>
      <span className="min-h-[1.35em] whitespace-nowrap text-[#93C5FD]">
        {displayText}
        <span
          aria-hidden="true"
          className="animate-caret-blink ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.12em] bg-[#60A5FA]"
        />
      </span>
    </h2>
  );
}
