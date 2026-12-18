# Khata Golf V1.2
**Play. Score. Settle.**

A mobile-first shared scorekeeping and settlement calculator for 2–4 golfers. Public viewing; authorized Google sign-in for edits. No integrated wagering, payment processing, analytics, or paid subscription. Firebase provides shared backend storage.

## Run locally (free)
1. Unzip this archive into a folder named `khata-golf`.
2. Open Terminal in that folder.
3. With Python 3 installed, run `python3 -m http.server 8000`.
4. Open `http://localhost:8000` in your browser. Use localhost/HTTPS to enable service-worker caching. Opening index.html by double-click is not supported.
5. Use **Load practice data** to try the app, or add players and courses manually.

No npm install or build step is required. This implementation uses native ECMAScript modules, CSS and Firebase rather than React/TypeScript/Vite/Tailwind, to keep deployment portable and dependency-free. Node.js is only required for the tests.

## Use
- **Players:** create/edit/delete a directory record, including whole-number playing handicaps. Negative numbers represent plus handicaps.
- **Courses:** enter official pars and unique stroke indexes 1–18 for your chosen tees. No actual course data is supplied. The optional practice course and demo golfers are fictional.
- **New round:** select 2–4 golfers, change their playing handicaps for this round if needed, select course/tees, and choose teams in a four-ball. Enter amounts per segment; 0 disables a segment. Three-ball requires Overall 18 when selected. All chosen players/course details are copied into the round, so later directory edits do not affect prior rounds.
- **Scorecard:** enter gross scores once. Enter holes in sequence for live play; past holes can be revisited and edited. Use the hole grid, plus/minus controls, or direct numeric entry. The suggested par button fills empty scores only. Match calculations update automatically.
- **Decisions:** at the relevant completed hole, record a double or a press. A press starts at the next hole. For an already played round, select the historical decision hole and record what actually occurred. The calculator does not presume or automatically activate decisions.
- **Matches:** view results and separate handicap strokes; remove incorrect decisions. If a score correction invalidates a recorded decision, the invalid event is flagged and excluded until corrected.
- **Settlement:** individual balances, net payment instructions, detailed match ledger, CSV export, and share/copy summary (paste into WhatsApp). Results before all 18 holes are marked provisional. No cash transfers occur inside the app.
- **History:** rounds save automatically, can be reopened and edited, or deleted with confirmation.
- **Settings:** export or restore a JSON backup. Restoring imports missing records into the shared database. Install via Safari Share → Add to Home Screen or the equivalent Android Chrome menu. The app shell is available offline; data requires internet.

## Calculation specification
- In each independent match, subtract the lowest participating playing handicap; multiply the difference by 75% and round to the nearest whole stroke (half up). Allocate strokes in stroke-index order, including further strokes where allowance exceeds 18.
- Singles: each pair can play independent Front 9, Back 9 and Overall 18 segments. Four-ball: fixed teams of two; compare lowest net score of each side on each hole. Hole wins/losses determine the match, not total strokes.
- A match closes as soon as the absolute lead exceeds the remaining holes. A tied segment pays nothing. Remaining holes can still count for other matches.
- If front and back segments are enabled, front-nine loser may double the back-nine amount only; if front is halved, both must agree. Overall 18 is unchanged.
- Presses only when even a tie is impossible and at least one hole remains. Start on the next unplayed hole, using the current segment amount. One press per original segment (provisional interpretation approved for this build); no nested presses. Different matches and segments can have independent presses.
- Team settlement: each losing player owes one applicable amount; for transparent ledger entries, losing teammates are paired in listed order with winning teammates. Net balances are independent of the pairing.
- Three-ball: 4–2–0, 3–3–0 for tied first on a hole, 4–1–1 for tied second, 2–2–2 for all tied. Sum points for selected segments. Sole winner receives one fixed amount from each other player. If two or three tie for highest cumulative points, no one pays. No doubles, presses, or early finish.
- Settlement uses integer PKR; it offsets all obligations across decided matches and lists a compact set of payments. It does not initiate transfers.

## Automated verification
`npm test` (Node 20+; no package installation): deterministic calculation tests.
`python tests/smoke.py`: optional mobile Chromium browser smoke test, requiring Playwright and an installed Chromium binary. Start the app on port 8765 before running or set KHATA_URL; CHROMIUM sets the path to a working browser executable.
The engine tests were run successfully. The browser smoke test could not launch in the build environment (the Chromium launcher exists but the underlying executable is absent); run it before production use.

## GitHub Pages hosting
1. After deciding to publish, create a GitHub repository named `khata-golf` in your account.
2. Upload the **contents** of this directory to the root of the repository, including hidden `.nojekyll`.
3. In the repository's Settings → Pages, select Deploy from a branch, then `main` and `/ (root)`. Save. No build or paid server is required.
4. Expected URL: `https://<your-github-username>.github.io/khata-golf/`. This package is prepared for subdirectory hosting; all URLs are relative.
5. Check that the URL loads over HTTPS; test adding to the home screen, offline reload, backup and restore on the actual phone.
6. Free GitHub Pages generally requires a public repository for free accounts; the application code/site would be public, and shared player and round data is public. Verify the provider's current terms and applicable local rules before publishing. Deployment is on the existing GitHub Pages repository. Use the localhost option for private testing.

## Known limitations
- Shared data requires an internet connection; scheduled backend backups are not enabled.
- No actual golf-course data; enter and verify the correct tee-specific scorecards.
- Shared player, course and round records are publicly readable by design. Do not store sensitive information.
- Native share support varies by browser; fallback copies or downloads a text summary.
- Offline and mobile installation have not yet been verified on real devices.
- This is a calculation and recordkeeping tool only.

## V1.2 shared database
The production website continues on GitHub Pages and connects to the Firebase Spark project. The three public collections (players, courses, rounds) use one document per record; payload is a canonical JSON string so nested match sides are preserved. Firebase security rules permit public viewing, but only verified Google accounts with an enabled private editors document may write. Add approved editors in Firebase Console → Firestore → editors by using the verified email as document ID and boolean enabled=true. Never publish service-account credentials. Google auth uses in-memory sessions; the app shell is cached but the data is not persistently stored on devices. An internet connection is required for shared data and edits.

Existing V1.1 IndexedDB records remain untouched for migration. A signed-in editor may export them from Settings, then explicitly import missing IDs, which become publicly visible. No automatic import or overwrite. Export regular JSON backups (scheduled Firebase backups would require billing). The Firestore region is Doha (me-central1). Deploy the provided firestore.rules separately to the Firebase console. The public API key is the web SDK configuration, not an admin credential.
