import { useState } from 'react';
import { LEVEL_TITLES } from '../data/sightWords';
import { masteredCount } from '../lib/progress';
import type { AppState, ProfileId } from '../lib/types';

interface HomeScreenProps {
  state: AppState;
  signedInAs: string | null;
  guest: boolean;
  onRename: (id: ProfileId, name: string) => void;
  onPlay: (id: ProfileId) => void;
  onGames: (id: ProfileId) => void;
  onProgress: () => void;
  onSettings: () => void;
  onSignIn: () => void;
}

export function HomeScreen({
  state,
  signedInAs,
  guest,
  onRename,
  onPlay,
  onGames,
  onProgress,
  onSettings,
  onSignIn,
}: HomeScreenProps) {
  return (
    <main className="screen home-screen">
      <header className="hero">
        <p className="eyebrow">Sight words for little readers</p>
        <h1>Who is playing today?</h1>
        <p className="lede">Tap a name to start. Each boy keeps his own stars, levels, and tricky words.</p>
        <p className="account-status">
          {signedInAs
            ? `Signed in as ${signedInAs}`
            : guest
              ? 'Playing as guest. Progress stays on this device.'
              : 'Sign in to keep progress across devices.'}
        </p>
      </header>

      <section className="profile-grid" aria-label="Child profiles">
        {(Object.keys(state.profiles) as ProfileId[]).map((id) => (
          <ProfileCard
            key={id}
            profile={state.profiles[id]}
            onRename={(name) => onRename(id, name)}
            onPlay={() => onPlay(id)}
            onGames={() => onGames(id)}
          />
        ))}
      </section>

      <nav className="home-actions">
        {!signedInAs && !guest && (
          <button type="button" className="btn btn-play" onClick={onSignIn}>
            Family sign in
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={onProgress}>
          Parent progress
        </button>
        <button type="button" className="btn btn-ghost" onClick={onSettings}>
          Settings
        </button>
      </nav>
    </main>
  );
}

function ProfileCard({
  profile,
  onRename,
  onPlay,
  onGames,
}: {
  profile: AppState['profiles'][ProfileId];
  onRename: (name: string) => void;
  onPlay: () => void;
  onGames: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.name);
  const mastered = masteredCount(profile);

  return (
    <article className="profile-card" style={{ ['--accent' as string]: profile.color }}>
      <div className="avatar" aria-hidden="true">
        {profile.avatar}
      </div>
      {editing ? (
        <form
          className="rename-form"
          onSubmit={(event) => {
            event.preventDefault();
            onRename(draft);
            setEditing(false);
          }}
        >
          <label className="sr-only" htmlFor={`name-${profile.id}`}>
            Child name
          </label>
          <input
            id={`name-${profile.id}`}
            value={draft}
            maxLength={18}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" className="btn btn-small">
            Save
          </button>
        </form>
      ) : (
        <div className="profile-name-row">
          <h2>{profile.name}</h2>
          <button
            type="button"
            className="rename-btn"
            onClick={() => {
              setDraft(profile.name);
              setEditing(true);
            }}
          >
            Rename
          </button>
        </div>
      )}
      <p className="profile-meta">
        Level {profile.currentLevel}: {LEVEL_TITLES[profile.currentLevel - 1]}
      </p>
      <p className="profile-meta">
        {mastered} words mastered · {profile.stars} stars
      </p>
      <button type="button" className="btn btn-play" onClick={onPlay}>
        Play
      </button>
      <button type="button" className="btn btn-secondary" onClick={onGames}>
        Games
      </button>
    </article>
  );
}
