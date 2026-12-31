// The logo for each tool in a case study. Most come from content/skills.yaml.
import { content } from './content';

const others: Record<string, string> = { Streamlit: 'logos:streamlit', Plotly: 'devicon:plotly', SciPy: 'local:scipy', OCR: 'bx:scan' };
const known = new Map(content.skills.flatMap((g) => g.skills.map((s) => [s.name, s.icon] as const)));

export function toolIcon(name: string): string {
  const icon = known.get(name) ?? others[name];
  if (!icon) throw new Error(`"${name}" has no logo. Add it to content/skills.yaml or src/lib/tools.ts.`);
  return icon;
}
