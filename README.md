# Sight Words Flashcards

A joyful, offline-friendly sight-word game for two children. Kids see a big word, say it aloud, and get a green tick when it matches. Each boy has his own profile, stars, levels, and tricky-word list.

The deck has **1,000 unique, kid-appropriate words** in Australian English (`colour`, `mum`, `favourite`, `centre`, `neighbour`), ordered across 20 levels of 50 words and modelled on classic Dolch and Fry high-frequency lists.

Progress is cached in the browser and can sync to a family account with Netlify Functions and Netlify Blobs.

## Play

1. Open the home screen and tap **Rename** to enter each son's name.
2. Tap **Play**. A cheerful 10-second countdown (**10 → 9 → 8 → 7 → 6 → 5 → 4 → 3 → 2 → 1**) warms up the microphone before Word 1. Tap **Skip** to start straight away.
3. Listening starts during that countdown, so Word 1 is ready without a cold-start delay. The microphone stays on across attempts and flashcards until **Pause mic**.
4. A correct reading shows a green tick straight away, including close Australian and early-reader pronunciations.
5. Misses get a couple of goes (3 tries by default, or 2 in Settings). A wrong guess gently shakes the card and keeps listening. A finished wrong word, or a stable wrong guess, counts as a try. Sounding out the target still waits.
6. After each set of 10 words, a short celebration appears and the next 10 start automatically. Tap **Home / Stop** to finish. Turn **Auto-continue to next 10 words** off in Settings if you prefer stopping after every 10.
7. Every 20 correct words unlocks a bonus mini-game. Watch the **🎮 14/20** counter, then pick an unlocked game, or skip back to reading. After **Keep Reading** or returning from the bonus picker, another 10-second warm-up countdown starts while the mic warms up muted, then listening unmutes as the next sight word appears.
8. Every 100 correct words unlocks a new game in the **Games** menu. Outback Jump and Star Blasters start unlocked. Later games are Balloon Pop, Koala Catch, Bush Maze, Memory Match, and Frog Hop.
9. **Hear word** works without speech recognition. Parent **Got it ✓** / **Try again** buttons appear only when **Show parent help buttons** is on in Settings. Children cannot skip a word.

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
- After **Play**, and again after a bonus mini-game, the mic warms up during the 10-second countdown and then listening continues hands-free. Pause the mic if you need a quiet moment. Repeated copies of a word the child just got right are ignored so they do not count as a miss on the next card.
- If the room is noisy, use **Hear word** and the parent buttons, or switch Settings to **Strict** matching.

## Family sign-in and Netlify

The family account uses Netlify Functions and Netlify Blobs. David does not need another backend account.

In the Netlify site **sightwordflashcard**:

1. Open **Site configuration → Environment variables**.
2. Add `SESSION_SECRET` with a long random string. This signs the stay-signed-in token. Redeploy after saving it.
3. Optional: add `VITE_API_BASE_URL=https://sightwordflashcard.netlify.app` if a Capacitor Android build should call the live site. The web app uses `/api` on the same Netlify site automatically.

Families can **Continue as guest** and play the full game with progress saved on the device. The guest choice is remembered, so the sign-in screen does not return every launch. Parent Settings has **Create account to save progress**, which uploads the guest progress. Signing in to an existing account asks whether to upload this device’s progress or keep the account’s progress. JSON export/import still works. **Sign out** is in parent Settings.

## Backup progress

Open **Settings** → **Export progress** to download a JSON file. Use **Import progress** on another device to restore both profiles.

To start one boy again from Level 1, open **Settings** or **Parent progress** and use **Reset** for that child. Confirm the reset to clear his mastered words, tricky words, stars, streaks, and session stats. His name and avatar stay the same, and the other account is unchanged.
