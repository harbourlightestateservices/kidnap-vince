# Staying in the same game

If the connection drops, keep the tab open. The game retries automatically when the network returns. Refreshing that tab also works. A second tab with the same session takes over the seat and closes the original connection. **Leave room** gives up the seat immediately.

## What keeps playing

- **Lobby.** Your character is reserved for 30 seconds after a disconnect. If the host starts during that window, your reservation carries into the game. Only connected players count for a new ballot.
- **During play.** A disconnected driver stops safely. A teammate can take over. The clock pauses if every player disconnects, including during votes and prize picks. Spectators cannot keep it moving.
- **Side games.** An active round holds your spot for up to 45 seconds with neutral controls. Other people keep playing. A round can finish while you are away. Invitations and ordinary visits have a 15-second grace period.
- **Private games.** Your seat stays reserved for the rest of the night while the room exists. During a temporary disconnect, another player becomes host. Returning does not take that role back.
- **Public games.** After 90 seconds without gameplay input, a player is marked away. An active player can inherit the host role. When a teammate is active, a three-minute absence frees a lobby seat or, during play, makes the character available at the next safe opportunity. Online players in custody and players in active contests are protected. Offline time counts only while the simulation runs.
- **Room access.** The host can transfer the role, lock admission or remove a connected player. Removing someone locks admission until the host reopens it. Players who already hold a reservation can still return. Public games disappear from the directory while locked. Nicknames are not permanent identities.
- **Voice.** Signaling is limited to seated players in a private room. A disconnect closes the microphone and peer connections. Rejoin voice when you are ready.

An inactive room closes after 15 minutes. Hosted rooms also have a server deadline. To continue after a closure, use **Host game → Continue** in the host’s browser. Invite friends using the new private code. Each character keeps the progress captured on the last safe street. If a signed checkpoint fails verification, the host can automatically recover a previous checkpoint from that same room. Clearing storage or changing the signing key can prevent recovery.

## Local checks

Run these commands from the repository root with Node 24. Use a dedicated loopback server. The two browser tests use Chrome, and the mobile viewport is emulated.

```powershell
$env:PORT='4783'
$env:GAME_SPEED='1'
node.exe --import tsx server/local-test.ts --dev
```

In a second window run the following checks.

```powershell
$env:BASE='http://127.0.0.1:4783'
node.exe tests/room-guard.mjs
node.exe tests/network-recovery-browser.mjs
node.exe tests/host-fallback-browser.mjs
node.exe tests/backlog.mjs
node.exe tests/six-crew.mjs
node.exe --import tsx tests/stream-load.mjs
```

The stream comparison connects a full-snapshot client and a compact client to the same private game. It measures socket bytes, deliberately omits an update, suspends receipts and delays acknowledgments by 170 ms. To measure compression, stop the development server and run the following in the first window, then repeat only the stream comparison.

```powershell
$env:PORT='4783'
$env:GAME_ONLINE='1'
node.exe --import tsx server/index.ts
```

Leave `GAME_SITES` unset for the local compression check. Stop the server afterward and clear `GAME_ONLINE` in that terminal. The tests create no cloud servers. The hosted-discovery unit tests substitute the metered provider and network calls locally. Loopback measurements do not predict performance on a particular carrier or phone.
