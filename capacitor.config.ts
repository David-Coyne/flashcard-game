import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.sightwords.flashcards',
  appName: 'Sight Words',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#fff6e4',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
