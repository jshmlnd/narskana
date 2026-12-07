import ThoughtLine from '../../components/reactbits/ThoughtLine';
import type { Chunk } from '../../lib/chunkText';

const pages = (c: Chunk) => (c.fromPage === c.toPage ? `page ${c.fromPage}` : `pages ${c.fromPage}–${c.toPage}`);

/** React Bits Thought Line showing the AI working through the reviewer, part by part. */
export function GenerationTrace({ chunks, done }: { chunks: Chunk[]; done: number }) {
  const total = chunks.length;
  const working = done < total;
  const steps = chunks.slice(0, Math.min(done + 1, total)).map((c, i) => (i < done ? `Read ${pages(c)}` : `Reading ${pages(c)}…`));
  return (
    <div className="rounded-sheet border border-line bg-surface p-5" role="status">
      <ThoughtLine
        label={`Reading part ${Math.min(done + 1, total)} of ${total}`}
        doneLabel={`Read all ${total} parts`}
        steps={steps}
        working={working}
        collapseOnSettle={false}
        color="#1c1b1f"
        glyphColor="#ec4899"
        showTimer
      />
      <p className="mt-3 text-xs text-muted">This can take a few minutes for a long reviewer. Keep this page open.</p>
    </div>
  );
}
