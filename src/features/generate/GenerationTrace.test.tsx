import { render, screen } from '@testing-library/react';
import type { Chunk } from '../../lib/chunkText';
import { GenerationTrace } from './GenerationTrace';

const chunks: Chunk[] = [
  { text: 'a', carry: null, fromPage: 1, toPage: 2 },
  { text: 'b', carry: null, fromPage: 3, toPage: 3 },
  { text: 'c', carry: null, fromPage: 4, toPage: 6 },
];

it('says which part the AI is on and lists the parts already read', () => {
  render(<GenerationTrace chunks={chunks} done={1} />);
  expect(screen.getAllByText(/Reading part 2 of 3/).length).toBeGreaterThan(0); // visible label + screen-reader announcement
  expect(screen.getByText('Read pages 1–2')).toBeInTheDocument();
  expect(screen.queryByText('Read page 3')).toBeNull();
});
