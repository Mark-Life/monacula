import { read } from './station'

/** Mean of the last days. */
export class Weather {
  private days: number[] = []
  constructor(readonly city: string) {}

  add(value: number) {
    this.days = [...this.days, value].slice(-7)
  }

  // Plain text, such as "Oslo: 12.5\n"
  report() {
    const sum = this.days.reduce((a, b) => a + b, 0)
    return `${this.city}: ${sum / 7}\n`
  }
}
