/**
 * Offline sanity checks for the packaged theme:
 * - manifest and Cordis patch identities agree;
 * - the browser bundle uses DSH's module-loader envelope and only externalizes
 *   modules that the running Harness provides;
 * - the removed DSH 0.1 settings slot is gone and the 0.4 bundle slot is wired;
 * - the original glass stylesheet parameters survived the build;
 * - the bundle can be loaded in a small fake module-loader and injects its CSS.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'))
const client = await fs.readFile(path.join(root, 'lib/client.js'), 'utf8')
const index = await fs.readFile(path.join(root, 'lib/index.js'), 'utf8')
const invariant = await fs.readFile(path.join(root, 'lib/invariant.js'), 'utf8')
const patch = await fs.readFile(path.join(root, 'cordis.patch.yml'), 'utf8')

// 1. Identity: package name, loader id, and Cordis row all agree.
assert.equal(pkg.name, 'dsh-glass-theme')
assert.match(client, /window\.__ModuleLoader__\.load\(\{\s*id: "dsh-glass-theme",/)
assert.match(patch, /-\s+insert:\s*\n\s+-\s+id:\s+ui-glass-theme\s*\n\s+name:\s+"dsh-glass-theme"/)
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(pkg.license, 'AGPL-3.0-only')

// 2. Runtime boundary: only modules provided by DSH/React may stay external.
const allowed = new Set([
  'react',
  'react/jsx-runtime',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-primitives',
])
const requires = [...client.matchAll(/\brequire\("([^"]+)"\)/g)].map(match => match[1])
assert.ok(requires.length > 0, 'bundle has no external requires')
for (const specifier of requires) {
  assert.ok(allowed.has(specifier), `unexpected external require: ${specifier}`)
}
assert.ok(requires.includes('@deepseek-ai/dsh-client-store'), 'defineStore must come from DSH 0.4 client-store')
assert.ok(!client.includes('@deepseek-ai/dsh-client-runtime/client'), 'stale DSH 0.1 runtime import')

// 3. Settings slots: DSH 0.4 uses plugins.bundle.config, not settings.plugin.item.
assert.ok(client.includes('plugins.bundle.config'))
assert.ok(client.includes('key: "dsh-glass-theme"') || client.includes('key:"dsh-glass-theme"'))
assert.ok(client.includes('settings.general.item'))
assert.ok(!client.includes('settings.plugin.item'))
assert.ok(!client.includes('dsh-client-ui-settings-plugins'))
assert.ok(index.includes('function apply'))
assert.ok(invariant.includes('glass-theme-invariant'))

// 4. Glass parameters: verify the defining declarations survived CSS minification.
for (const token of [
  '--dsh-aqua-glass-card-light',
  '--dsh-aqua-glass-card-dark',
  'backdrop-filter',
  'blur(var(--dsh-aqua-blur, 14px))',
  'data-dsh-aqua',
  '@font-face',
  'Space Grotesk Variable',
  'dsh-aqua-breathe',
  'dsh-aqua-fish-swim',
]) {
  assert.ok(client.includes(token), `missing theme token/effect: ${token}`)
}
// Exact upstream glass-card mix values.
assert.ok(client.includes('calc(42% * var(--dsh-aqua-frost, 1))'))
assert.ok(client.includes('calc(50% * var(--dsh-aqua-frost, 1))'))
assert.ok(client.includes('rgb(255 255 255)'))
assert.ok(client.includes('rgb(34 38 47)'))
// The DSH 0.4 chat center column must stay transparent so the backdrop shows.
assert.ok(
  client.includes('[data-dsh-aqua] [data-dsh-frame] [class*=centerCol]'),
  'missing DSH 0.4 transparent center-column compatibility rule',
)

// 5. Execute the bundle in a fake module loader.
const styles = []
let definition
const sandbox = {
  window: {
    __ModuleLoader__: {
      load(def) {
        definition = def
      },
    },
  },
  document: {
    querySelector() { return null },
    createElement() { return { dataset: {}, textContent: '' } },
    head: { appendChild(node) { styles.push(node) } },
  },
  console,
}
vm.runInNewContext(client, sandbox, { filename: 'lib/client.js' })
assert.ok(definition, 'bundle did not register with __ModuleLoader__')
assert.equal(definition.id, pkg.name)
const reactStub = {
  useRef: (value) => ({ current: value }),
  useState: (value) => [value, () => {}],
  useEffect: () => {},
  useLayoutEffect: () => {},
}
const moduleExports = definition.factory((specifier) => {
  assert.ok(allowed.has(specifier), `factory requested unexpected module ${specifier}`)
  if (specifier === 'react') return reactStub
  if (specifier === 'react/jsx-runtime') {
    const jsx = (type, props) => {
      assert.notEqual(type, undefined, 'a component was undefined while loading the bundle')
      return { type, props }
    }
    return { jsx, jsxs: jsx, Fragment: Symbol('Fragment') }
  }
  if (specifier === '@deepseek-ai/dsh-client-ui-primitives') {
    // DSH 0.4 renamed the old *16 icons to *Regular with a size prop.
    return { IconCheckOutlineRegular: () => null }
  }
  if (specifier === '@deepseek-ai/dsh-client-store') return { defineStore: (spec) => spec }
  throw new Error('unexpected require ' + specifier)
})
assert.equal(typeof moduleExports.apply, 'function')
assert.ok(Array.isArray(moduleExports.inject), 'inject must be the cordis service list')
assert.equal(moduleExports.inject.join(','), 'theme,slots,locale')
assert.equal(styles.length, 4, `expected 4 injected styles, got ${styles.length}`)
assert.ok(styles.every(style => style.dataset.plugin === pkg.name))
assert.equal(new Set(styles.map(style => style.dataset.pluginCss)).size, 4)
const allCss = styles.map(style => style.textContent).join('\n')
assert.ok(allCss.includes('dsh-aqua-breathe'))
assert.ok(allCss.includes('@font-face'))
// 6. Regression guard for the crash that removed the settings card in 0.4:
// the old icon export does not exist and must never be referenced again.
assert.ok(!client.includes('IconCheckOutline16'), 'reference to removed DSH 0.1 icon IconCheckOutline16')
assert.ok(client.includes('IconCheckOutlineRegular'), 'bundle should use the DSH 0.4 IconCheckOutlineRegular')

console.log(`Verified ${pkg.name}@${pkg.version}`)
console.log('  externals: ' + [...new Set(requires)].join(', '))
console.log('  injected styles: ' + styles.length)
console.log('  settings slots: plugins.bundle.config + settings.general.item')
