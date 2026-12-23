# A night with the crew implementation plan

**Goal** · Finish a shared night on the existing live site with smoother controls, distinctive competitions and a richer city.
**Architecture** · Keep outcomes and positions authoritative in the existing room. Render procedural detail and localized audio on each client. Bookmarks preserve server state and personal browser preferences separately.
**Tech stack** · TypeScript, Three.js, Colyseus, Vitest, Playwright and Vercel.
**Spec** · [A night with the crew](../specs/2026-12-22-night-shift.md)

## Global constraints

One to six players with NPCs for free seats. Support solo offline, private and public rooms. Keep keyboard, mouse, phone and accessible reduced effects. No raw cast references, saves or credentials in exports. Use independent file scopes for parallel work, with integration and verification in the main workspace.

## Review focus

A friend might leave or change tabs during a busy event. A spotty connection must release inputs and preserve unique seats. The events must survive a raid and restart. Idle rooms must not stay alive for hours. Extra effects should stay inexpensive on a small phone. A save with an older look should open.

## Checks and changes

- [x] Prove the old hosted limit and save failure modes. Update cloud/api/session.js, server/index.ts, server/bookmark.ts, src/main.ts and src/nightSave.ts. Test active extension, recovery after redeployment, malformed and interrupted saves and an idle room.
- [x] Exercise six independent sessions, delayed packets, disconnect, rotation and rejoin in tests/six-crew.mjs. Verify shared positions and scores. Run an extended browser soak with frame, memory and WebGL checks across transitions and restore play after an interruption.
- [x] Exercise turns, glancing blows, blocked traffic and arrivals in tests/handling.test.ts and driving tests. Improve server/handling.ts, city traffic and road feedback without breaking the route and convoy suites.
- [x] Exercise two different runs on the same patch of snow and concrete in tests/skate.test.ts and freestyle tests. Improve shared/festival/skater.ts, alpine interactions and the corresponding rider scenes. Check both cameras.
- [x] Check faces, contact, gait and attachment placement against the six rigs. Expand shared/style.ts, src/stylist* and src/actors.ts. Test old presets, gear switching and simultaneous players.
- [x] Inspect all eleven competition mechanics in server and shared/festival. Give skill a distinct and readable effect in each. Run venue, event and practice browser checks with keyboard and touch and retain fair rank under interruption.
- [x] Give street encounters, optional tasks and rewards personal and changing consequences through shared/locals.ts and server/city.ts. Exercise cash, repeat visits, crew scaling, suspicion and different lengths in the balance and full night suites.
- [x] Improve street and interior lighting, furnishings and small interactions in src/town.ts, src/interior.ts and related scene modules. Keep graphics costs bounded and inspect desktop and narrow views.
- [x] Add responsive original music, regional ambience and distinct voice treatments with independent volume and mute in src/audio.ts and settings. Verify quiet states, transitions, captions and recorded output.
- [x] Run typecheck, unit, driving, network and browser suites and compare captures. Update help and evidence. Refresh the offline download. Check the linked project, publish the tested commit and verify production play, invite, saved game and gallery.

See [the acceptance record](../../../ACCEPTANCE.md) for the automated checks and device limitations. The [player guide](../../crew-update.md) links to the live game and gallery.
