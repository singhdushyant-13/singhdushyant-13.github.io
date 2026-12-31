import { readFileSync, readdirSync } from 'node:fs';
import { parseContent } from '../src/lib/schema.ts';

const dir = new URL('../content/', import.meta.url);
export const readContent = () =>
  parseContent(Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.yaml')).map((f) => [f.replace('.yaml', ''), readFileSync(new URL(f, dir), 'utf8')])));
