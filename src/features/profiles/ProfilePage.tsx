import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProfileByUsername } from '../../data/profiles';
import { listPublicDecks, type DeckWithCounts } from '../../data/decks';
import type { ProfileRow } from '../../data/types';
import { supabase } from '../../lib/supabase';
import { refreshMe, useMe } from '../../app/useMe';
import ProfileCard from '../../components/reactbits/ProfileCard';
import { avatarSrc } from '../../lib/avatarSrc';
import { initialImage } from '../../lib/initialImage';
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
  const photo = profile.avatar_url ? avatarSrc(profile.avatar_url) : initialImage(profile.display_name || profile.username);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-8 flex flex-col items-center gap-4">
        {/* React Bits Profile Card: tilting holographic card with the avatar, name and handle. */}
        <div className="w-full max-w-sm [&_button]:min-h-[44px]">
          <ProfileCard
            avatarUrl={photo}
            miniAvatarUrl={photo}
            name={profile.display_name || profile.username}
            title={profile.bio ? profile.bio.slice(0, 60) : 'Nursing reviewee'}
            handle={profile.username}
            status={`${decks.length} public ${decks.length === 1 ? 'deck' : 'decks'}`}
            contactText={mine && !editing ? 'Edit profile' : ''}
            onContactClick={() => setEditing(true)}
            enableMobileTilt={false}
          />
        </div>
        {profile.bio && profile.bio.length > 60 && <p className="max-w-prose whitespace-pre-line text-center text-zinc-300">{profile.bio}</p>}
        {mine && !editing && (
          <div className="flex flex-wrap justify-center gap-2">
            {me?.role === 'admin' && <Link to="/admin"><Button variant="ghost">Admin</Button></Link>}
            <Button variant="ghost" onClick={async () => { await supabase.auth.signOut(); nav('/login'); }}>Log out</Button>
          </div>
        )}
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
