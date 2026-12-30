# Laddoo

A small 3D dog who lives on your desktop and does things when you ask. This
folder is a separate app. It does not use or change REA's own code.

## Run it on your Mac

You need [Node.js](https://nodejs.org) 22 or newer. In Terminal, from this folder:

```bash
npm install
npm start
```

Click the dog and type, or press Option and Space to talk. The first time you
talk to him he downloads his hearing, about 40 MB, once.

To make an app you can put in Applications, run `npm run pack:mac` on a Mac. The
file appears in `release/`. To give it to other people you also need an Apple
Developer account to sign and notarize it.

## Change the name, price or links

Edit `src/core/brand.js`. `priceIsSample` shows the "sample price" tag. Add a
`checkoutUrl` to turn on the buy button. The seven dogs are in `src/core/dogs.js`.
A dog with `photo: true` is drawn from the pictures in `src/assets/photo/<id>/`.
The website headline and page text are in `src/site/index.html`.

## The website

`npm run build:site` writes one file, `dist/site/index.html`, that you can host
anywhere.

## Where things are

| Folder     | What it holds                                                                       |
| ---------- | ----------------------------------------------------------------------------------- |
| `src/core` | Understanding sentences, skills, timers, weather. Shared by the app and the website |
| `src/ui`   | The 3D dog, hearing, and motion                                                     |
| `src/app`  | The desktop app, and the MCP server that lets an AI teach skills                    |
| `src/site` | The website                                                                         |

## Checks

`npm test` covers the shared code and the MCP server. `npm run test:app` and
`npm run test:site` drive the real app and website and need Playwright.
Set `VOICE_WAV` to a recording to include speech in the app check.

## The barks

Each dog has his own real bark, in `src/assets/barks`. One bark is an answer, a softer higher one is a question, and three are a reminder. Switch them off in the kennel under Settings. The recordings are public domain (CC0) and come from Freesound through the FSD50K collection: 420448, 413544, 100032, 372526, 264332, 381799 and 372523.

## Limits today

- Not yet run on a real Mac. The app was checked in Electron on Linux.
- Hearing is English only.
- He keeps quiet while he takes meeting notes, so barks don't land in the call.
- Meeting notes hear your microphone, not the other side of a call through headphones.
- Dark mode works on the Mac only.
