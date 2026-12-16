// The crawlers a robots.txt report checks (task T3). Data only.
//
// `purpose`:
//   search       indexes pages so the product can show or cite them in answers or results;
//   user-fetch   fetches a page when a person asks the assistant about it;
//   training     collects pages that may be used to train models.
// `honoursRobots` records what each operator's own documentation says, checked 14 Dec 2026:
//   OpenAI says robots.txt rules "may not apply" to ChatGPT-User; Perplexity says Perplexity-User generally ignores
//   them. A report must not tell a brand that a Disallow line blocks those two.
// Re-check the sources before relying on this table; operators change their crawlers.

export interface CrawlerInfo {
  token: string;
  operator: string;
  purpose: 'search' | 'user-fetch' | 'training';
  honoursRobots: 'yes' | 'not-guaranteed';
  source: string;
}

export const AI_AND_SEARCH_CRAWLERS: readonly CrawlerInfo[] = [
  { token: 'Googlebot', operator: 'Google', purpose: 'search', honoursRobots: 'yes', source: 'https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers' },
  { token: 'Google-Extended', operator: 'Google', purpose: 'training', honoursRobots: 'yes', source: 'https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers' },
  { token: 'Bingbot', operator: 'Microsoft', purpose: 'search', honoursRobots: 'yes', source: 'https://www.bing.com/bingbot.htm' },
  { token: 'OAI-SearchBot', operator: 'OpenAI', purpose: 'search', honoursRobots: 'yes', source: 'https://developers.openai.com/api/docs/bots' },
  { token: 'ChatGPT-User', operator: 'OpenAI', purpose: 'user-fetch', honoursRobots: 'not-guaranteed', source: 'https://developers.openai.com/api/docs/bots' },
  { token: 'GPTBot', operator: 'OpenAI', purpose: 'training', honoursRobots: 'yes', source: 'https://developers.openai.com/api/docs/bots' },
  { token: 'Claude-SearchBot', operator: 'Anthropic', purpose: 'search', honoursRobots: 'yes', source: 'https://support.claude.com/en/articles/8896518' },
  { token: 'Claude-User', operator: 'Anthropic', purpose: 'user-fetch', honoursRobots: 'yes', source: 'https://support.claude.com/en/articles/8896518' },
  { token: 'ClaudeBot', operator: 'Anthropic', purpose: 'training', honoursRobots: 'yes', source: 'https://support.claude.com/en/articles/8896518' },
  { token: 'PerplexityBot', operator: 'Perplexity', purpose: 'search', honoursRobots: 'yes', source: 'https://docs.perplexity.ai/guides/bots' },
  { token: 'Perplexity-User', operator: 'Perplexity', purpose: 'user-fetch', honoursRobots: 'not-guaranteed', source: 'https://docs.perplexity.ai/guides/bots' },
];
