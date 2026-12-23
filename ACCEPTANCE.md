# Open city checks

The browser and simulation checks below cover the expanded game. The original matrix farther down records the earlier five-event build. See [README.md](README.md) for controls, scripts and the hosted room limit.

| Area | Automated coverage | Limits |
|---|---|---|
| Full nights | Quick, medium and long routes, driving, all eleven events, homes, multiple vehicles and shared street state | Pilot runs and staged game states cannot measure how long a group of friends will take |
| Split parties | Two private browser clients with separate inputs, independent visits, a shared court and board, different gym stations and reconnects | Tests with six active seats also use simulated teammates |
| Practice | All 35 choices with six different characters, completion, replay and retaining an existing save | No prizes or progress carry into a full night |
| Action sports | Desktop and touch controls for flicks, jumps, balance, rails, alternate viewpoints and pause handling | Phone sizes use Chrome emulation |
| Court, gym, lounge and restrooms | Wins and losses, 1v1 to 6v6, four exercises and the circuit, four board games, stall access, flushing and cooldowns | Staged positions speed up input checks |
| Rendering | First-person minigames, third-person golf, camera switches, gallery captures and offline page startup | No physical iOS or Android device testing or on-device memory measurements |

## A night with the crew

These checks use automated players on one Windows PC. Browser dimensions and touch input are emulated. They cannot establish performance on a physical phone or the experience of six friends on different networks.

| Check | Result | How to repeat |
|---|---|---|
| Street and shop interactions | Approached Harbour Pharmacy and Bottle Stop by car and on foot. Walked inside, bought supplies, searched for a Sober pill and used it from the hand slot. Checked keyboard and touch at 1180×675, 568×320, 390×844 and 320×568. | `tests/store-browser.mjs` and `tests/store-entrance.test.ts` |
| City economy | 81 completed simulated nights and 540 competitions with one to six human-controlled seats. Compared ordinary play, food and beer stops. No vehicle reset was needed in the final sweep. | `tests/economy-night.ts` |
| Loading and recovery | Two clients drove while one withheld receipts for more than four seconds. With receipts enabled the paused player held at most three unprocessed snapshots and caught up on the first new one. | `tests/backlog.mjs` |
| Graphics endurance | 126 scene visits at phone size with rotation and two forced WebGL context losses. At the same stop in laps two and nine the test found 141 live geometries, 55 textures and 82 listeners. The measured JavaScript heap went from about 28 to 30 MB. | `tests/browser-marathon.mjs` |
| Saving | Simulated interruption of the primary save, restored a real previous copy and checked the event count, inventory and cash. Also checked that a new pill in hand and taking the pill each trigger an immediate save when the night is safe to save. | `tests/checkpoint-browser.mjs` and `tests/save-safety.test.ts` |
| Different browsers | Chromium, Firefox and WebKit at mobile dimensions. Rotated and checked camera changes, poker, skating and miniature golf. Also tested Chromium with browser storage disabled. | `tests/cross-engine.mjs` |
| Controls and presentation | Practised all eleven competitions. Checked original and new event controls, the winners' podium, player pick order, medal standings, the photo assignment and saving pictures to a file. | `tests/contest-browser.mjs`, `tests/podium-browser.mjs`, `tests/album-browser.mjs` and `tests/recap-browser.mjs` |
| Mid-event raids | Interrupted all eleven competitions at 390×844 and 1180×675. All 22 returned to the event with the appropriate camera and time remaining. The fishing crew boarded jet skis, escaped the patrol and resumed on deck. | `tests/interrupt-browser.mjs` |
| Chase camera | Staged the same road pursuit with six rendering clients on one machine and measured the interval between frames. The longest pause at the SWAT transition fell from roughly 30 seconds to 558 ms in this run. | `tests/chase-server.ts` and `tests/crew-night-browser.mjs` in pursuit mode |
| Full night on loopback | Six independent network clients finished eleven events with seven raids, 1,718 skipped movement inputs and 133 host checkpoints. All agreed on the rankings. Five characters got home. | `tests/shared-night.mjs` with `NIGHT=11` |
| Offline play | Loaded the single-file game from disk and the installed site in Chromium, then played with network access disabled. | `tests/offline-browser.mjs` |

