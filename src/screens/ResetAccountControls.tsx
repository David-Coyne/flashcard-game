import { useState } from 'react';
import { masteredCount } from '../lib/progress';
import type { AppState, ProfileId } from '../lib/types';

interface ResetAccountControlsProps {
  state: AppState;
  onReset: (id: ProfileId) => void;
  compact?: boolean;
}

export function ResetAccountControls({ state, onReset, compact = false }: ResetAccountControlsProps) {
  const [pendingId, setPendingId] = useState<ProfileId | null>(null);

  return (
    <div className={compact ? 'reset-list' : 'reset-section'}>
      {!compact && (
        <>
          <h2>Reset account</h2>
          <p className="lede">
            Start one boy again from Level 1. His name and avatar stay the same, and the other
            account is left alone.
          </p>
        </>
      )}
      <div className="reset-list">
        {(Object.keys(state.profiles) as ProfileId[]).map((id) => {
          const profile = state.profiles[id];
          const confirming = pendingId === id;
          return (
            <article
              key={id}
              className="reset-card"
              style={{ ['--accent' as string]: profile.color }}
            >
              {compact ? <h3>Reset {profile.name}</h3> : <h3>{profile.name}</h3>}
              <p>
                {profile.avatar} Level {profile.currentLevel} · {masteredCount(profile)} / 1000
                mastered · {profile.stars} stars
              </p>
              {confirming ? (
                <>
                  <p>Are you sure? Reset {profile.name} to Level 1</p>
                  <div className="reset-actions">
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        onReset(id);
                        setPendingId(null);
                      }}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setPendingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <div className="reset-actions">
                  <button
                    type="button"
                    className="btn btn-reset"
                    onClick={() => setPendingId(id)}
                  >
                    Reset {profile.name}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
