import type { ImageMetadata } from 'astro';

const all = import.meta.glob<{ default: ImageMetadata }>('/images/**/*.{jpg,jpeg,png,webp,avif}', { eager: true });

type Folder = 'homepage' | 'profile' | 'projects' | 'certificates' | 'events';

export function image(folder: Folder, file: string): ImageMetadata {
  const found = all[`/images/${folder}/${file}`];
  if (!found) {
    const have = Object.keys(all).filter((p) => p.startsWith(`/images/${folder}/`)).map((p) => p.split('/').pop());
    throw new Error(`Can't find images/${folder}/${file}. Files there now: ${have.join(', ') || 'none'}. Run "npm run photos" after adding a photo to photo-inbox/${folder}/.`);
  }
  return found.default;
}
