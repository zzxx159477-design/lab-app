const MONTHS = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

export function splitKeywords(text) {
  return String(text || '').split(/[,，、]/).map((part) => part.trim()).filter(Boolean);
}

export function buildPubMedTerm(keywords) {
  return keywords.map((keyword) => `"${String(keyword).replace(/"/g, '')}"[Title/Abstract]`).join(' OR ');
}

export function buildPubMedSearchUrl(keywords, { retmax = 8 } = {}) {
  const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');
  url.searchParams.set('db', 'pubmed');
  url.searchParams.set('term', buildPubMedTerm(keywords));
  url.searchParams.set('retmax', String(retmax));
  url.searchParams.set('sort', 'pub_date');
  url.searchParams.set('retmode', 'json');
  url.searchParams.set('tool', 'shih_lab_demo');
  url.searchParams.set('email', 'lab-demo@example.com');
  return url.toString();
}

export function buildPubMedSummaryUrl(ids) {
  const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');
  url.searchParams.set('db', 'pubmed');
  url.searchParams.set('id', ids.join(','));
  url.searchParams.set('retmode', 'json');
  url.searchParams.set('tool', 'shih_lab_demo');
  url.searchParams.set('email', 'lab-demo@example.com');
  return url.toString();
}

export function buildOpenAlexUrl(keywords, { perPage = 8, toDate } = {}) {
  const url = new URL('https://api.openalex.org/works');
  const filters = [`title_and_abstract.search:${keywords.join(' OR ')}`, 'type:article'];
  if (toDate) filters.push(`to_publication_date:${toDate}`);
  url.searchParams.set('filter', filters.join(','));
  url.searchParams.set('sort', 'publication_date:desc');
  url.searchParams.set('per-page', String(perPage));
  url.searchParams.set('mailto', 'lab-demo@example.com');
  return url.toString();
}

export function normalizeDoi(value) {
  return String(value || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim().toLowerCase();
}

export function stripTags(value) {
  return String(value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export function parsePubmedDate(item) {
  const sorted = String(item?.sortpubdate || '');
  if (/^\d{4}\/\d{2}\/\d{2}/.test(sorted)) return sorted.slice(0, 10).replaceAll('/', '-');
  const raw = String(item?.epubdate || item?.pubdate || '').trim();
  const match = raw.match(/^(\d{4})(?:\s+([A-Za-z]{3}))?(?:\s+(\d{1,2}))?/);
  if (!match) return '';
  const month = match[2] ? MONTHS[match[2].toLowerCase()] : '01';
  if (!month) return match[1];
  const day = String(match[3] || 1).padStart(2, '0');
  return `${match[1]}-${month}-${day}`;
}

export function parsePubmedSearch(payload) {
  return payload?.esearchresult?.idlist?.map(String) || [];
}

export function parsePubmedSummary(payload) {
  const result = payload?.result;
  if (!result?.uids) return [];
  return result.uids.map((uid) => {
    const item = result[uid] || {};
    const doi = normalizeDoi((item.articleids || []).find((row) => row.idtype === 'doi')?.value);
    const authors = (item.authors || []).map((row) => row.name).filter(Boolean);
    return {
      id: `pmid:${uid}`,
      source: 'PubMed',
      title: stripTags(item.title) || '（無標題）',
      authors,
      journal: item.fulljournalname || item.source || '',
      date: parsePubmedDate(item),
      doi,
      pmid: String(uid),
      url: doi ? `https://doi.org/${doi}` : `https://pubmed.ncbi.nlm.nih.gov/${uid}/`,
    };
  });
}

export function parseOpenAlex(payload) {
  return (payload?.results || []).map((work) => {
    const doi = normalizeDoi(work.doi || work.ids?.doi);
    const pmid = String(work.ids?.pmid || '').replace(/\D/g, '');
    const authors = (work.authorships || []).map((row) => row.author?.display_name).filter(Boolean);
    const openAlexId = String(work.id || '').split('/').pop();
    return {
      id: pmid ? `pmid:${pmid}` : (doi ? `doi:${doi}` : `oa:${openAlexId}`),
      source: 'OpenAlex',
      title: stripTags(work.display_name || work.title) || '（無標題）',
      authors,
      journal: work.primary_location?.source?.display_name || '',
      date: work.publication_date || '',
      doi,
      pmid,
      url: doi ? `https://doi.org/${doi}` : (pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : work.id || ''),
    };
  });
}

export function paperKey(paper) {
  if (paper.doi) return `doi:${normalizeDoi(paper.doi)}`;
  if (paper.pmid) return `pmid:${paper.pmid}`;
  return paper.id;
}

export function dedupePapers(papers) {
  const map = new Map();
  for (const paper of papers) {
    const key = paperKey(paper);
    const previous = map.get(key);
    if (!previous) {
      map.set(key, paper);
      continue;
    }
    map.set(key, {
      ...previous,
      ...Object.fromEntries(Object.entries(paper).filter(([, value]) => value)),
      authors: (paper.authors?.length || 0) >= (previous.authors?.length || 0) ? paper.authors : previous.authors,
      source: previous.source === paper.source ? previous.source : `${previous.source}／${paper.source}`,
    });
  }
  return [...map.values()].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function annotateNew(papers, lastCheckedAt) {
  const cutoff = lastCheckedAt ? String(lastCheckedAt).slice(0, 10) : '';
  return papers.map((paper) => ({
    ...paper,
    isNew: Boolean(cutoff && paper.date && paper.date > cutoff),
  }));
}
