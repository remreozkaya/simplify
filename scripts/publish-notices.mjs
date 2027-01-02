import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { packages } = JSON.parse(await readFile('package-lock.json', 'utf8'));
const groups = new Map();
async function add(name, file) {
  const text = (await readFile(file, 'utf8')).trim();
  if (!text) throw new Error('Empty attribution for ' + name);
  if (!groups.has(text)) groups.set(text, new Set());
  groups.get(text).add(name);
}
async function include(name, directory, required = true) {
  const files = (await readdir(directory)).filter(file =>
    /^(licen[cs]e|copying|notice|copyrightnotice)(\.(md|txt))?$/i.test(file)).sort();
  if (required && !files.length) throw new Error('Missing attribution for ' + name);
  for (const file of files) await add(name, join(directory, file));
}

await add('Geist & Geist Mono — Vercel', 'src/app/fonts/LICENSE.txt');
await include('Tailwind CSS', 'node_modules/tailwindcss');
for (const [path, pkg] of Object.entries(packages)) {
  if (!path || pkg.dev || pkg.optional || pkg.link || path === 'packages/domutils-adapter') continue;
  const name = pkg.name ?? path.split('node_modules/').at(-1);
  if (name === 'boolbase') await add(name, 'docs/legal/boolbase-LICENSE.txt');
  else if (name === 'client-only') await add(name, 'node_modules/react/LICENSE');
  else await include(name, path);
}

// Include the license files shipped inside Next, including bundled React.
const compiled = 'node_modules/next/dist/compiled';
for (const entry of (await readdir(compiled, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name, 'en'))) {
  if (!entry.isDirectory()) continue;
  const group = join(compiled, entry.name);
  if (entry.name.startsWith('@')) {
    for (const child of await readdir(group, { withFileTypes: true })) {
      if (child.isDirectory()) await include(entry.name + '/' + child.name, join(group, child.name), false);
    }
  } else await include(entry.name, group, false);
}

const sections = [
  'Üçüncü taraf bildirimleri / Third-party notices',
  'Geist & Geist Mono — https://github.com/vercel/geist-font',
  'Browser support data — Can I use, Alexis Deveria and contributors. https://caniuse.com/\n' +
    'caniuse-lite — https://github.com/browserslist/caniuse-lite (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/).\n' +
    'Simplify uses the packaged dataset in its build tooling.',
  ...Array.from(groups, ([text, names]) => [...names].sort().join(', ') + '\n\n' + text),
];
await mkdir('public/legal', { recursive: true });
await writeFile('public/legal/third-party-notices.txt', sections.join('\n\n--------------------\n\n') + '\n');
console.log('Published %d distinct notice texts.', groups.size);
