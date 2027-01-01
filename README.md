# Nerdica's mini-games

A static site for Firebase Hosting. No build step.

```
firebase.json            hosting config
public/
  index.html             landing page (the list of games)
  art.js                 the landing page's pictures, in pixel art (one function for each game)
  fonts/                 Press Start 2P and Archivo, with their licences
  404.html               not-found page
  sync.js                optional accounts: sign-in and copies of saves
  account/index.html     the sign-in page
  hollowdeep/index.html  Hollowdeep, a wireframe dungeon crawl
  regolith/index.html    Regolith, a vector moon lander
  marchlands/index.html  Marchlands, a turn-based territory war
  skerry/index.html      Lumenor, a tiny top-down island quest (was Skerry; the address and save names stay skerry)
  farlane/index.html     Farlane, a space trading run with wireframe combat and docking
  longshot/index.html    Longshot, an artillery duel for one or two players
  underdeck/index.html   Underdeck, a first-person maze shooter (work in progress)
  cryptward/index.html   Cryptward, a dungeon board game
  stoppress/index.html   Stop the Press, a point-and-click adventure (work in progress)
```

## Deploy

1. Install the CLI if needed: `npm install -g firebase-tools`
2. Sign in: `firebase login`
3. From this folder, publish: `firebase deploy --only hosting`

The project is set in `.firebaserc` (`nerdicas-mini-games`), so the site is served at
`https://nerdicas-mini-games.web.app`.

To look before publishing: `firebase emulators:start --only hosting`,
or a preview channel: `firebase hosting:channel:deploy preview`.

## Add a game

1. Put the game in its own folder under `public/`, with its page named `index.html`.
2. Add an entry to the `GAMES` list near the top of the script in `public/index.html`:
   `slug` is the folder name; `title`, `blurb` and `tags` are the card text.
3. Add its picture to `PIXEL` in `public/art.js` under the same slug (160x110, see the notes at the top of that file),
   and raise the `v=` number where `index.html` loads `art.js`. Without a picture the card gets a blank screen.
4. Deploy again.

## Notes

- Saves are kept in the browser, per site address. A delver from another address
  comes across with a save code: SAVE CODE at the Inn, ENTER CODE on the title screen.
- The landing page has a CONTINUE section that lists games in progress. It reads each game's own save
  (see `SAVED` in the script of `public/index.html`) and shows nothing when there is nothing to resume.
  A game's `save()` also stores the time under `<slug>.when`. A new game that saves needs both to be listed.
  Its links end in `#continue`; each game checks for that at the end of its script and goes straight into the save.
- With a save, a game's title screen highlights CONTINUE, and its new-game button asks REPLACE SAVE? before starting over
  (`newOver` in each game). With no save the title screen is as it always was.
- A save also holds the newest lines of the game's log (`recent` and `recall` in each game), so a resumed game shows what just happened.
- Accounts are optional. `public/sync.js` holds sign-in (Firebase Authentication) and the copying of saves (Cloud Firestore);
  `public/account/` is the sign-in page. A visitor who has not signed in loads none of it. Games only ever write to the browser:
  the script at the end of each game sends that save when the player leaves, and at most once a minute. The home page compares the
  two sides, and asks when both have moved on. A new game that saves must be added to `GAMES` in `sync.js` and end with the same line.
- The database rules are in `firestore.rules`. Pushing to main does not publish them: `firebase deploy --only firestore:rules`,
  or paste them in the console under Firestore, Rules.
- TONE (green, amber or white) is one setting for the whole site, stored in the browser as `nmg.tone`.
  The landing page and every game have a TONE key and read the same value.
  On the landing page it colours the title, game names, buttons and still pictures. Pictures turn to full colour while they move.
- A custom domain is added in the Firebase console under Hosting.
