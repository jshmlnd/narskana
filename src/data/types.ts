export type Visibility = 'public' | 'private';
export type AnswerStatus = 'suggested' | 'confirmed';
export type CardType = 'mcq' | 'basic';

export type DeckRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  visibility: Visibility;
  source: 'upload' | 'manual' | 'import';
  source_filename: string | null;
  draft: boolean;
  created_at: string;
  updated_at: string;
};

export type SituationRow = { id: string; deck_id: string; text: string };

export type CardRow = {
  id: string;
  deck_id: string;
  position: number;
  type: CardType;
  situation_id: string | null;
  source_number: number | null;
  stem: string | null;
  choices: string[] | null;
  correct_index: number | null;
  front: string | null;
  back: string | null;
  rationale: string;
  answer_status: AnswerStatus;
  rationale_stale: boolean;
  updated_at: string;
};

export type CardDraft = Omit<CardRow, 'id' | 'updated_at'>;
