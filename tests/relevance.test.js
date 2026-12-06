import assert from 'node:assert/strict';
import test from 'node:test';
import { keywordGroups, recommendedPapers, relatedTheses } from '../src/domain/relevance.js';

const projects = [
  { id: 'p_ev', keywords: ['enterovirus 71'] },
  { id: 'p_flu', keywords: ['influenza virus host factor', 'CRISPR screen virus host factor'] },
  { id: 'p_av', keywords: ['broad-spectrum antiviral'] },
];

const students = [
  { id: 'lin', name: '林可恩', role: 'student', stage: '實驗中', projectId: 'p_ev', thesisKeywords: ['enterovirus 71', 'EV71', '3C protease'] },
  { id: 'zhang', name: '張雅婷', role: 'student', stage: '計畫書', projectId: 'p_ev', thesisKeywords: ['enterovirus 71', 'EV71', 'virus entry'] },
  { id: 'wang', name: '王書涵', role: 'student', stage: '撰寫中', projectId: 'p_flu', thesisKeywords: ['influenza virus host factor', 'CRISPR screen'] },
  { id: 'li', name: '李承翰', role: 'student', stage: '口試', projectId: 'p_flu', thesisKeywords: ['CRISPR screen virus host factor', 'host factor'] },
  { id: 'chen', name: '陳柏宇', role: 'student', stage: '實驗中', projectId: 'p_av', thesisKeywords: ['broad-spectrum antiviral', 'host factor'] },
  { id: 'wu', name: '吳品妍', role: 'student', stage: '已畢業', projectId: 'p_ev', thesisKeywords: ['enterovirus 71', '3C protease'] },
];

test('related theses score shared keywords and the same project, and skip graduates', () => {
  const related = relatedTheses(students[0], students, projects);
  const zhang = related.find((row) => row.user.id === 'zhang');
  const chen = related.find((row) => row.user.id === 'chen');
  assert.ok(zhang.score > (chen?.score || 0));
  assert.equal(zhang.sameProject, true);
  assert.ok(zhang.shared.includes('enterovirus 71'));
  assert.ok(zhang.shared.includes('ev71'));
  assert.equal(related.some((row) => row.user.id === 'wu'), false);

  const flu = relatedTheses(students[2], students, projects);
  const li = flu.find((row) => row.user.id === 'li');
  const antiviral = flu.find((row) => row.user.id === 'chen');
  assert.ok(li.score > antiviral.score);
  assert.equal(li.sameProject, true);
  assert.ok(li.shared.some((term) => term.includes('crispr')));
});

test('a same-project pair still matches when the keywords do not', () => {
  const pair = [
    { id: 'a', name: '甲', role: 'student', stage: '實驗中', projectId: 'p_shared', thesisKeywords: ['receptor'] },
    { id: 'b', name: '乙', role: 'student', stage: '撰寫中', projectId: 'p_shared', thesisKeywords: ['mouse model'] },
  ];
  const related = relatedTheses(pair[0], pair, [{ id: 'p_shared', keywords: [] }]);
  assert.equal(related.length, 1);
  assert.equal(related[0].score, 3);
  assert.deepEqual(related[0].shared, []);
  assert.equal(related[0].sameProject, true);
});

test('recommended papers keep titles that contain the thesis keywords', () => {
  const papers = [
    { id: 'p1', title: 'Potent enterovirus 71 3C protease inhibitors', date: '2026-10-13' },
    { id: 'p2', title: 'Development of an EV71 virus mRNA-LNP nasal mucosal vaccine', date: '2026-12-03' },
    { id: 'p3', title: 'Parallel CRISPR screening of influenza virus host-dependency factors', date: '2026-12-01' },
  ];
  const matches = recommendedPapers(students[0], papers, projects);
  assert.deepEqual(matches.map((row) => row.paper.id), ['p1', 'p2']);
  assert.ok(matches[0].score >= matches[1].score);
  assert.ok(matches[0].shared.includes('3c protease'));
  assert.equal(keywordGroups(students, projects).some((group) => group.term === 'enterovirus 71' && group.members.length === 2), true);
});
