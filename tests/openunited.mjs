// SPDX-License-Identifier: MIT
// Offline measurements. Read only pinned Git blobs. Never run the sampled trees.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {join, extname, basename} from 'node:path';
import assert from 'node:assert/strict';
import {compare} from './ui-profile.mjs';

const root = process.argv[2];
assert.ok(root, 'Supply a directory containing the two snapshots and GitHub tree listings');
const pins = {
  'old-codebase':'6209db1099f2d4c8949ed830dd632a381fde0156',
  platform:'a75c3f07492b841855855bb13a9ffd2eb0cf9476'
};
// Pin the path / Git blob inventory too. A changed listing is not a new baseline.
const inventories = {
  'old-codebase':'bc98d15eabda9d52188b374f493c26268ff0993faa0c00abc26fe905939b155b',
  platform:'82c3465f8c59754d985ca2a7bd7e11ec650c8034449037f885c7e98ffb09c33a'
};
const source = new Set(['.py','.html','.ts','.tsx','.js','.jsx','.css','.scss','.less']);
const sha = (kind, data) => createHash(kind).update(data).digest('hex');
const lines = text => text.length ? text.replace(/\n$/, '').split('\n') : [];
function sample(repo) {
  const dir = join(root,repo);
  const tree = JSON.parse(readFileSync(join(root,repo+'-tree.json'),'utf8'));
  assert.equal(tree.truncated,false);
  assert.equal(tree.sha,pins[repo]);
  const blobs = new Map(tree.tree.filter(e => e.type !== 'tree').map(e => [e.path,e]));
  const files = readdirSync(dir,{recursive:true}).filter(name => {
    const stat = lstatSync(join(dir,name));
    assert.ok(stat.isDirectory() || stat.isFile(),name);
    return stat.isFile();
  }).sort();
  assert.equal(files.length,blobs.size);
  const byExtension = {}, requirements = [], dependencies = [], dockerfiles = [];
  const metrics = {files:files.length,sourceFiles:0,physicalLines:0,nonblankLines:0,
    sourceBytes:0,scriptBytes:0,pythonFiles:0,migrationFiles:0,nonMigrationLines:0,dockerStages:0};
  for (const file of files) {
    const data = readFileSync(join(dir,file));
    const entry = blobs.get(file);
    assert.equal(entry?.type,'blob',file);
    const object = Buffer.concat([Buffer.from('blob '+data.length+'\0'),data]);
    assert.equal(sha('sha1',object),entry.sha,file);
    const ext = extname(file).toLowerCase();
    if (source.has(ext)) {
      const rows = lines(data.toString());
      if (['.html','.tsx','.jsx','.js'].includes(ext)) {
        // Literal references only. No dynamic resolution and no network access.
        const pattern = /<script\b[^>]*?\ssrc\s*=\s*["'](https?:\/\/[^"'\s]+)["']/gi;
        for (const [,url] of data.toString().matchAll(pattern)) {
          dependencies.push([file,'script',url]);
        }
      }
      const info = byExtension[ext] ??= {files:0,physicalLines:0,bytes:0};
      info.files++;
      info.physicalLines += rows.length;
      info.bytes += data.length;
      metrics.sourceFiles++;
      metrics.sourceBytes += data.length;
      metrics.physicalLines += rows.length;
      metrics.nonblankLines += rows.filter(s=>s.trim()).length;
      if (ext==='.py') metrics.pythonFiles++;
      if (file.includes('/migrations/')) metrics.migrationFiles++;
      else metrics.nonMigrationLines += rows.length;
      if (['.ts','.tsx','.js','.jsx'].includes(ext)) metrics.scriptBytes += data.length;
    }
    if (/^Dockerfile(?:\.|$)/.test(basename(file))) {
      const stages = lines(data.toString()).filter(s=>/^FROM\s/i.test(s));
      metrics.dockerStages += stages.length;
      dockerfiles.push({file,stages});
    }
    if (basename(file)==='package.json') {
      const manifest = JSON.parse(data);
      for (const group of ['dependencies','devDependencies']) {
        for (const name of Object.keys(manifest[group] ?? {}).sort()) {
          dependencies.push([file,group,name]);
        }
      }
    }
    if (['requirements.txt','old-backend/requirements.txt','old-backend/requirements/base.txt'].includes(file)) {
      for (const row of lines(data.toString())) {
        const spec = row.trim();
        if (!spec || spec.startsWith('#')) continue;
        if (spec==='-r requirements/base.txt') {
          dependencies.push([file,'include','old-backend/requirements/base.txt']);
          continue;
        }
        const name = spec.match(/^(?:-e .*#egg=)?([\w.-]+)/)?.[1];
        assert.ok(name && name!=='-', 'unhandled requirement '+file);
        const normal = name.toLowerCase().replace(/[-_.]+/g,'-');
        dependencies.push([file,'python',normal]);
        requirements.push(normal);
      }
    }
  }
  metrics.literalScriptURLs = new Set(dependencies.filter(e=>e[1]==='script').map(e=>e[2])).size;
  metrics.pythonNames = new Set(requirements).size;
  metrics.npmDeclarations = dependencies.filter(e=>e[1]==='dependencies').length;
  metrics.npmDevDeclarations = dependencies.filter(e=>e[1]==='devDependencies').length;
  const inventory = files.map(file => [file,blobs.get(file).sha]);
  const inventorySHA256 = sha('sha256',JSON.stringify(inventory));
  assert.equal(inventorySHA256,inventories[repo]);
  return {commit:pins[repo], inventorySHA256,
    metrics,byExtension,dependencies,dockerfiles};
}
const before = sample('old-codebase'), after = sample('platform');
console.log(JSON.stringify({before,after,comparison:compare(before.metrics,after.metrics)},null,2));
