import { daysBetween } from '../../domain/dates.js';
import { annotateNew } from '../../domain/literature.js';
import { keywordGroups, projectGroups, recommendedPapers, relatedTheses, trackedPapers } from '../../domain/relevance.js';
import { L, formatDate, formatStamp, t } from '../../i18n.js';
import { esc, personName, safeHref } from '../html.js';

const STAGES = ['計畫書', '實驗中', '撰寫中', '口試', '已畢業'];

export function renderThesis(ctx) {
  const id = ctx.route.parts[1];
  if (id === 'overlap') return renderOverlap(ctx);
  if (!ctx.isProf) return renderThesisDetail(ctx, id || ctx.me.id);
  if (id) return renderThesisDetail(ctx, id);
  const students = ctx.state.users.filter((user) => user.role === 'student');
  return `<section class="stack">
    <div class="head"><h2>${esc(t('thesis.title'))}</h2><a class="btn ghost" href="#/thesis/overlap">${esc(t('thesis.overlap'))}</a></div>
    ${overlapPreview(ctx)}
    <div class="list">${students.map((user) => `<a class="card card-link" href="#/thesis/${esc(user.id)}"><div class="row"><strong>${esc(user.name)}</strong><span class="tag">${esc(L('stage', user.stage))}</span></div><p class="small" style="margin-top:6px">${esc(user.thesisTitle)}</p><p class="muted small">${esc(L('degree', user.degree))}・${esc(t('thesis.expected', { date: user.expectedGrad }))}${relatedHint(ctx, user)}</p></a>`).join('')}</div>
  </section>`;
}

function relatedHint(ctx, user) {
  const top = relatedTheses(user, ctx.state.users, ctx.state.projects)[0];
  if (!top) return '';
  return esc(t('thesis.relatedShort', { name: top.user.name, score: top.score }));
}

