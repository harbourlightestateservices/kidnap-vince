# Kidnap Vince Simulator

A first-person bachelor-party game for one to six friends. Vince knows about the surprise. The rest of the day depends on who can drive, who can stay on the bull and who tries to sneak past the bassinet wearing a squeaky belt.

## [Play online](https://kidnap-vince.vercel.app/)

Start with the [night guide](docs/night-guide.md) for controls, the opening chase, money, team play, the return home and the wedding. See [A night with the crew](docs/crew-update.md) for a photo tour, or [A walk around Gull Harbour](docs/living-city.md) for the people and festivals around town.

| Player guides | What to practise |
| --- | --- |
| [Karts, laser tag and axes](docs/harbour-signal-timber.md) | Different tracks, choosing a marker and moving targets |
| [Fishing and bull riding](docs/pier-and-rodeo.md) | Choosing tackle, landing a catch, riding out a buck |
| [Poker and pottery](docs/kiln-and-casino.md) | Reading the table and shaping the clay |
| [Arcade brawl and bumper karts](docs/arcade-and-bumper.md) | Counters, braking turns and arena hazards |
| [Golf and skydiving](docs/golf-and-skydiving.md) | Spin, slopes, crosswinds and the final descent |
| [Skateboarding](docs/dry-dock.md) | Flicks, grinds, manuals and late tricks |
| [Sea, snow and air](docs/surf-and-summit.md) | Waves, rails, downhill runs, thermals and camera controls |
| [Sunset Court](docs/sunset-court.md) | Crossovers, passing, finishes and blocks |
| [Iron Gull Gym](docs/iron-gull.md) | Exercises, pro circuits and personal records |
| [The Crag](docs/the-crag.md) | Grip, safe clipping and recovery |
| [Board game lounge](docs/lounge.md) | Four boxes, move previews and local opponents |
| [Refreshment stops](docs/refreshments.md) | Ten counter challenges, team timing and flawless perks |
| [Jailbreak](docs/jailbreak.md) | Distractions, disguises, cell controls and getaway routes |
| [Crew style](docs/crew-style.md) | Personal looks, wardrobe unlocks and saved outfits |
| [Room recovery](docs/room-recovery.md) | Rejoining a night and recovering a room |

