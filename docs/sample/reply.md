## Why the queue stops

A job that throws is **never counted as done**. `next` is not called again, and all others wait for ever. See [how `finally` works](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Statements/try...catch).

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

What changes for you:

- A job may fail, *the next one starts at once*.
- The error still comes out of `add`.

| Case | Before | Now |
|---|--:|--:|
| 100 jobs, none fails | 412 ms | 412 ms |
| 100 jobs, one fails | never ends | 409 ms |

- [x] A test for a job that throws
- [ ] A test for two that throw at once
