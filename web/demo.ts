// The page `demo.html`: the whole window is the demo.
import { menu } from './menu.ts'
import { start } from './page.ts'

start({
  place: document.querySelector('main')!, menu, inside: false,
  files: {
    code: { program: 'code', texts: ['queue.ts', 'answer.md'] },
    changes: { program: 'changes', texts: ['queue.before.ts', 'queue.ts', 'weather.before.ts', 'weather.ts'] },
    chat: { program: 'chat', texts: ['reply.md'] },
    page: { program: 'page', texts: ['page.md'] },
  },
})
