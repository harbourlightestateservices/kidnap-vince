# A walk around Gull Harbour

## Find someone to talk to

Walk up to a passer-by and face them. Tap **Talk to …** or use the action key (default **E**). If a door, ride or other action is in the way, use the separate **Talk** button (default **Y**). Choose by touch, click or the number shown. Close the conversation with **Escape**.

Ordinary pedestrians offer directions, a favour, a dance for tips and a chance to pickpocket. The menu shows the risk of getting caught. Crouching helps. A successful attempt adds 4 Group Sus, and getting caught adds 15 and calls SWAT. Only one person can try each pocket. Friends can still dance, ask for favours or help with a story after someone has tried that pocket.

People remember a missing wallet when you meet them in another district. Return the money to make amends and take 4 off Group Sus. If they caught you, you can apologize. A successful story errand earns a one-time $3 credit on an eligible purchase. Look for the clerk’s message and the discounted price.

Open the map (default **M**) and choose **Jobs → Meet the locals**, or search for **People**, a name or an activity. Choose **Meet** to get a personal route to a corner. You can still visit a performer outside a completed event. A street act or a $4 contribution is your choice for that performer this night. Friends can play separately. The first successful performance earns the shared Group Sus bonus.

| Local | What to try |
| --- | --- |
| Nell | Read a weather report for a former radio host and her audience of parking meters. |
| Jules | Repeat a riff and split the tips with a one-man wedding band. |
| Lou | Mirror the mime’s moves. Swap left and right. |
| Mo and Biscuit | Find out which instructions this retired police dog will follow. |
| Duncan | Try to beat a ferry captain’s season-ticket-holding goat at riddles. |

## Stop at a shop

Walk straight through the centre of a doorway or choose **Enter**. A walk-in starts at the entrance. Step up to the counter or shelf until its prompt appears. Walk back through the exit or use **Leave**. The two water-sports piers stay open for swimming. Active pickups and deliveries take priority outside.

At a wedding kiosk, take the direct job or agree to an extra stop. The longer route gets its own time allowance. Pack the right item for an extra $10 when the original job is complete. A wrong item leaves the base job open. Friends can join at the original kiosk, collect the extra item and hand off the last leg.

If you change course, open **Jobs** and tap **GPS** beside the active job to get back to the current handoff. Your delivery route returns when you finish a street act. Private directions leave your event vote in place.

## Catch the parade

One waterfront café hosts a seasonal event each night. Look in **Jobs** or search for **Parade**. Follow the GPS and ask at the counter. Return from the marked supplier with signal flags, paper lanterns, cocoa tins or petals.

* The quiet route pays $20 and lowers Group Sus by 8.
* The encore pays up to $36 and adds 2 Group Sus. Press the action in the reply panel on **Now!** three times. A miss costs $4. Three misses or a timeout ends the show without a payout and adds 3 Group Sus.
* Friends can join at the café before pickup. Anyone in the group can finish. The finisher receives the main payout and each helper receives $8. If the entire group disconnects on the return leg, a substitute can take over at the counter.

Orange road markings show the parade block. GPS goes around it. If you are already there, keep to 15 km/h and drive through. The road reopens at the end of the job. A successful encore keeps the audience at the café. All optional stops leave the main competition count unchanged.

## Local checks

Run each command in the project root. The browser checks use the local test server and the Playwright browser selected by `tests/solo-lab.mjs`.

```powershell
node.exe node_modules/vitest/vitest.mjs run tests/neighbours.test.ts tests/local-pins.test.ts tests/city-routines.test.ts tests/shop-routines.test.ts tests/shopfronts.test.ts tests/street-weather.test.ts tests/wedding-detours.test.ts tests/parade.test.ts tests/parade-street.test.ts tests/dialogue.test.ts --maxWorkers=1
$env:GAME_TEST = '1'
$env:GAME_SPEED = '1'
$env:PORT = '4781'
node.exe --import tsx server/index.ts --dev
```

In another terminal, use the same local port.

```powershell
$env:BASE = 'http://127.0.0.1:4781/'
node.exe tests/street-live.mjs 390x844 1180x675
node.exe tests/pedestrian-browser.mjs 390x844 1180x675
node.exe tests/store-browser.mjs 390x844
node.exe tests/parade-browser.mjs 390x844 1180x675 568x320
```

The street check starts from an ordinary solo lobby. Set `STREET_PRIVATE=1` to repeat it with two browser pages in a private local room. The other checks stage travel in the development client and operate the actual controls.