## Waterfront and side activities

The browser scripts use staged arrivals on a local development server unless a row says otherwise. Use a loopback server with `GAME_TEST=1` and `GAME_SPEED=1` for the two-client checks. Set `BASE` to its URL. For the public page, use only the release-compatible scripts with a private room or solo game.

| Check | Observed result | Reproduce |
|---|---|---|
| Street dialogue | Talk worked on foot and as a second action alongside the pharmacy entrance. In fresh solo sessions on the live site, Vince took $6 from Skip. In a separate run, Max caught Vince and called SWAT. The search started on foot. In live private rooms, the invited player could talk and pick a pocket while the driver retained a separate view. | `tests/pedestrian-browser.mjs` on loopback. Run `tests/street-live.mjs` on the site, then repeat with `STREET_PRIVATE=1`. Pedestrians and results vary. |
| The Last Cast | Checked the pier, departure, wheelhouse, first-person fishing view, cast and line at desktop and phone sizes. The crew could leave the boat for a raid and return. | `tests/charter-boat.test.ts`, `tests/charter-browser.mjs` and `tests/interrupt-browser.mjs` |
| Two people in a venue | One desktop browser and one touch browser shared private games covering all 12 sports and 10 breaks. Checked separate steering, two-finger charging, player-specific moves and correct or incorrect answers in the same round. | `tests/sports-online.mjs` |
| Break payouts | All ten breaks earned their first flawless payout at 390×844, 320×568, 568×320 and 1180×675. The test advances the early orders on the game clock, then uses the actual keyboard or touch controls at the end. Verified cash, boost time, Group Sus and result width. | `tests/refresh-browser.mjs` and `tests/refreshment.test.ts` |
| Outdoor sports | Tested steering, launch, turn timing, landings and both views. Across eleven seeds and seven courses, timed inputs earned gold on all 77 routes. With the same steering, repeated taps earned no gold. These are scripted inputs and cannot predict human difficulty. | `tests/swell.test.ts`, `tests/alpine.test.ts`, `tests/alpine-browser.mjs`, `tests/skate-browser.mjs` and `tests/sport-camera-browser.mjs` |
| Touch and rotation | On the live build, Chromium, WebKit and Firefox entered poker, skating, golf, surfing, wakeboarding, the pub and the card shop with touch enabled. Checked WebGL, visible controls, changing clocks, camera switches, rotation and page width. | `tests/cross-engine.mjs` with `WATER=1` |
| Long private night | Six independent automated clients on a hosted build completed all 11 events through nine raids with 1,779 deliberately omitted inputs, no stalls or resets and matching standings. Three characters returned home. A separate test rejoined all six after a disconnect. | `tests/shared-night.mjs` with `NIGHT=11` and `tests/six-crew.mjs` |
| Phone gallery | Checked 500 images and their 500 previews. Verified the 400 earlier entries stayed intact. Tested search, deep links, swipes, orientation grouping, landscape tips, downloads and back navigation at five sizes. | `tests/gallery-browser.mjs` |

## Earlier first-person acceptance matrix

This section records the earlier playable simulator. The previous build used staged cameras and timed button prompts. Its older regression tests exercise some shared rules, but they do not establish that a physical activity works.

Evidence comes from the current Vitest suite, asset decoding, an instrumented SDK pilot using ordinary client inputs, two separate WebSocket clients plus a spectator, and Playwright with desktop and touch-emulated Chrome. No physical phone was available. No row is marked **verified on real devices**.

