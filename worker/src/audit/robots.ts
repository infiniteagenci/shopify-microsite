export const CRAWLERS = ["Googlebot", "GPTBot", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "Google-Extended"];

interface Group {
  agents: string[];
  rules: { allow: boolean; path: string }[];
}

function parse(text: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let takingAgents = false;
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!match) continue;
    const field = match[1]!.toLowerCase();
    const value = match[2]!.trim();
    if (field === "user-agent") {
      if (!current || !takingAgents) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
      takingAgents = true;
    } else {
      takingAgents = false;
      if (value) current?.rules.push({ allow: field === "allow", path: value });
    }
  }
  return groups;
}

/** Which of the crawlers we care about are shut out of the whole site. */
export function blockedCrawlers(robots: string): string[] {
  const groups = parse(robots);
  return CRAWLERS.filter((bot) => {
    let applicable = groups.filter((group) => group.agents.includes(bot.toLowerCase()));
    if (!applicable.length) applicable = groups.filter((group) => group.agents.includes("*"));
    const rules = applicable.flatMap((group) => group.rules);
    const whole = (path: string) => path === "/" || path === "/*";
    return rules.some((r) => !r.allow && whole(r.path)) && !rules.some((r) => r.allow && (whole(r.path) || r.path === "/$"));
  });
}
