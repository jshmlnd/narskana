import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { searchPublicDecks, type PublicDeckHit } from '../../data/decks';
import { searchProfiles } from '../../data/profiles';
import type { ProfileRow } from '../../data/types';
import { Avatar } from '../../components/Avatar';
import { Spinner } from '../../components/Spinner';
import { DeckTile } from '../decks/DeckTile';

const DEBOUNCE_MS = 300;

export function ExplorePage() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState(''); // debounced
  const [decks, setDecks] = useState<PublicDeckHit[] | null>(null);
  const [people, setPeople] = useState<ProfileRow[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let alive = true;
    Promise.all([searchPublicDecks(query), query ? searchProfiles(query) : Promise.resolve([])]).then(([d, p]) => {
      if (!alive) return;
      setDecks(d);
      setPeople(p);
    });
    return () => { alive = false; };
  }, [query]);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-4 text-2xl font-bold">Explore</h1>
      <input
        type="search"
        role="searchbox"
        placeholder="Search decks and people"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="mb-6 w-full min-h-tap rounded-xl border border-line bg-surface px-4 focus:border-accent focus:outline-none"
      />

      {!decks ? <Spinner /> : (
        <>
          {query && people.length > 0 && (
            <section className="mb-6">
              <h2 className="mb-2 text-lg font-semibold">People</h2>
              <ul className="space-y-1">
                {people.map((p) => (
                  <li key={p.id}>
                    <Link to={`/u/${p.username}`} className="flex min-h-tap items-center gap-3 rounded-xl px-2 hover:bg-surface">
                      <Avatar profile={p} size={36} />
                      <span>{p.display_name || p.username}</span>
                      <span className="text-sm text-muted">@{p.username}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!(query && decks.length === 0 && people.length > 0) && <section>
            <h2 className="mb-2 text-lg font-semibold">{query ? 'Decks' : 'New public decks'}</h2>
            {decks.length === 0 && (!query || people.length === 0) ? (
              <p className="py-8 text-center text-muted">{query ? `Nothing found for "${query}"` : 'No public decks yet.'}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {decks.map((d) => <li key={d.id}><DeckTile deck={d} counts={d} owner={d.owner.username} /></li>)}
              </ul>
            )}
          </section>}
        </>
      )}
    </div>
  );
}
