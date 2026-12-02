import BlurText from './reactbits/BlurText';

/** Page heading that blurs in word by word (React Bits Blur Text); still for "reduce motion". */
export function PageTitle({ text, className = '' }: { text: string; className?: string }) {
  return (
    <h1 className={`text-2xl font-bold ${className}`}>
      <BlurText text={text} animateBy="words" direction="top" delay={60} />
    </h1>
  );
}
