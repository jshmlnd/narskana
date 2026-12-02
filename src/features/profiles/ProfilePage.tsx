import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProfileByUsername } from '../../data/profiles';
import { listPublicDecks, type DeckWithCounts } from '../../data/decks';
import type { ProfileRow } from '../../data/types';
import { supabase } from '../../lib/supabase';
import { refreshMe, useMe } from '../../app/useMe';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { DeckTile } from '../decks/DeckTile';
import { EditProfileForm } from './EditProfileForm';

export function ProfilePage() {
  const { username } = useParams() as { username: string };
  const nav = useNavigate();
  const me = useMe();
  const [profile, setProfile] = useState<ProfileRow | null | undefined>(undefined);
  const [decks, setDecks] = useState<DeckWithCounts[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setProfile(undefined);
    setEditing(false);
    getProfileByUsername(username).then(async (p) => {
      setProfile(p);
      setDecks(p ? await listPublicDecks(p.id) : []);
    });
  }, [username]);

  if (profile === undefined || me === undefined) return <Spinner />;
  if (!profile) return <p className="py-10 text-center text-muted">No one here by that name.</p>;
  const mine = me?.id === profile.id;

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-start gap-4">
        <Avatar profile={profile} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{profile.display_name || profile.username}</h1>
          <p className="text-muted">@{profile.username}</p>
          {profile.bio && <p className="mt-2 whitespace-pre-line text-zinc-300">{profile.bio}</p>}
          {mine && !editing && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setEditing(true)}>Edit profile</Button>
              {me?.role === 'admin' && <Link to="/admin"><Button variant="ghost">Admin</Button></Link>}
              <Button variant="ghost" onClick={async () => { await supabase.auth.signOut(); nav('/login'); }}>Log out</Button>
            </div>
          )}
        </div>
      </header>

      {editing && (
        <div className="mb-8 rounded-2xl border border-line bg-surface p-5">
          <EditProfileForm
            profile={profile}
            onSaved={(p) => {
              refreshMe(p);
              setEditing(false);
              setProfile(p);
              if (p.username !== username) nav(`/u/${p.username}`, { replace: true });
            }}
          />
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold">Public decks</h2>
      {decks.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
          {mine ? 'Your public decks show up here' : 'No public decks yet'}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((d) => <li key={d.id}><DeckTile deck={d} counts={d} /></li>)}
        </ul>
      )}
    </div>
  );
}
