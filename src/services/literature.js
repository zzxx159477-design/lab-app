import {
  buildOpenAlexUrl,
  buildPubMedSearchUrl,
  buildPubMedSummaryUrl,
  dedupePapers,
  parseOpenAlex,
  parsePubmedSearch,
  parsePubmedSummary,
} from '../domain/literature.js';

async function fetchJson(url, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetchImpl(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (response.status === 429) {
      const error = new Error('error.rateLimit');
      error.vars = {};
      throw error;
    }
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function queryOpenAlex(keywords, { toDate, fetchImpl }) {
  const payload = await fetchJson(buildOpenAlexUrl(keywords, { toDate }), fetchImpl);
  return parseOpenAlex(payload);
}

async function queryPubMed(keywords, fetchImpl) {
  await wait(400);
  const search = await fetchJson(buildPubMedSearchUrl(keywords), fetchImpl);
  const ids = parsePubmedSearch(search);
  if (!ids.length) return [];
  await wait(400);
  const summary = await fetchJson(buildPubMedSummaryUrl(ids), fetchImpl);
  return parsePubmedSummary(summary);
}

export async function queryLiterature(keywords, { toDate, fetchImpl = globalThis.fetch } = {}) {
  if (!keywords?.length) {
    const error = new Error('error.needKeywords');
    error.vars = {};
    throw error;
  }
  const failures = [];
  let papers = [];
  try {
    papers = papers.concat(await queryOpenAlex(keywords, { toDate, fetchImpl }));
  } catch {
    failures.push('OpenAlex');
  }
  try {
    papers = papers.concat(await queryPubMed(keywords, fetchImpl));
  } catch {
    failures.push('PubMed');
  }
  if (!papers.length && failures.length) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const error = new Error(offline ? 'error.offline' : 'error.literatureDown');
    error.vars = { sources: failures.join(', ') };
    throw error;
  }
  return { papers: dedupePapers(papers).slice(0, 20), failedSources: failures };
}
