import * as monaco from "monaco-editor"

const asked: Record<string, string> = { javascript: "ts.worker.js" }
Object.assign(globalThis, { MonacoEnvironment: { getWorkerUrl: (_: string, label: string) => asked[label] ?? "editor.worker.js" } })
const value = await (await fetch("/file")).text()
monaco.editor.create(document.body, { model: monaco.editor.createModel(value, "javascript"), theme: "vs-dark", automaticLayout: true }).focus()
