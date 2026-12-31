// Finds the best answer for a question. This is plain text matching, not AI: it can only
// return answers built from the content files, and says so when it has nothing suitable.
import type { Answer, Entity, Knowledge, Skill } from './knowledge.ts';

const STOP = new Set('a an and are as at be been being but by can could did do does doing for from had has have he her him his how i if in into is it its me my of on or our she should so some than that the their them then there these they this to us was we were what when where which who why will with would you your youre youve whats hows wheres whos ive please tell show give know about dushyant any got get use used using also ever really just like much many kind sort anything something ur u pls plz'.split(' '));
const SAME: Record<string, string> = {
  job: 'work', jobs: 'work', employment: 'work', employer: 'work', position: 'role', positions: 'role', occupation: 'role',
  uni: 'university', varsity: 'university', app: 'project', apps: 'project', application: 'project', applications: 'project', proj: 'project',
  cert: 'certificate', certs: 'certificate', certification: 'certificate', cv: 'resume', mail: 'email', ml: 'machine learning',
  genai: 'generative ai', viz: 'visualization', visualisation: 'visualization', visualisations: 'visualization', visualizations: 'visualization',
  tech: 'technical', opportunity: 'opportunities', recruit: 'hire', recruiting: 'hire', employ: 'hire', graduating: 'graduate', skils: 'skills', skil: 'skills', mcq: 'multiple choice questions', mcqs: 'multiple choice questions',
};

// Well-known tools that aren't on the resume. Asking about one gets an honest "not listed".
const NOT_LISTED = ['tensorflow', 'pytorch', 'keras', 'kubernetes', 'k8s', 'java', 'javascript', 'typescript', 'react', 'angular', 'vue', 'node', 'nodejs', 'node.js', 'c++', 'c#', 'golang', 'rust', 'scala', 'spark', 'pyspark', 'hadoop', 'kafka', 'airflow', 'dbt', 'snowflake', 'databricks', 'azure', 'gcp', 'google cloud', 'bigquery', 'redshift', 'terraform', 'jenkins', 'mongodb', 'postgres', 'postgresql', 'mysql', 'redis', 'elasticsearch', 'looker', 'sas', 'matlab', 'julia', 'php', 'ruby', 'swift', 'kotlin', 'opencv', 'computer vision', 'hugging face', 'huggingface', 'crewai', 'autogen', 'llamaindex', 'weaviate', 'milvus', 'mlflow', 'django', 'selenium', 'reinforcement learning', 'fine tuning', 'fine-tuning', 'lora', 'salesforce', 'sap', 'blockchain', 'html', 'css', 'spss', 'stata', 'neo4j', 'graphql', 'linux', 'jira', 'figma', 'photoshop', 'time series', 'deep learning', 'r programming', 'r language'];

const ASPECTS: [string, RegExp][] = [
  ['status', /\b(status|published|accepted|under review|peer reviewed|submitted|come out|been published|get published)\b/],
  ['team', /\b(co ?authors?|authors?|collaborators?|worked with whom|who (else )?(worked|wrote|helped)|team)\b/],
  ['code', /\b(github|repo|repository|source code|open source|code for|code of|see the code|the code)\b/],
  ['link', /\b(link|url|demo|live|online|still (up|running)|try it|see it|read it|open it|visit|website|download|preprint|pdf|copy of)\b/],
  ['why', /\b(why|motivat\w*|inspir\w*|reason)\b/],
  ['testing', /\b(test|tests|tested|testing|evaluate|evaluated|validated?|reliab\w*|guardrails?|secure|security)\b/],
  ['results', /\b(results?|outcomes?|achieve\w*|impact|accura\w*|performance|perform|metrics?|scores?|mae|rmse|r2|r squared|errors?|how (well|good)|success\w*|improve\w*)\b/],
  ['tools', /\b(tools?|tech|technolog\w*|stack|built with|made with|framework\w*|librar\w*|languages?|software|built using|model does)\b/],
  ['when', /\b(when|dates?|start\w*|finish\w*|end\w*|how long|duration|year|graduat\w*|last)\b/],
  ['where', /\b(where|location|remote|city|onsite|on site|hybrid)\b/],
];
const ASPECT_NAMES: Record<string, string> = { status: 'the status', team: 'who else was involved', link: 'a link', code: 'a code link', why: 'the reasons behind it', testing: 'how it was tested', results: 'results', tools: 'the tools', when: 'dates', where: 'the location' };

