// Gather the dependency notices next to the Windows DWG binary at packaging time.
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const host = execFileSync('rustc', ['-vV'], { encoding: 'utf8' }).match(/^host: (\S+)/m)[1];
const { packages } = JSON.parse(execFileSync('cargo', [
  'metadata', '--format-version=1', '--locked', '--offline', '--filter-platform', host, '--manifest-path', 'native/dwg/Cargo.toml',
], { encoding: 'utf8', maxBuffer: 8 << 20 }));
const lines = ['CraftCAD DWG — GPL-3.0-or-later', readFileSync('LICENSE', 'utf8'),
  'DWG support uses the unmodified acadrust library (MPL-2.0). Source for the compiled version:',
  'https://github.com/storytold/acadrust/tree/468b9d8e317755209020d5d3f2f1c8a76210c47f'];
const visited = new Set();
for (const pkg of packages) {
  if (!pkg.source) continue;
  lines.push('\n' + pkg.name + ' ' + pkg.version + ' — ' + (pkg.license ?? pkg.license_file), pkg.source);
  const dir = dirname(pkg.manifest_path);
  const root = pkg.source.startsWith('git+https://github.com/storytold/craft-libs') ? resolve(dir, '../..') : dir;
  if (visited.has(root)) continue;
  visited.add(root);
  for (const file of readdirSync(root, { withFileTypes: true })) {
    if (file.isFile() && /^(license|licence|notice|third_party_notices|copying)/i.test(file.name)) {
      lines.push(readFileSync(join(root, file.name), 'utf8'));
    }
  }
}
writeFileSync('native/dwg/target/release/NOTICE.txt', lines.join('\n'));
