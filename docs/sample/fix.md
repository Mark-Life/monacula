The queue loses a job that throws: `next` is never called again, so the
others wait for ever.

## The fault

```ts
async #run(job: Job) {
  this.#busy += 1
  await job()
  this.#busy -= 1
  this.#next()
}
```

## The fix

`finally` runs in both cases:

```diff
--- a/src/queue.ts
+++ b/src/queue.ts
@@ -21,7 +21,10 @@ export class Queue {
   async #run(job: Job) {
     this.#busy += 1
-    await job()
-    this.#busy -= 1
-    this.#next()
+    try {
+      await job()
+    } finally {
+      this.#busy -= 1
+      this.#next()
+    }
   }
```

Then run the test that was red:

```bash
bun test src/queue.test.ts    # 12 pass, 0 fail
```
