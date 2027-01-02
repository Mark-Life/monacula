// Translates the expanded WebAssembly text of @pierre/highlights (Apache-2.0) to Blood source.
// No Wasm runtime; an instruction this script does not know stops the run.
import type { TransformedWat } from '@pierre/wat-tools';

type Node = string | Node[];
type T = 'u32' | 'u64' | 'vec' | 'mask' | 'bool';
type Val = { s: string; t: T; fixed?: boolean }; // fixed: no later statement can change it
function parse(text: string): Node[] {
  const stack: Node[][] = [[]];
  for (const [t] of text.matchAll(/;;[^\n]*|"(?:\\.|[^"\\])*"|[()]|[^\s()]+/g)) {
    if (t.startsWith(';;')) continue;
    if (t === '(') stack.push([]);
    else if (t === ')') { const n = stack.pop()!; stack.at(-1)!.push(n); }
    else stack.at(-1)!.push(t);
  }
  return stack[0][0] as Node[];
}
const RESERVED = new Set('if else while loop for match let fn pub priv struct enum trait service break continue return fail fails needs provide region recur test move mut in is as true false const linear type use namespace catch try scope fork defer errdefer dbg assert m g j all race where impl extern layer view requires ensures unloaded'.split(' '));
const name = (s: string) => { const n = s.replace(/^\$/, '').replace(/\W/g, '_').replace(/^_+/, 'x'); const l = /^[A-Z]/.test(n) ? 'x' + n : n; return RESERVED.has(l) ? l + '_' : l; };
/** `Number` and `BigInt` refuse a signed hex literal such as `-0x10`. */
const int = (s: string): bigint => { const t = s.replaceAll('_', ''); return t.startsWith('-') ? -BigInt(t.slice(1)) : BigInt(t); };
const u32 = (s: string) => Number(BigInt.asUintN(32, int(s)));
const TY: Record<string, T> = { i32: 'u32', i64: 'u64', v128: 'vec' };
const blood = (t: T) => (t === 'vec' ? 'simd<u8, 16>' : t);
const zero = (t: T) => (t === 'vec' ? 'std.simd.u8x16.splat(0)' : '0');

// Stack-style `value (local.set $x)` becomes the folded form.
const fold = (n: Node): Node => { if (!Array.isArray(n)) return n; const r: Node[] = []; for (const x of n.map(fold)) { if (Array.isArray(x) && ['local.set', 'global.set', 'drop'].includes(x[0] as string) && x.length === (x[0] === 'drop' ? 1 : 2)) r.push([...x, r.pop()!]); else r.push(x); } if (r[0] === 'if' && typeof r[1] === 'string') return ['block', r[1], ...r.filter(x => Array.isArray(x) && x[0] === 'result'), ['if', ...r.slice(2)]]; return r; };
let forms: Node[][] = [];
const funcs = new Map<string, Node[]>(), imports = new Set<string>(), exports = new Map<string, string>(), globals = new Map<string, { t: T; init: string }>();
const consts = new Map<string, string>(); let table: string[] = []; const data: [number, number[]][] = [];
const bytesOf = (lit: string) => { const o: number[] = []; const s = lit.slice(1, -1); for (let i = 0; i < s.length; i++) { if (s[i] !== '\\') { o.push(...new TextEncoder().encode(s[i])); continue; } const c = s[i + 1]; const esc: any = { n: 10, t: 9, r: 13, '"': 34, "'": 39, '\\': 92 }; if (c in esc) { o.push(esc[c]); i++; } else { o.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; } } return o; };
const decl = (f: Node[], k: string) => f.filter(x => Array.isArray(x) && x[0] === k) as Node[][];
const pairs = (ds: Node[][]) => ds.flatMap(d => (String(d[1]).startsWith('$') ? [[d[1], TY[d[2] as string]]] : d.slice(1).map((t, i) => ['$p' + i, TY[t as string]]))) as [string, T][];
const resultOf = (f: Node[]) => { const r = decl(f, 'result')[0]; return r ? TY[r[1] as string] : undefined; };
const importSig: Record<string, T | undefined> = {};