const PRIVATE: [string, RegExp, string][] = [
  ['private-phone', /\b(phone|mobile|cell|telephone|whatsapp|call you|text you|number to (call|reach)|your number)\b/, "I don't share my phone number here. Email or LinkedIn is the best way to reach me."],
  ['private-visa', /\b(visa|sponsor\w*|work authori[sz]ation|opt|cpt|h1b|h 1b|green card|citizen\w*|immigration|f1|f 1|authori[sz]ed to work|work permit|legally)\b/, "This site doesn't cover work authorization. Please email me and I'll answer directly."],
  ['private-pay', /\b(salary|salaries|compensation|pay|wage|hourly rate|expected ctc|ctc|your rates?|how much (would|will|do) you (cost|charge)|how much do you (make|earn|charge|want)|earn)\b/, "I'd rather talk about pay directly. Please email me."],
  ['private-personal', /\b(how old|your age|age|birthday|born|married|single|girlfriend|boyfriend|wife|husband|religion|caste|politics|political|home address|street address|parents|family)\b/, "I keep personal details off this site. I'm happy to answer questions about my work, research, education and projects."],
  ['not-covered', /\b(gpa|cgpa|grades?|marks|hobbies|hobby|free time|for fun|weakness\w*|languages do you speak|speak|spoken|relocat\w*|work remotely|remote (work|jobs?)|willing to move|references|who (supervised|advised|mentored)|supervisors?|advis[eo]rs?|mentors?|favou?rite (food|movie|book|color|sport|team))\b/, "My résumé doesn't cover that, so I don't want to guess. Please email me and I'll answer you directly."],
];

const SMALL_TALK: [string, RegExp, string][] = [
  ['hello', /^(hi|hii+|hello|hey|heya|yo|good (morning|afternoon|evening)|namaste|greetings|sup)\b( there| dushyant)?$/, 'Hello! Ask me about my projects, research, experience, education or skills.'],
  ['how-are-you', /^(hi |hello |hey )?(how are you|how are you doing|hows it going|whats up)( today)?$/, "I'm well, thanks for asking! What would you like to know about my work?"],
  ['thanks', /^(ok |okay |great |cool |perfect )?(thanks|thank you|thx|ty|much appreciated|appreciate it)\b.{0,20}$/, "You're welcome. Anything else you'd like to know?"],
  ['bye', /^(bye|goodbye|see you|see ya|later|good night)\b.{0,12}$/, 'Thanks for visiting. You can email me any time.'],
  ['help', /^(help|what (can|should|do) i (ask|say)( you)?|what can you (answer|help with)|options|menu)$/, 'You can ask about my projects, research, experience, education, skills or availability. Here are some ideas:'],
  ['how-it-works', /\b(are you (an? )?(ai|bot|robot|human|real|person|chatgpt|llm)|is this (an? )?(ai|bot|chatgpt|real)|how (does|do) (this|you) (chat |bot |tool )?work|who (made|built) (this|you)|am i talking to)\b/, "This search tool matches your question to prepared answers from my portfolio and resume. It does not use AI. You can also email me."],
];

export const normalize = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '')
    .replace(/[^a-z0-9+#.&\s]/g, ' ').replace(/\.(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();

function stem(word: string): string {
  if (word.length < 5) return word;
  return word.replace(/ies$/, 'y').replace(/(ational|ations?|ings?|ed|es|s)$/, (m, _g, at: number) => (at >= 4 ? '' : m));
}
const tokens = (s: string) =>
  normalize(s).split(' ').flatMap((w) => (SAME[w] ?? w).split(' ')).filter((w) => w && !STOP.has(w)).map(stem);

/** Small typing mistakes: true when the words differ by one edit (two for long words). */
function close(a: string, b: string): boolean {
  if (a === b) return true;
  const allowed = Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 6 ? 1 : 0;
  if (!allowed || a[0] !== b[0] || Math.abs(a.length - b.length) > allowed) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], next[j - 1]);
    }
    row = next;
  }
  return row[b.length] <= allowed;
}

