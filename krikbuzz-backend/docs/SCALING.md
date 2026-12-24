# Scaling: what breaks first at 100,000 fans

## What we measured

`npm run loadtest` opens many real WebSocket fans and checks that each one gets every ball in order. One Node process on a laptop, with the load generator running on the same machine (so the server did not even have the whole CPU):

| Fans | Slowest ball, server to fan | Last fan behind the first fan | Server memory |
|---|---|---|---|
| 50 | 44 ms | 3 ms | |
| 500 | 33 ms | 14 ms | |
| 2,000 | 70 ms | 36 ms | |
| 5,000 | 117 ms | 74 ms | 112 MB → 175 MB (about 13 KB per fan) |

Every fan got every ball with no gaps or repeats at every size. The rule is one ball every 2 seconds, and the goal is every fan within 1 second.

## What breaks first

The order below is the order I expect things to fail, from my measurements and from reading the code.

### 1. Fan-out of chat (the real first problem)

A ball is cheap: one message per fan per 2 seconds. Chat is not. Every chat message is sent to every fan, so the work grows with fans × messages. The limit is 5 messages per 10 seconds per person, so 100,000 active chatters could create about 50,000 messages a second, and each one must be sent to 100,000 sockets. That is billions of sends a second and cannot be done. Even a few thousand chatters would delay the balls, because balls and chat share the same Node thread.

Fix: send chat in batches (one frame every 250 ms with the last few messages), sample when it gets busy, and keep chat on its own server or channel so it cannot slow the ball feed.

### 2. One thread doing all the sending

Node sends to sockets on one thread. The table shows the time for the last fan to get a ball growing almost in a straight line: about 15 ms per 1,000 fans. 100,000 fans on one process would be about 1.5 seconds behind, which breaks the 1-second goal, and memory would be around 1.3 GB plus the operating system's socket buffers. File descriptors and the host's memory also run out before that.

Fix: run several servers, each with 10,000 to 20,000 fans, behind a load balancer. This is already built: with `REDIS_URL` set, every server gets every event through Redis pub/sub and sends it to its own fans (tested with two servers, 50 fans, see below). 100,000 fans is then 5 to 10 small servers.

### 3. A reconnect storm hits MongoDB

If a server restarts or the network blips, every fan reconnects at once and each reconnect reads the match and the missed balls from MongoDB. 100,000 fans means 200,000 queries in a few seconds, and the database becomes the bottleneck. The client already waits with exponential backoff and random jitter, which spreads the crowd out.

Fix: keep the last 100 balls in memory on each server (a small ring buffer) and replay from it. Only a fan who has been away for a long time needs the database. Also cache the match document.

### 4. Plain page loads

Every visitor loads `GET /api/matches/demo`. At 100,000 visitors this is a lot of identical reads.

Fix: cache it for 1 to 2 seconds in memory or on a CDN. The live socket keeps the page correct after that.

### 5. Things that are fine

- **Writing balls:** one write every 2 seconds. Nothing to scale.
- **The simulator:** only one server bowls (a database lease), so adding servers does not create double balls.
- **Predictions and the leaderboard:** one document per fan per over, scored once per over.
- **The AI:** commentary is one call per ball, not per fan, and runs after the ball is sent. "Ask" is limited to 20 questions a minute per person and always has a no-AI answer. If Groq is slow or down, nothing in the live feed waits for it.

## What was tested for scaling out

- Two real servers (ports 4101 and 4102) sharing one Redis and one database, with 25 fans on each: all 50 fans received identical, gap-free balls, only one server bowled, a chat message on server A reached all fans on server B, and the 5-per-10-seconds chat limit was shared across the two servers.
- Redis stopped for 7 seconds and started again: afterwards all fans were identical and gap-free, because each server re-read the missed balls from the database.
- The same checks run as automated tests in `test/contract/redis.test.ts` when a Redis is available.

## What was not tested

- Anything above 5,000 fans, and a real network between the load generator and the server (the numbers above are from one machine, so they leave out internet delay).
- More than two servers.
- The hosted setup. Run `npm run loadtest -- --url https://<your-backend>` against it to get the real numbers.
