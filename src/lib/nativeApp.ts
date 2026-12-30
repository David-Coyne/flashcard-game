import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export function setupNativeAppShell(): void {
  if (!Capacitor.isNativePlatform()) return;

  void App.addListener('backButton', () => {
    const backButton = document.querySelector<HTMLButtonElement>(
      [
        '.game-top .btn-ghost',
        '.settings-screen .hero .btn-ghost',
        '.progress-screen .hero .btn-ghost',
        '.done-screen .btn-secondary',
        '.bonus-screen .btn-secondary',
        '.bonus-screen .btn-play',
      ].join(', '),
    );
    if (backButton) {
      backButton.click();
      return;
    }
    void App.minimizeApp();
  });
}
