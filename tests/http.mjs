import assert from 'node:assert/strict'
const host = process.env.BASE || 'http://127.0.0.1:4382'
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(host)) throw Error('Use only an isolated loopback test server')
const post = async (origin, body = '{}') =>
  (
    await fetch(host + '/matchmake/joinById/NO_SUCH_ROOM', {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json' },
      body,
    })
  ).status
assert.equal(await post('https://unrelated.invalid'), 403)
assert.equal(await post(host, 'x'.repeat(4100)), 413)
let last = 0
for (let i = 0; i < 101; i++) {
  last = await post(host)
  if (last === 429) break
}
assert.equal(last, 429)
for (const path of ['/private/Water%20Street.blend', '/.tmp/progress.md', '/server/index.ts'])
  assert.equal((await fetch(host + path)).status, 404)
console.log('Origin, body size, room rate limit and production file isolation passed')
