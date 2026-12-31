// Prepares photos for the website.
//
//   1. Drop photos into photo-inbox/<homepage|profile|projects|certificates|events>/
//   2. Run:  npm run photos
//
// Each photo is resized, compressed and saved in images/, with location data and other
// hidden details removed. Your originals are never changed, and photo-inbox/ is never
// uploaded to GitHub.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';

const inbox = process.env.PHOTO_INBOX ?? 'photo-inbox';
const outRoot = process.env.PHOTO_OUT ?? 'images';
const maxWidth = { homepage: 2600, profile: 800, projects: 1800, certificates: 1800, events: 1600 };
const hint = {
  homepage: (f) => `content/homepage.yaml:\n  - file: ${f}\n    caption: Write a short caption\n    alt: Describe the photo\n    focus: 50% 50%\n    focusWide: 50% 50%`,
  profile: (f) => `content/site.yaml:\n  profilePhoto: ${f}`,
  projects: (f) => `content/projects.yaml, under the right project:\n  images: [${f}]`,
  certificates: (f) => `content/certifications.yaml, under the right certificate:\n  image: ${f}`,
  events: (f) => `content/events.yaml:\n- title: Event name\n  detail: Your role, month and year\n  image: ${f}\n  alt: Describe the photo`,
};
const slug = (name) =>
  basename(name, extname(name)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'photo';

const temp = mkdtempSync(join(tmpdir(), 'photos-'));
let done = 0;
try {
  for (const kind of Object.keys(maxWidth)) {
    const dir = join(inbox, kind);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      const ext = extname(file).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.pdf'].includes(ext)) continue;
      const source = join(dir, file);
      const out = join(outRoot, kind, `${slug(file)}.jpg`);
      if (existsSync(out) && statSync(out).mtimeMs >= statSync(source).mtimeMs) {
        console.log(`Already done: ${out}`);
        continue;
      }
      let input = source;
      try {
        if (ext === '.heic' || ext === '.heif') {
          input = join(temp, `${slug(file)}.png`);
          execFileSync('sips', ['-s', 'format', 'png', source, '--out', input], { stdio: 'ignore' });
        } else if (ext === '.pdf') {
          execFileSync('qlmanage', ['-t', '-s', '2000', '-o', temp, source], { stdio: 'ignore' });
          input = join(temp, `${file}.png`);
        }
        mkdirSync(join(outRoot, kind), { recursive: true });
        const info = await sharp(input)
          .rotate()
          .resize({ width: maxWidth[kind], withoutEnlargement: true })
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 84, mozjpeg: true })
          .toFile(out);
        done += 1;
        console.log(`\nSaved ${out} (${info.width} x ${info.height}, ${Math.round(info.size / 1024)} KB)`);
        console.log(`Next, add this to ${hint[kind](basename(out))}`);
      } catch (error) {
        console.error(`\nCould not process ${source}: ${error.message}`);
        process.exitCode = 1;
      }
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
if (!done) console.log('No new photos. Drop some into photo-inbox/<folder>/ first.');
