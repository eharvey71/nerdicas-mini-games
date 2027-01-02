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
  hollowdeep/index.html  Hollowdeep, a first-person dungeon crawl
  regolith/index.html    Regolith, a vector moon lander
  marchlands/index.html  Gamblelands, a turn-based territory war (was Marchlands; the address and setting names stay marchlands)
  skerry/index.html      Lumenor, a tiny top-down island quest (was Skerry; the address and save names stay skerry)
  farlane/index.html     Tradevector, a space trading run with wireframe combat and docking (was Farlane; the address and save names stay farlane)
  longshot/index.html    Longshot, an artillery duel for one or two players
  underdeck/index.html   Underdeck, a first-person maze shooter (work in progress)
  cryptward/index.html   Champion Quest, a dungeon board game (was Cryptward; the address and save names stay cryptward)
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
- Castaway has two looks: pixel art (`public/castaway/pixel.js`, the default) and GREEN PHOSPHOR, the original glowing line drawing (in its `index.html`, which also holds both names, in `LOOKS`).
  The player's choice is stored as `castaway.look`, apart from the save. `pixel.js` paints a place from the game's state and knows nothing else
  about the rules, so a new state has to be drawn in both. In the pixel look TONE colours the title, buttons and plain text, and the picture keeps its own colours.
  The game changes at once and the picture catches up: `Stage` in `pixel.js` walks the figure along the ways listed in `ROAM` and fades in the rest.
  A new action in a place can have its own spot there. With reduced motion, and in GREEN PHOSPHOR, the picture changes at once.
- Hollowdeep has the same two looks, kept as `hollowdeep.look` (`LOOKS` in its `index.html`, switch on the title screen, under HELP, or with L there).
  Its `pixel.js` draws the walls by casting a ray for each column from the same eye point as the line drawing, so both looks agree square for square.
  Creatures are modelled from rounded parts on the line drawing's own 20 by 20 grid (`MONSTERS`); things in the dungeon are in `THINGS`, spells in `SPELL`.
  The game hands over its state (`view()` in `index.html`) and says what a monster just did (`did()`); `Stage` glides, turns and fades to it. A new monster,
  feature or spell has to be drawn in both looks.
- Hollowdeep's levels are made again from `g.seed` each time, so a change to how they are made needs a new `g.plan`. Plan 2 (`hang()`) hangs doors only where they close something off. Plan 3 adds rooms, furniture, guards and secret doors (`plot()`, `furnish()`); what has been emptied, beaten or found is a bit in `g.got[depth]`. A delve keeps the plan it began with, or none
- The home page's Castaway and Hollowdeep cards show the game itself while they move: `CLIP` in each `pixel.js` holds states recorded from a real game, painted by the same code
  (`REAL` in `public/index.html`). To do the same for another game, give it a file like that and add it to `REAL`.
  When `pixel.js` changes, raise its `v=` number in both `index.html` files.
- A custom domain is added in the Firebase console under Hosting.
