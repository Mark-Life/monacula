import { javascript } from "@codemirror/lang-javascript"
import { oneDark } from "@codemirror/theme-one-dark"
import { basicSetup, EditorView } from "codemirror"

const doc = await (await fetch("/file")).text()
const fill = EditorView.theme({ "&": { height: "100vh" } })
new EditorView({ doc, parent: document.body, extensions: [basicSetup, javascript(), oneDark, fill] }).focus()
