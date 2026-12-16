export interface SearchSnippet {
  title: string;
  url: string;
  text: string;
}

export async function searchWeb(query: string, signal?: AbortSignal): Promise<SearchSnippet[]> {
  const cleaned = query.replace(/\s+/g, " ").trim().slice(0, 240);
  if (cleaned.length < 2) return [];
  const url = new URL("https://api.duckduckgo.com/");
  url.searchParams.set("q", cleaned);
  url.searchParams.set("format", "json");
  url.searchParams.set("no_html", "1");
  url.searchParams.set("skip_disambig", "1");
  const response = await fetch(url, {
    signal: signal ?? AbortSignal.timeout(2500),
    headers: { accept: "application/json" },
  });
  if (!response.ok) return [];
  const json = (await response.json()) as {
    AbstractText?: string;
    AbstractURL?: string;
    Heading?: string;
    RelatedTopics?: unknown[];
  };
  const snippets: SearchSnippet[] = [];
  if (json.AbstractText && json.AbstractURL) {
    snippets.push({
      title: json.Heading || "Result",
      url: json.AbstractURL,
      text: json.AbstractText.slice(0, 400),
    });
  }
  for (const topic of json.RelatedTopics ?? []) {
    if (snippets.length >= 5) break;
    if (!topic || typeof topic !== "object") continue;
    const record = topic as { Text?: string; FirstURL?: string; Topics?: { Text?: string; FirstURL?: string }[] };
    const nested = record.Topics?.[0];
    const text = record.Text || nested?.Text;
    const href = record.FirstURL || nested?.FirstURL;
    if (!text || !href || !href.startsWith("https://")) continue;
    snippets.push({ title: text.slice(0, 80), url: href, text: text.slice(0, 300) });
  }
  return snippets;
}

export function formatSnippets(snippets: SearchSnippet[]): string {
  if (!snippets.length) return "";
  return snippets.map((snippet, index) => `${index + 1}. ${snippet.title} — ${snippet.text} (${snippet.url})`).join("\n");
}
