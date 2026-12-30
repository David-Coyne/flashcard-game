# Sight Words Flashcards

A joyful, offline-friendly sight-word game for two children. Kids see a big word, say it aloud, and get a green tick when it matches. Each boy has his own profile, stars, levels, and tricky-word list.

The deck has **1,000 unique, kid-appropriate words** in Australian English (`colour`, `mum`, `favourite`, `centre`, `neighbour`), ordered across 20 levels of 50 words and modelled on classic Dolch and Fry high-frequency lists.

No backend is required. Progress stays in the browser.

## Play

1. Open the home screen and tap **Rename** to enter each son's name.
2. Tap **Play**. A cheerful 5-second countdown (**5 → 4 → 3 → 2 → 1**) warms up the microphone before Word 1. Tap **Skip** to start straight away.
3. Listening starts during that countdown, so Word 1 is ready without a cold-start delay. The microphone stays on across attempts and flashcards until **Pause mic**.
4. A correct reading shows a green tick straight away, including close Australian and early-reader pronunciations.
5. Misses get a couple of goes (3 tries by default, or 2 in Settings). A finished wrong word, or a stable wrong guess, counts as a try. Sounding out the target still waits.
6. After each set of 10 words, a short celebration appears and the next 10 start automatically. Tap **Home / Stop** to finish. Turn **Auto-continue to next 10 words** off in Settings if you prefer stopping after every 10.
7. Every 20 correct words unlocks a bonus mini-game. Watch the **🎮 14/20** counter, then pick **Outback Jump** or **Star Blasters**, or skip back to reading.
8. **Hear word** and the parent buttons **Got it ✓** / **Try again** work even without speech recognition.

Listening defaults to Australian English (`en-AU`) with **Kid-friendly Aussie** matching. You can change the accent or switch to **Strict** matching in Settings. A live **Heard:** line shows what the browser picked up.

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually `http://localhost:5173`).

```bash
npm test
npm run build
npm run preview
```

## Deploy to Netlify

This project is a static Vite app. `netlify.toml` already sets the build command, publish folder, and SPA fallback.

### From Git

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. In Netlify, choose **Add new site** → **Import an existing project**.
3. Select the repo. Netlify will read `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Deploy. After the first deploy, open the site on an iPad, phone, or computer.

### Manual upload

```bash
npm install
npm run build
```

Drag the `dist` folder onto [Netlify Drop](https://app.netlify.com/drop).

### Notes for phones and tablets

- The layout is built for iPhone, Android, and iPad in portrait and landscape, including notches and home bars.
- On iPad or a phone, use **Share → Add to Home Screen** to open Sight Words like an app.
- Use Chrome or Edge for the most reliable speech listening. Safari support varies, especially on iPad.
- Allow microphone access when the browser asks.
- After **Play**, the mic warms up during the 5-second countdown and then listening continues hands-free. Pause the mic if you need a quiet moment.
- If the room is noisy, use **Hear word** and the parent buttons, or switch Settings to **Strict** matching.

## Android app

The same game can also be installed as an Android app. The website stays available for phones, tablets, iPhones, and iPads.

Beginner installation steps are in [INSTALL-ANDROID.md](INSTALL-ANDROID.md). After this Android change is merged, open the repository **Actions** tab, choose the newest **Android APK** run, and download the **Sight-Words-APK** artifact.

The Android app uses the phone's own speech recognition and keeps listening in Australian English (`en-AU`). Allow the microphone when asked. Progress is stored on that device, separately from the website. Use **Settings → Export progress** before updating or reinstalling.

GitHub Actions builds the APK. If these repository secrets are set, later APKs can update the installed app and keep progress:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

If the secrets are missing, Actions still builds an installable APK, but a later APK may not install over the old one. In that case export progress, uninstall Sight Words, install the new APK, then import progress. Signing keys are not stored in this repository.

## Backup progress

Open **Settings** → **Export progress** to download a JSON file. Use **Import progress** on another device to restore both profiles.

To start one boy again from Level 1, open **Settings** or **Parent progress** and use **Reset** for that child. Confirm the reset to clear his mastered words, tricky words, stars, streaks, and session stats. His name and avatar stay the same, and the other account is unchanged.
