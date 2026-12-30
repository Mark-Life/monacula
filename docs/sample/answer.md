# Run jobs a few at a time

`Promise.all` starts **every** job at once. A small queue keeps at most
`limit` of them busy and starts the next one when one ends.

## Use it

```ts
import { Queue } from './queue'

const queue = new Queue({ limit: 3, onIdle: () => console.log('done') })

for (const name of ['ada', 'grace', 'alan', 'edsger']) {
  queue.add(async () => {
    await sleep(100 * name.length)
    return `hello ${name}`
  })
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}
```

## Settings

| Name     | Type       | Default | Does                      |
| -------- | ---------- | ------- | ------------------------- |
| `limit`  | `number`   | `4`     | Jobs that run at one time |
| `onIdle` | `function` | none    | Called when all are done  |

## From the shell

```bash
# run the tests, then the type check
bun test src/queue.test.ts
bun x tsc --noEmit
```

## The same idea in Python

```python
import asyncio

async def run_all(jobs, limit=4):
    gate = asyncio.Semaphore(limit)

    async def one(job):
        async with gate:
            return await job()

    return await asyncio.gather(*(one(job) for job in jobs))
```

- A failed job rejects its own promise only.
- The order of results is the order of `add`.
- Nothing runs before the first `add`.

> A queue is not a rate limit: it counts jobs, not time.

## Next

Add a `signal` to stop the jobs that still wait.
