import { cp, lstat, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';

installSafeDiagnostics();
const root = resolve(import.meta.dirname, '..');
const build = join(root, 'build');
await mkdir(build, { recursive: true });
const buildInfo = await lstat(build);
if (!buildInfo.isDirectory() || buildInfo.isSymbolicLink()) throw new Error('Expected local build directory');
const staging = await mkdtemp(join(build, 'final-core-node-'));
const stage1 = process.argv.includes('--stage1');
const apps = [
  { name: 'kyu', source: root, dist: stage1 ? '.next-stage1' : '.next-cf' },
  { name: 'coursebridge', source: join(root, 'coursebridge'), dist: stage1 ? '.next-mai-test' : '.next' },
];

const receipt = [];
for (const { name, source, dist } of apps) {
  const output = join(staging, name);
  const generated = join(source, dist);
  const traceRoot = join(generated, 'standalone');
  const hasFile = async (path) => (await lstat(path).catch(() => null))?.isFile() === true;
  const standalone = await hasFile(join(traceRoot, 'server.js')) ? traceRoot : join(traceRoot, name);
  if (!await hasFile(join(standalone, 'server.js'))) throw new Error('Build both standalone apps before staging');
  await cp(standalone, output, {
    recursive: true,
    dereference: true,
    filter: (path) => !/^\.env(?:\.|$)/i.test(basename(path)),
  });
  await cp(join(generated, 'static'), join(output, dist, 'static'), { recursive: true, dereference: true });
  const publicDir = join(source, 'public');
  if ((await lstat(publicDir).catch(() => null))?.isDirectory()) {
    await cp(publicDir, join(output, 'public'), { recursive: true, dereference: true });
  }
  receipt.push({ name, buildId: (await readFile(join(generated, 'BUILD_ID'), 'utf8')).trim() });
}

await writeFile(join(staging, 'release.json'), JSON.stringify({ apps: receipt, platform: process.platform, arch: process.arch, node:process.version }, null, 2));
console.log(JSON.stringify({ staging, apps: receipt }));
