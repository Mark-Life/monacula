// A queue that runs a few jobs at a time and keeps their order.
export type Job<T> = () => Promise<T>

export interface Options {
  limit?: number
  onIdle?: () => void
}

type Waiting = { run: () => void; next?: Waiting }

export class Queue {
  private active = 0
  private head?: Waiting
  private tail?: Waiting

  constructor(private readonly options: Options = {}) {}

  get limit(): number {
    return Math.max(1, this.options.limit ?? 4)
  }

  add<T>(job: Job<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const run = () => {
        this.active++
        job()
          .then(resolve, reject)
          .finally(() => this.done())
      }
      if (this.active < this.limit) run()
      else this.push({ run })
    })
  }

  private push(item: Waiting) {
    if (this.tail) this.tail.next = item
    else this.head = item
    this.tail = item
  }

  private done() {
    this.active--
    const item = this.head
    if (!item) {
      if (this.active === 0) this.options.onIdle?.()
      return
    }
    this.head = item.next
    if (!this.head) this.tail = undefined
    item.run()
  }
}

export async function fetchAll(urls: string[], limit = 2) {
  const queue = new Queue({ limit })
  const jobs = urls.map((url, i) =>
    queue.add(async () => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`#${i}: ${response.status}`)
      return response.text()
    }),
  )
  return Promise.all(jobs)
}
