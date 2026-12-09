/**
 * Static and runtime checks for desktop/plugin.js:
 *  - verifies imports are strictly limited to @hermes/plugin-sdk, react, react/jsx-runtime
 *  - verifies no hardcoded hex/rgb colors appear in UI styles
 *  - verifies register(ctx) registers all 5 areas + event listeners cleanly
 *  - verifies layoutProofDag produces non-overlapping layered coordinates
 *  - verifies every useQuery call configures live polling with refetchIntervalInBackground: true
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pluginPath = path.resolve(__dirname, '../../desktop/plugin.js')
const src = fs.readFileSync(pluginPath, 'utf8')

// 1. Check imports: only @hermes/plugin-sdk, react, react/jsx-runtime.
const allowedImports = new Set(['@hermes/plugin-sdk', 'react', 'react/jsx-runtime'])
const importMatches = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)]
assert.ok(importMatches.length >= 3, 'expected at least 3 ESM imports')
for (const m of importMatches) {
  assert.ok(allowedImports.has(m[1]), `disallowed import specifier: ${m[1]}`)
}

// 2. Check no hardcoded hex/rgb colors.
assert.equal(src.match(/#[0-9a-fA-F]{3,8}\b/), null, 'hardcoded hex color found in desktop/plugin.js')
assert.equal(src.match(/\brgba?\s*\(/), null, 'hardcoded rgb()/rgba() color found in desktop/plugin.js')

// 3. Check every useQuery sets refetchIntervalInBackground: true.
function extractCallBlocks(text, marker) {
  const blocks = []
  let idx = 0
  while ((idx = text.indexOf(marker, idx)) !== -1) {
    const start = idx + marker.length - 1
    let depth = 0
    let end = start
    for (; end < text.length; end += 1) {
      const ch = text[end]
      if (ch === '{') depth += 1
      else if (ch === '}') {
        depth -= 1
        if (depth === 0) break
      }
    }
    blocks.push(text.slice(idx, end + 1))
    idx = end + 1
  }
  return blocks
}
const queryBlocks = extractCallBlocks(src, 'useQuery({')
assert.ok(queryBlocks.length >= 4, `expected >= 4 useQuery calls, found ${queryBlocks.length}`)
for (const block of queryBlocks) {
  assert.ok(
    block.includes('refetchIntervalInBackground: true'),
    `useQuery missing refetchIntervalInBackground: true:\n${block.slice(0, 180)}`
  )
  assert.ok(
    block.includes("refetchOnWindowFocus: 'always'"),
    `useQuery missing refetchOnWindowFocus: 'always':\n${block.slice(0, 180)}`
  )
}

// 4. Evaluate module via Node SourceTextModule (or transformed CommonJS check) to test register() + layoutProofDag.
const stubSdkNames = [
  'Badge', 'Button', 'cn', 'Codicon', 'CopyButton',
  'Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle',
  'DropdownMenu', 'DropdownMenuContent', 'DropdownMenuTrigger',
  'EmptyState', 'ErrorState', 'formatAgo', 'GlyphSpinner', 'haptic', 'host', 'Input',
  'ModelCatalogMenu', 'ModelMenuCloseContext',
  'PALETTE_AREA', 'queryClient', 'reasoningEffortLabel', 'ROUTES_AREA', 'SIDEBAR_NAV_AREA', 'STATUSBAR_AREAS',
  'StatusDot', 'Tabs', 'TabsList', 'TabsTrigger', 'Textarea', 'Tip', 'TRANSCRIPT_DIRECTIVE_AREA',
  'useMutation', 'usePluginI18n', 'useQuery', 'useQueryClient'
]

const stubEvents = []
const sdkStub = Object.fromEntries(stubSdkNames.map(k => [k, () => null]))
sdkStub.ModelMenuCloseContext = { Provider: () => null }
sdkStub.reasoningEffortLabel = e => e
sdkStub.ROUTES_AREA = 'routes'
sdkStub.SIDEBAR_NAV_AREA = 'sidebar.nav'
sdkStub.PALETTE_AREA = 'palette'
sdkStub.STATUSBAR_AREAS = { left: 'statusBar.left', right: 'statusBar.right' }
sdkStub.TRANSCRIPT_DIRECTIVE_AREA = 'transcript.directive'
sdkStub.cn = (...xs) => xs.filter(Boolean).join(' ')
sdkStub.queryClient = { invalidateQueries: () => {} }
sdkStub.host = {
  onEvent: (ev, fn) => { stubEvents.push({ ev, fn }) },
  navigate: () => {},
  newChat: () => {},
  openSession: async () => {},
  request: async () => ({}),
  notify: () => {},
  notifyError: () => {},
  composer: { submit: () => true, setDraft: async () => true, focus: () => {} }
}

const reactStub = {
  useEffect: () => {},
  useMemo: fn => fn(),
  useRef: v => ({ current: v }),
  useState: v => [v, () => {}]
}
const jsxStub = {
  jsx: (type, props) => ({ type, props }),
  jsxs: (type, props) => ({ type, props })
}

// Transform imports/exports lightly to run in vm without requiring experimental-vm-modules.
const transformed = src
  .replace(/import\s+\{([\s\S]*?)\}\s+from\s+['"]@hermes\/plugin-sdk['"]/g, 'const {$1} = __sdk')
  .replace(/import\s+\{([\s\S]*?)\}\s+from\s+['"]react['"]/g, 'const {$1} = __react')
  .replace(/import\s+\{([\s\S]*?)\}\s+from\s+['"]react\/jsx-runtime['"]/g, 'const {$1} = __jsx')
  .replace(/export\s+function\s+layoutProofDag/g, 'function layoutProofDag')
  .replace(/export\s+default\s+/g, 'const __default = ')
  + '\n__out.default = __default; __out.layoutProofDag = layoutProofDag;\n'

const __out = {}
vm.runInNewContext(transformed, { __sdk: sdkStub, __react: reactStub, __jsx: jsxStub, __out, console, Math, Map, Set, Array, Number, String, Object, Boolean, Date, encodeURIComponent })

const plugin = __out.default
assert.equal(plugin.id, 'proof-finder')

const registered = []
const i18nBundles = []
plugin.register({
  i18n: { register: b => i18nBundles.push(b) },
  rest: async () => ({}),
  onEvent: (ev, fn) => { stubEvents.push({ ev, fn }) },
  register: item => {
    assert.ok(!Array.isArray(item), 'ctx.register takes a single contribution, not an array (use registerMany)')
    registered.push(item)
  },
  registerMany: items => {
    assert.ok(Array.isArray(items), 'ctx.registerMany expects an array')
    registered.push(...items)
  }
})

assert.equal(i18nBundles.length, 1, 'expected i18n bundle registration')
assert.ok(stubEvents.length >= 6, `expected >= 6 gateway event subscriptions, got ${stubEvents.length}`)
const areas = new Set(registered.map(r => r.area))
for (const expected of ['routes', 'sidebar.nav', 'palette', 'statusBar.right', 'transcript.directive']) {
  assert.ok(areas.has(expected), `missing expected contribution area: ${expected}`)
}

// 5. Verify DAG layout produces layered non-overlapping positions.
const dag = __out.layoutProofDag(
  [
    { id: 'p:root', name: 'root', is_root: true, status: 'working', attempts_count: 2 },
    { id: 'p:h1', name: 'helper_a', is_root: false, status: 'proved', attempts_count: 1 },
    { id: 'p:h2', name: 'helper_b', is_root: false, status: 'open', attempts_count: 0 },
    { id: 'p:leaf', name: 'leaf_c', is_root: false, status: 'proved', attempts_count: 1 }
  ],
  [
    { parent: 'p:root', child: 'p:h1' },
    { parent: 'p:root', child: 'p:h2' },
    { parent: 'p:h1', child: 'p:leaf' },
    { parent: 'p:h2', child: 'p:leaf' }
  ],
  760
)
assert.equal(dag.nodes.length, 4)
assert.equal(dag.edges.length, 4)
const byId = Object.fromEntries(dag.nodes.map(n => [n.lemma.id, n]))
assert.equal(byId['p:root'].layer, 0)
assert.equal(byId['p:h1'].layer, 1)
assert.equal(byId['p:h2'].layer, 1)
assert.equal(byId['p:leaf'].layer, 2)
assert.ok(byId['p:h1'].x + byId['p:h1'].w <= byId['p:h2'].x, 'sibling nodes should not overlap')

console.log('desktop/plugin.js checks passed:', {
  areas: [...areas],
  eventListeners: stubEvents.length,
  queryCount: queryBlocks.length,
  dagSize: `${dag.width}x${dag.height}`
})
