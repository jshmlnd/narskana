import { RollingNumber } from '../../components/RollingNumber';
import { PageTitle } from '../../components/PageTitle';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { callFunction } from '../../data/api';
import { getRemaining } from '../../data/usage';
import { chunkText, type Chunk } from '../../lib/chunkText';
import { extractDocument, FileTooLargeError, UnsupportedFileError } from '../../lib/extract';
import { GenerationTrace } from './GenerationTrace';
import Stepper, { Step } from '../../components/reactbits/Stepper';
import { DailyLimitError, EmptyDocumentError, retryChunks, runGeneration, TooManyChunksError, type GenDeps, type GenResult } from './runGeneration';

const deps: GenDeps = {
  start: (filename) => callFunction('start-generation', { filename }),
  chunk: (generationId, chunkIndex, c) => callFunction('generate-chunk', { generationId, chunkIndex, text: c.text, carry: c.carry }),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

type Stage =
  | { kind: 'pick' }
  | { kind: 'reading'; page: number; total: number; ocr: boolean }
  | { kind: 'ready'; file: File; pages: string[]; from: number; to: number }
  | { kind: 'generating'; done: number; total: number; chunks: Chunk[] }
  | { kind: 'partial'; result: GenResult; chunks: Chunk[] };

const field = 'w-20 min-h-tap rounded-xl border border-line bg-bg px-3 text-center focus:border-accent focus:outline-none';

export function UploadPage() {
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null | undefined>(undefined);

  useEffect(() => { getRemaining('generation').then(setRemaining).catch(() => setRemaining(undefined)); }, []);

  async function pick(file: File) {
    setError(null);
    try {
      setStage({ kind: 'reading', page: 0, total: 0, ocr: false });
      const { pages } = await extractDocument(file, { onProgress: (page, total, ocr) => setStage({ kind: 'reading', page, total, ocr }) });
      if (!pages.some((p) => p.trim())) throw new EmptyDocumentError();
      setStage({ kind: 'ready', file, pages, from: 1, to: pages.length });
    } catch (e) {
      setStage({ kind: 'pick' });
      setError(
        e instanceof UnsupportedFileError || e instanceof FileTooLargeError ? e.message
          : e instanceof EmptyDocumentError ? "We couldn't find any text in this file."
          : "We couldn't read this file. Is it a valid PDF, Word or PowerPoint file?",
      );
    }
  }

  function finish(result: GenResult, chunks: Chunk[]) {
    if (result.failed.length) setStage({ kind: 'partial', result, chunks });
    else nav(`/decks/${result.deckId}/review`, { state: { skipped: result.skipped } });
  }

  async function generate(s: Extract<Stage, { kind: 'ready' }>) {
    setError(null);
    const chunks = chunkText(s.pages, 6000, { from: s.from, to: s.to });
    try {
      setStage({ kind: 'generating', done: 0, total: chunks.length, chunks });
      const result = await runGeneration(s.file.name, chunks, deps, (done, total) => setStage({ kind: 'generating', done, total, chunks }));
      finish(result, chunks);
    } catch (e) {
      setStage(s);
      setError(
        e instanceof DailyLimitError ? "You've used all 5 AI generations for today. They reset at midnight."
          : e instanceof EmptyDocumentError ? 'Those pages have no text.'
          : e instanceof TooManyChunksError ? 'That is too much for one deck. Pick a smaller page range (about 30 pages of dense text) and make several decks.'
          : 'Something went wrong starting the generation. Check your connection and try again.',
      );
    }
  }

  async function retry(s: Extract<Stage, { kind: 'partial' }>) {
    const { generationId, deckId, failed } = s.result;
    const retrying = failed.map((i) => s.chunks[i]);
    setStage({ kind: 'generating', done: 0, total: failed.length, chunks: retrying });
    const again = await retryChunks(generationId, deckId, s.chunks, failed, deps, (done, total) => setStage({ kind: 'generating', done, total, chunks: retrying }));
    finish({ ...again, inserted: s.result.inserted + again.inserted, dropped: s.result.dropped + again.dropped, skipped: s.result.skipped + again.skipped }, s.chunks);
  }

  const stepNumber = stage.kind === 'pick' || stage.kind === 'reading' ? 1 : stage.kind === 'ready' ? 2 : 3;

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle text="Upload a reviewer" className="mb-1" />
      <p className="mb-6 text-muted">
        PDF, Word or PowerPoint. Your file stays on this device — only its text is sent to the AI.
        {typeof remaining === 'number' && <> <span className="text-zinc-200"><RollingNumber value={remaining} after=" of 5" /></span> AI generations left today.</>}
      </p>

      {/* React Bits Stepper: shows where she is — file, pages, AI. Controlled by the upload stage; no Next/Back buttons. */}
      <Stepper step={stepNumber} showFooter={false} disableStepIndicators theme="dark" accentColor="#ec4899" frame={false}>
        {['Choose a file', 'Choose pages', 'AI builds your deck'].map((title) => (
          <Step key={title} title={title}>
            <>
              {stage.kind === 'pick' && (
                <>
                  <input ref={input} type="file" accept=".pdf,.docx,.pptx" className="hidden" onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
                  <button onClick={() => input.current?.click()} className="w-full rounded-2xl border-2 border-dashed border-line p-10 text-center hover:border-accent">
                    <p className="text-lg font-medium">Choose a file</p>
                    <p className="mt-1 text-sm text-muted">Up to 25 MB</p>
                  </button>
                </>
              )}

              {stage.kind === 'reading' && (
                <Progress label={stage.total ? `Reading page ${stage.page} of ${stage.total}${stage.ocr ? ' (scanned page, this takes longer)' : ''}` : 'Opening file…'} value={stage.total ? stage.page / stage.total : 0} />
              )}

              {stage.kind === 'ready' && (
                <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
                  <p className="font-medium">{stage.file.name}</p>
                  <p className="text-sm text-muted">{stage.pages.length} pages found.</p>
                  <div className="flex items-center gap-2 text-sm">
                    <span>Pages</span>
                    <input className={field} type="number" min={1} max={stage.to} value={stage.from} onChange={(e) => setStage({ ...stage, from: clamp(+e.target.value, 1, stage.to) })} aria-label="From page" />
                    <span>to</span>
                    <input className={field} type="number" min={stage.from} max={stage.pages.length} value={stage.to} onChange={(e) => setStage({ ...stage, to: clamp(+e.target.value, stage.from, stage.pages.length) })} aria-label="To page" />
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => generate(stage)} disabled={remaining === 0}>Generate deck</Button>
                    <Button variant="ghost" onClick={() => setStage({ kind: 'pick' })}>Choose another file</Button>
                  </div>
                </div>
              )}

              {stage.kind === 'generating' && <GenerationTrace chunks={stage.chunks} done={stage.done} />}

              {stage.kind === 'partial' && (
                <div className="space-y-3 rounded-2xl border border-amber-400/40 bg-amber-400/5 p-5">
                  <p className="font-medium">{stage.result.inserted} cards created, but some pages failed:</p>
                  <ul className="list-disc pl-5 text-sm text-amber-200">
                    {stage.result.failed.map((i) => {
                      const c = stage.chunks[i];
                      return <li key={i}>{c.fromPage === c.toPage ? `Page ${c.fromPage}` : `Pages ${c.fromPage}–${c.toPage}`} failed</li>;
                    })}
                  </ul>
                  <div className="flex gap-2">
                    <Button onClick={() => retry(stage)}>Retry</Button>
                    <Button variant="ghost" onClick={() => nav(`/decks/${stage.result.deckId}/review`, { state: { skipped: stage.result.skipped } })}>Review what we have</Button>
                  </div>
                </div>
              )}

            </>
          </Step>
        ))}
      </Stepper>
      {error && <p className="mt-4 text-sm text-red-400" role="alert">{error}</p>}
    </div>
  );
}

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(Number.isFinite(n) ? n : lo, lo), hi);

function Progress({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-5" role="status">
      <p>{label}</p>
      <div className="h-2 overflow-hidden rounded-full bg-raised">
        <div className="h-full bg-accent transition-all" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
    </div>
  );
}
