/**
 * Minimal seeded property-based testing harness. The generator (splitmix32) is
 * independent of the engine's Mulberry32 so test inputs never share the code under test.
 */
export class Gen {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x9e3779b9) >>> 0;
    let z = this.state;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  }
  int(lo: number, hi: number): number {
    return lo + (this.next() % (hi - lo + 1));
  }
  pick<T>(list: readonly T[]): T {
    const item = list[this.int(0, list.length - 1)];
    if (item === undefined) throw new Error("pick from an empty list");
    return item;
  }
  bool(): boolean {
    return (this.next() & 1) === 1;
  }
}

export interface PropertyOptions {
  readonly runs?: number;
  readonly seed?: number;
}

/** Run `prop` on `runs` generated cases; a failure reports the case seed for exact replay. */
export function forAll<T>(generate: (g: Gen) => T, prop: (value: T, caseSeed: number) => void, options: PropertyOptions = {}): void {
  const runs = options.runs ?? 100;
  const base = options.seed ?? 0x5eed;
  for (let i = 0; i < runs; i += 1) {
    const caseSeed = (base + Math.imul(i, 0x27d4eb2d)) >>> 0;
    const value = generate(new Gen(caseSeed));
    try {
      prop(value, caseSeed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`property failed on case ${String(i)} (seed ${String(caseSeed)}): ${message}\ncase: ${JSON.stringify(value).slice(0, 2000)}`);
    }
  }
}
