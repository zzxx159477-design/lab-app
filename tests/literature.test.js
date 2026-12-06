import assert from 'node:assert/strict';
import test from 'node:test';
import {
  annotateNew,
  buildOpenAlexUrl,
  buildPubMedSearchUrl,
  buildPubMedTerm,
  dedupePapers,
  parseOpenAlex,
  parsePubmedSearch,
  parsePubmedSummary,
  splitKeywords,
} from '../src/domain/literature.js';

const openAlex = {
  results: [
    {
      id: 'https://openalex.org/W1',
      display_name: 'Host factors of enterovirus 71',
      publication_date: '2026-11-02',
      doi: 'https://doi.org/10.1000/ev71.1',
      authorships: [{ author: { display_name: 'Lin K' } }, { author: { display_name: 'Chen B' } }],
      primary_location: { source: { display_name: 'Journal of Virology' } },
      ids: { doi: 'https://doi.org/10.1000/ev71.1', pmid: 'https://pubmed.ncbi.nlm.nih.gov/111/' },
    },
    {
      id: 'https://openalex.org/W2',
      display_name: 'An older surveillance note',
      publication_date: '2024-01-15',
      doi: 'https://doi.org/10.1000/old',
      authorships: [{ author: { display_name: 'Wang S' } }],
      primary_location: { source: { display_name: 'Virology' } },
      ids: {},
    },
  ],
};

const pubmedSummary = {
  result: {
    uids: ['111', '222'],
    111: {
      uid: '111',
      title: '<i>Host factors</i> of enterovirus 71.',
      sortpubdate: '2026/11/02 00:00',
      fulljournalname: 'Journal of virology',
      authors: [{ name: 'Lin K' }],
      articleids: [{ idtype: 'doi', value: '10.1000/EV71.1' }],
    },
    222: {
      uid: '222',
      title: 'A newer antiviral study',
      epubdate: '2026 Dec 1',
      fulljournalname: 'Antiviral Research',
      authors: [{ name: 'Chen B' }, { name: 'Wang S' }, { name: 'Li C' }, { name: 'Wu P' }],
      articleids: [{ idtype: 'doi', value: '10.1000/av.2' }],
    },
  },
};

test('query builders quote phrases and point at the public APIs', () => {
  assert.deepEqual(splitKeywords('enterovirus 71、influenza virus host factor, SARS-CoV-2 antiviral'), [
    'enterovirus 71',
    'influenza virus host factor',
    'SARS-CoV-2 antiviral',
  ]);
  assert.equal(buildPubMedTerm(['enterovirus 71', 'EV-A71']), '"enterovirus 71"[Title/Abstract] OR "EV-A71"[Title/Abstract]');
  const pubmed = new URL(buildPubMedSearchUrl(['enterovirus 71']));
  assert.equal(pubmed.hostname, 'eutils.ncbi.nlm.nih.gov');
  assert.match(pubmed.searchParams.get('term'), /enterovirus 71/);
  assert.equal(pubmed.searchParams.get('sort'), 'pub_date');
  const open = new URL(buildOpenAlexUrl(['influenza virus host factor'], { toDate: '2026-12-06' }));
  assert.equal(open.hostname, 'api.openalex.org');
  assert.match(open.searchParams.get('filter'), /title_and_abstract.search:influenza virus host factor/);
  assert.match(open.searchParams.get('filter'), /to_publication_date:2026-12-06/);
  assert.equal(open.searchParams.get('sort'), 'publication_date:desc');
});

test('mocked PubMed and OpenAlex payloads parse, dedupe, and sort newest first', () => {
  assert.deepEqual(parsePubmedSearch({ esearchresult: { idlist: ['111', '222'] } }), ['111', '222']);
  const pubmed = parsePubmedSummary(pubmedSummary);
  assert.equal(pubmed[0].title, 'Host factors of enterovirus 71.');
  assert.equal(pubmed[0].date, '2026-11-02');
  assert.equal(pubmed[0].doi, '10.1000/ev71.1');
  assert.equal(pubmed[0].url, 'https://doi.org/10.1000/ev71.1');
  assert.equal(pubmed[1].date, '2026-12-01');
  assert.equal(pubmed[1].journal, 'Antiviral Research');

  const open = parseOpenAlex(openAlex);
  assert.equal(open[0].journal, 'Journal of Virology');
  assert.deepEqual(open[0].authors, ['Lin K', 'Chen B']);
  assert.equal(open[0].pmid, '111');

  const merged = dedupePapers([...open, ...pubmed]);
  assert.deepEqual(merged.map((paper) => paper.date), ['2026-12-01', '2026-11-02', '2024-01-15']);
  const host = merged.find((paper) => paper.date === '2026-11-02');
  assert.equal(host.authors.length, 2);
  assert.match(host.source, /OpenAlex/);
  assert.match(host.source, /PubMed/);
});

test('papers dated after the last check are marked new', () => {
  const papers = dedupePapers([...parseOpenAlex(openAlex), ...parsePubmedSummary(pubmedSummary)]);
  const marked = annotateNew(papers, '2026-11-20T08:00:00.000Z');
  assert.deepEqual(marked.map((paper) => paper.isNew), [true, false, false]);
  assert.equal(annotateNew(papers, '')[0].isNew, false);
});
