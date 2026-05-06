export class Rng {
  /** @param {number} [seed] */
  constructor(seed) {
    this._s = (seed >>> 0) || (Math.floor(Math.random() * 0xffffffff) >>> 0);
  }

  /** 0 <= n < max */
  int(max) {
    if (max <= 0) return 0;
    this._s = (Math.imul(1664525, this._s >>> 0) + 1013904223) >>> 0;
    return (this._s >>> 0) % max;
  }

  /** @template T @param {T[]} arr */
  pick(arr) {
    return arr[this.int(arr.length)];
  }

  /**
   * @template T
   * @param {T[]} arr
   * @param {number} count
   * @returns {T[]}
   */
  pickManyUnique(arr, count) {
    const copy = [...arr];
    const out = [];
    const n = Math.min(count, copy.length);
    for (let i = 0; i < n; i++) {
      const j = this.int(copy.length);
      out.push(copy[j]);
      copy.splice(j, 1);
    }
    return out;
  }
}
