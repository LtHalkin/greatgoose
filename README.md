# Cian & Sarah: The Great Goose Rescue

An online co-op platformer for exactly two people. Cian (oar) and Sarah (star slingshot) set out to rescue Gooise the Goose and Pengiu the Penguin, helped by a very friendly frog called Fredo, who is definitely not up to anything.

Five levels, two boss fights, eight cutscenes, fifteen hidden golden feathers. Works on computers and phones, on different networks.

Everything is original: characters, scenery and animation are drawn in code on a canvas, and music and sound effects are synthesised in the browser.

## Admin mode

For trying things out or playing alone. Log in as usual, press **Admin mode** on the main menu and type the admin password (the `ADMIN_PASSCODE` secret). It stays on until you turn it off or log out.

| Power | Keyboard | What it does |
| --- | --- | --- |
| Play alone | | **Start game** works without a second player. A friend can still join with the room code, even in the middle of a level |
| Fly | F | Hold jump to rise and S to sink. You pass through walls, so puzzles made for two cannot block you |
| Infinite health | G | On from the start. Protects the admin's hero only |
| Skip level | N | Goes to the next level, and from the last one to the ending |

Any level can be chosen in the waiting room or the pause menu. While you are alone, your hits also get through armour and boss defences that normally need both heroes. With two people playing, those rules stay as they are.

## How it works

One Cloudflare Worker serves the whole site.

| Part | Job |
| --- | --- |
| Worker | Password screen, signed session cookie, and the gate in front of **every** game file and API |
| Static assets | The built frontend, only reachable through the Worker |
| Durable Object `GameRoom` | One per room. Runs the game 60 times a second and is the only authority on what happens |
| WebSockets | Players send button presses. The server sends back what changed, about 30 times a second |

The same simulation code (`shared/`) runs in the browser, so your own hero reacts instantly while the server stays in charge.

Why not Cloudflare Pages? Pages would serve the JavaScript files publicly, around the password screen, and a Pages project cannot define a Durable Object. Workers static assets do the same hosting job without either problem.

```
client/              Frontend
  index.html
  public/login/        Files the password screen needs (the only public files)
  src/main.ts          Screens, menus, HUD
  src/game.ts          Prediction and smoothing
  src/net.ts           WebSocket with automatic reconnect
  src/art/             Characters, enemies, bosses
  src/render/          Backgrounds, tiles, lighting, weather, particles, cutscene stage
  src/pace.ts          Lowers sharpness and effects when a device is too slow
  src/audio.ts         Music and sound effects
  src/input.ts         Keyboard and touch buttons
shared/              Used by both sides
  world.ts boss.ts physics.ts   The simulation
  levels/              The five levels
  story.ts             Cutscenes and dialogue
  protocol.ts          Messages and delta snapshots
worker/              Backend
  index.ts             Routes and access control
  auth.ts              Passcode check and session cookies
  login-page.ts        Password screen
  room.ts              GameRoom Durable Object
test/                Unit, integration, campaign and browser tests
docs/                Deployment and configuration
wrangler.jsonc       Cloudflare configuration
```

## Run it on your computer

You need Node.js 22.18 or newer.

```bash
npm install
```

```bash
cp .dev.vars.example .dev.vars
```

Open `.dev.vars`, choose a passcode and a session secret, then:

```bash
npm run dev
```

Open <http://localhost:8787>. To play both heroes yourself, use two browser windows: each tab is a separate player.

## Controls

| | Keyboard | Phone |
| --- | --- | --- |
| Run | A / D or arrows | Arrows, bottom left |
| Jump (hold for higher) | Space, W or up | Jump |
| Attack | J or X | Attack |
| Special | K, C or Shift | Special |
| Drop through thin platforms | S + jump | Small down arrow + jump |
| Wave | E | Heart |
| Pause | Esc or P | Pause button |

**Cian** swings an oar (strong, close, bats slime balls back) and charges through cracked walls and armour. **Sarah** shoots stars (long range, wakes crystals) and draws star bridges that hold both players. Neither can finish the game alone.

## Tests

| Command | What it checks | Time |
| --- | --- | --- |
| `npm test` | Login security, movement, collision, abilities, protocol. Also solves all five levels and reaches all fifteen feathers with a search bot | 40 s |
| `npm run test:integration` | The real Worker and Durable Object: access control, rooms, duplicate heroes, sync, cheating, disconnects, reconnects | 15 s |
| `npm run test:campaign` | Two network players play the entire game through the real server, from intro to victory | 9 min |
| `npm run test:e2e` | Two real browsers, one desktop and one touch phone. Needs Playwright | 20 s |
| `npm run check` | Type check, build, unit and integration tests | 1 min |

Run `npm run build` before the integration, campaign and browser tests.

To test a deployed site, set its address and passcode in your shell and run the integration tests:

```bash
BASE_URL=https://your-site.example TEST_PASSCODE=your-passcode npm run test:integration
```

## Deploy

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/CONFIGURATION.md](docs/CONFIGURATION.md).