[Browse the game screenshots](https://kidnap-vince.vercel.app/screenshots/) on a phone or computer. Choose a collection or search for a game, tap a screenshot and swipe left or right. In landscape, tap **Details** for tips on a wide shot. Share a single screenshot, a whole collection, or a filtered search.

On a phone or computer, choose **Play solo** or **Host game**. Share **Invite** in a private game, or choose **Public game** to appear under **Join game**. Refresh the same tab to reconnect to an active room. A friend arriving late can watch, then open **Join the crew** to play an available NPC on a safe street. That character keeps their wallet, gear and progress. Disconnected players keep their seats while they reconnect.

**New here?** Take the interactive tutorial from the title screen. To test one activity choose **Play solo**, enter your nickname, then **Meet the crew** (or **New night** when a save exists). Choose a character, **Customize**, then **Try an activity**. You can play any of the 11 competitions, 12 sports and side games, 10 break challenges, helicopter flight or vault. Switch rounds from **Settings → Try another activity**. Practice has its own results and leaves your saved night alone.

Solo runs in your browser without a room timer. Open **Play offline** to save the game on the device, or [download the single-file solo game](https://kidnap-vince.vercel.app/solo-offline.html) for a desktop browser with WebGL 2. Your saves stay in that browser. A downloaded copy and the website can have separate saves.

Online games start with about 35–45 minutes on the room clock. While you play, the game requests extra time in 30-minute increments, up to four hours from server startup. Check the confirmed time in the lobby and settings. If all players disconnect during street play, the simulation pauses. The room closes after 15 minutes of inactivity or when its server ends.

The current host receives checkpoints on safe streets. To resume, use **Host game → Continue** in the same browser and share the new private code. A checkpoint can roll you back to the last safe street. The game tries the previous checkpoint if the last write was interrupted. Clearing browser storage or changing the signing key can make a save unavailable. A host handoff transfers the last safe checkpoint. Open **Settings → View source on GitHub** for the repository.

## Launch locally

Use Node.js 24 with npm. The browser models are included, so you can play without Blender or the private source files.

```sh
git clone https://github.com/harbourlightestateservices/kidnap-vince.git
cd kidnap-vince
npm ci
npm run build
npm start
```

Open [localhost:4384](http://localhost:4384/). On Windows you can also double-click **Play.cmd** after the first build. It reuses an existing local server. Restart it after changing server code once your players have left.

A single local Node process hosts the WebGL 2 client and Colyseus rooms on port 4384. Use `npm.cmd run dev` instead of `npm.cmd start` for Vite. Stop a foreground process with Ctrl+C. Production serves only `dist/current`. No account, paid service, deployment or external API is needed. The separate online launcher below makes the prepared game and its six character models available to anyone with the game address.

## Optional PC hosting

For a temporary alternative, double-click **Play Online.cmd** in the project folder to open the current HTTPS link or start a new hosting session on this PC. Keep it awake with internet access. Share the browser address for a public game or use **Invite** in a private room. **Stop Online.cmd** ends only the rooms running on this PC. It has no effect on Vercel. Local play on port 4384 runs independently.

- **Host game** defaults to **Private game**. The invite link contains the six-character room code. Anyone who knows it can join or watch. There is no account or additional password.
- Choose **Public game** to appear in **Join game** with your nickname, seat count and play status. Pick a nickname before clicking **Join**. New arrivals during a run can watch, then play in the next lobby.
- Choose a character and ready up. The host can enable Quick start and select the ride before starting. Refresh the same tab to reconnect.
- **Play solo** runs locally. It doesn't create a public or private room.

The host runs a separate production build from `dist/online` on 127.0.0.1 port 4385. Cloudflare Quick Tunnels uses a temporary address that changes when restarted. This is for play sessions without a hosting account. The link has no uptime guarantee. Game state lives in memory. Both public and private games use the same downloadable cast and static files. The original Blender project, source, test files, logs and personal media stay outside the served directory. No inbound port forwarding is needed.

To rebuild, end the online session and run `npm.cmd run build:online` before opening the launcher again. On a fresh Windows install put the official cloudflared Windows AMD64 executable at `.tmp/online/cloudflared.exe` after checking its published digest. The session writes its link to `.tmp/online/url.txt` and diagnostic messages to `.tmp/online/host.log`. Run `node tools/online.mjs --check` to start or verify the session without opening a browser.

## Updating the Vercel game

Vercel automatically builds pushes to [main](https://github.com/harbourlightestateservices/kidnap-vince/tree/main) and publishes successful builds at [kidnap-vince.vercel.app](https://kidnap-vince.vercel.app/). Run `npm test` and `npm run build:vercel -- --git` locally to check changes before pushing.

The Vercel project uses the repository root. `vercel.json` runs `npm run build:vercel -- --git`, publishes the client from `dist/vercel` and bundles `server/rooms.cjs` with the session function. Keep Vercel system environment variables and OIDC enabled. The client and server must ship together.

For a standalone deployment, `npm run build:vercel` produces a complete upload in `.tmp/vercel-release`. Keep private assets, test output and local environment files out of deployments.

The browser asks the same-origin `/api/session` function for the room address. Hosts start a Vercel Sandbox on demand. New games use the same server for each ten-minute window per deployment. It starts with a 45-minute lifetime. The session service extends an active room's server when a recently active player presents a valid room lease with under 12 minutes left. Extensions are limited to four total hours and depend on hosting capacity. Browsing public games and joining by code search running servers across deployments. Only listed rooms appear in the public directory. Room data lives in memory. The 15-minute idle timeout for inactive lobbies still applies. Hosting consumes the team's Vercel usage allowance.

Set `KVS_REST_KEY` to a stable, private server signing secret in the deployment environment to resume compatible hosted checkpoints across releases. Do not give it a Vite prefix or change it between builds. The offline page does not need this key.

Verify the live game in PowerShell with `$env:BASE='https://kidnap-vince.vercel.app'`, `$env:PRIVATE_ONLY='1'` and `npm.cmd run test:online`. It opens one private room, joins from a second browser context and reconnects during play. On loopback, leave `PRIVATE_ONLY` unset to also check public listings.

## Play a full day

Choose **Quick** for three events, **Medium** for six or **Long** for all eleven. Pick any order on the map, then get home. Changing the length also sets a suggested NPC skill, which you can adjust separately. Quick start lets the host choose a ride and skips the polls. With Quick start off, the crew votes on the ride, outfit and one supply kit. Each 60-second vote ends early when everyone locks in. The game shows the votes for 4.5 seconds, including skipped votes. Ties draw from the tied leaders. If nobody votes, the whole list is eligible. Vince chooses the scene, season and two shared rescue options. Each person can use one rescue during the day.

In **Customize**, rotate the character and try different hair, facial features, glasses, jackets, trouser styles, shoes and accessories. Save a named look under **Saved** to reuse it on the same device. The crew vote sets your shirt for this night.

The ride sets top speed and turning. Each player gets one use of an outfit ability and one use of the shared kit in **Pack**. Pickups use a separate pocket.

### Reading the meters

- **Group Sus** is shared. A sober crew gains one point every **3 seconds** up to 100. With neutral gear, one player’s first beer stretches the interval to 3.6 seconds. Two players with one each give the team 4.2 seconds per point. One player with two gives it 4.5. Once the group adds nine seconds, further bonuses taper off so the interval stays under 18 seconds. The timer pauses for results, prize picks and the end of the day.
- **Visibility** is personal. It runs from 0 to 12. The multiplier beside it shows how fast SWAT and jail guards spot you, from ×0.80 to ×1.76. Higher visibility also makes street disturbances easier to notice and raises bedroom noise. Hiding, stance and line of sight still matter.
- **Start Sus** on the ballot applies once. **Drink effect** changes how much extra time intoxication buys you. A +25% bonus makes the first beer add 0.75 seconds instead of 0.6. Outfit bonuses apply all day. Vehicle bonuses and vehicle visibility apply while riding. Open **Pack** for live stats and Hero Trip progress.

1. **Find Vince.** Start in the chosen ride. Follow the marker, turn left at the lights and pull into the plaza. Hold E for steering help while accelerating, or hold Go and Steer assist on a phone. Slow to 30 km/h or below when the guard warns you. The last turn into the parking space is automatic. Get out to begin the chase.

   **Catch Vince.** Hold Q to track him on foot. Face him and hold E within two metres. On a phone hold Grab while moving toward him. After each escape, the countdown shows his two-second head start. Stay close and keep holding E or Grab to try again. A second player can hold E nearby to help. As Vince, run or punch to avoid a grab. Once caught, time two hits on the escape ring. Each new attempt and each extra pair of hands narrows your target. Each escape makes Vince faster, gives him another rush charge and adds one visibility point to everyone else, plus five Sus. After 65 seconds Vince wins the chase and joins the ride voluntarily.
2. **Board.** The van has an opening driver door on the left, a passenger door on the right and a sliding door at the back right. In the other rides, aim directly at a seat. Look for Drive or Ride and the vehicle number. Six mopeds, two sedans, three golf carts or three tandem bikes seat the whole group. The other six choices each carry six people. NPCs can drive. You can still stow a pickup in the van and take it from a seat.
3. **Drive.** Turn right at the traffic lights, then follow the gold route. Near the venue, any passenger or driver can press **E** or tap **Enter**. You can also walk through the front door. The crew meets at the entrance and the rides wait at the curb. To sprint on foot, hold **Shift** or push the touch stick to the edge.
4. **Compete.** After each event the winner gets first pick from the Bag of Shame. Each player has five seconds to choose from the pictured gear. The timer picks a random remaining item if you miss your turn. The queue shows who chooses next. Gear raises visibility by the amount shown, up to eight points from gear alone. Leave the venue and board again for the next leg. Tap **Walk to ride** or press **X** while away from the seats to follow a path to the exit. Move manually to take over. Once you reach the vehicle, use the seat prompt.
5. **Get home.** Each survivor takes a separate route through their home. Start outside, get the door open quietly, cross the hall and finish the chores on your way to bed. Hold Space or Tiptoe, watch for noisy obstacles and follow the tap, hold or release prompt at each task. If either the wife or baby meter hits 100%, SWAT immediately takes you out of the game. Vince and at least one other player must succeed to unlock the wedding.

| Event | How to play |
|---|---|
| [Harbour Circuit](docs/harbour-signal-timber.md#harbour-circuit) | Drive three clockwise laps through ten gates per lap. Drift through bends, slipstream a rival or steer across the narrow gold pads for speed. |
| [Laser tag](docs/harbour-signal-timber.md#signal-laser-club) | Score one point per tag. Step onto Rapid for faster shots or Focus for a wider shot. Use the walls for cover. |
| [Axe throwing](docs/harbour-signal-timber.md#timber-lanes) | Make nine throws. Lead moving targets with the gold ring or risk the violet bonus pin on throws 3, 6 and 9. The last three throws count double. |
| [Fishing](docs/pier-and-rodeo.md#fishing) | Change lure with A or D before casting. Try a spinner in silver ripples for salmon or a jig in the gold ring for bluefin. Reel at the bite and ease off on dives. Total weight wins. |
| [Mechanical bull](docs/pier-and-rodeo.md#mechanical-bull) | Balance with A and D. Match ↑ with W and ↓ with S as the timer runs out. Hold E for a rescue or meet kicks one-handed to recover grip. Most time aboard wins. |
| Poker tournament | Read your private hand at the table. Fold, check, call or raise. Press **A** then **Enter** to confirm all-in. **I** opens Pack. Most chips when the clock expires wins. |
| Pottery class | Shape and decorate as many sculptures as possible. Precision and speed separate close results. |
| Arcade brawl | Use the arcade cabinet to knock opponents over the edge. The last player on the docks wins. |
| Mini Golf Quest | Read each hole from behind your golfer, aim and putt. Lowest total over nine holes wins. |
| Skydiving | Jump from the plane and dodge incoming obstacles in first person. The last survivor opens a parachute. |
| Bumper karts | Hit rivals with your front bumper. Take three hits and you are out. Last driver wins. |

## Around town

Press **M** or open the minimap to set a route. Only the main competitions need the whole crew. Join a friend at a venue, invite nearby visitors or start on your own. If someone is still on a side trip, they can finish while the crew waits to enter an event. You can get out of your ride, walk, take a taxi or follow a personal marker.

- **Sports** include basketball, four gym stations, rock climbing, the board game lounge and freestyle skateboarding. On the waterfront you can surf or wakeboard.
- **The mountains** have a road to the summit, a gondola, skiing, snowboarding, tobogganing, paragliding and wingsuit flight. Watch for kickers, boxes, rails and the big jump on the two terrain park runs.
- **Cameras** change with **C** or the camera button while skateboarding, skiing, snowboarding, tobogganing, surfing, wakeboarding, paragliding and wingsuit flying. Each activity remembers its own view in your browser. Mini golf uses a third-person shot camera.
- **Money** starts at $45 each. Search containers, complete wedding errands, win prizes or risk pickpocketing. You can send a teammate $5 from **Pack**, visit the bank, or use the timed vault challenge. With three trust points you can call a partner to ask for $28 up to twice. Keep enough for gifts, supplies or a ride.
- **Wedding album** appears in **Map → Jobs**. Set photo GPS for one of the three requests, get out, stand across the road facing the sign and press **N** or tap **Take photo**. Each new shot pays the photographer $8 and removes one visibility point. Complete all three for nine less Group Sus. Friends can cover different locations. The recap credits everyone. Save your own pictures from **Album** before leaving. The game captures only its own canvas and keeps images in memory on that device.
- **Talk to locals** on foot near a pedestrian or someone crossing the street. Use **E** or **Talk**. When the main button is for a vehicle or shop, use **Y** or the smaller **Talk** button. See [the two prompts together](https://kidnap-vince.vercel.app/screenshots/?collection=talking-to-locals#shot-415). The **Pickpocket** choice shows your risk. Crouching reduces it. Performers have their own offers. Calls, active raids and road emergencies interrupt conversations.
- **Street stories** change from night to night. Ask a local about their problem, remember the clue and complete the order at the destination. A correct answer pays $18, gives helpers $7 and cuts Group Sus by six. A mistake adds three. A local remembers who helped.
- **Clean driving** pays once per leg. Drive 150 metres without a collision for $2 and up to three less Group Sus. Steer at least 100 metres yourself for $4 and up to six less. The crew can remove up to ten points this way per leg.
- **Services** include market stalls, shops, the hospital, public washrooms and the airport. Walk to a counter, speak with the staff and check the nearby prompts. There are also buskers and other locals to meet along the street.

### Enter a shop

At the pharmacy, liquor store or gift shop, press **E** or tap **Enter** from a nearby vehicle or walk up to the door. Walk to the clerk and use **E** or the on-screen prompt to browse and pay. Other players can keep driving. To buy without leaving the vehicle, open **Pack → Shop from vehicle**. A pill you pick up goes in your hand. Press **G**, tap **Use**, or choose **Pack → In hand**. If you are already sober it stays with you.

### Try the sports

Choose **Sports** from **Try an activity** for a practice round. During a full night, set a map pin for the venue, go inside, and choose **Solo** or **Start a group**. A first clear pays cash and lowers Group Sus. A first gold rating earns an extra perk. The activity rating is out of 100. Your actual baskets, trick points or board score appear separately.

- **The Dry Dock** is a free skate. Push with W, brake with S and carve with A and D. Use the left stick on a phone. Hold the right pad near the bottom, flick up and release for an ollie. Flick up-left for a kickflip, up-right for a heelflip or sideways for a shuvit. Scoop across before flicking up for a combination. Starting at the nose reverses the pop.
- **Keyboard skating** uses Space to charge and release. While charging, press J or K to flip, L or O to shove, U or Y for a varial or hardflip, and T or G for a tre flip or laser flip. Hold N for a nollie, E to grab or M for a manual. Steer during airtime to spin. Land on a rail straight or sideways, then balance. Vary your tricks to keep scoring. **H** opens Tricks, **Q** picks a spot and **R** retries the current line.
- **Powder Express and Halfpipe Lodge** have separate ski and snowboard trick lists. Hold the pad or Space on approach and flick at the lip. J or K grabs, L or O spins, U or Y flips, and T or G adds an off-axis trick. Watch for the link prompt, finish before landing and balance on rails. **H** or **Tricks** shows the moves for your gear. In solo practice the guide pauses the run. In a full night the clock keeps moving.
- **Breakwater Beach** has 20 surf gates. Steer left or right, hold **Snap** or **Space** on the approach and release in the gold band just before the gate. A quick tap works, but a loaded turn is worth more.
- **Towline Marina** has 15 wakeboard ramps. Line up the board, hold **Grab** or **Space** before the lip, release near the top of the jump and centre the steering for touchdown. On a phone you can let go of the stick while holding the trick. See [surfing and wakeboarding](https://kidnap-vince.vercel.app/screenshots/?collection=breakwater-and-towline).
- **The Crag** has a 24 m wall. Use **A**, **S** and **D** or tap a hold. Steady holds gain half a metre. Time a moving hold to gain a full metre. A loose grip costs time. Clear at 15 m, earn gold at 23 m and reach the summit with six doubles to score 100.
- **Sunset Court** pits one to six players against the same number of Breakers, led by Malik. First to 11 wins, or lead when the 90-second clock runs out. Hold Space to line up a shot and release on green. Use Q to cross over, E to pass, call for the ball or steal, and Space to contest or rebound. Tap a teammate or use their number to direct a pass. The action buttons change with possession.
- **Iron Gull Gym** lets you pick one exercise or try the circuit. Box with A, S and D for jab, duck and cross. Press A or D to raise the lower end of the bench bar. Hold Space while rowing, release in green and let the handle return. Throw a wall ball by clicking the moving target or aim with arrows and press Space. Touch controls follow each station.
- **Table for Six** offers Pearl Cove, Star Stack, Lantern Lane and Match Catch. Play against Reese or vote with friends. Pick a box or press 1–4, then use the marked spaces on the board. The goal changes with the board and party size.
- **Public restrooms** have two usable stalls. Walk to a free toilet and press E or tap **Use toilet**. Finish with **Flush** or wait for the automatic flush. The game removes up to four water units of intoxication and gives each person a 45-second cooldown. Wash at the sink to lower visibility.

## Phone controls

Start a drag anywhere in the lower left to move. Small slips are filtered out. Swipe on the right to look while moving. Hold Grab to track Vince and approach with the left thumb. Keep holding through the struggle. Vince taps the dial as the needle enters the green zone. Nearby pickups stay separate during the chase.

Hold Aim while walking toward the objective. The host can follow the opening route around the van to its driver door. Walking and interacting are still manual. Jump is always available when exploring. Open Moves to punch or change stance. During raids, crouch and lie down are directly available.

In vehicles, steer by sliding horizontally or pressing either end of the steering bar. Slide between Go and Brake. Reverse requires a new press. The camera returns to centre after a look unless disabled. Phone settings also include steering sensitivity and larger controls. Turning the phone or opening Settings releases active inputs.

## Snacks and items

[Ten optional breaks](https://kidnap-vince.vercel.app/screenshots/?collection=ten-breaks-around-town) range from nine coffee orders to a 32-note toast. Watch for second pours, seasoning, changes of pose and shorter timing windows. At the pub, choose the drink and then time the slide. At the spa, keep the temperature inside the moving band before each bell.

Each player can claim two tiers per venue per night. A **60 rating** earns $3 at a break or $6 in a sport, a 24-second speed boost and three less Group Sus. Earn **gold** with a flawless break or a sport rating of at least 90. It adds $4 and a venue perk, and gives a 43-second boost. A solo first clear with gold takes up to nine off Group Sus. A group of three or more can erase Group Sus if everyone participating earns their first gold together. A score under 30 risks three extra Group Sus if nobody earns a new tier. See [which venues give each perk](docs/crew-update.md#choose-a-reward).

At the end of an event, check **Pack** for the $9 pizza round. The first slice cuts Group Sus by five and each teammate joining cuts it by another two. Each buyer also loses one visibility point.

Look for teal rings at the start and beside the venues. Keep one item in your pocket. The label explains the effect before you spend it. Drop it to share with a friend. The intoxication meter tells you how many bottles of water you need to sober up. Water also clears Brain Freeze. Disguises give 12 seconds of cover, remove three Sus and lower your visibility by one.

Binoculars, goggles and the foam finger mark genuine callers in red for 20 seconds, quiet the crew and remove eight Sus. Decoys clear your detection during a raid or remove six Sus outside a raid. Smoke and confetti give nearby friends seven seconds of cover and cut detection by 30. A crew rally clears stumbles and boosts speed for 12 seconds at a cost of three Sus.

### Intoxication

- **Beer** removes up to four Group Sus and slows the clock until you sober up. Each beer takes two waters to clear. With neutral gear, your first through sixth beers add 0.6, 0.9, 1.2, 1.5, 1.8 and 2.4 seconds respectively before the crew bonus tapers off.
- **Hazy** begins at three beers. Your personal meter starts estimating, and the estimate drifts more as you drink. Keep your own count. The Pack, water messages and clock stop showing exact amounts until you drop below three. Group Sus itself stays accurate.
- **Mushrooms** take six waters each. You might remove up to 25 Sus, lower everyone’s visibility and end a raid, or get an event advantage. You might also call SWAT, freeze or get an event handicap. Only the affected player sees the false patrol, injured pedestrian or disguised items. Friends can see you trying to resuscitate thin air.
- **Hero Trip** triggers on your third active mushroom. Group Sus resets to zero. For 30 seconds you get maximum personal visibility, stronger sway and hallucinations. Existing raids and reports still count. Another Hero Trip requires three more mushrooms.
- **Sober pills** clear everything at once. Walk up to a closet or dumpster and press **R** or tap **Search**. You can also search while hiding. Each spot has a 1-in-8 chance per game, shared by the crew. If your pocket is full, the pill stays there. Free your pocket and use **Take sober pill**, or let a friend take it.
- **Blackout** starts at seven beers’ worth of alcohol. Six gives the maximum beer bonus. Mushrooms have their own counter. You lose control for 14 seconds and Group Sus hits 100. Waking up leaves you impaired. Walking, driving, contests, snack orders, phone replies and timed hits get harder as the meter fills.

## Timing ring

Tap the dial or press **E** or **Space** as the yellow pointer crosses the green zone. The pointer changes direction after each attempt. You can miss once. As Vince, break free with two hits. Wrestling a driver and resuscitating a pedestrian also take two hits. Slipping the cuffs takes three.

## Roadside encounters

Hitting a barrier adds four Group Sus. If you hit a pedestrian, get out and **start CPR within ten seconds** or SWAT comes immediately. Each pedestrian you hit makes later attempts harder. Success halves Group Sus and the rescuer’s visibility. A failed check adds 12 Sus. Carry the body to any dumpster before a witness spots it. Everyone has maximum visibility while it’s being carried.

If you hit a car, get out and **start wrestling within five seconds** of the driver getting out. The first person to engage plays the ring. Teammates can stand nearby and hold **E** or **Hold to help** to widen the target. Winning breaks that driver’s phone. Missing the deadline or losing the struggle brings SWAT.

## Street calls and SWAT

A person making a report may keep glancing at you. Face them and interact to knock the phone away. Interrupt an innocent caller and you add 14 Sus and draw nearby witnesses. Cameras also report disturbances. Loud props, high speed and open displays of suspicious items attract attention.

Above 65 Sus, the chance of a raid grows rapidly. Reports can bring SWAT at any level. A clean getaway with no human arrests and nobody blacked out clears 65% of Group Sus, rounded down. Reports and rising Sus can trigger repeated searches during the chase, driving, racing, food service, activities and bedtime. At full detection you get a chance to slip the cuffs. Each arrest makes the next escape harder. Success adds 12 Group Sus and two points of personal visibility. Getting caught in jail or waking the family bypasses this chance. Survivors resume the interrupted activity with its clock and scores intact.

- **On foot** watch the minimap and the green glow at existing bushes, dumpsters, recycling bins, closets, tire stacks and laser-tag bunkers. Move close and crouch, lie down or use Hide. Run to break sight if an officer sees you enter. A smoke grenade blocks sight for four seconds from the supply kit or seven seconds from a pickup.
- **On the road** keep driving your selected vehicle. Build a gap and stay out of sight until the escape meter fills. You can also take a marked alley and stay quiet while SWAT searches. Revving the engine or letting the phone ring can give you away. Hold Steer assist to follow the road. Passengers can duck to slow detection.
- **At sea** board a jet ski when the patrol boats arrive. Use the same driving controls and hold a 32 m lead for just over three seconds. After you escape, fishing picks up where you left it.

### Getting the crew back

After an arrest, you can spectate or choose **Play as an NPC** if a free computer-controlled character remains. You take over that character’s score and inventory. Your previous character stays in custody and can return as a teammate after a rescue. Disconnected friends keep their seats.

Follow **Jail** on the minimap during a drive. You can go alone or with a smaller team. Walk up to the jail entrance or stop your ride at the marker and choose **Break into jail**. You have **55 seconds** and one attempt per driving leg. Use the intercom to turn the guards away for seven seconds while someone takes the key from the marked rack. You can do both jobs alone. The key holder unlocks the cell and leads the prisoners back to the exit. Use the cabinets for cover and watch the guards’ beams. If spotted, you can end up in custody too.

## Phone check-ins

Brandon checks in with Alee, Dominic with Karinna, Brody with Emma and Vince with Sarah. Click **Phone** or press **P** to send a proactive update. With mouse-look active, **P** releases the cursor so you can click a reply. **Esc** closes the phone. Four stars track concern. A text gives you 60 seconds to choose a reply. When the phone rings, tap the alert or press **P** within **three seconds**. Officers and nearby players can hear alerts, even around cover.

With 15 seconds left on the text, the wife sends a warning to **Cameron or Grant**, selected by a fresh 50/50 draw. The recipient sees the caller's name and the time until she comes looking for her husband, including the three-second call. Tap **Warn** to pass it along. The husband can call home early, reply to the text or pick up when she calls. Cameron and Grant have no spouse check-ins themselves.

Press **P** or tap **Phone** to call proactively. Listen, then press **E** or tap the dial when the pointer reaches the green arc. Your character speaks the answer automatically. No microphone is used. Sober calls need one clear answer. Alcohol and mushrooms add questions and shrink the target. Hiding during a raid makes you whisper, which raises concern. One slip gives you another chance. Adjust **Voices** in settings to change the volume. Captions stay on.

Missing the call or slipping twice starts a **two-minute** countdown. Only time with access to the street counts. Follow **GIFT** to a flower or chocolate shop, exit the vehicle with **X** and press **E** or tap **Buy** at the counter. Flowers cost $18 and chocolates cost $14 from your wallet. Gifts have a separate slot. You can buy ahead. When she arrives, press **E** or tap **Give** within ten seconds. If you cannot hand over the gift, she takes you home. You can take over a free NPC. A jailbreak can only free players captured by SWAT.

| Action | Desktop | Phone |
|---|---|---|
| City map or pack | M or I | Tap map or Pack |
| Take a requested wedding photo | N when framed | Take photo |
| Walk to the ride after an event | X while a seat is out of reach | Walk to ride |
| Board, downhill or flight camera | C in supported sports | Tap the camera icon |
| Phone, warning inbox or answer a call | P | Tap the phone or alert |
| Speak on a call | E when the pointer reaches green | Tap the dial on green |
| Buy or give a gift | E at the counter or after she arrives | Tap Buy or Give |
| Sprint | Hold Shift while moving | Push the movement stick to the edge |
| Walk and look | WASD, click to capture the mouse, Escape to release | Left stick and drag the right side |
| Aim at the objective or face forward | Q | Aim or Centre |
| Interact, catch or struggle | E or captured click | Context button |
| Jump, punch, crouch, lie down | Space, J, C, Z | Jump and Moves. Crouch and Lie down during raids |
| Use your kit or outfit ability | K or O | Pack |
| Take a stashed prop while seated | T | Take |
| Use an item or drop it | G or V | Pocket button or Drop |
| Use a rescue or Vince’s rush | F or B | Named button |
| Steer, drive, reverse and brake | A/D, W, S and Space | Stick, GO, REV and Brake |
| Leave a ride or board a free seat nearby | X | Get out, Drive or Get in |
| Page guards, take the key, unlock the cell, get everyone out | E at each marker | Tap the named action |
| Search a closet or dumpster on foot | R | Search closet or Search dumpster |
| Reset a vehicle | R | Reset |
| Call the turn or squeak | E or H as passenger | Call next turn or Squeak |
| Tiptoe in the house | Hold Space while moving | Hold Tiptoe |

## Phone and desktop on one LAN

For a local-only session, use localhost on the host PC. For a LAN session, start the normal server without a loopback-only HOST override and connect both devices to the same trusted Wi-Fi. Open the localhost URL on the host. On your phone open the LAN URL printed on startup, for example `http://10.0.0.76:4384/`. The address can change. Windows must permit Node on the private network, and Wi-Fi client isolation must be off. Leave public port forwarding disabled.

Create a private room on desktop. Use **Invite** or enter its six-character code on the phone. Pick different characters and ready both. Check the door from both sides, take different seats, watch the van turn together, park, enter the hall, race and compare results and draft picks. Refresh in the same browser tab. Your session token should restore the same character and rewards. Test rotating the phone and backgrounding it briefly. A driver drop stops the van and offers takeover. Wait eight seconds for NPC cover. A new visitor mid-run can watch. Room state is in memory and ends on server shutdown.

## Tests and development

```powershell
npm.cmd test
npm.cmd run test:city
npm.cmd run test:convoys
npm.cmd run test:days
npm.cmd run test:assets
npm.cmd run build
# Separate terminal, isolated loopback server at normal speed
npm.cmd run test:server
# In the original terminal
$env:BASE='http://127.0.0.1:4382'
npm.cmd run test:lobbies
npm.cmd run test:online
npm.cmd run test:touch
npm.cmd run test:rooms
npm.cmd run test:witnesses
npm.cmd run test:e2e
npm.cmd run test:scenes
npm.cmd run test:http
```

Run the rate-limit test last. The 12 seeded routes in `test:days` cover all ten rides, one and two human input streams, ten stops, five results screens and the recap. For a focused browser pass, start `npm.cmd run test:encounter-server` in another terminal after building. Run `npm.cmd run test:encounters` against that loopback fixture on port 4464. On the same fixture, `npm.cmd run test:venues` opens a desktop host and a touch guest, blocks separate venue downloads, enters from a moving vehicle and captures the five original minigames. It stages the situations and uses touch or keyboard input for each check. The browser tests use installed Chrome on Windows. Set `CHROME` to another executable if needed. `test:rooms` uses two live SDK clients and a spectator to drive the kart route. `test:witnesses` checks two clients see the same call, phone drop, crowd reaction and dispatch. `test:e2e` opens desktop and touch-emulated Chrome contexts, checks boarding and reconnect, and catches Vince and drives solo by touch. `test:scenes` takes several minutes. It pilots a full day over the network with normal inputs while a Chrome spectator saves in-game images to `.tmp/QA`. The pilot never sets positions, phase or scores. Older standalone test scripts for the original timing game are historical. Use the npm targets above. Several original rule tests explicitly use the legacy fixture. See [acceptance and limitations](ACCEPTANCE.md) for the distinction.

`/?lab` on the dev server selects a seeded starting scenario for the next room. `/?wardrobe` inspects character fittings. Both controls are excluded from production. Read [the asset inventory](ASSETS.md) for the source audit and replacement process.

To exercise the activity picker against a built game, point `BASE` at its URL and run `node tests/try-browser.mjs`. For browser fixtures that stage a venue, use the Vite development server on loopback. Try `node tests/sport-camera-browser.mjs`, `node tests/golf-browser.mjs 1360x820 390x844` or `node tests/side-online.mjs`. These checks use Chrome. Set `CHROME_EXE` when it is outside the default location.

To check the chase countdown and the sport controls, use a local development server and run the following in a second terminal.

```powershell
$env:BASE='http://127.0.0.1:4383/'
node tests/regrab-browser.mjs
node tests/skate-browser.mjs
node tests/freestyle-browser.mjs
node tests/flight-chart-browser.mjs
node tests/court-browser.mjs
node tests/workout-browser.mjs
node tests/tabletop-browser.mjs
node tests/washroom-browser.mjs
```

For two browsers in a private test room, start `node --import tsx server/local-test.ts --dev` with `GAME_SPEED=1` on loopback and run `node tests/sports-online.mjs` against that BASE. Keep test scenarios local.

### Six-player and endurance checks

Run these against a dedicated test server with no other users. Use a normal-speed loopback Vite server for the development browser tests. They use the real game modules to steer clients or arrange an initial scene. Only the last command needs a second terminal with a clean, low-load browser session for a full night.

```powershell
$env:BASE='http://127.0.0.1:4760/'
npm.cmd run test:backlog
npm.cmd run test:six
npm.cmd run test:six-browser
npm.cmd run test:shops
npm.cmd run test:album
node.exe tests/interrupt-browser.mjs
npm.cmd run test:continue
npm.cmd run test:graphics
$env:STRICT_GPS='1'
npm.cmd run test:balance
$env:NIGHT='11'
npm.cmd run test:night
npm.cmd run test:night-browser
```

`test:balance` runs without a server. Set `SEEDS`, `CREWS`, `LENGTHS` or `MODES` to comma-separated trial lists. The default run checks 27 complete simulations. To repeat the 81-night sweep, run the defaults with strict GPS, then repeat with `SEEDS=982,1307` and `CREWS=3,4,5`. `test:night` drives six private clients through a complete route and checks score and roster agreement under variable delays and dropped movement inputs. `test:night-browser` renders six separate Chrome views on loopback. The browser tests emulate phone layouts. They cannot measure battery use, heat or hardware limits on a physical phone.

## Implementation map

`shared/city.ts` indexes venues, streets and map choices. `server/side.ts` owns independent visits and projects the appropriate view for each person. The simulation and first-person or rider camera for each new event are split across `shared/festival`, `server/festival` and `src/festival`. The in-browser solo host lives in `src/localRoom.ts`. `tools/portable.mjs` packs a separate offline HTML release.

The original client used `src/stage.ts` to pose the cast from a fixed camera. Inputs for the opening, transit, events and bedroom were cue choices. It had no shared walkable surface, world collisions, steerable van, ordered track or seat ownership. The existing lobby, polls, six rigs, wardrobe, voting rules, private rooms, draft, personal results and wedding remain in use.

`shared/sim.ts` defines metre-scale coordinates, aim tests, gates, collision and seat transforms. `server/street.ts` owns motion, boarding, takeover, race and progression. `server/witnesses.ts` owns the crowd, calls, camera reports and pending dispatch. `src/street-people.ts` and `src/patrol.ts` animate the pedestrians and officers. `server/outing.ts` owns equipment, marked pads, venue scores and bedtime. `src/drive.ts` maps keyboard, mouse and touch to the same bounded inputs. `src/world.ts` renders first person, `src/town.ts` builds the street and loads the GLB van, and `src/circuit.ts`, `src/stops.ts` and `src/equipment.ts` build the indoor hall and subsequent locations on demand. Server snapshots drive the view. Local look updates immediately. The server rejects stale epochs, repeated sequence numbers, unavailable seats and out-of-range actions.

The opening, pocket items and movement abilities live in `server/party.ts`. The seat layout, convoy and meshes live in `shared/fleet.ts`, `server/convoy.ts` and `src/fleet.ts`. Road geometry and vehicle contacts use `shared/road.ts`. The search system spans `server/raid.ts`, `shared/raid.ts`, `src/raid.ts` and `src/patrol.ts`. Activity controls and feedback are in `shared/activities.ts` and `src/activities.ts`.
