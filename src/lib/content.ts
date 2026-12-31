import { parseContent } from './schema';

const raw = import.meta.glob<string>('/content/*.yaml', { query: '?raw', import: 'default', eager: true });
const files = Object.fromEntries(Object.entries(raw).map(([path, value]) => [path.split('/').pop()!.replace('.yaml', ''), value]));

export const content = parseContent(files);
export const showEvents = content.events.length >= 3;

/** Turns **bold** in content files into <strong>, with everything else escaped. */
export const rich = (value: string) =>
  value
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
