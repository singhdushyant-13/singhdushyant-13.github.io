// Turns the content files into the facts "Ask Dushyant" can answer from.
// Every answer here is built from content/, so editing those files updates the answers too.
import { usedIn, type Content } from '../schema.ts';

export interface Link { label: string; href: string }
export interface Answer { id: string; text: string; points?: string[]; links?: Link[]; next?: string[] }
export interface Entity {
  id: string;
  name: string;
  aliases: string[];
  overview: Answer;
  aspects: Record<string, Answer>;
  incoming?: boolean;
  tools: string[];
}
export interface Topic { answer: Answer; phrases: string[] }
export interface Skill { name: string; aliases: string[]; group: string; detail: string; note: string; used: string[] }
export interface Fact { text: string; words: string; entity?: string; links?: Link[] }
export interface Knowledge { email: string; facts: Fact[]; entities: Entity[]; topics: Topic[]; skills: Skill[]; starters: string[] }

const the = (org: string) => (/^(University|College)/.test(org) ? `the ${org}` : org);
const plain = (s: string) => s.replace(/\*\*/g, '');
const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export function buildKnowledge(content: Content): Knowledge {
  const { site, experience, projects, research, education, certifications, skills } = content;
  const mail: Link = { label: 'Email me', href: `mailto:${site.email}` };
  const paper = research.papers[0];
  const incoming = experience.find((j) => j.incoming);
  const current = experience.find((j) => /present/i.test(j.dates));
  const project = (id: string) => projects.find((p) => p.id === id);
  const bench = research.projects.find((r) => r.id === 'mrm-bench');
  // Research projects answer the same questions as other projects, but link to their own section.
  const example: Link = { label: 'Try the example', href: '#review-example' };
  const work = [
    ...projects.map((p) => ({ ...p, link: { label: `Open ${p.name}`, href: `#project-${p.id}` } as Link, more: [] as Link[] })),
    ...research.projects.map((r) => ({ ...r, name: r.title, alsoUses: [] as string[], links: [] as Content['projects'][number]['links'], note: r.linkNote,
      link: { label: `See ${r.title}`, href: `#${r.id}` } as Link, more: r.id === 'mrm-bench' ? [example] : [] })),
  ];

  const entities: Entity[] = [];

  for (const p of work) {
    const { link } = p;
    const outside = p.links.filter((l) => l.url.startsWith('http')).map((l) => ({ label: l.label, href: l.url }));
    const aspects: Record<string, Answer> = {
      tools: { id: `${p.id}:tools`, text: `${p.name} uses ${list(p.tools)}.`, links: [link], next: p.results.length ? [`What were the results of ${p.name}?`] : [`What is ${p.name}?`] },
      code: outside.some((l) => l.href.includes('github.com'))
        ? { id: `${p.id}:code`, text: `Yes, the code for ${p.name} is on GitHub.`, links: outside }
        : { id: `${p.id}:code`, text: `There's no public code link for ${p.name} on this site. Email me if you'd like to talk through how it's built.`, links: [mail, link] },
      link: outside.length
        ? { id: `${p.id}:link`, text: `Yes, you can open ${p.name} here.${p.links[0].note ? ` ${p.links[0].note}.` : ''}`, links: [...outside, link] }
        : { id: `${p.id}:link`, text: p.note || `There's no public link for ${p.name} yet. Email me if you'd like to know more about it.`, links: [link, ...p.more, mail] },
    };
    if (p.results.length) aspects.results = { id: `${p.id}:results`, text: `Results for ${p.name}:`, points: p.results, links: [link] };
    const tests = p.built.concat(p.results).filter((x) => /\btests?\b|benchmark|guardrail/i.test(x));
    if (tests.length) aspects.testing = { id: `${p.id}:testing`, text: `Here's how testing worked on ${p.name}:`, points: tests, links: [link] };
    entities.push({
      id: p.id, name: p.name, aliases: p.aliases, tools: [...p.tools, ...p.alsoUses],
      overview: {
        id: p.id, text: p.summary, points: p.built.slice(0, 3), links: [link, ...p.more, ...outside],
        next: [`What tools does ${p.name} use?`, ...(p.results.length ? [`What were the results of ${p.name}?`] : [])],
      },
      aspects,
    });
  }

  for (const j of experience) {
    const org = `${j.role} at ${the(j.organization)}`;
    const link: Link = { label: 'See my experience', href: j.incoming ? '#experience' : `#role-${j.id}` };
    const dates = j.dates.replace('Summer', 'summer');
    const location = j.location.endsWith(' (Remote)') ? `The role is remote and based in ${j.location.replace(' (Remote)', '')}.` : `The role is based in ${j.location}.`;
    const upcoming = `I'll join ${j.organization} as a ${j.role} in ${dates}. ${location}`;
    entities.push({
      id: j.id, name: org, aliases: j.aliases, incoming: j.incoming, tools: j.incoming ? [] : j.tools,
      overview: {
        id: j.id,
        text: j.incoming
          ? `${upcoming} ${j.short} The expected responsibilities are:`
          : `${org}, ${j.dates} (${j.location}).`,
        points: j.points.map(plain), links: [link],
      },
      aspects: {
        when: { id: `${j.id}:when`, text: j.incoming ? `The internship at ${j.organization} is planned for ${j.dates.replace('Summer', 'summer')}. It hasn't started yet.` : `I've listed this role as ${j.dates}: ${org}.`, links: [link] },
        where: { id: `${j.id}:where`, text: `${j.organization}, ${j.location}.`, links: [link] },
        ...(j.incoming ? {
          results: { id: `${j.id}:results`, text: `${upcoming} The internship hasn't started yet, so I have no results to report.`, links: [link] },
          tools: { id: `${j.id}:tools`, text: `${upcoming} The posting mentions these methods, but the specific tools will depend on my assignment.`, points: j.points.map(plain), links: [link] },
          status: { id: `${j.id}:status`, text: upcoming, links: [link] },
        } : {}),
        ...(!j.incoming && j.tools.length ? { tools: { id: `${j.id}:tools`, text: `In this role (${org}) I worked with ${list(j.tools)}.`, links: [link] } } : {}),
      },
    });
  }

  for (const e of education) {
    const link: Link = { label: 'See the timeline', href: '#resume' };
    entities.push({
      id: e.id, name: e.degree, aliases: e.aliases, tools: [],
      overview: {
        id: e.id, text: `${e.degree}, ${e.school}, ${e.location} (${e.dates}).`,
        points: e.coursework.length ? [`Coursework: ${list(e.coursework)}.`] : undefined, links: [link],
      },
      aspects: {
        when: { id: `${e.id}:when`, text: /expected/i.test(e.dates) ? `I expect to finish my ${e.degree} in ${e.dates.replace(/expected /i, '')}.` : `I completed my ${e.degree} program during ${e.dates}.`, links: [link] },
        where: { id: `${e.id}:where`, text: `${e.school}, ${e.location}.`, links: [link] },
      },
    });
  }

  if (paper) {
    const link: Link = { label: 'See my research', href: '#research' };
    const others = paper.authors.filter((a) => a !== paper.me);
    const status = paper.statusAnswer;
    entities.push({
      id: paper.id, name: 'the paper', aliases: paper.aliases, tools: [],
      overview: { id: paper.id, text: `I'm the ${paper.role.toLowerCase()} of “${paper.title}” (${paper.year}). ${status}`, links: [link], next: ['Who are the co-authors?', 'What is MRM-Bench?'] },
      aspects: {
        status: { id: `${paper.id}:status`, text: status, links: [link] },
        when: { id: `${paper.id}:when`, text: `It's a ${paper.year} manuscript. ${status}`, links: [link] },
        where: { id: `${paper.id}:where`, text: status, links: [link] },
        team: { id: `${paper.id}:team`, text: `I'm the ${paper.role.toLowerCase()}. ${paper.otherAuthors ? `I wrote the manuscript ${paper.otherAuthors}. Their names aren't listed on this site.` : `My co-authors are ${list(others)}`}`, links: [link] },
        link: { id: `${paper.id}:link`, text: paper.copyAnswer, links: [mail, link] },
      },
    });
  }

  const skillList: Skill[] = skills.flatMap((g) =>
    g.skills.map((s) => ({ name: s.name, aliases: s.aliases, group: g.group, detail: s.detail, note: s.note, used: usedIn(content, s.name) })),
  );

  const eduflow = project('eduflow');
  const roles = experience.map((j) => `${j.incoming ? 'Incoming ' : ''}${j.role}, ${j.organization} (${j.dates})`);
  const exp: Link = { label: 'See my experience', href: '#experience' };
  const all: Link = { label: 'See all projects', href: '#projects' };
  const byCategory = (name: string) => projects.filter((p) => p.category === name);
  const evaluation = [
    ...(bench ? ['MRM-Bench: evaluated 960 LLM reviews using executable tests and 96 benchmark variations across eight defect families.'] : []),
    ...(eduflow ? ['EduFlow AI: 121 tests covering standard requests, multi-turn conversations, adversarial inputs and prompt injection, plus 43 pytest tests.'] : []),
  ];

  const topics: Topic[] = [
    {
      phrases: ['who are you', 'who is dushyant', 'tell me about yourself', 'introduce yourself', 'about you', 'background', 'your background', 'summary', 'overview of dushyant', 'your story', 'elevator pitch', 'are you a data scientist', 'what do you specialize in', 'your specialty', 'your focus', 'walk me through your background', 'walk me through your resume'],
      answer: { id: 'about', text: plain(site.about.join(' ')), links: [{ label: 'Read About', href: '#about' }], next: ['What projects have you built?', 'What are you looking for?'] },
    },
    {
      phrases: ['what projects have you built', 'projects', 'list projects', 'portfolio', 'what have you built', 'show me your work', 'apps you made', 'side projects', 'things you have made', 'applications built'],
      answer: { id: 'projects', text: `There are ${projects.length} projects on this site${bench ? `, and ${bench.title} is under Research` : ''}:`, points: projects.map((p) => `${p.name}: ${p.subtitle.charAt(0).toLowerCase()}${p.subtitle.slice(1)}`.replace(': aI', ': AI')), links: [all], next: ['Tell me about EduFlow AI', 'What is PadhAI?', 'What is MRM-Bench?'] },
    },
    {
      phrases: ['best project', 'favorite project', 'strongest project', 'most impressive project', 'proudest project', 'main project', 'flagship project', 'biggest project', 'which project should i look at first', 'most complex project'],
      answer: { id: 'best-project', text: `Start with ${projects[0].name}. ${projects[0].summary}${bench ? ` For research, look at ${bench.title}.` : ''}`, links: [{ label: `Open ${projects[0].name}`, href: `#project-${projects[0].id}` }, ...(bench ? [{ label: 'See my research', href: '#research' }] : [])], next: [...(bench ? ['What is MRM-Bench?'] : []), 'What is PadhAI?'] },
    },
    {
      phrases: ['work experience', 'experience', 'professional experience', 'jobs', 'employment history', 'work history', 'career', 'where have you worked', 'roles', 'internships', 'internship experience', 'companies worked for', 'previous jobs', 'past roles', 'years of experience', 'how many years experience', 'how much experience', 'where did you work', 'most recent internship', 'latest role', 'last job', 'industry experience'],
      answer: { id: 'experience', text: 'These are the roles on my résumé, newest first:', points: roles, links: [exp], next: ['What did you do as an IT Compliance Intern?', "What's your current role?"] },
    },
    {
      phrases: ['current role', 'current job', 'current position', 'what do you do now', 'what are you doing now', 'currently working', 'working now', 'where do you work', 'present job'],
      answer: { id: 'current-role', text: current ? `I'm a ${current.role} at the ${current.organization} (${current.dates}), while I finish my master's degree.` : 'My latest roles are listed under Experience.', points: current?.points.map(plain), links: [exp], next: ["What's next for you?"] },
    },
    {
      phrases: ['whats next for you', 'what is next', 'future plans', 'summer 2027', 'after graduation', 'next summer', 'upcoming role', 'next step'],
      answer: { id: 'next', text: `${incoming ? `I'm joining ${incoming.organization} as a ${incoming.role} in ${incoming.dates.toLowerCase()}. ` : ''}${site.availability}`, links: [exp, mail] },
    },
    {
      phrases: ['available', 'availability', 'are you available', 'open to work', 'looking for a job', 'what are you looking for', 'can i hire you', 'hire', 'hiring', 'when can you start', 'start date', 'full time', 'full-time roles', 'job search', 'seeking', 'open to opportunities', 'what roles', 'target roles', 'notice period', 'when are you free', 'data scientist role', 'data analyst role', 'machine learning engineer role', 'interested in a role', 'want a job', 'contract work', 'looking for jobs', 'are you looking for jobs', 'recruiter looking for jobs', 'open to internships', 'looking for an internship', 'can you start', 'start in january', 'start in may', 'start in june', 'start in july', 'start in august', 'start in september', 'start in october', 'join us in june', 'available immediately', 'availability for next year'],
      answer: { id: 'availability', text: `${site.availability} I'm interested in ${site.availabilityAreas} roles.`, links: [mail, { label: 'See my résumé', href: '#resume' }] },
    },
    {
      phrases: ['education', 'degree', 'degrees', 'study', 'studying', 'studied', 'university', 'college', 'school', 'academic background', 'qualification', 'where did you study', 'where did you go to school', 'major', 'student', 'still a student', 'are you a student', 'university are you attending', 'phd', 'doctorate', 'do you have a phd', 'do you have a masters'],
      answer: { id: 'education', text: 'My education:', points: education.map((e) => `${e.degree}, ${e.school} (${e.dates})`), links: [{ label: 'See the timeline', href: '#resume' }], next: ['What courses have you taken?', 'When do you graduate?'] },
    },
    {
      phrases: ['graduate', 'graduation', 'when do you graduate', 'graduation date', 'finish your degree', 'finish school', 'when will you finish'],
      answer: { id: 'graduation', text: `I expect to finish my ${education[0].degree} at the ${education[0].school} in ${education[0].dates.replace(/expected /i, '')}.`, links: [{ label: 'See the timeline', href: '#resume' }] },
    },
    {
      phrases: ['coursework', 'courses', 'classes', 'what courses have you taken', 'subjects', 'modules', 'relevant coursework', ...education[0].coursework.flatMap((c) => [`${c} classes`, `${c} course`])],
      answer: { id: 'coursework', text: `Relevant coursework from my master's: ${list(education[0].coursework)}.`, links: [{ label: 'See the timeline', href: '#resume' }] },
    },
    {
      phrases: ['skills', 'technical skills', 'tech stack', 'technologies', 'tools you know', 'tools do you use', 'what can you do', 'expertise', 'strengths', 'what are you good at', 'programming languages', 'what languages do you code in', 'software', 'stack', 'frameworks'],
      answer: { id: 'skills', text: 'My main skills, by area:', points: skills.map((g) => `${g.group}: ${g.skills.map((s) => s.name).join(', ')}`), links: [{ label: 'See my skills', href: '#skills' }], next: [...(incoming ? [`What will you do at ${incoming.organization}?`] : ["What's your experience with RAG?"]), 'Have you used AWS?'] },
    },
    {
      phrases: ['machine learning', 'machine learning experience', 'ml experience', 'ml projects', 'predictive modeling', 'regression', 'model building', 'classic machine learning', 'feature engineering', 'data science experience', 'supervised learning'],
      answer: { id: 'ml', text: 'For classic machine learning, look at Uber Fare Prediction:', points: byCategory('Machine Learning').flatMap((p) => [...p.built, ...p.results]), links: [{ label: 'Open Uber Fare Prediction', href: '#project-uber-fare' }], next: ['What do you know about LLM evaluation?'] },
    },
    {
      phrases: ['generative ai', 'genai', 'gen ai', 'llm', 'llms', 'large language models', 'generative ai experience', 'llm experience', 'ai experience', 'ai projects', 'chatbots', 'artificial intelligence', 'language model'],
      answer: { id: 'genai', text: 'Generative AI is the largest part of my project work:', points: [...byCategory('Generative AI').map((p) => `${p.name}: ${p.summary}`), ...(bench ? [`MRM-Bench: ${bench.summary}`] : [])], links: [all], next: [...(incoming ? [`What will you do at ${incoming.organization}?`] : ["What's your experience with RAG?"]), 'How do you test LLMs?'] },
    },
    {
      phrases: ['test llms', 'how do you test', 'how do you evaluate', 'evaluate models', 'testing', 'quality', 'reliability', 'trust ai', 'adversarial', 'prompt injection', 'security', 'guardrails', 'safety', 'ai safety', 'hallucination'],
      answer: { id: 'evaluation', text: 'Testing AI systems is a focus of my work:', points: [...evaluation, 'Intelligent Document Portal: prompt-injection guardrails and cited answers.'], links: [{ label: 'See my research', href: '#research' }], next: ['What is MRM-Bench?'] },
    },
    {
      phrases: ['data analytics', 'data analysis', 'analytics experience', 'business intelligence', 'bi experience', 'dashboards', 'dashboard', 'data visualization', 'visualization', 'reporting', 'data analyst', 'charts', 'bi tools', 'what bi tools do you use', 'dashboard tools'],
      answer: { id: 'analytics', text: 'My analytics and dashboard work:', points: ['Nine Power BI dashboards at UNT System IT Shared Services for risk monitoring, audit tracking, VPAT and special access.', 'Tableau visualizations and Excel reports as a Graduate Research Assistant.', 'Rubric-based feedback on Tableau dashboards for a Data Visualization course.', 'The Data Analysis Toolkit, with nine interactive chart types.'], links: [exp, { label: 'Open the Toolkit', href: '#project-toolkit' }] },
    },
    {
      phrases: ['cloud', 'devops', 'deployment', 'deploy', 'mlops', 'infrastructure', 'production', 'cloud experience', 'deployed applications', 'deployed apps'],
      answer: { id: 'cloud', text: "I've deployed three AI applications:", points: ['EduFlow AI, which is live and uses Docker and GitHub Actions.', 'PadhAI, which is deployed on-device and works offline.', 'The Intelligent Document Portal, a past deployment that used AWS and Docker.', ...skillList.filter((s) => s.note && s.group.startsWith('Cloud')).map((s) => `${s.name}: ${s.note.charAt(0).toLowerCase()}${s.note.slice(1)}`)], links: [all] },
    },
    {
      phrases: ['achievements', 'accomplishments', 'impact', 'results', 'numbers', 'metrics', 'biggest achievement', 'proud of', 'key results', 'why should we hire you', 'why hire you', 'what makes you different', 'stand out'],
      answer: { id: 'impact', text: 'A few results from my résumé:', points: site.counters.map((c) => `${c.prefix}${c.value}${c.suffix} ${c.label} (${c.source})`), links: [exp, all] },
    },
    {
      phrases: ['reduce cost', 'reduced costs', 'cost reduction', 'save money', 'inference cost', 'cut costs', 'caching', 'model tiering', 'optimization', 'cheaper'],
      answer: { id: 'cost', text: 'I reduced EduFlow AI’s inference costs by approximately 90% through model tiering and semantic caching.', links: [{ label: 'Open EduFlow AI', href: '#project-eduflow' }] },
    },
    {
      phrases: ['automation', 'automate', 'automated', 'save time', 'review time', 'efficiency', 'manual review'],
      answer: { id: 'automation', text: 'At UNT System IT Shared Services, I automated summaries of audit findings and policy documents, which reduced manual review time by approximately 40%.', links: [exp] },
    },
    {
      phrases: ['research', 'research experience', 'research interests', 'research work', 'academic research', 'what do you research'],
      answer: { id: 'research', text: 'My research looks at how well AI systems review technical work:', points: [...research.projects.map((r) => `${r.title}: ${r.method}`), ...(paper ? [`“${paper.title}”: ${paper.role.toLowerCase()}, ${paper.venueText.toLowerCase()} ${paper.venue}.`] : [])], links: [{ label: 'See my research', href: '#research' }], next: ['Is the paper published?', 'What is MRM-Bench?'] },
    },
    {
      phrases: ['certifications', 'certificate', 'certificates', 'certified', 'credentials', 'ibm', 'ibm certificate', 'coursera'],
      answer: { id: 'certifications', text: certifications.length === 1 ? `The certificate on my résumé is the ${certifications[0].name}.` : 'My certificates:', points: certifications.length === 1 ? undefined : certifications.map((c) => c.name), links: [{ label: 'See certifications', href: '#certifications' }] },
    },
    {
      phrases: ['contact', 'email', 'email address', 'reach you', 'get in touch', 'message you', 'talk to you', 'schedule a call', 'interview you', 'set up an interview', 'schedule an interview', 'how can i contact you', 'connect'],
      answer: { id: 'contact', text: `Email is best: ${site.email}. You can also message me on LinkedIn.`, links: [mail, { label: 'LinkedIn', href: site.linkedin }, { label: 'Contact section', href: '#contact' }] },
    },
    {
      phrases: ['resume', 'cv', 'download resume', 'see your resume', 'pdf', 'curriculum vitae'],
      answer: { id: 'resume', text: 'You can view or download my résumé here.', links: [{ label: 'Open the PDF', href: `/${site.resumeFile}` }, { label: 'See the timeline', href: '#resume' }] },
    },
    {
      phrases: ['linkedin', 'github', 'social media', 'profiles', 'source code', 'repository', 'repositories', 'code samples', 'see your code'],
      answer: { id: 'profiles', text: 'You can find me on GitHub and LinkedIn.', links: [{ label: 'GitHub', href: site.github }, { label: 'LinkedIn', href: site.linkedin }] },
    },
    {
      phrases: ['location', 'where are you based', 'where do you live', 'where are you located', 'where are you', 'based in', 'city', 'texas', 'denton'],
      answer: { id: 'location', text: `I'm based in ${site.location}.`, links: [{ label: 'Contact section', href: '#contact' }] },
    },
  ];

  // Single sentences, used for specific questions such as "how many defect families are there?"
  const facts: Fact[] = [
    ...work.flatMap((p) => {
      const links = [p.link];
      return [...p.built, ...p.results].map((text) => ({ text: `${p.name}: ${text}`, words: text, entity: p.id, links }));
    }),
    ...experience.filter((j) => !j.incoming).flatMap((j) => j.points.map((x) => ({ text: `${j.role}, ${j.organization}: ${plain(x)}`, words: plain(x), entity: j.id, links: [exp] }))),
    ...education.filter((e) => e.coursework.length).map((e) => ({ text: `My ${e.degree} coursework includes ${list(e.coursework)}.`, words: e.coursework.join(' '), entity: e.id, links: [{ label: 'See the timeline', href: '#resume' }] })),
    ...entities.filter((e) => e.aspects.team).map((e) => ({ text: e.aspects.team.text, words: e.aspects.team.text, entity: e.id, links: e.aspects.team.links })),
  ];

  return {
    email: site.email,
    facts,
    entities,
    topics,
    skills: skillList,
    starters: ['What projects have you built?', ...(incoming ? [`What will you do at ${incoming.organization}?`] : ["What's your experience with RAG?"]), 'Is your paper published?', 'What are you looking for?'],
  };
}
