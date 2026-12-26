# Housefight

A first-person household brawl in the browser. Grab a frying pan, a cushion or a wine bottle, throw it at your rival, and be the last one with health left.

**Play it: https://housefight.ashish-5e9.workers.dev**

![First-person view of a living room, holding a frying pan, with the rival ready to fight](screenshot.jpg)

The rules (throwing, bouncing, damage, blocking, the rival's AI) are written in [Blood](https://blood-lang.org/) and compiled to a 39 KB WebAssembly module. JavaScript and three.js only draw, play sound and read the controls.

## Controls

| Input | Action |
| --- | --- |
| W A S D, Space | Move, jump onto furniture |
| Click | Grab, or punch if nothing is near |
| Hold, then release | Wind up, then throw |
| Right-click or Shift | Block |
| E | Grab, or catch a throw in mid-air |
| P, M | Pause, sound on or off |

On a phone, the left thumb walks, the right thumb looks, and buttons do the rest.

## Run it

Needs Node.js and a Unix shell. The compiled rules are included, so Blood is only needed to change them.

```
npm install
npm run build
npx serve public
```

`npx wrangler@4 deploy` puts `public/` on your own Cloudflare account.

## What is where

- `game/`: the rules and the rival, in Blood, with tests. `sh build.sh` tests and recompiles them (Blood 0.0.22, Clang and `wasm-ld`), then writes the first, cartoon version of the game to `index.html`.
- `web/`: input, sound, the main loop and the cartoon look.
- `real/`: the realistic look, which is the live one. It reuses the main loop, sound and page from `web/`.
- `real/voices/`: every shouted line and sound effect, and the script that records them with ElevenLabs into `real/assets/sound/`. The game works without them.
- `real/blender/` and `real/pack.mjs`: scripts that made the models, textures and baked light in `real/assets/`. They need Blender 5.3 as a Python module and the source files listed in the credits under `/tmp/assets`. You don't need them to build the game.

To add an item: a row in `kind` and `home` in `game/items.blood`, a name and radius in `web/2-things.js`, a model function in `real/blender/things.py`, and its height in `real/web/2-things.js`.

## Credits

People and motion capture are from Microsoft Rocketbox (MIT). Voices and sound effects were made with ElevenLabs. The sofa and plant are by Darmstadt Graphics Group (CC BY 4.0). See [real/CREDITS.txt](real/CREDITS.txt) for everything and [three-LICENSE.txt](three-LICENSE.txt) for three.js.

## Licence

The code is under the [MIT licence](LICENSE). Models, textures, motion capture and sounds keep the licences listed in [real/CREDITS.txt](real/CREDITS.txt).

## Author

Made by Ashish Dogra: [LinkedIn](https://www.linkedin.com/in/ashish-dogra-22510911a/), [X](https://x.com/ashishdogradir).
