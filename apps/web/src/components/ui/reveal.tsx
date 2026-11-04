import * as React from 'react';
import { cn } from '@/lib/utils';

// Choreografie-Bausteine (CSS, siehe globals.css). Laufen ohne JavaScript, also auch beim ersten
// Bild vom Server, und werden bei jedem Seitenwechsel neu abgespielt.

/** Überschrift, die Wort für Wort scharf wird (70 ms Versatz, Blur 10 px). */
function RevealWords({
  text,
  as: Tag = 'h1',
  className,
  start = 0,
}: {
  text: string;
  as?: 'h1' | 'h2' | 'p' | 'span';
  className?: string;
  /** Wort-Index, bei dem die Zählung beginnt (für zweiteilige Überschriften). */
  start?: number;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <Tag className={className}>
      {words.map((word, i) => (
        <React.Fragment key={i}>
          <span className="reveal-word" style={{ '--w': start + i } as React.CSSProperties}>
            {word}
          </span>
          {i < words.length - 1 && ' '}
        </React.Fragment>
      ))}
    </Tag>
  );
}

/** Einzelnes Element in der Seitenfolge (Untertitel, Kopf-Aktionen). */
function Reveal({ index = 0, className, style, ...props }: React.ComponentProps<'div'> & { index?: number }) {
  return <div className={cn('reveal', className)} style={{ '--i': index, ...style } as React.CSSProperties} {...props} />;
}

export { Reveal, RevealWords };
