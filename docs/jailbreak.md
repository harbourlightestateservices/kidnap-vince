# Central lockup

One person can get the whole crew out. Find **JAIL** on the road map, walk up to the front door or stop any ride alongside it. Choose **Break into jail**. Anyone who wants to help can **Join jailbreak** at the same door. The others can keep driving or finish another activity.

You have **55 seconds and one attempt per outing**. The number on the pin counts eligible captives. A cross means the crew has used this outing’s attempt.

## Find the key

Hold **Q + W** to face the next turn and walk. On a phone, hold **Aim** and push the stick. Follow the gold line, then press **E** or tap the action when you reach a station. Desktop hints follow your bindings.

- **Intercom** — Follow the orange sign to the left. Page the guards and head up the west aisle. You have seven seconds to take the key. A teammate at the intercom can page when you’re close. If a stand-in is there, signal them from the rack.
- **Doughnut cap** — Crouch at entry with **C** or the **Crouch** button. Follow the pink sign to the pastry counter and put on the cap. You can now take the key without a page. Walk or stay low on the way through the middle. Running gives the disguise away.
- **Double act** — A second visitor can ring the counter bell to draw both guards to the pastry trays. If the courier takes the key during someone else’s diversion, you get three extra seconds of cover and save 2 Sus on a successful rescue.

The key moves between racks A, B and C. Patrols change too. Watch the floor beams and the exposure meter. A locker blocks sight. Contact with a guard or reaching 100% exposure locks the room immediately. An identified rescuer goes straight into custody without a struggle ring.

## Lead everyone out

The key carrier can hand the key to a nearby rescuer before unlocking cell C. Flip the optional light switch beside the racks to shorten the beams for eight seconds. Once the cell opens, the crew follows the carrier’s footsteps. Crouch to bring the line low. Wait for everyone to gather at the exit and press **Get everyone out**.

**Behind bars?** Watch the runner. The cell gets one **Rattle pipes** before the door opens. Use it near the key rack. The pipes, bell and intercom share a cooldown. After the door opens each captive can call **Duck together** once for 3.5 seconds of extra cover. Take turns.

**Driving?** Stop in the teal **PICKUP** bay east of the entrance. Stay at the wheel to keep the side shutter open. The carrier can use **Take pickup exit** when the whole line reaches P. Moving away closes the shutter and points the carrier back to the front exit. Everyone comes out on foot and chooses where to board.

A successful rescue normally adds 4 Sus. The pickup and doughnut bluff each save 2. Detection adds 12, and timeout or abort adds 2. The results show the actual change.

## Interruptions

A street emergency pauses the rescue clock and active diversions. If the carrier disconnects, another visitor can follow the marker to the dropped key and take over, even after the cell opens. An empty rescue closes. The next safe street checkpoint records the spent attempt without saving the private floor.

## Local checks

From the project root with Node 24, run the focused simulation tests and start the loopback game.

```powershell
node.exe node_modules/vitest/vitest.mjs run tests/jail.test.ts tests/jail-city.test.ts tests/jail-rescue.test.ts tests/jail-shift.test.ts --maxWorkers=1
$env:GAME_TEST='1'
$env:GAME_SPEED='1'
$env:PORT='4781'
node.exe --import tsx server/index.ts --dev
```

In another terminal, run the six-client socket check and the Chrome checks. The socket test uses a private local room with both compact and full updates. The browser tests use a local game, scripted teammates and emulated touch screens. Screenshots go under `.tmp/jail-city` and `.tmp/jail-support`.

```powershell
$env:BASE='http://127.0.0.1:4781/'
node.exe --import tsx tests/jail-online.mjs
node.exe tests/jail-city-browser.mjs
node.exe tests/jail-support-browser.mjs
```
