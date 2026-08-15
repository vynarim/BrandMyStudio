// Deux bundles distincts — c'est structurant, ne pas fusionner :
//   src/extension.ts  -> node / cjs     (os, fs, vscode)
//   webview/main.ts   -> browser / iife (aucun accès système)
const esbuild = require('esbuild');

const release = process.argv.includes('--release');
const watch = process.argv.includes('--watch');

// Marqueur lu par le problemMatcher de .vscode/tasks.json : sans lui, F5
// démarre avant la fin du premier build.
/** @type {import('esbuild').Plugin} */
const watchReporter = {
  name: 'watch-reporter',
  setup(build) {
    build.onEnd(() => console.log('[watch] build finished'));
  },
};

/** @type {import('esbuild').BuildOptions} */
const common = {
  bundle: true,
  minify: release,
  sourcemap: !release,
  logLevel: 'info',
  plugins: watch ? [watchReporter] : [],
};

/** @type {import('esbuild').BuildOptions[]} */
const builds = [
  {
    ...common,
    entryPoints: ['src/extension.ts'],
    outfile: 'dist/extension.js',
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    // fourni par l'hôte VS Code, jamais bundlé
    external: ['vscode'],
  },
  {
    ...common,
    entryPoints: ['webview/main.ts'],
    outfile: 'dist/webview.js',
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    // Maps embarquées, pas de fichier .map à côté : DevTools récupère un
    // .map voisin par fetch, ce qui tombe sous `connect-src` — absent de
    // notre CSP, donc rabattu sur `default-src 'none'` et bloqué.
    sourcemap: release ? false : 'inline',
  },
  {
    ...common,
    entryPoints: ['webview/styles.css'],
    outfile: 'dist/webview.css',
    sourcemap: release ? false : 'inline',
    // La police codicon est recopiée à côté du CSS et référencée en relatif.
    // Elle sort donc de dist/, couvert par `localResourceRoots` et par
    // `font-src ${cspSource}` — aucune requête hors du webview.
    loader: { '.ttf': 'file' },
    assetNames: '[name]',
  },
];

async function main() {
  if (watch) {
    const contexts = await Promise.all(builds.map((b) => esbuild.context(b)));
    await Promise.all(contexts.map((c) => c.watch()));
    console.log('[esbuild] watch…');
    return;
  }
  await Promise.all(builds.map((b) => esbuild.build(b)));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
