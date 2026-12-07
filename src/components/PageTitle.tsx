/** Page heading; an optional key word gets the pink highlighter, drawn in once. */
export function PageTitle({ text, mark, className = '' }: { text: string; mark?: string; className?: string }) {
  const at = mark ? text.indexOf(mark) : -1;
  return (
    <h1 className={`text-[26px] font-bold leading-tight text-balance ${className}`}>
      {at < 0 ? text : (
        <>
          {text.slice(0, at)}
          <span className="hl swipe-in">{mark}</span>
          {text.slice(at + mark!.length)}
        </>
      )}
    </h1>
  );
}
