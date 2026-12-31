import { useEffect, useMemo, useRef, useState } from 'react';
import { GameScreen } from './screens/GameScreen';
import { GamesMenuScreen } from './screens/GamesMenuScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SignInScreen } from './screens/SignInScreen';
import { BonusRewardScreen } from './screens/BonusRewardScreen';
import { unlockAudio } from './lib/audio';
import {
  clearFamilySession,
  fetchFamilyProgress,
  hasLocalProgress,
  loadFamilySession,
  saveFamilyProgress,
  saveFamilySession,
  signInFamily,
  signUpFamily,
  type FamilySession,
} from './lib/familyApi';
import { beginPlayWarmup } from './lib/playWarmup';
import { recordMiniGameScore } from './lib/bonus';
import { resetProfile, startSession } from './lib/progress';
import { unlockSpeech } from './lib/speech';
import { loadState, saveState, updateProfile } from './lib/storage';
import type { AppSettings, AppState, ChildProfile, MiniGameId, ProfileId } from './lib/types';

type View = 'home' | 'play' | 'progress' | 'settings' | 'signin' | 'games' | 'playGame';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [view, setView] = useState<View>('home');
  const [activeId, setActiveId] = useState<ProfileId | null>(null);
  const [menuGameId, setMenuGameId] = useState<MiniGameId | null>(null);
  const [session, setSession] = useState<FamilySession | null>(() => loadFamilySession());
  const [uploadOffer, setUploadOffer] = useState<AppState | null>(null);
  const syncTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  const sessionRef = useRef(session);
  stateRef.current = state;
  sessionRef.current = session;

  useEffect(() => {
    saveState(state);
    if (!session) return;
    if (syncTimer.current !== null) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => {
      void saveFamilyProgress(session.token, state).catch(() => undefined);
    }, 700);
  }, [state, session]);

  useEffect(() => {
    if (!session) return;
    void fetchFamilyProgress(session.token)
      .then((progress) => {
        if (progress) setState(progress);
      })
      .catch(() => undefined);
  }, [session]);

  useEffect(() => {
    const unlock = () => {
      void unlockAudio();
      unlockSpeech();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const activeProfile = activeId ? state.profiles[activeId] : null;

  const api = useMemo(
    () => ({
      rename(id: ProfileId, name: string) {
        setState((current) =>
          updateProfile(current, id, (profile) => ({
            ...profile,
            name: name.trim().slice(0, 18) || profile.name,
          })),
        );
      },
      setProfile(id: ProfileId, updater: (profile: ChildProfile) => ChildProfile) {
        setState((current) => updateProfile(current, id, updater));
      },
      resetProfile(id: ProfileId) {
        setState((current) => updateProfile(current, id, resetProfile));
      },
      setSettings(settings: AppSettings) {
        setState((current) => ({ ...current, settings }));
      },
      replaceState(next: AppState) {
        setState(next);
      },
    }),
    [],
  );

  async function handleSignedIn(username: string, password: string, mode: 'signin' | 'signup') {
    const local = stateRef.current;
    const result =
      mode === 'signup' ? await signUpFamily(username, password) : await signInFamily(username, password);
    saveFamilySession(result.session);
    setSession(result.session);
    if (result.progress) {
      setState(result.progress);
    } else if (hasLocalProgress(local)) {
      setUploadOffer(local);
    }
    setView('home');
  }

  async function confirmUpload(upload: boolean) {
    const local = uploadOffer;
    setUploadOffer(null);
    if (upload && local && sessionRef.current) {
      setState(local);
      await saveFamilyProgress(sessionRef.current.token, local);
    }
  }

  function handleSignOut() {
    clearFamilySession();
    setSession(null);
    setView('settings');
  }

  return (
    <div className="app-shell">
      <div className="sky-glow" aria-hidden="true" />
      {view === 'home' && (
        <HomeScreen
          state={state}
          signedInAs={session?.username ?? null}
          onRename={api.rename}
          onPlay={(id) => {
            beginPlayWarmup({ locale: state.settings.locale });
            api.setProfile(id, startSession);
            setActiveId(id);
            setView('play');
          }}
          onGames={(id) => {
            setActiveId(id);
            setView('games');
          }}
          onProgress={() => setView('progress')}
          onSettings={() => setView('settings')}
          onSignIn={() => setView('signin')}
        />
      )}
      {view === 'signin' && (
        <SignInScreen onBack={() => setView('home')} onSignedIn={handleSignedIn} />
      )}
      {view === 'play' && activeProfile && (
        <GameScreen
          profile={activeProfile}
          settings={state.settings}
          onExit={() => setView('home')}
          onProfileChange={(updater) => api.setProfile(activeProfile.id, updater)}
        />
      )}
      {view === 'games' && activeProfile && (
        <GamesMenuScreen
          profile={activeProfile}
          onBack={() => setView('home')}
          onPlayGame={(gameId) => {
            setMenuGameId(gameId);
            setView('playGame');
          }}
        />
      )}
      {view === 'playGame' && activeProfile && menuGameId && (
        <BonusRewardScreen
          profile={activeProfile}
          muted={state.settings.muted}
          initialGameId={menuGameId}
          onSkip={() => setView('games')}
          onKeepReading={(gameId, score) => {
            if (gameId) {
              api.setProfile(activeProfile.id, (profile) => recordMiniGameScore(profile, gameId, score).profile);
            }
            setView('games');
          }}
        />
      )}
      {view === 'progress' && (
        <ProgressScreen
          state={state}
          onBack={() => setView('home')}
          onLevelChange={(id, level) =>
            api.setProfile(id, (profile) => ({ ...profile, currentLevel: level }))
          }
          onPlay={(id) => {
            beginPlayWarmup({ locale: state.settings.locale });
            api.setProfile(id, startSession);
            setActiveId(id);
            setView('play');
          }}
          onResetProfile={api.resetProfile}
        />
      )}
      {view === 'settings' && (
        <SettingsScreen
          state={state}
          signedInAs={session?.username ?? null}
          onBack={() => setView('home')}
          onSettings={api.setSettings}
          onImport={api.replaceState}
          onResetProfile={api.resetProfile}
          onSignIn={() => setView('signin')}
          onSignOut={handleSignOut}
        />
      )}
      {uploadOffer && (
        <div className="modal-backdrop" role="dialog" aria-labelledby="upload-title">
          <section className="bonus-card">
            <h1 id="upload-title">Save this device’s progress?</h1>
            <p className="lede">
              This device already has sight-word progress. Upload it to the family account so nothing is lost.
            </p>
            <div className="done-actions">
              <button type="button" className="btn btn-play" onClick={() => void confirmUpload(true)}>
                Upload progress
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void confirmUpload(false)}>
                Keep account progress
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
