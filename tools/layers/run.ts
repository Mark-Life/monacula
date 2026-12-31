// bun run.ts WASM FILE: what `layers` gives for a file. No import at all: nothing of a system is used.
const [wasm, file] = process.argv.slice(2)
const module = await WebAssembly.compile(await Bun.file(wasm).arrayBuffer())
const imports = WebAssembly.Module.imports(module)
if (imports.length > 0) throw new Error(`asks the system for ${JSON.stringify(imports)}`)
const e = (await WebAssembly.instantiate(module)).exports as any
const bytes = new Uint8Array(await Bun.file(file).arrayBuffer())
const at = e.blood_alloc(bytes.length, 16) >>> 0
new Uint8Array(e.memory.buffer, at, bytes.length).set(bytes)
console.log(BigInt.asUintN(64, e.layers(at, bytes.length)).toString())