function renderThesisDetail(ctx, id) {
  const user = ctx.state.users.find((row) => row.id === id && row.role === 'student');
  if (!user) return `<section class="stack"><p class="empty">${esc(t('thesis.missing'))}</p></section>`;
  if (!ctx.isProf && user.id !== ctx.me.id) return `<section class="stack"><p class="empty">${esc(t('thesis.ownOnly'))}</p><a href="#/thesis">${esc(t('thesis.back'))}</a></section>`;
  const project = ctx.state.projects.find((row) => row.id === user.projectId);
  const keywords = (user.thesisKeywords || []).join('、');
  const extra = `${relatedBlock(ctx, user)}${recommendedReading(ctx, user)}`;
  if (!ctx.isProf) {
    return `<section class="stack">
      <article class="card stack">
        <p class="eyebrow">${esc(L('degree', user.degree))}</p>
        <h2>${esc(user.thesisTitle)}</h2>
        <p><span class="tag">${esc(L('stage', user.stage))}</span></p>
        <div class="kv">
          <span>${esc(t('thesis.grad'))}</span><b>${esc(user.expectedGrad)}</b>
          <span>${esc(t('thesis.project'))}</span><b>${esc(project?.name || t('thesis.unassigned'))}</b>
          <span>${esc(t('thesis.keywords'))}</span><b>${esc(keywords || t('thesis.noKeywords'))}</b>
          <span>${esc(t('thesis.notes'))}</span><b>${esc(user.notes || t('thesis.noNotes'))}</b>
        </div>
      </article>
      ${extra}
    </section>`;
  }
  const students = ctx.state.users.filter((row) => row.role === 'student');
  return `<section class="stack">
    <h2>${esc(user.name)}</h2>
    <form class="stack" data-action="save-thesis">
      <input type="hidden" name="userId" value="${esc(user.id)}">
      <label class="field"><span>${esc(t('thesis.degree'))}</span><select name="degree"><option value="碩士" ${user.degree === '碩士' ? 'selected' : ''}>${esc(t('degree.ms'))}</option><option value="博士" ${user.degree === '博士' ? 'selected' : ''}>${esc(t('degree.phd'))}</option></select></label>
      <label class="field"><span>${esc(t('thesis.topic'))}</span><textarea name="thesisTitle" required>${esc(user.thesisTitle)}</textarea></label>
      <label class="field"><span>${esc(t('thesis.stage'))}</span><select name="stage">${STAGES.map((stage) => `<option value="${stage}" ${stage === user.stage ? 'selected' : ''}>${esc(L('stage', stage))}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('thesis.grad'))}</span><input name="expectedGrad" type="month" value="${esc(user.expectedGrad)}"></label>
      <label class="field"><span>${esc(t('thesis.linked'))}</span><select name="projectId"><option value="">${esc(t('thesis.unassigned'))}</option>${ctx.state.projects.map((row) => `<option value="${esc(row.id)}" ${row.id === user.projectId ? 'selected' : ''}>${esc(row.name)}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('thesis.keywordHint'))}</span><input name="thesisKeywords" value="${esc(keywords)}"></label>
      <label class="field"><span>${esc(t('thesis.noteLabel'))}</span><textarea name="notes">${esc(user.notes)}</textarea></label>
      <button class="btn full" type="submit">${esc(t('thesis.save'))}</button>
    </form>
    ${extra}
    <p class="muted small">${esc(t('thesis.activeStudents', { names: students.filter((row) => row.stage !== '已畢業').map((row) => row.name).join('、') }))}</p>
  </section>`;
}

function overlapPreview(ctx) {
  const groups = projectGroups(ctx.state.users, ctx.state.projects).slice(0, 3);
  if (!groups.length) return '';
  return `<article class="card stack"><div class="head"><h2>${esc(t('thesis.discuss'))}</h2><a class="section-link" href="#/thesis/overlap">${esc(t('home.all'))}</a></div>${groups.map((group) => `<p class="small"><strong>${esc(group.project.name)}</strong><br>${esc(group.members.map((user) => user.name).join('、'))}</p>`).join('')}</article>`;
}

function renderOverlap(ctx) {
  const byProject = projectGroups(ctx.state.users, ctx.state.projects);
  const byKeyword = keywordGroups(ctx.state.users, ctx.state.projects).slice(0, 8);
  return `<section class="stack">
    <h2>${esc(t('thesis.overlapTitle'))}</h2>
    <p class="muted small">${esc(t('thesis.overlapHelp'))}</p>
    <article class="card stack"><h3>${esc(t('thesis.byProject'))}</h3>${byProject.length ? byProject.map((group) => `<p class="person"><strong>${esc(group.project.name)}</strong><br>${group.members.map((user) => memberLink(ctx, user)).join('、')}</p>`).join('') : `<p class="empty">${esc(t('thesis.noProjectGroup'))}</p>`}</article>
    <article class="card stack"><h3>${esc(t('thesis.byKeyword'))}</h3>${byKeyword.length ? byKeyword.map((group) => `<p class="person"><strong>${esc(group.term)}</strong><br>${group.members.map((user) => memberLink(ctx, user)).join('、')}</p>`).join('') : `<p class="empty">${esc(t('thesis.noKeywordGroup'))}</p>`}</article>
  </section>`;
}

function memberLink(ctx, user) {
  if (!ctx.isProf) return esc(user.name);
  return `<a href="#/thesis/${esc(user.id)}">${esc(user.name)}</a>`;
}

function relatedBlock(ctx, user) {
  const rows = relatedTheses(user, ctx.state.users, ctx.state.projects);
  return `<article class="card stack"><h3>${esc(t('thesis.related'))}</h3>${rows.length ? rows.map((row) => `<p class="person"><strong>${ctx.isProf || row.user.id === ctx.me.id ? `<a href="#/thesis/${esc(row.user.id)}">${esc(row.user.name)}</a>` : esc(row.user.name)}</strong>・${esc(L('stage', row.user.stage))}・${esc(t('thesis.score', { score: row.score }))}<br><span class="muted small">${esc(row.user.thesisTitle)}</span><br><span class="small">${row.shared.length ? esc(t('thesis.shared', { terms: row.shared.join(', ') })) : ''}${row.sameProject ? `${row.shared.length ? '・' : ''}${esc(t('thesis.sameProject'))}` : ''}</span></p>`).join('') : `<p class="empty">${esc(t('thesis.noRelated'))}</p>`}</article>`;
}

export function recommendedReading(ctx, user) {
  const rows = recommendedPapers(user, trackedPapers(ctx.state.literature), ctx.state.projects).slice(0, 3);
  return `<article class="card stack"><h3>${esc(t('thesis.reading'))}</h3>${rows.length ? rows.map((row) => {
    const href = safeHref(row.paper.url);
    const title = href ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(row.paper.title)}</a>` : esc(row.paper.title);
    return `<p class="person">${title}<br><span class="muted small">${esc(row.paper.journal || '')}${row.paper.date ? `・${esc(row.paper.date)}` : ''}・${esc(t('thesis.matched', { terms: row.shared.join(', ') }))}</span></p>`;
  }).join('') : `<p class="empty">${esc(t('thesis.noReading'))}</p>`}</article>`;
}

export function renderProjects(ctx) {
  const id = ctx.route.parts[1];
  if (id === 'new') {
    if (!ctx.isProf) return `<section class="stack"><p class="empty">${esc(t('projects.professorOnly'))}</p></section>`;
    return projectForm(ctx, null);
  }
  if (id) {
    const project = ctx.state.projects.find((row) => row.id === id);
    if (!project) return `<section class="stack"><p class="empty">${esc(t('projects.missing'))}</p></section>`;
    return projectForm(ctx, project);
  }
  const projects = ctx.state.projects;
  return `<section class="stack">
    <div class="head"><h2>${esc(t('projects.title'))}</h2>${ctx.isProf ? `<a class="btn ghost" href="#/projects/new">${esc(t('projects.add'))}</a>` : ''}</div>
    <div class="list">${projects.map((project) => projectCard(ctx, project)).join('')}</div>
  </section>`;
}

function projectCard(ctx, project) {
  const left = daysBetween(ctx.today, project.end);
  const names = project.studentIds.map((id) => personName(ctx.state, id)).join('、');
  return `<a class="card card-link stack" href="#/projects/${esc(project.id)}">
    <div class="row"><strong>${esc(project.name)}</strong><span class="tag ${project.status === '執行中' ? '' : 'flat'}">${esc(L('project', project.status))}</span></div>
    <p class="muted small">${esc(project.fundingSource)}</p>
    <p class="small">${esc(project.start)} – ${esc(project.end)}・${left < 0 ? esc(t('home.ended')) : esc(t('home.daysLeft', { count: left }))}</p>
    <div class="progress"><span style="width:${project.progress}%"></span></div>
    <p class="muted small">${esc(names || t('projects.noStudents'))}</p>
  </a>`;
}

function projectForm(ctx, project) {
  const current = project || { id: '', name: '', fundingSource: '', start: ctx.today, end: ctx.today, status: '執行中', progress: 0, studentIds: [], keywords: [], summary: '' };
  if (!ctx.isProf) {
    const names = current.studentIds.map((id) => personName(ctx.state, id)).join('、');
    return `<section class="stack"><article class="card stack"><h2>${esc(current.name)}</h2><p>${esc(current.summary)}</p><div class="kv"><span>${esc(t('projects.fundingLabel'))}</span><b>${esc(current.fundingSource)}</b><span>${esc(t('projects.period'))}</span><b>${esc(current.start)} – ${esc(current.end)}</b><span>${esc(t('projects.status'))}</span><b>${esc(L('project', current.status))}・${current.progress}%</b><span>${esc(t('projects.students'))}</span><b>${esc(names)}</b><span>${esc(t('thesis.keywords'))}</span><b>${esc(current.keywords.join('、'))}</b></div><a class="btn ghost" href="#/literature/project/${esc(current.id)}">${esc(t('projects.papers'))}</a></article></section>`;
  }
  const students = ctx.state.users.filter((user) => user.role === 'student');
  return `<section class="stack">
    <h2>${esc(current.id ? t('projects.edit') : t('projects.create'))}</h2>
    <form class="stack" data-action="save-project">
      <input type="hidden" name="id" value="${esc(current.id)}">
      <label class="field"><span>${esc(t('projects.name'))}</span><input name="name" required value="${esc(current.name)}"></label>
      <label class="field"><span>${esc(t('projects.funding'))}</span><input name="fundingSource" value="${esc(current.fundingSource)}"></label>
      <label class="field"><span>${esc(t('projects.start'))}</span><input type="date" name="start" required value="${esc(current.start)}"></label>
      <label class="field"><span>${esc(t('projects.end'))}</span><input type="date" name="end" required value="${esc(current.end)}"></label>
      <label class="field"><span>${esc(t('projects.status'))}</span><select name="status">${['執行中', '暫停', '結案'].map((status) => `<option value="${status}" ${status === current.status ? 'selected' : ''}>${esc(L('project', status))}</option>`).join('')}</select></label>
      <label class="field"><span>${esc(t('projects.progress'))}</span><input type="number" min="0" max="100" name="progress" value="${esc(current.progress)}"></label>
      <label class="field"><span>${esc(t('projects.summary'))}</span><textarea name="summary">${esc(current.summary)}</textarea></label>
      <label class="field"><span>${esc(t('projects.keywords'))}</span><input name="keywords" value="${esc(current.keywords.join('、'))}"></label>
      <div class="stack"><span class="muted small">${esc(t('projects.students'))}</span>${students.map((user) => `<label class="check"><input type="checkbox" name="studentIds" value="${esc(user.id)}" ${current.studentIds.includes(user.id) ? 'checked' : ''}>${esc(user.name)}</label>`).join('')}</div>
      <button class="btn full" type="submit">${esc(t('projects.save'))}</button>
    </form>
    ${current.id ? `<a class="btn ghost full" href="#/literature/project/${esc(current.id)}">${esc(t('projects.papers'))}</a>` : ''}
  </section>`;
}

export function renderLiterature(ctx) {
  const kind = ctx.route.parts[1];
  const id = ctx.route.parts[2];
  if (kind && id) return literatureDetail(ctx, kind, id);
  const tab = ctx.ui.litTab || 'projects';
  return `<section class="stack">
    <h2>${esc(t('lit.title'))}</h2>
    <div class="seg">
      <button type="button" class="${tab === 'projects' ? 'is-on' : ''}" data-action="lit-tab" data-tab="projects">${esc(t('lit.projects'))}</button>
      <button type="button" class="${tab === 'topics' ? 'is-on' : ''}" data-action="lit-tab" data-tab="topics">${esc(t('lit.topics'))}</button>
      <button type="button" class="${tab === 'saved' ? 'is-on' : ''}" data-action="lit-tab" data-tab="saved">${esc(t('lit.saved'))}</button>
    </div>
    ${tab === 'saved' ? bookmarks(ctx) : tab === 'topics' ? topics(ctx) : projects(ctx)}
  </section>`;
}

function projects(ctx) {
  return `<div class="list">${ctx.state.projects.map((project) => `<a class="card card-link" href="#/literature/project/${esc(project.id)}"><strong>${esc(project.name)}</strong><p class="muted small">${esc(project.keywords.join('、') || t('lit.noKeywords'))}</p></a>`).join('')}</div>`;
}

function topics(ctx) {
  return `<div class="stack">
    ${ctx.isProf ? `<form class="card stack" data-action="save-topic"><label class="field"><span>${esc(t('lit.topicName'))}</span><input name="name" required placeholder="${esc(t('lit.topicPh'))}"></label><label class="field"><span>${esc(t('lit.topicKeywords'))}</span><input name="keywords" required placeholder="${esc(t('lit.topicPh2'))}"></label><button class="btn full" type="submit">${esc(t('lit.addTopic'))}</button></form>` : ''}
    <div class="list">${ctx.state.topics.map((topic) => `<a class="card card-link" href="#/literature/topic/${esc(topic.id)}"><strong>${esc(topic.name)}</strong><p class="muted small">${esc(topic.keywords.join('、'))}</p></a>`).join('')}</div>
  </div>`;
}

function bookmarks(ctx) {
  const rows = ctx.state.literature.bookmarks || [];
  if (!rows.length) return `<p class="empty">${esc(t('lit.emptySaved'))}</p>`;
  return `<div class="list">${rows.map((paper) => paperCard(ctx, paper, 'saved')).join('')}</div>`;
}

function literatureDetail(ctx, kind, id) {
  const record = kind === 'project'
    ? ctx.state.projects.find((row) => row.id === id)
    : ctx.state.topics.find((row) => row.id === id);
  if (!record) return `<section class="stack"><p class="empty">${esc(t('lit.missing'))}</p><a href="#/literature">${esc(t('lit.back'))}</a></section>`;
  const scopeId = `${kind}:${id}`;
  const cached = ctx.state.literature.cache[scopeId]?.papers || [];
  const cutoff = ctx.ui.litCutoff[scopeId] ?? ctx.state.literature.lastCheckedAt[scopeId] ?? '';
  const papers = annotateNew(cached, cutoff);
  const loading = ctx.ui.busy === scopeId;
  return `<section class="stack">
    <div>
      <p class="eyebrow">${kind === 'project' ? esc(t('lit.project')) : esc(t('lit.direction'))}</p>
      <h2>${esc(record.name)}</h2>
      <div class="tags" style="margin-top:8px">${(record.keywords || []).map((word) => `<span class="tag flat">${esc(word)}</span>`).join('')}</div>
    </div>
    ${ctx.isProf ? `<form class="card stack" data-action="save-keywords"><input type="hidden" name="kind" value="${esc(kind)}"><input type="hidden" name="id" value="${esc(id)}"><label class="field"><span>${esc(t('lit.keywordLabel'))}</span><input name="keywords" value="${esc((record.keywords || []).join('、'))}"></label><button class="btn ghost" type="submit">${esc(t('lit.saveKeywords'))}</button></form>` : ''}
    <button type="button" class="btn" data-action="refresh-lit" data-kind="${esc(kind)}" data-id="${esc(id)}" ${loading ? 'disabled' : ''}>${loading ? esc(t('lit.refreshing')) : esc(t('lit.refresh'))}</button>
    <p class="muted small">${cutoff ? esc(t('lit.newSince', { time: formatStamp(cutoff) })) : esc(t('lit.never'))}</p>
    ${ctx.ui.litNote ? `<p class="note">${esc(ctx.ui.litNote)}</p>` : ''}
    ${loading && !papers.length ? `<p class="empty">${esc(t('lit.loading'))}</p>` : ''}
    ${!loading && !papers.length ? `<p class="empty">${esc(t('lit.empty'))}</p>` : ''}
    <div class="list">${papers.map((paper) => paperCard(ctx, paper, scopeId)).join('')}</div>
  </section>`;
}

function paperCard(ctx, paper, scopeId) {
  const href = safeHref(paper.url);
  const saved = (ctx.state.literature.bookmarks || []).some((row) => (row.doi || row.pmid || row.id) === (paper.doi || paper.pmid || paper.id));
  const names = (paper.authors || []).slice(0, 3).join('、');
  const authorLine = !paper.authors?.length ? t('lit.noAuthors') : (paper.authors.length > 3 ? t('lit.etAl', { names }) : names);
  return `<article class="card stack">
    <div class="row"><div class="tags">${paper.isNew ? `<span class="tag warn">${esc(t('lit.new'))}</span>` : ''}<span class="tag flat">${esc(paper.source || '')}</span></div>
      <button type="button" class="btn ghost small" data-action="toggle-bookmark" data-scope="${esc(scopeId)}" data-paper="${esc(paper.id)}">${esc(saved ? t('lit.savedBtn') : t('lit.saveBtn'))}</button>
    </div>
    <h3>${href ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(paper.title)}</a>` : esc(paper.title)}</h3>
    <p class="small">${esc(authorLine)}</p>
    <p class="muted small">${esc(paper.journal || t('lit.noJournal'))}・${esc(paper.date || t('lit.noDate'))}</p>
  </article>`;
}