| Scope | Status | Evidence or boundary |
|---|---|---|
| Browser build, server and local launch | verified in automated test | TypeScript, Vite, running local server and Chrome |
| Reference inspection | implemented but not verified | Sampled nine moments of Water Street.mp4 and inspected the private scene in background Blender. No visual approval or exact likeness claim |
| Six named cast members, skins, head and hands | verified in automated test | Six GLBs, 23 joints each, 499,359 triangles total |
| Cargo van exterior, cab and separate doors and wheels | verified in automated test | Eight exported meshes. Browser frames outside, at door and inside |
| Natural hand placement, all outfit fits, contact and shadows | implemented but not verified | Procedural poses. Occasional clipping or floating accessories, especially in seats |
| Private room, 1–6 seats, unique claims, fill, spectators, solo | verified in automated test | In-process seat tests and live Colyseus rooms. Two concurrent drivers on different karts |
| Nickname, host, join and browser refresh | verified in automated test | Desktop host, touch-emulated guest, independent sessions |
| Shared movement, door states, seat occupancy, van position | verified in automated test | Independent socket observations and Chrome boarding |
| Host transfer, same seat and gear on reconnect, NPC driver and takeover | verified in automated test | Room and simulation tests. Mid-drive drop brakes the van |
| Public and invite-only online games | verified in automated test | Two isolated Chrome contexts on the live HTTPS address. WSS, private link join, separate seats, public discovery, choosing mopeds, reaching the chase and refreshing during play. SDK checks solo exclusion, host transfer and room removal. Six clients and one spectator on the live link saw the same six-moped start. |
| Six simultaneous physical devices, real iOS and Android, mobile frame rates | unverified | Desktop and emulated touch only. Follow online or LAN steps in README. |
| Touch-only walk, look, context, throttle and brake, orientation | verified in automated test | Independent two-finger inputs checked against spectator state, tiny stick movement, walking while looking, Grab, Aim, crouch and stand, rotation release, independent steering, gas-to-brake slide and cancellation. Layout fixtures cover 12 viewports × 11 scenes × two sizes. Physical devices still unverified. |
| Full mobile-only lap, high latency, browser background suspension, accessibility review | implemented but not verified | Shared input model, sensitivity, captions, reduced graphics and reduced motion. More device testing needed |
| Shared server clock, bounds, input sequences, role and proximity checks | verified in automated test | Tests reject duplicate input, closed-door seating, premature boarding and reverse lap |
| Timed polls, vote reveals, equipment, ties and missed ballots, Vince setup | verified in automated test | Ballot rules and live three-vote route. Setup and Quick Start can select presets |
| Five fully different morning maps, all seasons with weather simulation | not implemented | A common street has different signs, set dressing, seasonal foliage |
| Opening drive | verified in automated test | All ten rides, position marker, manual exit and touch steering. Speed warnings and SWAT interruption checked in simulation |
| Outfit and kit | verified in automated test | One use per player. Meter bounds, group costs and seated visibility checked |
| Opening chase, grip, escapes and rewards | verified in automated test | Real input checks for a grab, struggle, release, extra visibility and rush charges. Desktop and touch-emulated Chrome captures |
| All ten selectable rides | verified in automated test | Different bodies, seat transforms and steering. Small rides use separate synchronized vehicles. Six real players have not tested the convoy together |
| Continuous road, parking, exiting and entering | verified in automated test | Bends, work zones, vehicle contact, parking, reset and later routes exercised in simulation |
| Traffic and suspension | not implemented | The game uses arcade handling and collision response. There is no independent moving traffic simulation |
| Indoor kart race | verified in automated test | Three laps, 30 forward gates, bounce, boost pads and synchronized results |
| Laser tag | verified in automated test | Countdown, spaced starts, line of sight, one point per hit and temporary shields |
| Axe sport | verified in automated test | Nine attempts, moving targets, height and final bonus |
| Fishing | verified in automated test | Boarding, sail out, cast range, fish weight, tension, SWAT interruption and sail back |
| Bull | verified in automated test | Grip, lean, escalating force and remount |
| Four food stops | verified in automated test | Separate five-step actions, Sus adjustments, boost and Brain Freeze |
| Timed struggles | verified in automated test | Grab helpers, repeated attempts, duplicate inputs, intoxication, SWAT escape, interrupted check and simultaneous phone report |
| Roadside collisions | verified in automated test | Object penalty, ten-second CPR deadline, visibility reduction, witnesses, dumpsters, driver exit, held assists, broken phone and repeat collisions |
| Intoxication | verified in automated test | Water, pills, blackout, phone fumbles, timed challenges, mushroom outcomes and private hallucination state |
| Jail and NPC takeover | verified in automated test | Guard sight, randomized key racks, escort, lockdown, seat restoration, competing claims and reconnect |
| SWAT searches | verified in automated test | Searchers, line of sight, exposure, cover, repeat dispatch, detection and arrest. Transport motion checked in automated tests. Helicopter approach also seen in Chrome |
| Personal calls, reports, phone drops and bystander alerts | verified in automated test | Two independent network clients agreed on call timing, rejection at a distance, the phone drop, reaction, Sus and arrival. Intent stays on the server |
| Camera detection and random street populations | verified in automated test | Seeded per room and location. Reports from a camera are independent of phone calls. Repeats are possible |
| Mid-event interruptions | verified in automated test | Pause and restore activity clocks, positions, seat assignments and race progress. Search can begin in any playable stage. Lobbies, voting, results, drafts and ending scenes are excluded |
| Stalled driver, parking limits, kart steering, timeouts, bot failures and bedroom noise | verified in automated test | Regression suite includes a full simulated day after a driver handover, collisions and a steered lap |
| Water, hand warmers and rotisserie chicken | implemented but not verified | One contextual use per player for Brain Freeze, slower detection or recovery. Full combinations need balance tests |
| Groom's Call, special rematch, bespoke gag for every prop | not implemented | No simulator bonus round or custom physical effect for every prop |
| Five drafts and cumulative gear | verified in automated test | Item previews, visible queue, server order, no repeats, five-second human timeout and first-place picks. Same assignments after reconnect |
| Individual bedrooms, random tasks, wake meters, instant loss, group win and wedding | verified in automated test | Random layout, three interaction types, hazards, visibility, both sleepers, personal arrest and full route to recap. Rules cover Vince alone, group win and losses |
| SWAT arrest and spectator transition | verified in automated test | Captured a street arrest in Chrome and phone emulation, including raised hands, cuffing, escort and spectator view. This replaces the old photo booth concept |
| Bedroom arrest staging on physical phones | implemented but not verified | Individual noise and pass results. No physical phone test |
| Rematch, lobby settings, music, effects and voice levels | implemented but not verified | Existing controls retained. Original synthetic cues. No real voice cloning |
| Content loading, missing asset handling and light mode | implemented but not verified | Cast loads up front, GLB van on arrival, circuit and later builders imported as needed. No measured mobile memory budget |
| Development scenarios and wardrobe | implemented but not verified | Development-only lab and wardrobe. Production runs always start from the room lobby |
| Length and balance | implemented but not verified | Simulated driving alone takes roughly 3–6 minutes depending on the vehicle. Human session length, difficulty and fine movement need playtesting |

Run the commands in [README.md](README.md) for repeatable checks. `tests/street.test.ts` exercises the simulator, `tests/logic.test.ts` includes older cue-mode regression fixtures, `tests/review-rules.test.ts` covers priority fixes, `tests/witnesses.test.ts` and `tests/witness-room.ts` cover street incidents, `tests/road-room.ts` compares two network clients, `tests/road-browser.mjs` covers the browser and touch checks and `tests/day.ts` records the itinerary with a spectator. The test-only pilot sends the same controls players use. Its screenshots include the spectator label.
