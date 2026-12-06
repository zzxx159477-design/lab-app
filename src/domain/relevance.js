const IN_PROGRESS = new Set(['計畫書', '實驗中', '撰寫中', '口試']);

export function isInProgress(user) {
  return user?.role === 'student' && IN_PROGRESS.has(user.stage);
}

export function normalizeTerm(term) {
  return String(term || '').trim().toLowerCase();
}

export function uniqueTerms(terms) {
  const seen = new Set();
  const result = [];
  for (const term of terms || []) {
    const normalized = normalizeTerm(term);
    if (normalized.length < 3 || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function termsOverlap(left, right) {
  if (!left || !right) return false;
  if (left === right) return true;
  return left.length >= 3 && right.length >= 3 && (left.includes(right) || right.includes(left));
}

export function sharedTerms(leftTerms, rightTerms) {
  const shared = [];
  const used = new Set();
  for (const left of leftTerms) {
    for (const right of rightTerms) {
      if (!termsOverlap(left, right)) continue;
      const label = left.length <= right.length ? left : right;
      if (used.has(label)) continue;
      used.add(label);
      shared.push(label);
    }
  }
  return shared;
}

export function profileTerms(user, projects = []) {
  const project = projects.find((row) => row.id === user.projectId);
  return uniqueTerms([...(user.thesisKeywords || []), ...(project?.keywords || [])]);
}

export function relatedTheses(user, students, projects = []) {
  if (!isInProgress(user)) return [];
  const mine = profileTerms(user, projects);
  return (students || [])
    .filter((other) => other.id !== user.id && isInProgress(other))
    .map((other) => {
      const shared = sharedTerms(mine, profileTerms(other, projects));
      const sameProject = Boolean(user.projectId && user.projectId === other.projectId);
      return {
        user: other,
        shared,
        sameProject,
        score: shared.length * 2 + (sameProject ? 3 : 0),
      };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.user.name.localeCompare(b.user.name, 'zh-Hant'));
}

export function keywordGroups(students, projects = []) {
  const active = (students || []).filter(isInProgress);
  const buckets = new Map();
  for (const student of active) {
    for (const term of profileTerms(student, projects)) {
      if (!buckets.has(term)) buckets.set(term, []);
      buckets.get(term).push(student);
    }
  }
  return [...buckets.entries()]
    .filter(([, members]) => members.length >= 2)
    .map(([term, members]) => ({ term, members }))
    .sort((a, b) => b.members.length - a.members.length || a.term.localeCompare(b.term));
}

export function projectGroups(students, projects = []) {
  return (projects || [])
    .map((project) => ({
      project,
      members: (students || []).filter((user) => isInProgress(user) && user.projectId === project.id),
    }))
    .filter((group) => group.members.length >= 2);
}

export function recommendedPapers(user, papers, projects = []) {
  const terms = profileTerms(user, projects);
  return (papers || [])
    .map((paper) => {
      const haystack = String(paper.title || '').toLowerCase();
      const shared = terms.filter((term) => haystack.includes(term));
      return { paper, shared, score: shared.length };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || String(b.paper.date || '').localeCompare(String(a.paper.date || '')));
}

export function trackedPapers(literature) {
  const map = new Map();
  const lists = [
    ...(literature?.bookmarks || []),
    ...Object.values(literature?.cache || {}).flatMap((entry) => entry?.papers || []),
  ];
  for (const paper of lists) {
    const key = paper.doi || paper.pmid || paper.id;
    if (key && !map.has(key)) map.set(key, paper);
  }
  return [...map.values()];
}
