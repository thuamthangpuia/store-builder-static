/*
 * Next.js names the export's route-segment prefetch files with dots, e.g.
 * dashboard/__next.dashboard.!KGFwcCk.__PAGE__.txt, and the browser asks for
 * those names. Built on Windows, Next 16 writes them as nested folders
 * (dashboard/__next.dashboard/!KGFwcCk/__PAGE__.txt) instead, so every
 * prefetch 404s. This moves them to the dotted names. A no-op elsewhere.
 */
import fs from 'fs';
import path from 'path';

const out = path.resolve(import.meta.dirname, '..', 'out');

function filesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? filesIn(p) : [p];
  });
}

let moved = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (!e.name.startsWith('__next.')) {
      walk(p);
      continue;
    }
    for (const file of filesIn(p)) {
      const dotted = [e.name, ...path.relative(p, file).split(path.sep)].join(
        '.'
      );
      fs.renameSync(file, path.join(dir, dotted));
      moved++;
    }
    fs.rmSync(p, { recursive: true });
  }
})(out);
if (moved) console.log(`Moved ${moved} segment files to their dotted names`);
