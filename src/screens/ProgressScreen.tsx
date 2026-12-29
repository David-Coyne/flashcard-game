import { LEVEL_COUNT, LEVEL_TITLES, TOTAL_WORDS, wordsForLevel } from '../data/sightWords';
import {
  getWordProgress,
  levelMasteredCount,
  masteredCount,
  practiceWords,
} from '../lib/progress';
import type { AppState, ProfileId } from '../lib/types';
import { ResetAccountControls } from './ResetAccountControls';

interface ProgressScreenProps {
  state: AppState;
  onBack: () => void;
  onLevelChange: (id: ProfileId, level: number) => void;
  onPlay: (id: ProfileId) => void;
  onResetProfile: (id: ProfileId) => void;
}

export function ProgressScreen({
  state,
  onBack,
  onLevelChange,
  onPlay,
  onResetProfile,
}: ProgressScreenProps) {
  return (
    <main className="screen progress-screen">
      <header className="hero compact">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Home
        </button>
        <h1>Parent progress</h1>
        <p className="lede">Each boy’s mastery, tricky words, and level live separately on this device.</p>
      </header>

      <section className="progress-grid">
        {(Object.keys(state.profiles) as ProfileId[]).map((id) => {
          const profile = state.profiles[id];
          const mastered = masteredCount(profile);
          const tricky = practiceWords(profile).slice(0, 16);
          const levelWords = wordsForLevel(profile.currentLevel);
          return (
            <article key={id} className="progress-card" style={{ ['--accent' as string]: profile.color }}>
              <div className="progress-head">
                <span className="avatar small">{profile.avatar}</span>
                <div>
                  <h2>{profile.name}</h2>
                  <p>
                    {mastered} / {TOTAL_WORDS} mastered
                  </p>
                </div>
              </div>

              <div
                className="meter"
                aria-label={`${levelMasteredCount(profile, profile.currentLevel)} of ${levelWords.length} words mastered in this level`}
              >
                <div
                  className="meter-fill"
                  style={{
                    width: `${(levelMasteredCount(profile, profile.currentLevel) / levelWords.length) * 100}%`,
                  }}
                />
              </div>

              <dl className="stat-list">
                <div>
                  <dt>Stars</dt>
                  <dd>{profile.stars}</dd>
                </div>
                <div>
                  <dt>Best streak</dt>
                  <dd>{profile.bestStreak}</dd>
                </div>
                <div>
                  <dt>Sessions</dt>
                  <dd>{profile.sessionStats.sessions}</dd>
                </div>
                <div>
                  <dt>Bonus game</dt>
                  <dd>
                    {profile.bonusRewardPending ? 20 : profile.bonusCorrectTotal % 20}/20
                  </dd>
                </div>
                <div>
                  <dt>Correct</dt>
                  <dd>
                    {profile.sessionStats.wordsCorrect}/{profile.sessionStats.wordsAttempted}
                  </dd>
                </div>
              </dl>

              <label className="level-picker">
                Current level
                <select
                  value={profile.currentLevel}
                  onChange={(event) => onLevelChange(id, Number(event.target.value))}
                >
                  {Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1).map((level) => (
                    <option key={level} value={level}>
                      {level}. {LEVEL_TITLES[level - 1]} ({levelMasteredCount(profile, level)}/
                      {wordsForLevel(level).length})
                    </option>
                  ))}
                </select>
              </label>

              <p className="level-progress">
                Level {profile.currentLevel}: {levelMasteredCount(profile, profile.currentLevel)} of{' '}
                {levelWords.length} words ticked
              </p>
              <div className="word-pills">
                {levelWords.map((word) => {
                  const status = getWordProgress(profile, word).status;
                  return (
                    <span key={word} className={`pill ${status}`}>
                      {word}
                    </span>
                  );
                })}
              </div>

              <h3>Tricky words to review</h3>
              {tricky.length === 0 ? (
                <p className="muted">No tricky words yet. Missed words will appear here.</p>
              ) : (
                <div className="word-pills">
                  {tricky.map((word) => (
                    <span key={word} className="pill practice">
                      {word}
                    </span>
                  ))}
                </div>
              )}

              <button type="button" className="btn btn-play" onClick={() => onPlay(id)}>
                Play as {profile.name}
              </button>
            </article>
          );
        })}
      </section>

      <section className="settings-card reset-progress">
        <ResetAccountControls state={state} onReset={onResetProfile} />
      </section>
    </main>
  );
}
