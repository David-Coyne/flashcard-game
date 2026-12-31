interface GuestSavePromptProps {
  onCreateAccount: () => void;
  onDismiss?: () => void;
}

export function GuestSavePrompt({ onCreateAccount, onDismiss }: GuestSavePromptProps) {
  return (
    <p className="guest-save-prompt">
      Playing as guest.{' '}
      <button type="button" className="text-link" onClick={onCreateAccount}>
        Create account to save progress
      </button>
      {onDismiss && (
        <button type="button" className="text-link quiet" onClick={onDismiss}>
          Not now
        </button>
      )}
    </p>
  );
}
