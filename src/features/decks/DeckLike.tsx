import { useEffect, useState } from 'react';
import PulseHeart from '../../components/reactbits/PulseHeart';
import { getLikes, setLiked } from '../../data/likes';

/** React Bits Pulse Heart for liking a public deck. Owners see the count but can't like their own deck. */
export function DeckLike({ deckId, isOwner }: { deckId: string; isOwner: boolean }) {
  const [state, setState] = useState<{ count: number; liked: boolean } | null>(null);

  useEffect(() => {
    getLikes(deckId).then(setState).catch(() => setState({ count: 0, liked: false }));
  }, [deckId]);

  if (!state) return null;
  return (
    <PulseHeart
      liked={state.liked}
      count={state.count}
      showCount
      icon="heart"
      likedColor="#ec4899"
      pillColor="#ffffff"
      textColor="#1c1b1f"
      className="border border-ink/50"
      size={20}
      disabled={isOwner}
      onChange={(liked, count) => {
        setState({ liked, count });
        setLiked(deckId, liked).catch(() => setState({ liked: !liked, count: count + (liked ? -1 : 1) }));
      }}
    />
  );
}
