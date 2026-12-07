import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../../data/api';

const tutor = vi.hoisted(() => ({ tutorHistory: vi.fn(), askTutor: vi.fn() }));
const usage = vi.hoisted(() => ({ getRemaining: vi.fn() }));
vi.mock('../../data/tutor', () => tutor);
vi.mock('../../data/usage', () => usage);

import { TutorPanel } from './TutorPanel';

beforeEach(() => {
  tutor.tutorHistory.mockReset().mockResolvedValue([
    { role: 'user', content: 'First question', created_at: '1' },
    { role: 'assistant', content: 'First answer', created_at: '2' },
  ]);
  tutor.askTutor.mockReset();
  usage.getRemaining.mockReset().mockResolvedValue(7);
});

const open = (props: Partial<Parameters<typeof TutorPanel>[0]> = {}) =>
  render(<TutorPanel deckId="d1" deckTitle="NP1" cardId="c1" cardStem="The primary focus of the CHN is:" onClose={() => {}} {...props} />);

it('shows earlier messages in order and the messages left', async () => {
  open();
  const first = await screen.findByText('First question');
  expect(first.compareDocumentPosition(screen.getByText('First answer')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(await screen.findByText('7 of 10 messages left today')).toBeInTheDocument();
});

it('docked beside the card it is not a modal, and its button hides it', async () => {
  const onClose = vi.fn();
  open({ docked: true, onClose });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('complementary', { name: 'Nuro tutor' })).toHaveTextContent("Hi, I'm Nuro");
  await userEvent.click(screen.getByRole('button', { name: 'Hide Nuro' }));
  expect(onClose).toHaveBeenCalled();
});

it('shows which card the question is about', async () => {
  open();
  expect(await screen.findByText(/About: The primary focus of the CHN is:/)).toBeInTheDocument();
});

it('sends, shows the question at once, thinks, then shows the reply', async () => {
  let resolve!: (s: string) => void;
  tutor.askTutor.mockReturnValue(new Promise((r) => { resolve = r; }));
  open();
  await screen.findByText('First answer');
  await userEvent.type(screen.getByRole('textbox'), 'Why is C right?');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(tutor.askTutor).toHaveBeenCalledWith('d1', 'Why is C right?', 'c1');
  expect(screen.getByText('Why is C right?', { selector: 'p' })).toBeInTheDocument(); // the bubble (the box keeps the text until answered)
  expect(screen.getAllByText(/Nuro is thinking/).length).toBeGreaterThan(0);
  resolve('Because prevention comes first.');
  expect(await screen.findByText('Because prevention comes first.')).toBeInTheDocument();
});

it('explains the daily limit and keeps the typed question', async () => {
  tutor.askTutor.mockRejectedValue(new ApiError(429, 'daily_limit'));
  open();
  await screen.findByText('First answer');
  await userEvent.type(screen.getByRole('textbox'), 'One more?');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText("You've used your 10 Nuro messages for today. They reset at midnight.")).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveValue('One more?');
});

it('cannot send when no messages are left', async () => {
  usage.getRemaining.mockResolvedValue(0);
  open();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled());
  expect(screen.getByText("You've used your 10 Nuro messages for today. They reset at midnight.")).toBeInTheDocument();
});
