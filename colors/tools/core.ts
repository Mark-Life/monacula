/** The languages of the core: what people and coding agents write and show most. All others are in the add-on `languages`. */
export const CORE = [
  'typescript', 'javascript', 'tsx', 'jsx', 'json', 'json5', 'jsonl', 'markdown', 'mdx', 'html', 'css', 'scss', 'less', 'vue', 'svelte',
  'python', 'blood', 'rust', 'go', 'java', 'kotlin', 'swift', 'c', 'cpp', 'csharp', 'php', 'ruby', 'lua',
  'shellscript', 'sql', 'yaml', 'toml', 'xml', 'diff', 'docker', 'regexp',
];
/** Those of them that `colors/body.blood` gives to a lexer by hand also where the translated lexer of Markdown runs. Their translated lexers are only for tests and for the add-on. */
export const TWINS = [
  'json', 'json5', 'jsonl', 'python', 'css', 'scss', 'less', 'rust', 'go', 'java', 'csharp', 'sql',
  'kotlin', 'swift', 'ruby', 'toml', 'lua', 'docker', 'xml', 'diff', 'regexp', 'blood',
];
