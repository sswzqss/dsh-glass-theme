/**
 * Standalone builder for dsh-glass-theme.
 *
 * The upstream Aqua package was built inside the DeepSeek Harness monorepo.
 * This script reproduces the two artifacts that matter at runtime without
 * depending on that monorepo:
 *
 *   1. lib/client.js — a browser bundle in DSH's __ModuleLoader__.load format.
 *      React, the JSX runtime, and DSH client packages stay external and are
 *      resolved by the running Harness. All theme CSS is injected as <style>
 *      tags, exactly like the upstream build.
 *   2. lib/index.js + lib/invariant.js — the tiny host-side ESM entry points.
 */
import { build, transform } from 'esbuild'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import postcssModules from 'postcss-modules'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = path.join(root, 'src')
const srcClient = path.join(srcRoot, 'client')
const outRoot = path.join(root, 'lib')
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'))

/** CSS modules with local class names. The other CSS files are global theme sheets. */
const SCOPED_STYLESHEETS = new Set([
  'AquaAppearanceRow.module.css',
  'AquaPluginCard.module.css',
])

function encodeForStyle(css) {
  return JSON.stringify(css)
}

function injectScript(tagId, css, exportsCode) {
  return [
    'const css = ' + encodeForStyle(css) + ';',
    'const tagId = ' + JSON.stringify(tagId) + ';',
    'if (typeof document !== "undefined") {',
    '  let tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]");',
    '  if (tag === null) {',
    '    tag = document.createElement("style");',
    '    tag.dataset.plugin = ' + JSON.stringify(pkg.name) + ';',
    '    tag.dataset.pluginCss = tagId;',
    '    document.head.appendChild(tag);',
    '  }',
    // A client bundle can be hot-reloaded while its previous style tags are
    // still in the page. Always refresh the text so an update does not stay
    // stuck on the first version injected in this document.
    '  if (tag.textContent !== css) tag.textContent = css;',
    '}',
    exportsCode,
  ].join('\n')
}

/**
 * Compile a CSS file to a JS module that injects its stylesheet once and, for
 * CSS modules, exports the local-class map. Keeping CSS in JS mirrors DSH's
 * client-plugin format and avoids shipping a separate CSS asset.
 */
const glassCssPlugin = {
  name: 'glass-css-to-js',
  setup(b) {
    b.onResolve({ filter: /\.css$/ }, async (args) => {
      if (args.namespace === 'glass-css') return null
      return {
        path: path.resolve(args.resolveDir, args.path),
        namespace: 'glass-css',
      }
    })

    b.onLoad({ filter: /.*/, namespace: 'glass-css' }, async (args) => {
      const file = args.path
      const raw = await fs.readFile(file, 'utf8')
      const base = path.basename(file)
      const relative = path.relative(srcRoot, file).split(path.sep).join('/')
      const tagId = pkg.name + '/' + relative
      let css = raw
      let mapping = {}

      if (SCOPED_STYLESHEETS.has(base)) {
        const classHash = createHash('sha256')
          .update(relative)
          .digest('hex')
          .slice(0, 6)
        const result = await postcss([
          postcssModules({
            generateScopedName: (name) => 'g' + classHash + '_' + name,
            getJSON: (_cssFileName, json) => { mapping = json },
          }),
        ]).process(raw, { from: file })
        css = result.css
      }

      const minified = await transform(css, {
        loader: 'css',
        minify: true,
      })
      return {
        contents: injectScript(tagId, minified.code, 'export default ' + JSON.stringify(mapping) + ';'),
        loader: 'js',
        resolveDir: path.dirname(file),
        watchFiles: [file],
      }
    })
  },
}

async function buildClient() {
  const result = await build({
    entryPoints: [path.join(srcClient, 'index.ts')],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'browser',
    target: ['chrome110'],
    jsx: 'automatic',
    jsxImportSource: 'react',
    minify: true,
    legalComments: 'none',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    external: [
      'react',
      'react/jsx-runtime',
      '@deepseek-ai/*',
    ],
    plugins: [glassCssPlugin],
    logLevel: 'silent',
  })
  if (result.errors.length > 0) {
    throw new Error(result.errors.map(error => error.text).join('\n'))
  }
  const output = result.outputFiles[0].text
  const wrapped = [
    'window.__ModuleLoader__.load({',
    '  id: ' + JSON.stringify(pkg.name) + ',',
    '  factory: (require) => {',
    '    var module = { exports: {} };',
    '    var exports = module.exports;',
    output,
    '    return module.exports;',
    '  }',
    '});',
    '',
  ].join('\n')
  await fs.writeFile(path.join(outRoot, 'client.js'), wrapped, 'utf8')
  return { bytes: Buffer.byteLength(wrapped), inputs: result.metafile?.inputs }
}

async function buildHost() {
  await build({
    entryPoints: {
      index: path.join(srcRoot, 'index.ts'),
      invariant: path.join(srcRoot, 'invariant.ts'),
    },
    outdir: outRoot,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: ['node20'],
    minify: false,
    legalComments: 'none',
    logLevel: 'silent',
  })
}

await fs.mkdir(outRoot, { recursive: true })
const client = await buildClient()
await buildHost()
console.log(`Built ${pkg.name}@${pkg.version}`)
console.log(`  lib/client.js    ${(client.bytes / 1024).toFixed(1)} kB`)
console.log('  lib/index.js     host entry')
console.log('  lib/invariant.js invariant companion')
