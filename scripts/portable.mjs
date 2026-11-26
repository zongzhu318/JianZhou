import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'
const result = await build({
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: (path) =>
      path.includes('/content/atlas/tiles/') ? true : undefined,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const outputs = (Array.isArray(result) ? result : [result]).flatMap(
  (o) => o.output,
)
const item = outputs.find((o) => o.type === 'chunk' && o.isEntry),
  style = outputs.find((o) => o.fileName.endsWith('.css'))
if (!item || !style) throw Error('未生成独立应用入口')
const icon =
  'data:image/svg+xml;base64,' +
  Buffer.from(await readFile('public/mark.svg')).toString('base64')
const js = item.code
  .replaceAll('/mark.svg', icon)
  .replace(/<\/script/gi, '<\\/script')
const index = await readFile('index.html', 'utf8')
const html = index
  .replace(
    '<script type="module" src="/packages/app/main.tsx"></script>',
    () => '<script type="module">' + js + '</script>',
  )
  .replace('</head>', () => '<style>' + style.source + '</style></head>')
  .replace('/mark.svg', icon)
await mkdir('release', { recursive: true })
await writeFile('release/简宙-离线工作台.html', html)
console.log('离线单文件已生成：release/简宙-离线工作台.html')
