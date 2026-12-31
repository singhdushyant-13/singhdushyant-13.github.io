// Reads and checks the files in content/. If something is missing or misspelled,
// the build stops with a message that names the file and the field.
import { parse } from 'yaml';
import { z } from 'zod';

const text = z.string().trim().min(1);
const words = z.array(z.string()).default([]);
const optional = z.string().trim().default('');

const site = z.object({
  name: text,
  initials: text,
  introduction: text,
  titles: z.array(text).min(1),
  profilePhoto: optional,
  profilePhotoZoom: z.number().min(1).max(3).default(1),
  profilePhotoFocus: z.string().default('50% 50%'),
  availability: text,
  availabilityShort: text,
  availabilityAreas: text,
  email: text,
  linkedin: z.url(),
  github: z.url(),
  location: text,
  resumeFile: text,
  contactFormUrl: z.union([z.literal(''), z.url()]).default(''),
  about: z.array(text).min(1),
  facts: z.array(z.object({ label: text, value: text })),
  topTools: z.array(text),
  counters: z.array(
    z.object({ value: z.number(), prefix: z.string().default(''), suffix: z.string().default(''), label: text, source: text, link: z.string().regex(/^#[a-z0-9-]+$/).optional() }),
  ),
});

const homepage = z.object({
  firstPhotoSeconds: z.number().min(2),
  otherPhotoSeconds: z.number().min(2),
  photos: z
    .array(z.object({
      file: text, caption: text, alt: text,
      focus: z.string().default('50% 50%'), focusWide: z.string().default('50% 50%'),
      tallZoom: z.number().min(1).max(2).default(1),
      closeCrop: z.boolean().default(false),
    }))
    .min(1),
});

const experience = z.array(
  z.object({
    id: text, role: text, organization: text, location: text, dates: text, short: text,
    incoming: z.boolean().default(false), link: z.object({ label: text, url: text }).optional(), points: words, tools: words, aliases: words,
  }),
);

const projects = z.array(
  z.object({
    id: text, name: text, subtitle: text, category: text, summary: text,
    question: text, contribution: text, decision: text, evidence: text,
    cover: z.object({ name: text, figure: text, caption: text, note: text }).optional(),
    images: words, video: optional, built: words, results: words, tools: words, alsoUses: words, note: optional,
    links: z.array(z.object({ label: text, url: text, note: optional })).default([]),
    aliases: words,
  }),
);

const research = z.object({
  papers: z.array(
    z.object({
      id: text, title: text, authors: z.array(text).min(1), otherAuthors: optional, me: text, role: text, year: z.number(), status: text, venueText: text, statusAnswer: text, copyAnswer: text,
      summary: optional, venue: text, publisher: text, venueUrl: z.url(), aliases: words,
    }),
  ),
  projects: z.array(
    z.object({
      id: text, title: text, field: text, question: text, method: text, figures: z.array(z.object({ value: text, label: text })),
      subtitle: text, summary: text, built: words, results: words, tools: words, linkNote: text, aliases: words,
    }),
  ),
});

const education = z.array(
  z.object({ id: text, degree: text, school: text, location: text, dates: text, coursework: words, aliases: words }),
);

const certifications = z.array(
  z.object({ id: text, name: text, issuer: text, description: text, image: optional, verifyUrl: z.union([z.literal(''), z.url()]).default('') }),
);

const events = z.array(z.object({ title: text, detail: text, image: text, alt: text }));

const timeline = z.array(
  z.object({ date: text, type: z.enum(['work', 'education', 'research']), title: text, text: text, link: optional }),
);

const skills = z.array(
  z.object({ group: text, skills: z.array(z.object({ name: text, icon: text, detail: optional, note: optional, aliases: words })) }),
);

const schemas = { site, homepage, experience, projects, research, education, certifications, events, timeline, skills };
type Schemas = typeof schemas;
export type Content = { [K in keyof Schemas]: z.infer<Schemas[K]> };
export type Project = Content['projects'][number];
export type Job = Content['experience'][number];

/** `files` maps a name such as "projects" to the text of content/projects.yaml. */
export function parseContent(files: Record<string, string>): Content {
  const content: Record<string, unknown> = {};
  for (const [name, schema] of Object.entries(schemas)) {
    if (files[name] === undefined) throw new Error(`content/${name}.yaml is missing.`);
    let data: unknown;
    try {
      data = parse(files[name]);
    } catch (error) {
      throw new Error(`content/${name}.yaml has a formatting problem: ${(error as Error).message}`);
    }
    const result = (schema as z.ZodType).safeParse(data);
    if (!result.success) {
      const list = result.error.issues.map((i) => `  - ${i.path.join(' > ') || 'file'}: ${i.message}`).join('\n');
      throw new Error(`Please check content/${name}.yaml:\n${list}`);
    }
    content[name] = result.data;
  }
  const all = content as Content;
  const names = new Set(all.skills.flatMap((g) => g.skills.map((s) => s.name)));
  for (const tool of all.site.topTools) {
    if (!names.has(tool)) throw new Error(`content/site.yaml: "${tool}" in topTools isn't a skill in content/skills.yaml.`);
  }
  const targets = new Set([...all.experience.map((j) => '#role-' + j.id), ...all.projects.map((p) => '#project-' + p.id), ...all.research.projects.map((r) => '#' + r.id)]);
  for (const c of all.site.counters) {
    if (c.link && !targets.has(c.link)) throw new Error(`content/site.yaml: Unknown counter link "${c.link}".`);
  }
  return all;
}

/** Where a skill was used, according to projects.yaml, research.yaml and experience.yaml. */
export function usedIn(content: Content, skill: string): string[] {
  return [
    ...content.projects.filter((p) => [...p.tools, ...p.alsoUses].includes(skill)).map((p) => p.name),
    ...content.research.projects.filter((r) => r.tools.includes(skill)).map((r) => r.title),
    ...content.experience.filter((j) => !j.incoming && j.tools.includes(skill)).map((j) => `${j.role}`),
  ];
}
