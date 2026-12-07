import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProfileByUsername } from '../../data/profiles';
import { listPublicDecks, type DeckWithCounts } from '../../data/decks';
import type { ProfileRow } from '../../data/types';
import { supabase } from '../../lib/supabase';
import { refreshMe, useMe } from '../../app/useMe';
import { Avatar } from '../../components/Avatar';
import { Button, buttonClass } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { DeckTile } from '../decks/DeckTile';
import { EditProfileForm } from './EditProfileForm';
import { SetPasswordForm } from './SetPasswordForm';

export function ProfilePage() {
  const { username } = useParams() as { username: string };
  const nav = useNavigate();
  const me = useMe();
  const [profile, setProfile] = useState<ProfileRow | null | undefined>(undefined);
  const [decks, setDecks] = useState<DeckWithCounts[]>([]);
  const [editing, setEditing] = useState(false);
  const [settingPassword, setSettingPassword] = useState(false);

  useEffect(() => {
    setProfile(undefined);
    setEditing(false);
    setSettingPassword(false);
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
      <header className="mb-8 flex flex-col gap-4 border-b-2 border-ink pb-5">
        <div className="flex items-center gap-4">
          <Avatar profile={profile} size={80} />
          <div className="min-w-0">
            <h1 className="text-balance text-[26px] font-bold leading-tight">{profile.display_name || profile.username}</h1>
            <p className="font-mark text-sm text-muted">@{profile.username} · <span className="hl">{decks.length} public {decks.length === 1 ? 'deck' : 'decks'}</span></p>
          </div>
        </div>
        {profile.bio && <p className="max-w-prose whitespace-pre-line text-ink/80">{profile.bio}</p>}
        {mine && !editing && !settingPassword && (
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setEditing(true)}>Edit profile</Button>
            <Button variant="ghost" onClick={() => setSettingPassword(true)}>Set password</Button>
            {me?.role === 'admin' && <Link to="/admin" className={buttonClass('ghost')}>Admin</Link>}
            <Button variant="ghost" onClick={async () => { await supabase.auth.signOut(); nav('/login'); }}>Log out</Button>
          </div>
        )}
      </header>

      {editing && (
        <div className="sheet mb-8 p-5">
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

      {settingPassword && (
        <div className="sheet mb-8 max-w-md p-5">
          <SetPasswordForm username={profile.username} onDone={() => setSettingPassword(false)} />
        </div>
      )}

      <h2 className="mb-3 text-lg font-semibold">Public decks</h2>
      {decks.length === 0 ? (
        <p className="rounded-sheet border border-dashed border-line p-8 text-center text-muted">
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
