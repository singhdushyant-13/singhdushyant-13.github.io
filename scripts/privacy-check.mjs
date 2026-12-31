// Looks through the finished site (dist/) and the images for things that shouldn't be public:
// phone numbers in pages or PDFs, and location data in photos.
// Runs with "npm run check", and automatically before every deployment.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { inflateSync } from 'node:zlib';
import sharp from 'sharp';

const roots = process.argv.slice(2);
if (!roots.length) roots.push('dist', 'images', 'public');
const phone = /(?:\+?1[\s.-]*)?\(?\b\d{3}\)?[\s.-]{1,2}\d{3}[\s.-]\d{4}\b|tel:\+?\d/;
const problems = [];

// The one exception: my own number, and only inside my résumé. It's stored as a hash so that
// the number itself isn't in the code. Any other number, or this one anywhere else, is a problem.
const approved = { file: 'Dushyant-Pratap-Singh-Resume.pdf', number: '43262ed443f6113552d74fa331bcf8560fbd2f7f18d057d9b76b15db56f3fc6b' };
const digits = (s) => s.replace(/\D/g, '').slice(-10);
const isApproved = (path, number) => basename(path) === approved.file && createHash('sha256').update(digits(number)).digest('hex') === approved.number;

/** Phone links in a PDF, including those stored in compressed sections. */
function pdfPhoneLinks(file) {
  const raw = file.toString('latin1');
  const parts = [raw];
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    try { parts.push(inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1')); } catch { /* not compressed, or an image */ }
  }
  return parts.flatMap((p) => p.match(/tel:[^)>\s]*/g) ?? []);
}

/** Text drawn in a PDF. Letters are often stored in small pieces, so they're joined first. */
function pdfText(file) {
  const raw = file.toString('latin1');
  let text = '';
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    let body = Buffer.from(m[1], 'latin1');
    try { body = inflateSync(body); } catch { /* not compressed, or an image */ }
    const s = body.toString('latin1');
    if (!/T[jJ]/.test(s)) continue;
    for (const show of s.matchAll(/\[((?:\\.|\((?:\\.|[^\\)])*\)|[^\]])*)\]\s*TJ|(\((?:\\.|[^\\)])*\))\s*Tj/g)) {
      const parts = (show[1] ?? show[2]).matchAll(/\(((?:\\.|[^\\)])*)\)|(-?\d+(?:\.\d+)?)/g);
      for (const p of parts) text += p[1] !== undefined ? p[1].replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))).replace(/\\([()\\])/g, '$1') : Number(p[2]) < -200 ? ' ' : '';
      text += '\n';
    }
  }
  return text;
}

async function look(path) {
  const ext = extname(path).toLowerCase();
  if (['.html', '.js', '.json', '.xml', '.txt', '.css'].includes(ext)) {
    const text = readFileSync(path, 'utf8').replace(/<svg[\s\S]*?<\/svg>/g, '');
    const found = phone.exec(text);
    if (found) problems.push(`${path}: looks like a phone number near "${text.slice(Math.max(0, found.index - 30), found.index)}"`);
  } else if (ext === '.pdf') {
    const file = readFileSync(path);
    const text = pdfText(file);
    const numbers = [...(text.match(new RegExp(phone, 'g')) ?? []), ...pdfPhoneLinks(file)].filter((n) => !isApproved(path, n));
    if (text.replace(/\s/g, '').length < 200) problems.push(`${path}: this PDF's text can't be read, so please check it yourself for a phone number`);
    else if (numbers.length) problems.push(`${path}: this PDF contains a phone number that isn't approved`);
  } else if (['.jpg', '.jpeg', '.png', '.webp', '.avif', '.heic'].includes(ext)) {
    const { exif } = await sharp(path).metadata().catch(() => ({}));
    if (exif) problems.push(`${path}: this photo has hidden details, possibly its location. Put it through "npm run photos" first`);
  }
}

const files = roots.filter(existsSync).flatMap((root) => readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)));
await Promise.all(files.map(look));
if (problems.length) {
  console.error(`Privacy check found ${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`Privacy check passed (${files.length} files).`);
