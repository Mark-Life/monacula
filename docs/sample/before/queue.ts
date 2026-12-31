// A queue that runs a few jobs at a time.
export type Job<T> = () => Promise<T>

type Waiting = { run: () => void }

export class Queue {
  private active = 0
  private waiting: Waiting[] = []

  constructor(private readonly limit = 4) {}

  add<T>(job: Job<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const run = () => {
        this.active++
        job()
          .then(resolve, reject)
          .finally(() => this.done())
      }
      if (this.active < this.limit) run()
      else this.waiting.push({ run })
    })
  }

  private done() {
    this.active--
    const item = this.waiting.shift()
    if (item) item.run()
  }
}

export async function fetchAll(urls: string[], limit = 2) {
  const queue = new Queue(limit)
  const jobs = urls.map((url) =>
    queue.add(async () => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(response.statusText)
      return response.text()
    }),
  )
  return Promise.all(jobs)
}
