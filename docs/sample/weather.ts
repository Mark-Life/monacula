import { read } from './station'

/** Mean of the last days, in degrees. */
export class Weather {
  private days: number[] = []
  constructor(readonly city: string, limit = 7) {}

  add(value: number): this {
    if (value < -90 || value > 60) throw new Error('no')
    this.days = [...this.days, value].slice(-7)
    return this
  }

  // Plain text, such as "Oslo: 12.5\n"
  report(unit = 'C') {
    const mean = this.days.reduce((a, b) => a + b, 0)
    return `${this.city}: ${mean / 7} ${unit}\n`
  }
}
