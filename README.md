# Puke Spewcum

Puke Spewcum is a small side-scrolling browser game for phones and computers. You play a very large man with a very upset stomach. He runs down a street full of fitness models and bodybuilders. He eats junk food, vomits on enemies and bounces on his belly. The game works on an Android phone in upright or sideways mode.

Play now: https://puke-spewcum-utb07t-preview.freebuff.site/

## How to play

| Action | Touch button | Keyboard |
| --- | --- | --- |
| Move left or right | Left and right arrows | Left and right arrow keys, or A and D |
| Jump | JUMP | Space, W or Up |
| Vomit | VOMIT | J, K, X or E |
| Belly jump | BELLY | S or Down |

- **Eat** food to fill the stomach bar. Full food gives more points.
- **Tap VOMIT** to spew green puke at joggers and bodybuilders. **Hold VOMIT** for a long stream. It drains the stomach fast.
- **In the air, VOMIT** does a belly bounce. Use it to reach high platforms and better food.
- With the stomach under 5%, ground VOMIT becomes a belly bounce that knocks enemies back. The button turns yellow.
- **BELLY** on the ground does a belly flop, then a bounce about twice as high as a normal jump. Use it for the top shelves.
- Watch out for **pits**, **spikes** and **sludge**. A pit costs health and puts you back on the last safe ground. Spikes hurt and knock you back. Sludge slows you down and hurts over time.
- Pick up the four upgrades if you find them. Reach the finish line to clear the level.
- Pause with the pause button or the P key. Turn the sound off with the music note button.

## Run it on your computer

The game is a plain static site. It has no build step and no dependencies. Serve this folder with any static web server:

    python3 -m http.server 3000

Then open http://localhost:3000/ in a browser.

## Files

- `index.html` - the page, the touch buttons, the HUD and a load-failure fallback.
- `css/style.css` - styles for upright and sideways phone layouts.
- `js/main.js` - start, title, pause and end screens.
- `js/game.js` - game loop, physics, level, enemies, hazards and drawing.
- `js/audio.js` - all sounds and music, made with the Web Audio API.
- `js/input.js` - touch buttons and keyboard input.
- `dist/` - a copy of `index.html`, `css/` and `js/` for the static host. `manifest.json` serves the site from this folder.
- `manifest.json` and `sites/worker.js` - deploy config for the static hosting worker.
