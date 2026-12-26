# Battle Craft

**A pixel-art real-time strategy game that runs in your browser. Every unit, worker and building is a machine.**

![The front page: a Titan in its hangar and a bald eagle flying in](docs/art/front-page.png)

Dig ore, pump oil, build a base, raise a robot army and flatten the other side. Play alone against the computer, or with up to three friends.

All the art, sound and music is made by the game's own code: there is not a single image or sound file in it.

## In battle

![Two robot armies meet](docs/art/battle.png)

| | |
|---|---|
| ![A base with a Mainframe and a Bot Assembler](docs/art/base.png) | ![Robots firing from inside a bunker](docs/art/bunker.png) |
| Build and upgrade your base | Hold the line from a Bot Bunker |

![A Doomsday missile lands](docs/art/doomsday.png)

*A Cipher marks the spot, and the Doomsday Silo does the rest.*

## The robots

![All 19 robots](docs/art/robots.png)

| Built at | Robots |
|---|---|
| Mainframe | Worker Bot |
| Bot Assembler | Rifle Bot, Shield Bot, Scout Spider, Repair Bot, Rocket Bot, Hacker, Cipher |
| Mech Foundry | Raider Buggy, Battle Tank, Artillery Walker, Flak Walker, Burrower, Titan |
| Drone Port | Scout Drone, Gunship, Lifter, Bomber, Hive Ship |

## The buildings

Shown fully upgraded.

![All 15 buildings](docs/art/buildings.png)

## What's in it

- **Four computer levels:** Easy, Medium, Hard and Expert
- **Teams of friends:** shared sight, pings, and two minutes to come back if you lose your connection
- **Four maps**, hidden until you explore them
- **A tech tree** with building upgrades and research
- **Robots that move, aim and shoot separately**, each with its own voice
- **Metal music** that follows the fighting
- **Light, weather, shattering robots and damage numbers**, which you can turn off under Options

## Play it

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/mapembert/battle-craft.git
cd battle-craft
npm install
npm start
```

Then open <http://localhost:3300>. To play with friends, one of you hosts a game and gives the others its 4-digit code.

**In a GitHub Codespace:** choose Code, Codespaces, Create codespace on main. The game starts by itself; if its page doesn't open, use the globe button beside "Battle Craft" in the Ports tab.

## Controls

| | |
|---|---|
| Left click or drag | Select |
| Double click | Select all of that kind |
| Right click | Move, attack, gather, or follow a friend |
| Right drag | Patrol |
| F, then click | Advance and fight |
| X / H | Stop / hold position |
| V | Upgrade a building |
| B / I | Your base / an idle worker |
| Ctrl + 1-9 | Make a group |
| W A S D | Move the map |
| Wheel | Zoom |
| Alt + click | Show your team a place |
| Space | Go to the last alert |

The keys for building and training are on the buttons in the game.

## For developers

Node and `ws` on the server, plain JavaScript and Canvas in the browser, no build step.

```
npm run lint     # quick check for mistakes
npm run check    # the tests related to what changed
```

The numbers for robots, buildings and maps are JSON files in `content/`. The server also has test pages at `/test`.