const every = (n: Node, f: (n: Node[]) => boolean): boolean => !Array.isArray(n) || (f(n) && n.every(x => every(x, f)));
const jumpsTo = (n: Node, label: string) => !every(n, x => !(/^br/.test(String(x[0])) && x.includes(label)));
const SETS = ['local.set', 'local.tee', 'global.set'];
/** `$x = $x + 1` or another fixed step: gives the name and the direction. */
const step = (n: Node): [string, string] | undefined => {
  if (!Array.isArray(n) || !SETS.includes(n[0] as string) || !Array.isArray(n[2])) return undefined;
  const [op, a, b] = n[2] as Node[];
  const by = Array.isArray(b) && b[0] === 'i32.const' ? u32(b[1] as string) : 0;
  return (op === 'i32.add' || op === 'i32.sub') && Array.isArray(a) && /^(local|global)\.get$/.test(a[0] as string) && a[1] === n[1] && by > 0 && by <= 64 ? [n[1] as string, op] : undefined;
};
/** The loop body without the branches that always leave the loop: what they set starts no new round. */
const staying = (label: string, body: Node[]): Node[] => {
  const inside = new Set([label]);
  every(body, n => { if ((n[0] === 'block' || n[0] === 'loop') && typeof n[1] === 'string') inside.add(n[1]); return true; });
  const leaves = (n: Node[]) => { const last = n.at(-1); return (n[0] === 'then' || n[0] === 'else') && Array.isArray(last) && (last[0] === 'br' || last[0] === 'return') && every(n, x => !/^br/.test(String(x[0])) || !x.some(y => inside.has(y as string))); };
  const cut = (n: Node): Node => (!Array.isArray(n) ? n : leaves(n) ? [n[0]] : n.map(cut));
  return body.map(cut);
};
/** Each round of the loop moves one variable a step further the same way. Any other loop could stand still. */
const advances = (label: string, all: Node[]): boolean => {
  const body = staying(label, all);
  return body.some((n, i) => {
    const s = step(n);
    if (!s || body.slice(0, i).some(x => jumpsTo(x, label))) return false;
    if (globals.has(s[0]) && !every(body, x => !String(x[0]).startsWith('call'))) return false;
    return every(body, x => !SETS.includes(x[0] as string) || x[1] !== s[0] || step(x)?.[1] === s[1]);
  });
};
/** Functions with a loop that can stop, or that call one: when fuel is out, their callers leave too, with no look at the answer. */
let stoppers = new Set<string>();
const canStop = (n: Node[]) => n[0] === 'call_indirect' || (n[0] === 'call' && stoppers.has(n[1] as string));
/** Reads the written functions, so that a loop in a branch that is never taken does not count. */
function findStoppers(written: Map<string, string>) {
  const calls = new Map([...written].map(([n, s]) => [n, new Set([...s.matchAll(/\b(\w+)\(mut m, mut g/g)].map(x => x[1]))]));
  stoppers = new Set([...written].filter(([n, s]) => s.includes('g.fuel -= 1') || calls.get(n)!.has('dispatch')).map(([n]) => n));
  for (let before = -1; before !== stoppers.size; ) {
    before = stoppers.size;
    const names = new Set([...stoppers].map(name));
    for (const [n, c] of calls) if ([...c].some(x => names.has(x))) stoppers.add(n);
  }
}
type Loop = { id: number; labels: Map<string, 'break' | 'continue'>; escapes: Set<number> };
class Fn {
  lines: string[] = []; loops: Loop[] = []; count = 0; jump = false; codes = new Map<string, number>(); tail = new Set<string>(); inline = new Map<string, string>();
  results = new Map<string, string>(); locals = new Map<string, T>();
  constructor(readonly n: string, readonly f: Node[], readonly result: T | undefined) {}
  as(v: Val, t: T): string {
    if (v.t === t) return v.s;
    if (v.t === 'bool' && t === 'u32') return `(if ${v.s} { 1u32 } else { 0u32 })`;
    if (v.t === 'u32' && t === 'bool') return /^\d+$/.test(v.s) ? String(v.s !== '0') : `(${v.s} != 0)`;
    if (v.t === 'mask' && t === 'vec') return `std.simd.u8x16.select(${v.s}, std.simd.u8x16.splat(255), std.simd.u8x16.splat(0))`;
    if (v.t === 'vec' && t === 'mask') return `(${v.s} >= std.simd.u8x16.splat(128))`;
    throw Error(`${this.n}: ${v.t} to ${t}`);
  }
  /** Every round costs fuel, so that time is bounded. Only a loop that could stand still looks at what is left. */
  cost(label: string, body: Node[]): string[] { return advances(label, body) ? ['g.fuel = g.fuel.saturating_sub(1)'] : [...this.leave(), 'g.fuel -= 1']; }
  leave(): string[] { return ['if g.fuel == 0 {', this.result ? `return ${zero(this.result)}` : 'return', '}']; }
  temp(v: Val): Val { const t = v.t === 'bool' ? 'u32' : v.t === 'mask' ? 'vec' : v.t; const n = 't' + this.count++; this.lines.push(`let ${n}: ${blood(t)} = ${this.as(v, t)}`); return { s: n, t, fixed: true }; }
  /** Evaluates operands in order. When a later one needs statements, earlier ones move into temporaries first. */
  operands(ns: Node[]): Val[] {
    const vs: Val[] = [];
    for (const n of ns) {
      const at = this.lines.length; const v = this.expr(n);
      if (this.lines.length > at) { const later = this.lines.splice(at); vs.forEach((x, i) => { if (!x.fixed) vs[i] = this.temp(x); }); this.lines.push(...later); }
      vs.push(v);
    }
    return vs;
  }
  sub(f: () => boolean): [string[], boolean] { const save = this.lines; this.lines = []; const end = f(); const r = this.lines; this.lines = save; return [r, end]; }
  addr(n: Node[]): { at: string; rest: Val[] } { const off = Number((n.find(x => typeof x === 'string' && x.startsWith('offset=')) as string | undefined)?.slice(7) ?? 0); const vs = this.operands(n.slice(1).filter(Array.isArray)); const a = this.as(vs[0], 'u32'); const c = /^(\d+)$/.exec(a); return { at: c ? String(Number(c[1]) + off) : `${a}.to_u64()${off ? ' + ' + off : ''}`, rest: vs.slice(1) }; }
  expr(n: Node): Val {
    if (!Array.isArray(n)) throw Error(`${this.n}: atom ${n}`);
    const op = n[0] as string; const [ty, act] = op.split('.');
    switch (op) {
      case 'i32.const': return { s: String(u32(n[1] as string)), t: 'u32', fixed: true };
      case 'i64.const': return { s: String(BigInt.asUintN(64, int(n[1] as string))), t: 'u64', fixed: true };
      case 'local.get': return { s: name(n[1] as string), t: this.locals.get(n[1] as string)! };
      case 'global.get': { const c = consts.get(n[1] as string); return c !== undefined ? { s: String(u32(c)), t: 'u32', fixed: true } : { s: 'g.' + name(n[1] as string), t: globals.get(n[1] as string)!.t }; }
      case 'local.tee': { this.stmt(['local.set', n[1], n[2]]); return { s: name(n[1] as string), t: this.locals.get(n[1] as string)! }; }
      case 'memory.size': return { s: '(m.len() >> 16).to_u32()', t: 'u32' };
      case 'memory.grow': this.operands(n.slice(1)); return { s: '4294967295', t: 'u32', fixed: true };
      case 'call': { const r = this.call(n); const v = this.temp({ s: r.s, t: r.t! }); if (canStop(n)) this.lines.push(...this.leave()); return v; }
      case 'select': { const [a, b, c] = this.operands(n.slice(1)).map((v, i) => (i < 2 && /^\d+$/.test(v.s) ? { ...v, s: v.s + v.t } : v)); return { s: `(if ${this.as(c, 'bool')} { ${this.as(a, a.t === 'bool' ? 'u32' : a.t)} } else { ${this.as(b, a.t === 'bool' ? 'u32' : a.t)} })`, t: a.t === 'bool' ? 'u32' : a.t }; }
      case 'br_if': { const [a, c] = this.operands(n.slice(2)); const v = this.temp(a); const [b] = this.sub(() => { this.lines.push(`${this.results.get(n[1] as string)} = ${v.s}`); this.go(n[1] as string); return true; }); this.lines.push(`if ${this.as(c, 'bool')} {`, ...b, '}'); return v; }
      case 'block': case 'loop': case 'if': {
        const res = n.find(x => Array.isArray(x) && x[0] === 'result') as Node[]; const t = TY[res[1] as string]; const r = 'r' + this.count++; this.lines.push(`let ${r}: ${blood(t)} = ${zero(t)}`);
        if (op === 'block') { const label = typeof n[1] === 'string' ? n[1] : '$_' + this.count; this.results.set(label, r); this.block(label, n.slice(typeof n[1] === 'string' ? 2 : 1).filter(x => x !== res), r, t); }
        else if (op === 'loop') { const label = typeof n[1] === 'string' ? n[1] : '$_' + this.count; const b = n.slice(typeof n[1] === 'string' ? 2 : 1).filter(x => x !== res); this.loop([[label, 'continue']], () => this.valueBody(b, r, t), this.cost(label, b)); }
        else { const [, cond, then, other] = n.filter(x => x !== res) as Node[][]; this.branchy(cond, b => this.valueBody(b, r, t), then, other); }
        return { s: r, t, fixed: true };
      }
    }
    if (act?.startsWith('load')) {
      const { at } = this.addr(n);
      const L: Record<string, string> = { load8_u: `m[${at}]`, load8_s: `m[${at}].to_i8().to_i32()`, load16_u: `std.bytes.load_u16_le(m, ${at})`, load16_s: `std.bytes.load_u16_le(m, ${at}).to_i16().to_i32()`, load32_u: `std.bytes.load_u32_le(m, ${at})` };
      if (act === 'load') return ty === 'v128' ? { s: `std.simd.u8x16.load(m, ${at})`, t: 'vec' } : { s: `std.bytes.load_${ty === 'i32' ? 'u32' : 'u64'}_le(m, ${at})`, t: TY[ty] };
      if (!L[act]) throw Error(op); return { s: `${L[act]}.to_${TY[ty]}()`, t: TY[ty] };
    }
    const vs = this.operands(n.slice(1));
    const fixed = vs.every(v => v.fixed);
    if (ty === 'i8x16' || ty === 'v128') {
      const V = (i: number) => this.as(vs[i], 'vec'); const cmp: any = { eq: '==', ne: '!=', le_u: '<=', ge_u: '>=', lt_u: '<', gt_u: '>' };
      if (cmp[act]) return { s: `(${V(0)} ${cmp[act]} ${V(1)})`, t: 'mask', fixed };
      if (act === 'gt_s' || act === 'lt_s') return { s: `((${V(0)} ^ std.simd.u8x16.splat(128)) ${act === 'gt_s' ? '>' : '<'} (${V(1)} ^ std.simd.u8x16.splat(128)))`, t: 'mask', fixed };
      if (act === 'splat') return { s: `std.simd.u8x16.splat(${/^\d+$/.test(vs[0].s) ? Number(vs[0].s) & 255 : this.as(vs[0], 'u32') + '.to_u8()'})`, t: 'vec', fixed };
      if (act === 'sub' || act === 'add') return { s: `(${V(0)} ${act === 'sub' ? '-' : '+'} ${V(1)})`, t: 'vec', fixed };
      if (act === 'bitmask') return { s: `${this.as(vs[0], 'mask')}.bitmask()`, t: 'u32', fixed };
      if (act === 'any_true') return { s: vs[0].t === 'mask' ? `${vs[0].s}.any()` : `(${V(0)} != std.simd.u8x16.splat(0)).any()`, t: 'bool', fixed };
      const bit: any = { and: '&', or: '|', xor: '^' }; const both = vs.every(v => v.t === 'mask');
      if (bit[act]) return { s: `(${both ? vs[0].s : V(0)} ${bit[act]} ${both ? vs[1].s : V(1)})`, t: both ? 'mask' : 'vec', fixed };
      throw Error(op);
    }
    const t = TY[ty]; const N = (i: number) => this.as(vs[i], t); const lit = (i: number) => /^\d+$/.test(vs[i].s) ? vs[i].s + t : N(i);
    const bin: any = { add: '+', sub: '-', mul: '*', div_u: '/', rem_u: '%', shl: '<<', shr_u: '>>' };
    if (bin[act]) return { s: `(${lit(0)} ${bin[act]} ${N(1)})`, t, fixed };
    if (act === 'shr_s') return { s: `(${N(0)}.to_i${ty.slice(1)}() >> ${lit(1)}.to_i${ty.slice(1)}()).to_${t}()`, t, fixed };
    if (act === 'and' || act === 'or') { if (vs.every(v => v.t === 'bool')) return { s: `(${vs[0].s} ${act === 'and' ? '&&' : '||'} ${vs[1].s})`, t: 'bool', fixed }; return { s: `(${lit(0)} ${act === 'and' ? '&' : '|'} ${N(1)})`, t, fixed }; }
    if (act === 'xor') return { s: `(${lit(0)} ^ ${N(1)})`, t, fixed };
    if (act === 'rotl') return { s: `${lit(0)}.rotate_left(${N(1)})`, t, fixed };
    const un: any = { clz: 'leading_zeros', ctz: 'trailing_zeros', popcnt: 'popcount' };
    if (un[act]) return { s: `${lit(0)}.${un[act]}()`, t, fixed };
    if (act === 'eqz') return { s: vs[0].t === 'bool' ? `!${vs[0].s}` : /^\d+$/.test(vs[0].s) ? String(vs[0].s === '0') : `(${N(0)} == 0)`, t: 'bool', fixed };
    if (act === 'extend_i32_u' && /^\d+$/.test(vs[0].s)) return { s: vs[0].s, t: 'u64', fixed: true };
    if (act === 'extend_i32_u') return { s: `${this.as(vs[0], 'u32')}.to_u64()`, t: 'u64', fixed };
    if (act === 'wrap_i64') return { s: `${vs[0].s}.to_u32()`, t: 'u32', fixed };
    if (act === 'extend8_s') return { s: `${N(0)}.to_i8().to_i32().to_u32()`, t, fixed };
    const m = /^(eq|ne|lt|le|gt|ge)(_[us])?$/.exec(act); if (!m) throw Error(`${this.n}: ${op}`);
    const sym = ({ eq: '==', ne: '!=', lt: '<', le: '<=', gt: '>', ge: '>=' } as any)[m[1]]; const sg = m[2] === '_s';
    const side = (i: number) => (sg ? `${lit(i)}.to_i${ty.slice(1)}()` : i === 0 ? lit(0) : N(i));
    return { s: `(${side(0)} ${sym} ${side(1)})`, t: 'bool', fixed };
  }
  call(n: Node[]): { s: string; t?: T } {
    const callee = n[1] as string; const vs = this.operands(n.slice(2)); const ps = imports.has(callee) ? vs.map(() => 'u32' as T) : pairs(decl(funcs.get(callee)!, 'param')).map(p => p[1]);
    return { s: `${name(callee)}(mut m, mut g${vs.map((v, i) => ', ' + this.as(v, ps[i])).join('')})`, t: imports.has(callee) ? importSig[callee] : resultOf(funcs.get(callee)!) };
  }
  go(label: string): void {
    if (/^\d+$/.test(label)) throw Error(this.n + ': numeric label');
    if (this.tail.has(label)) { this.lines.push('return'); return; }
    const at = this.loops.findLastIndex(l => l.labels.has(label)); if (at < 0) throw Error(this.n + ' label ' + label);
    const act = this.loops[at].labels.get(label)!;
    if (at === this.loops.length - 1) { this.lines.push(act); return; }
    const key = this.loops[at].id + act; if (!this.codes.has(key)) this.codes.set(key, this.codes.size + 1); const code = this.codes.get(key)!;
    this.jump = true; this.lines.push(`j = ${code}`, 'break'); for (let i = at + 1; i < this.loops.length; i++) this.loops[i].escapes.add(code);
  }
  /** Runs `body` as one Blood loop that several labels share, then forwards jumps that leave it. */
  loop(labels: [string, 'break' | 'continue'][], body: () => boolean, cost: string[] = []): boolean {
    const l: Loop = { id: this.count++, labels: new Map(labels), escapes: new Set() }; this.loops.push(l);
    const [b, end] = this.sub(body); this.loops.pop(); if (!end) b.push('break');
    b.unshift(...cost);
    this.lines.push('while true {', ...b, '}'); const outer = this.loops.at(-1);
    for (const code of l.escapes) { const key = [...this.codes].find(([, c]) => c === code)![0]; const here = outer && key.startsWith(outer.id + (key.endsWith('break') ? 'break' : 'continue')) && key === outer.id + (key.endsWith('break') ? 'break' : 'continue'); this.lines.push(`if j == ${code} {`, ...(here ? ['j = 0', key.endsWith('break') ? 'break' : 'continue'] : ['break']), '}'); }
    return false;
  }
  targets(ns: Node[], label: string): boolean { return ns.some(n => Array.isArray(n) && ((/^br/.test(String(n[0])) && n.includes(label)) || this.targets(n, label))); }
  block(label: string, body: Node[], r?: string, t?: T, tail = false): boolean {
    const run = () => (r ? this.valueBody(body, r, t!) : this.body(body, tail));
    if (!this.targets(body, label)) return run();
    if (tail && !r && this.result === undefined) { this.tail.add(label); const e = this.body(body, true); this.tail.delete(label); return e; }
    const only = body.length === 1 && Array.isArray(body[0]) && body[0][0] === 'loop' && !r ? body[0] as Node[] : undefined;
    if (only) { const inner = typeof only[1] === 'string' ? only[1] : ''; return this.loop([[label, 'break'], ...(inner ? [[inner, 'continue'] as [string, 'continue']] : [])], () => this.body(only.slice(inner ? 2 : 1), false), inner && this.targets(only, inner) ? this.cost(inner, only.slice(2) as Node[]) : []); }
    return this.loop([[label, 'break']], run);
  }
  valueBody(ns: Node[], r: string, t: T): boolean { if (this.body(ns.slice(0, -1), false)) return true; const last = ns.at(-1) as Node[]; if (['br', 'return', 'unreachable'].includes(last[0] as string)) return this.stmt(last); this.lines.push(`${r} = ${this.as(this.expr(last), t)}`); return false; }
  body(ns: Node[], tail: boolean): boolean { for (let i = 0; i < ns.length; i++) if (this.stmt(ns[i] as Node[], tail && i === ns.length - 1)) return true; return false; }
  branchy(cond: Node[], run: (b: Node[]) => boolean, then: Node[], other?: Node[]): boolean {
    const c = this.as(this.expr(cond), 'bool'); const [a, ea] = this.sub(() => run(then.slice(1))); const [b, eb] = other ? this.sub(() => run(other.slice(1))) : [[], false];
    if (c === 'true') { this.lines.push(...a); return ea; }
    if (c === 'false') { this.lines.push(...b); return !!other && eb; }
    this.lines.push(`if ${c} {`, ...a, ...(b.length ? ['} else {', ...b] : []), '}'); return !!other && ea && eb;
  }
  /** Returns true when control never continues past the statement. */
  stmt(n: Node[], tail = false): boolean {
    const op = n[0] as string;
    switch (op) {
      case 'nop': return false;
      case 'local.set': { const t = this.locals.get(n[1] as string)!; const v = this.as(this.expr(n[2]), t); this.lines.push(`${name(n[1] as string)} = ${v}`); return false; }
      case 'global.set': { if (consts.has(n[1] as string)) { const v = this.expr(n[2]); if (!v.fixed) this.lines.push(`let _ = ${this.as(v, v.t === 'bool' ? 'u32' : v.t)}`); return false; } const v = this.as(this.expr(n[2]), globals.get(n[1] as string)!.t); this.lines.push(`g.${name(n[1] as string)} = ${v}`); return false; }
      case 'drop': { const v = this.expr(n[1]); if (!v.fixed) this.lines.push(`let _ = ${this.as(v, v.t === 'bool' ? 'u32' : v.t)}`); return false; }
      case 'call': { const c = this.call(n); this.lines.push(c.t ? `let _ = ${c.s}` : c.s, ...(canStop(n) ? this.leave() : [])); return false; }
      case 'call_indirect': { const v = this.operands(n.slice(1).filter(x => Array.isArray(x) && !['type', 'param', 'result'].includes(x[0] as string))); this.lines.push(`dispatch(mut m, mut g, ${this.as(v.at(-1)!, 'u32')})`, ...this.leave()); return false; }
      case 'return': if (n[1] && !this.result) { this.stmt(n[1] as Node[]); this.lines.push('return'); return true; } this.lines.push(n[1] ? `return ${this.as(this.expr(n[1]), this.result!)}` : 'return'); return true;
      case 'unreachable': this.lines.push(this.result ? `return ${zero(this.result)}` : 'return'); return true;
      case 'block': { const label = typeof n[1] === 'string' ? n[1] : '$_'; return this.block(label, n.slice(typeof n[1] === 'string' ? 2 : 1), undefined, undefined, tail); }
      case 'loop': { const label = typeof n[1] === 'string' ? n[1] : ''; const b = n.slice(label ? 2 : 1); return label && this.targets(b, label) ? this.loop([[label, 'continue']], () => this.body(b, false), this.cost(label, b)) : this.body(b, tail); }
      case 'if': return this.branchy(n[1] as Node[], b => this.body(b, tail), n[2] as Node[], n[3] as Node[] | undefined);
      case 'br': { if (n[2]) this.lines.push(`${this.results.get(n[1] as string)} = ${this.as(this.expr(n[2]), 'u32')}`); this.go(n[1] as string); return true; }
      case 'br_if': { const v = n.length > 3 ? this.operands(n.slice(2)) : [this.expr(n[2])]; const [b] = this.sub(() => { if (v.length > 1) this.lines.push(`${this.results.get(n[1] as string)} = ${this.as(v[0], 'u32')}`); this.go(n[1] as string); return true; }); this.lines.push(`if ${this.as(v.at(-1)!, 'bool')} {`, ...b, '}'); return false; }
      case 'br_table': { const ls = n.slice(1).filter(x => typeof x === 'string') as string[]; const v = this.as(this.expr(n.at(-1)!), 'u32'); this.lines.push(`match ${v} {`); ls.forEach((l, i) => { const [b] = this.sub(() => { this.go(l); return true; }); this.lines.push(`${i === ls.length - 1 ? '_' : i} => {`, ...b, '}'); }); this.lines.push('}'); return true; }
      case 'memory.copy': { const [a, b, c] = this.operands(n.slice(1)).map(v => this.as(v, 'u32')); this.lines.push(`copy(mut m, ${a}, ${b}, ${c})`); return false; }
      case 'memory.fill': { const [a, b, c] = this.operands(n.slice(1)).map(v => this.as(v, 'u32')); this.lines.push(`fill(mut m, ${a}, ${b}, ${c})`); return false; }
    }
    if (op.includes('.store')) { const { at, rest } = this.addr(n); const [ty, act] = op.split('.'); const v = this.as(rest[0], TY[ty]);
      this.lines.push(ty === 'v128' ? `std.simd.u8x16.store(${v}, mut m, ${at})` : act === 'store8' ? `m[${at}] = (${v}${/^\d+$/.test(v) ? TY[ty] : ''}).to_u8()` : act === 'store16' ? `std.bytes.store_u16_le_slice(mut m, ${at}, (${v}${/^\d+$/.test(v) ? TY[ty] : ''}).to_u16())` : `std.bytes.store_${ty === 'i32' || act === 'store32' ? 'u32' : 'u64'}_le_slice(mut m, ${at}, ${v}${act === 'store32' ? '.to_u32()' : ''})`); return false; }
    const v = this.expr(n); if (!v.fixed) this.lines.push(`let _ = ${this.as(v, v.t === 'bool' ? 'u32' : v.t)}`); return false;
  }
  emit(): string {
    const ps = pairs(decl(this.f, 'param')), ls = pairs(decl(this.f, 'local')); for (const [n, t] of [...ps, ...ls]) this.locals.set(n, t);
    const body = this.f.filter(x => Array.isArray(x) && !['param', 'result', 'local', 'type'].includes(x[0] as string)) as Node[]; const text = JSON.stringify(body);
    const isValue = (x: Node[]) => x.some(y => Array.isArray(y) && y[0] === 'result') || /^(local|global)\.get$|\.const$|^select$|^local\.tee$/.test(x[0] as string) || (/^(i32|i64|v128|i8x16)\./.test(x[0] as string) && !/store/.test(x[0] as string)) || (x[0] === 'call' && !!(imports.has(x[1] as string) ? importSig[x[1] as string] : resultOf(funcs.get(x[1] as string)!)));
    const at = body.findLastIndex(x => isValue(x as Node[]));
    let end: boolean; if (this.result && at >= 0 && at < body.length - 1 && !['return', 'unreachable', 'br'].includes((body.at(-1) as Node[])[0] as string)) { end = this.body(body.slice(0, at), false); if (!end) { const v = this.temp(this.expr(body[at])); end = this.body(body.slice(at + 1), false); if (!end) this.lines.push(this.as(v, this.result)); } }
    else if (this.result) { const last = body.at(-1) as Node[]; if (['return', 'unreachable', 'br'].includes(last[0] as string)) end = this.body(body, false); else { end = this.body(body.slice(0, -1), false); if (!end) this.lines.push(this.as(this.expr(last), this.result)); } } else end = this.body(body, true);
    const written = (n: string) => text.includes(`["local.set","${n}"`) || text.includes(`["local.tee","${n}"`);
    const head = [`@overflow(wrap)`, `priv fn ${name(this.n)}(mut m: [u8], mut g: G${ps.map(([n, t]) => `, ${name(n)}: ${blood(t)}`).join('')})${this.result ? ` -> ${blood(this.result)}` : ''} {`,
      ...ps.filter(([n]) => written(n)).map(([n, t]) => `let ${name(n)}: ${blood(t)} = ${name(n)}`), ...ls.filter(([n]) => text.includes(`"${n}"`)).map(([n, t]) => `let ${name(n)}: ${blood(t)} = ${zero(t)}`), ...(this.jump ? ['let j: u32 = 0'] : [])];
    let depth = 0; return [...head, ...this.lines, '}'].map(l => { if (l.startsWith('}')) depth--; const s = '    '.repeat(depth) + l; if (l.endsWith('{') ) depth++; return s; }).join('\n');
  }
}
/** Lexers that loop for ever, each repaired at the place where it stands still.
 *  Three do so for ever on a vertical tab or a form feed: their "is a blank" test knows both, the skip that follows
 *  only space and tab. The byte at hand is known to be a blank, so skipping from the next one changes nothing for those two. */
const skip = (from: string) => ['call', '$lexSkipSpaceAt', ['local.get', from]];
const skipNext = (from: string) => ['call', '$lexSkipSpaceAt', ['i32.add', ['local.get', from], ['i32.const', '1']]];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `if lexIsSpace($c) then $ptr = skip($lhs)` */
const afterTest = (n: Node[]): Node[] | undefined => {
  const then = n[2] as Node[];
  if (n[0] !== 'if' || !same(n[1], ['call', '$lexIsSpace', ['local.get', '$c']]) || !same(then?.[1], ['global.set', '$ptr', skip('$lhs')])) return undefined;
  return [n[0], n[1], [then[0], ['global.set', '$ptr', skipNext('$lhs')], ...then.slice(2)], ...n.slice(3)];
};

/** Above 512 open tags the mode stack is full: a directive cannot be entered, and the step would start again at its `@`.
 *  The `@` is text there. */
const fullStack = (n: Node[]): Node[] | undefined => {
  const push = (n[2] as Node[])?.[1] as Node[];
  if (n[0] !== 'if' || !same(n[1], ['i32.eq', ['local.get', '$act'], ['i32.const', '2']]) || push?.[1] !== '$jsxPush') return undefined;
  const ptr = ['global.get', '$ptr'], next = ['i32.add', ptr, ['i32.const', '1']];
  const plain = [['call', '$jsxEmit', textKind(funcs.get('$jsxContentStep')!), ptr, next], ['global.set', '$ptr', next]];
  return ['if', n[1], ['then', ['if', ['i32.lt_u', ['global.get', '$jsxSp'], ['i32.const', '512']], ['then', push], ['else', ...plain]], ['return']]];
};
/** The kind that a run of text gets: the first argument of the first `$jsxEmit`. */
const textKind = (n: Node): Node | undefined => {
  if (!Array.isArray(n)) return undefined;
  if (n[0] === 'call' && n[1] === '$jsxEmit') return n[2];
  for (const x of n) { const k = textKind(x); if (k) return k; }
  return undefined;
};

const STUCK: Record<string, (n: Node[]) => Node[] | undefined> = {
  $hlRst: afterTest,
  $hlAsciidoc: afterTest,
  $jsxContentStep: fullStack,
  $markoValueEnd: n => (same(n, ['local.set', '$q', skip('$p')]) ? ['local.set', '$q', skipNext('$p')] : undefined),
};

function unstick([name, fix]: [string, (n: Node[]) => Node[] | undefined]) {
  let found = 0;
  const walk = (n: Node): Node => {
    if (!Array.isArray(n)) return n;
    const fixed = fix(n);
    if (!fixed) return n.map(walk);
    found++;
    return fixed;
  };
  const body = funcs.get(name)!.map(walk);
  if (found !== 1) throw Error(`${name}: ${found} places to fix, expected 1: has the source changed?`);
  funcs.set(name, body);
}

/** Replaced by a function of the same name in runtime.blood: the original grows memory and traps. */
const REPLACED = ['$ensureCap'];

/** What Pierre saves between two lines (`$lvCaptureBlob`): its globals, and where the stacks and the memory of the lexers are.
 *  `colors/image.blood` saves the same in a shorter form. */
function saved(): string {
  const all: Node[][] = [];
  every(funcs.get('$lvCaptureBlob')!, n => { all.push(n); return true; });
  // `close` always sets the kind that a line takes over from the one before to the same value.
  const words = all.filter(n => n[0] === 'i32.store' && Array.isArray(n.at(-1)) && (n.at(-1) as Node[])[0] === 'global.get').map(n => name((n.at(-1) as Node[])[1] as string)).filter(n => n !== 'recCarryHl');
  const copies = all.filter(n => n[0] === 'memory.copy');
  const address = (n: Node): number[] => (!Array.isArray(n) ? [] : n[0] === 'i32.const' ? [u32(n[1] as string)] : n.slice(1).flatMap(address));
  const from = copies.map(n => address(n[2]));
  if (words.length !== 42 || copies.length !== 8 || from.some((x, i) => x.length !== (i === 2 ? 0 : 1))) throw Error(`$lvCaptureBlob has changed: ${words.length} words, places ${JSON.stringify(from)}`);
  const regs = copies.slice(0, 2).map(n => [address(n[2])[0], address(n[3])[0]]);
  const at = regs.flatMap(([a, size]) => Array.from({ length: size / 4 }, (_, i) => a + 4 * i));
  const count = words.length + at.length;
  const places = ['TEMPLATES', '', 'INSIDES', 'BRACKETS', 'TAGS', 'LOCALS'].map((n, i) => [n, from[i === 0 ? 3 : i + 2]?.[0]]).filter(([n]) => n);
  return `${HEAD}namespace monacula.colors.gen\n\npub const WORDS: u64 = ${count}\n${places.map(([n, a]) => `pub const ${n}: u64 = ${a}`).join('\n')}\n
@inline(always)\npub fn words(m: [u8], g: G) -> [u32; ${count}] {\n    [${words.map(w => `g.${w}`).join(', ')}, ${at.map(a => `std.bytes.load_u32_le(m, ${a})`).join(', ')}]\n}\n
pub fn set_words(mut m: [u8], mut g: G, w: [u32]) {\n${words.map((n, i) => `    g.${n} = w[${i}]`).join('\n')}\n    for i in 0..${at.length}u64 { std.bytes.store_u32_le_slice(mut m, REGISTERS[i], w[${words.length} + i]) }\n}\npriv const REGISTERS: [u64; ${at.length}] = [${at.join(', ')}]\n`;
}

const HEAD = '// Generated by colors/tools/gen.ts from @pierre/highlights (Apache-2.0). Do not edit.\n// Changes to the original: see colors/tools/wat2blood.ts.\n';
const LIMIT = 480; // about 500 lines per file
function lexers(head: string, parts: string[]): [string, string][] {
  const files: string[][] = [[]]; let size = 0;
  for (const p of parts) { const k = p.split('\n').length; if (size + k > LIMIT && size) { files.push([]); size = 0; } files.at(-1)!.push(p); size += k; }
  return files.map((f, i) => [`lex_${String(i).padStart(3, '0')}.blood`, head + f.join('\n\n').replaceAll('priv fn', 'pub fn') + '\n']);
}

/** Which function lexes which of the languages, as arms of a `match`. */
function arms(table: string[], lexes: (f: string, lang: number) => boolean): string {
  const by = new Map<string, number[]>();
  table.forEach((f, i) => { if (f !== table[0] && lexes(f, i)) (by.get(f) ?? by.set(f, []).get(f)!).push(i); });
  return [...by].map(([f, is]) => `        ${is.join(' | ')} => ${name(f)}(mut m, mut g)`).join('\n');
}

/** The generated files of the core and of the add-on, by name. One call per process. `core` lists the numbers of the languages
 *  that must be in the core. A language whose lexer they need anyway is there too.
 *  `twins` are those that have a lexer of our own for every place: `dispatch` leaves them to the type of the engine. */
export function translate(src: TransformedWat, wanted: number[], twins: number[]): { core: Map<string, string>; more: Map<string, string> } {
forms = (fold(parse(src.code)) as Node[]).slice(1) as Node[][];
const core = new Map<string, string>(), more = new Map<string, string>();
let anon = 0; let inputPtr = 0;
for (const f of forms) {
  if (f[0] === 'import') imports.add((f[3] as Node[])[1] as string);
  else if (f[0] === 'func') { let i = 1; let n = typeof f[1] === 'string' ? f[i++] as string : undefined; const e = f.find(x => Array.isArray(x) && x[0] === 'export') as Node[] | undefined; n ??= '$' + (e ? JSON.parse(e[1] as string) : 'anon' + anon++); if (e) exports.set(JSON.parse(e[1] as string), n); funcs.set(n, f.slice(i).filter(x => !(Array.isArray(x) && x[0] === 'export'))); }
  else if (f[0] === 'global') { const e = f.find(x => Array.isArray(x) && x[0] === 'export') as Node[]; const val = (f.at(-1) as Node[])[1] as string; if (e) { if (e[1] === '"inputPtr"') inputPtr = Number(val); continue; } const ty = f[2]; if (Array.isArray(ty)) globals.set(f[1] as string, { t: TY[ty[1] as string], init: val }); else consts.set(f[1] as string, val); }
  else if (f[0] === 'table') table = (f.at(-1) as Node[]).slice(1) as string[];
  else if (f[0] === 'elem') table = f.filter(x => typeof x === 'string' && x.startsWith('$')) as string[];
  else if (f[0] === 'data') data.push([Number((f[1] as Node[])[1]), f.slice(2).flatMap(x => bytesOf(x as string))]);
  else if (!['type', 'memory', 'export'].includes(f[0] as string)) throw Error('form ' + f[0]);
}
globals.delete('$tokens'); consts.set('$tokens', '2'); // byte records only: no HTML, UTF-16 lines or live documents
Object.entries(STUCK).forEach(unstick);
const roots = ['$streamChunk', '$recStreamEnd', '$lvStackBase', '$lvStackPrefix', '$lvResetCaptured'];
const used = new Set<string>(); const usedG = new Set<string>(); let called = [0, ...wanted].map(i => table[i]);
const reach = (n: string) => { if (used.has(n)) return; used.add(n); if (imports.has(n)) return; const f = funcs.get(n); if (!f) throw Error('no func ' + n); const w = (x: Node) => { if (!Array.isArray(x)) return; if (x[0] === 'call') reach(x[1] as string); if (x[0] === 'call_indirect') called.forEach(reach); if (x[0] === 'global.get' || x[0] === 'global.set') usedG.add(x[1] as string); x.forEach(w); }; w(f); };
roots.forEach(reach);
const inCore = new Set(used); called = table; table.forEach(reach);

for (const f of forms) if (f[0] === 'import') { const d = f[3] as Node[]; importSig[d[1] as string] = resultOf(d); }

const write = () => new Map([...funcs].filter(([n]) => used.has(n) && !REPLACED.includes(n)).map(([n, f]) => [n, new Fn(n, f, resultOf(f)).emit()]));
findStoppers(write());
const written = [...write()];
/** Those that can meet a language of the add-on: a type says where its lexers are. */
const open = new Set(['dispatch']);
for (let before = 0; before !== open.size;) { before = open.size; for (const [n, s] of written) if ([...s.matchAll(/\b(\w+)\(mut m, mut g/g)].some(x => open.has(x[1]))) open.add(name(n)); }
const openNames = new RegExp(`\\b(${[...open].join('|')})\\(mut m`, 'g');
for (const p of written) p[1] = p[1].replace(new RegExp(`fn (${[...open].join('|')})\\(mut m`), 'fn $1<L: monacula.colors.Lexer>(mut m').replace(openNames, '$1<L>(mut m');
// The two places where Markdown itself has a part of the body of a fence. Lexers of the add-on keep such a body in their own way.
let taken = 0;
for (const p of written) if (/^\$markdown/.test(p[0])) p[1] = p[1].replace(/\bmarkdownCodeRange<L>\(mut m, mut g, lang, /g, m => { taken++; return m.replace('markdownCodeRange', 'monacula.colors.code_range'); });
if (taken !== 2) throw Error(`${taken} places with the body of a fence, expected 2: has the source changed?`);
const ours = [...inCore].filter(n => funcs.has(n)).map(name);
const own = new RegExp(`\\b(${[...ours, 'dispatch', 'copy', 'fill', 'ensureCap', ...[...imports].map(name)].join('|')})(<L>)?\\(mut m`, 'g');
const g = [...globals].filter(([n]) => usedG.has(n));
lexers(`${HEAD}namespace monacula.colors.gen\n\n`, written.filter(([n]) => inCore.has(n)).map(p => p[1])).forEach(([n, t]) => core.set(n, t));
lexers(`${HEAD}namespace monacula.languages.gen\n\n`, written.filter(([n]) => !inCore.has(n)).map(p => p[1].replaceAll('mut g: G', 'mut g: monacula.colors.gen.G').replace(own, 'monacula.colors.gen.$1$2(mut m'))).forEach(([n, t]) => more.set(n, t));
core.set('saved.blood', saved());
more.set('dispatch.blood', `${HEAD}namespace monacula.languages.gen\n\npub fn dispatch<L: monacula.colors.Lexer>(mut m: [u8], mut g: monacula.colors.gen.G, lang: u32) {\n    match lang {\n${arms(table, f => !inCore.has(f)).replace(openNames, '$1<L>(mut m')}\n        _ => monacula.colors.gen.dispatch_twins(mut m, mut g, lang)\n    }\n}\n`);
const mem = new Uint8Array(inputPtr); for (const [a, b] of data) mem.set(b, a);
const segs: string[] = []; const hex = (b: Uint8Array) => [...b].map(x => '\\x' + x.toString(16).padStart(2, '0')).join('');
for (let a = 0; a < mem.length; ) { if (!mem[a]) { a++; continue; } let e = a, z = 0; for (let i = a; i < mem.length && z < 16 && i - a < 1024; i++) { if (mem[i]) { e = i + 1; z = 0; } else z++; } segs.push(`    put(mut m, ${a}, b"${hex(mem.subarray(a, e))}")`); a = e; }
const head = `${HEAD}namespace monacula.colors.gen\n\n`;
core.set('state.blood', head + `pub const INPUT: u64 = ${inputPtr}\n\n/// Lexer state: Pierre's Wasm globals.\npub struct G {\n    /// Rounds left for loops that could stand still. At 0 every such loop gives up: the caller must drop the answer.\n    pub fuel: u32 = ${0xffffffff}\n${g.map(([n, v]) => `    pub ${name(n)}: ${v.t} = ${v.t === 'u64' ? BigInt.asUintN(64, int(v.init)) : u32(v.init)}`).join('\n')}\n    /// Not translated, see colors/body.blood.\n    pub body: monacula.colors.Body = monacula.colors.Body {}\n}\n\npub fn dispatch<L: monacula.colors.Lexer>(mut m: [u8], mut g: G, lang: u32) {\n    match lang {\n${arms(table, (f, i) => inCore.has(f) && !twins.includes(i)).replace(openNames, '$1<L>(mut m')}\n        _ => monacula.colors.Lexer.more<L>(mut m, mut g, monacula.colors.Lang.at(lang))\n    }\n}\n\npub fn dispatch_twins(mut m: [u8], mut g: G, lang: u32) {\n    match lang {\n${arms(table, (_, i) => twins.includes(i))}\n        _ => ${name(table[0])}(mut m, mut g)\n    }\n}\n`);
core.set('data.blood', head + `priv fn put(mut m: [u8], at: u64, xs: [u8]) {\n    let _ = std.slice.copy_from(mut m[at..at + xs.len()], xs)\n}\n\npub fn load_data(mut m: [u8]) {\n${segs.join('\n')}\n}\n`);
return { core, more };
}