// Words that say little about the subject on their own.
const COMMON = new Set(['built', 'build', 'made', 'make', 'work', 'worked', 'experience', 'project', 'done', 'develop', 'create', 'role', 'good', 'main'].map(stem));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Length of the phrase if the question contains it as whole words, otherwise 0. */
function has(question: string, phrase: string, fuzzy = false): number {
  const p = normalize(phrase);
  if (!p) return 0;
  if (new RegExp(`(^|[^a-z0-9+#])${escape(p)}(?=$|[^a-z0-9+#])`).test(question)) return p.length;
  if (fuzzy && !p.includes(' ') && p.length >= 6 && question.split(' ').some((w) => close(w, p))) return p.length - 1;
  return 0;
}

export interface Context { entity?: string }
export interface Reply { answer: Answer; context: Context }

export function createAsk(knowledge: Knowledge) {
  const { entities, topics, skills, facts, email } = knowledge;
  const mail = { label: 'Email me', href: `mailto:${email}` };
  const index = topics.map((t) => ({ topic: t, phrases: t.phrases.map((p) => ({ full: normalize(p), words: [...new Set(tokens(p))] })) }));
  const seen = new Map<string, number>();
  for (const { phrases } of index) for (const w of new Set(phrases.flatMap((p) => p.words))) seen.set(w, (seen.get(w) ?? 0) + 1);
  const weight = (w: string) => Math.log(1 + index.length / (seen.get(w) ?? 0.6)) * (COMMON.has(w) ? 0.25 : 1);
  /** Swaps a misspelled word for the one it was most likely meant to be. */
  const fix = (w: string) => (seen.has(w) ? w : ([...seen.keys()].find((k) => close(w, k)) ?? w));

  const names = new Set(skills.flatMap((s) => [s.name, ...s.aliases]).map(normalize));
  const findEntity = (q: string): Entity | undefined => {
    let best: Entity | undefined; let score = 0;
    for (const e of entities) for (const a of [e.name, ...e.aliases]) {
      const s = has(q, a, true);
      if (s > score) { score = s; best = e; }
    }
    return best;
  };
  const findSkills = (q: string): Skill[] =>
    skills.filter((s) => [s.name, ...s.aliases].some((a) => has(q, a, true)));

  function findTopic(q: string): { answer: Answer; score: number } | undefined {
    const words = [...new Set(tokens(q).map(fix))];
    if (!words.length) {
      const exact = index.find((t) => t.phrases.some((p) => p.full === q));
      return exact && { answer: exact.topic.answer, score: 1 };
    }
    const total = words.reduce((sum, w) => sum + weight(w), 0);
    let best: { answer: Answer; score: number } | undefined;
    for (const { topic, phrases } of index) for (const p of phrases) {
      if (!p.words.length) { if (p.full === q) return { answer: topic.answer, score: 1 }; continue; }
      const size = p.words.reduce((sum, w) => sum + weight(w), 0);
      const hit = p.words.filter((w) => words.includes(w)).reduce((sum, w) => sum + weight(w), 0);
      // How much of the question is explained, and how much of the phrase was matched.
      const score = p.full === q ? 1.2 : 0.7 * Math.min(1, hit / total) + 0.3 * (hit / size);
      if (!best || score > best.score) best = { answer: topic.answer, score };
    }
    return best;
  }

  const factIndex = facts.map((fact) => ({ fact, words: new Set(tokens(fact.words)) }));
  const factSeen = (w: string) => factIndex.filter((f) => [...f.words].some((x) => close(x, w))).length;
  /** The single sentence that best covers the question's own words. */
  function findFact(q: string, entity?: Entity): Answer | undefined {
    const skip = new Set(entity ? [entity.name, ...entity.aliases].filter((a) => has(q, a, true)).flatMap(tokens) : []);
    const words = [...new Set(tokens(q))].filter((w) => !skip.has(w) && w.length > 2);
    if (!words.length) return undefined;
    const value = new Map(words.map((w) => [w, Math.log(1 + factIndex.length / (factSeen(w) || 0.5)) * (COMMON.has(w) ? 0.25 : 1)]));
    const total = [...value.values()].reduce((a, b) => a + b, 0);
    let best: { fact: (typeof facts)[number]; score: number } | undefined;
    for (const { fact, words: have } of factIndex) {
      if (entity && fact.entity !== entity.id) continue;
      const score = words.filter((w) => [...have].some((x) => close(x, w))).reduce((sum, w) => sum + value.get(w)!, 0) / total;
      if (!best || score > best.score) best = { fact, score };
    }
    if (!best || best.score < (entity ? 0.45 : 0.6)) return undefined;
    return { id: `fact:${best.fact.entity}`, text: best.fact.text, links: best.fact.links };
  }

  const skillAnswer = (found: Skill[]): Answer => {
    const one = (s: Skill) => s.note ? `${s.name}: ${s.note.charAt(0).toLowerCase()}${s.note.slice(1)}` : s.used.length ? `${s.name}: used in ${s.used.join(', ')}.` : `${s.name}: on my résumé, though it isn't tied to a specific project there.`;
    if (found.length === 1) {
      const [s] = found;
      if (s.note) return { id: `skill:${s.name}`, text: `I don't have a finished ${s.name} project to show yet. It's ${s.note.charAt(0).toLowerCase()}${s.note.slice(1)}`, links: [{ label: 'See my skills', href: '#skills' }, { label: 'See my experience', href: '#experience' }], next: ['Have you used AWS?'] };
      const detail = s.detail ? ` (${s.detail})` : '';
      return {
        id: `skill:${s.name}`,
        text: s.used.length ? `Yes, ${s.name}${detail} is one of my skills. I used it in:` : `Yes, ${s.name}${detail} is on my résumé, though it isn't tied to a specific project there.`,
        points: s.used.length ? s.used.map((u) => { const e = entities.find((x) => x.name === u || x.name.startsWith(`${u} at`)); return e?.tools.includes(s.name) && !e.overview.links?.[0].href.startsWith('#role') ? `${u}: ${e.overview.text}` : u; }) : undefined,
        links: [{ label: 'See my skills', href: '#skills' }],
        next: s.used.length ? [`Tell me about ${s.used[0]}`] : ['What are your main skills?'],
      };
    }
    return { id: `skill:${found.map((s) => s.name).join('+')}`, text: found.some((s) => s.note) ? 'Here’s how each one applies:' : 'Yes, these are on my résumé:', points: found.map(one), links: [{ label: 'See my skills', href: '#skills' }] };
  };

  return function ask(question: string, context: Context = {}): Reply {
    const q = normalize(question);
    const reply = (answer: Answer, entity?: string): Reply => ({ answer, context: { entity: entity ?? context.entity } });
    const email1 = [mail];
    if (!q) return reply({ id: 'empty', text: 'Type a question, or pick one of these.', next: knowledge.starters });

    for (const [id, pattern, text] of SMALL_TALK) if (pattern.test(q)) return reply({ id, text, next: id === 'bye' ? undefined : knowledge.starters.slice(0, 3) });
    for (const [id, pattern, text] of PRIVATE) if (pattern.test(q)) return reply({ id, text, links: email1 });

    const missing = NOT_LISTED.filter((t) => has(q, t) && !names.has(normalize(t)));
    if (/\b(know|use|used|in|with|code) r\b(?! squared)/.test(q)) missing.push('r');
    let entity = findEntity(q);
    const followUp = /\b(it|its|that|this|there|that one|this project|that project|the project|more|they|them)\b/.test(q) && !!context.entity;
    const found = findSkills(q);
    const aspect = ASPECTS.find(([, pattern]) => pattern.test(q))?.[0];

    if (!entity && followUp && (aspect || found.length || tokens(q).length <= 1)) entity = entities.find((e) => e.id === context.entity);

    // An internship description is prospective. Never present it as a skills record.
    if (entity?.incoming) {
      const key = aspect ?? (missing.length || found.length ? 'tools' : '');
      return reply(entity.aspects[key] ?? entity.overview, entity.id);
    }

    if (missing.length && !(entity && !entity.tools.length && aspect)) {
      const label = missing.map((m) => (m.length <= 3 ? m.toUpperCase() : m.replace(/(^|\s)\w/g, (c) => c.toUpperCase()))).join(' and ');
      const extra = found.length ? skillAnswer(found) : undefined;
      return reply({
        id: 'not-listed',
        text: `${label} ${missing.length > 1 ? "aren't" : "isn't"} on my résumé, so I won't claim ${missing.length > 1 ? 'them' : 'it'}.${extra ? ` ${extra.text}` : ' Here’s what I do work with, or you can email me to ask.'}`,
        points: extra?.points,
        links: [{ label: 'See my skills', href: '#skills' }, mail],
        next: ['What are your main skills?'],
      });
    }

    if (entity) {
      // "Did you use Docker in EduFlow?"
      const asked = found.filter((s) => !entity!.aliases.some((a) => has(normalize(s.name), a) || s.aliases.map(normalize).includes(normalize(a))));
      if (asked.length && entity.tools.length && /^(so |and |but )?(did|does|do|is|was|were|are|has|have) /.test(q)) {
        const yes = asked.filter((s) => entity!.tools.includes(s.name)).map((s) => s.name);
        const no = asked.filter((s) => !entity!.tools.includes(s.name)).map((s) => s.name);
        const base = entity.aspects.tools ?? entity.overview;
        return reply({
          id: `${entity.id}:uses`,
          text: `${yes.length ? `Yes, ${yes.join(' and ')} ${yes.length > 1 ? 'are' : 'is'} part of ${entity.name}.` : ''}${no.length ? ` ${no.join(' and ')} ${no.length > 1 ? "aren't" : "isn't"} listed for ${entity.name}. ${base.text}` : ''}`.trim(),
          links: base.links,
        }, entity.id);
      }
      if (aspect && entity.aspects[aspect]) return reply(entity.aspects[aspect], entity.id);
      if (aspect) {
        const o = entity.overview;
        return reply({ ...o, id: `${entity.id}:no-${aspect}`, text: `My résumé doesn't give ${ASPECT_NAMES[aspect]} for ${entity.name}. Here's what it does say: ${o.text}` }, entity.id);
      }
      const general = /^(so |and |ok |hi |hey )?(tell me|what is|whats|explain|describe|give me|talk about)\b/.test(q);
      return reply((general ? undefined : findFact(q, entity)) ?? entity.overview, entity.id);
    }

    // "Do you have an AWS certificate?" is about certificates, not about AWS.
    if (/\bcertifi\w*/.test(q)) return reply(topics.find((t) => t.answer.id === 'certifications')!.answer);

    const topic = findTopic(q);
    if (topic && topic.score >= 0.98) return reply(topic.answer);
    if (found.length) return reply(skillAnswer(found));
    if (topic && topic.score >= 0.62) return reply(topic.answer);
    // "Did you work at Google?" must not match a project that uses Google Calendar.
    const employer = /\b(work\w*|intern\w*|job|employed) (at|for)\b/.test(q);
    const fact = employer ? undefined : findFact(q);
    if (fact) return reply(fact, fact.id.replace('fact:', ''));
    return reply({
      id: 'fallback',
      text: "I don't have an answer for that on this site, and I don't want to guess. You can email me, or try one of these:",
      links: email1,
      next: knowledge.starters.slice(0, 3),
    });
  };
}
