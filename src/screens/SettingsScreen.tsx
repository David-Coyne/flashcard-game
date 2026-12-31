import { useRef, useState } from 'react';
import { exportState, importState } from '../lib/storage';
import { LOCALES, type AppSettings, type AppState, type ProfileId } from '../lib/types';
import { ResetAccountControls } from './ResetAccountControls';

interface SettingsScreenProps {
  state: AppState;
  signedInAs: string | null;
  onBack: () => void;
  onSettings: (settings: AppSettings) => void;
  onImport: (state: AppState) => void;
  onResetProfile: (id: ProfileId) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function SettingsScreen({
  state,
  signedInAs,
  onBack,
  onSettings,
  onImport,
  onResetProfile,
  onSignIn,
  onSignOut,
}: SettingsScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState('');

  function downloadBackup() {
    const blob = new Blob([exportState(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sight-words-progress.json';
    link.click();
    URL.revokeObjectURL(url);
    setNotice('Progress file downloaded.');
  }

  async function handleImport(file: File) {
    try {
      const text = await file.text();
      onImport(importState(text));
      setNotice('Progress imported. Both profiles were updated from the file.');
    } catch {
      setNotice('That file could not be imported. Please choose a progress JSON backup.');
    }
  }

  return (
    <main className="screen settings-screen">
      <header className="hero compact">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Home
        </button>
        <h1>Settings</h1>
        <p className="lede">These options apply to both boys. Progress stays separate.</p>
      </header>

      <section className="settings-card">
        <label>
          Listening accent
          <select
            value={state.settings.locale}
            onChange={(event) => onSettings({ ...state.settings, locale: event.target.value })}
          >
            {LOCALES.map((locale) => (
              <option key={locale.id} value={locale.id}>
                {locale.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Listening sensitivity
          <select
            value={state.settings.listeningSensitivity}
            onChange={(event) =>
              onSettings({
                ...state.settings,
                listeningSensitivity: event.target.value === 'strict' ? 'strict' : 'aussie',
              })
            }
          >
            <option value="aussie">Kid-friendly Aussie (Recommended)</option>
            <option value="strict">Strict</option>
          </select>
        </label>

        <label>
          Tries per word
          <select
            value={state.settings.maxAttempts}
            onChange={(event) =>
              onSettings({
                ...state.settings,
                maxAttempts: Number(event.target.value) === 2 ? 2 : 3,
              })
            }
          >
            <option value={3}>3 tries</option>
            <option value={2}>2 tries</option>
          </select>
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={!state.settings.muted}
            onChange={(event) => onSettings({ ...state.settings, muted: !event.target.checked })}
          />
          <span>Cheerful sounds on</span>
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={state.settings.speakOnMiss}
            onChange={(event) => onSettings({ ...state.settings, speakOnMiss: event.target.checked })}
          />
          <span>Speak the word after the last try</span>
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={state.settings.autoContinue}
            onChange={(event) => onSettings({ ...state.settings, autoContinue: event.target.checked })}
          />
          <span>Auto-continue to next 10 words</span>
        </label>

        <label className="toggle">
          <input
            type="checkbox"
            checked={state.settings.parentHelpEnabled}
            onChange={(event) =>
              onSettings({ ...state.settings, parentHelpEnabled: event.target.checked })
            }
          />
          <span>Show parent help buttons on the game screen</span>
        </label>

        <div className="backup-row">
          {signedInAs ? (
            <>
              <p className="notice">Signed in as {signedInAs}. Progress syncs when online.</p>
              <button type="button" className="btn btn-secondary" onClick={onSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <p className="notice">Playing as guest. Progress is saved on this device.</p>
              <button type="button" className="btn btn-play" onClick={onSignIn}>
                Create account to save progress
              </button>
            </>
          )}
        </div>

        <div className="backup-row">
          <button type="button" className="btn btn-secondary" onClick={downloadBackup}>
            Export progress
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            Import progress
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImport(file);
              event.target.value = '';
            }}
          />
        </div>
        {notice && <p className="notice">{notice}</p>}

        <ResetAccountControls
          state={state}
          onReset={(id) => {
            onResetProfile(id);
            setNotice(`${state.profiles[id].name} is back at Level 1.`);
          }}
        />
      </section>
    </main>
  );
}
