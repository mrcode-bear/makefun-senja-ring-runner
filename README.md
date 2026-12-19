# makefun-senja-ring-runner

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/mrcode-bear/makefun-senja-ring-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/mrcode-bear/makefun-senja-ring-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Senja Airworks — Ring Runner: a dusk flight game over a river valley. Thread
the glowing rings on three sorties, mind your fuel and hull, then land back on
runway 36 before dark. Chase and cockpit cameras, lit instruments (airspeed,
altitude, heading tape, attitude, throttle, fuel, hull), a stall that drops
the nose, rough-field arrivals, and a generated engine-and-wind soundtrack.
Pure canvas and WebAudio, no libraries, no network.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Controls: W/S throttle, A/D or arrow keys bank, up/down pitch, Q/E rudder,
B brake, C camera, P pause, R restart, M menu, or hold and drag the mouse to
steer. Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the dossier.

---

<sub>Entered on [make.fun](https://make.fun/?ref=72g0pjvz&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
