import { useEffect, useMemo, useState } from 'react';
import { GameScreen } from './screens/GameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { unlockAudio } from './lib/audio';
import { beginPlayWarmup } from './lib/playWarmup';
import { resetProfile, startSession } from './lib/progress';
import { unlockSpeech } from './lib/speech';
import { loadState, saveState, updateProfile } from './lib/storage';
import type { AppSettings, AppState, ChildProfile, ProfileId } from './lib/types';

type View = 'home' | 'play' | 'progress' | 'settings';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [view, setView] = useState<View>('home');
  const [activeId, setActiveId] = useState<ProfileId | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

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

  return (
    <div className="app-shell">
      <div className="sky-glow" aria-hidden="true" />
      {view === 'home' && (
        <HomeScreen
          state={state}
          onRename={api.rename}
          onPlay={(id) => {
            beginPlayWarmup({ locale: state.settings.locale });
            api.setProfile(id, startSession);
            setActiveId(id);
            setView('play');
          }}
          onProgress={() => setView('progress')}
          onSettings={() => setView('settings')}
        />
      )}
      {view === 'play' && activeProfile && (
        <GameScreen
          profile={activeProfile}
          settings={state.settings}
          onExit={() => setView('home')}
          onProfileChange={(updater) => api.setProfile(activeProfile.id, updater)}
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
          onBack={() => setView('home')}
          onSettings={api.setSettings}
          onImport={api.replaceState}
          onResetProfile={api.resetProfile}
        />
      )}
    </div>
  );
}
