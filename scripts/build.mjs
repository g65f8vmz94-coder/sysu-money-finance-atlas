import {build} from 'esbuild';
import {existsSync} from 'node:fs';
import {copyFile, mkdir, readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const path = name => resolve(root, name);
const units = JSON.parse(await readFile(path('data/units.json'), 'utf8'));
const book = JSON.parse(await readFile(path('data/book-map.json'), 'utf8'));
if (book.chapters.length !== 25 || new Set(units.map(unit => unit.id)).size !== units.length) {
  throw new Error('课程目录或单元编号异常');
}
for (const chapter of book.chapters) {
  if (!chapter.readings.length || !units.some(unit => Number(unit.chapter.match(/\d+/)?.[0]) === chapter.no)) {
    throw new Error('章节缺少阅读或互动单元：' + chapter.no);
  }
}
await mkdir(path('dist'), {recursive: true});
await build({
  absWorkingDir: root,
  entryPoints: ['src/app.js'],
  outfile: 'dist/app.js',
  bundle: true,
  format: 'iife',
  charset: 'utf8',
  platform: 'browser',
  target: ['es2021'],
  legalComments: 'inline',
  logLevel: 'silent'
});
if (existsSync(path('labs/player.mjs'))) {
  await build({absWorkingDir: root, entryPoints: ['labs/player.mjs'], outfile: 'labs/player.js',
    bundle: true, format: 'iife', platform: 'browser', charset: 'utf8', target: ['es2021']});
}
await Promise.all([
  ['src/index.html','dist/index.html'], ['src/styles.css','dist/styles.css'],
  ['ui/course-ui.js','dist/course-ui.js'], ['ui/course-ui.css','dist/course-ui.css']
].map(([source,target]) => copyFile(path(source),path(target))));
console.log(`完成 ${book.chapters.length} 章、${units.length} 个单元、${units.reduce((n,u)=>n+u.steps.length,0)} 个互动步骤的离线构建。`);
