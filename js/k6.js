/* NIS-SLA: MSBTE Format K-6 (Self Learning Assessment marks), for teachers and the admin.
   Marks come from the marksheet: micro-project /20, common assignments /15, any one course /15,
   total /50 and SLA marks /25. Generated as a PDF (print or download) and as an Excel file. */

/* Sheet details. Defaults are taken from the department's K-6 file; staff can change them on the K-6 page. */
const K6_DEFAULTS = {
  board: 'Maharashtra State Board of Technical Education',
  institute: '0024, Dr.Panjabrao Deshmukh Polytechnic, Amravati',
  year: '2026-27    (SUMMER-2027)', semester: 'Sixth', exam: 'Summer-2027',
  program: 'Computer Engg.', course: 'NIS - 316317', minMarks: 10, faculty: '',
  courses: [
    {code: 'NIS-1', name: 'Introduction to Cryptography and Network Security', link: 'https://www.skillindiadigital.gov.in/courses/detail/0611da5e-3492-4b7b-b8ca-ace33a98720e'},
    {code: 'NIS-2', name: 'Information Security', link: 'https://www.skillindiadigital.gov.in/courses/detail/15de106e-20ec-4ac2-883a-9609f277b9e7'},
    {code: 'NIS-3', name: 'Cryptography : Pseudo-Random Generators and Block Ciphers', link: 'https://alison.com/course/cryptography-pseudo-random-generators-and-block-ciphers'}]
};
/* NIS-2 and NIS-3 both pointed at this course earlier; ignore it if it was saved in the sheet details */
const K6_OLD = {link: 'https://www.skillindiadigital.gov.in/courses/detail/add1aab9-9e86-4721-a318-296d563fa291', name: 'Cyber and Information Security'}, K6_STALE = {'NIS-2': K6_OLD, 'NIS-3': K6_OLD};
const k6Settings = s => { const o = {...K6_DEFAULTS, ...(s || {})}; o.courses = K6_DEFAULTS.courses.map((c, i) => { const x = {...((s?.courses || [])[i] || {})}, old = K6_STALE[c.code];
    if (old) { if (x.link === old.link) x.link = ''; if (x.name === old.name) x.name = ''; } return {...c, ...x, name: (x.name || '').trim() || c.name, link: (x.link || '').trim() || c.link}; }); return o; };
const k6CourseLabel = c => c.code + (c.name ? ': ' + c.name : '');
const normName = s => String(s || '').toUpperCase().replace(/[^A-Z ]+/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
const cellText = v => v == null ? '' : typeof v === 'object' ? (v.richText ? v.richText.map(t => t.text).join('') : v.text ?? v.result ?? '') : String(v);

/* which K-6 course column (NIS-1/2/3) a student's online course goes in */
function k6CourseCode(S, M, extra) {
  if (extra?.course) return extra.course;
  const s = M.crs.map(i => i.s).find(x => x && x.k6course); if (s) return s.k6course;
  for (const i of M.crs) { const sub = i.s; if (!sub) continue;
    const hit = S.courses.find(c => (c.link && sub.certUrl && sub.certUrl.startsWith(c.link)) || (c.name && sub.courseName && normName(sub.courseName) === normName(c.name)));
    if (hit) return hit.code; }
  return '';
}

/* K-6 order: by exam seat number once it is filled in; students without a seat number come after them, by roll number */
const k6Cmp = (a, b) => { const x = String(a || '').trim(), y = String(b || '').trim(); return (x ? 0 : 1) - (y ? 0 : 1) || x.localeCompare(y, undefined, {numeric: true}); };
const k6Order = (a, b) => k6Cmp(a.seat, b.seat) || k6Cmp(a.roll, b.roll) || a.name.localeCompare(b.name);
/* the K-6 needs all three kinds of activity; a kind that is not allotted to the student counts 0, so the sheet is not final */
const K6_PARTS = [['mp', 'Micro-project'], ['asg', 'Assignments'], ['crs', 'Online course']];
const k6Missing = M => K6_PARTS.filter(([k]) => !M[k].length).map(([, label]) => label);
/* one row per student of the batch, in K-6 order */
function k6Rows(S, D, X, batch) {
  const studs = D.users.filter(u => u.role === 'student' && (!batch || (u.batch || '').trim() === batch));
  return studs.map(u => {
    const M = marksheetFor(u, D.as, D.subs), C = M.conv, x = X[u.uid] || {};
    const pending = M.items.filter(i => !i.graded).length;
    return {u, M, roll: u.roll || '', enrol: x.enrol || u.enrol || '', seat: x.seat || '', name: x.name || u.name || '', mp: C.microproject, asg: C.assignment, crs: C.course, code: k6CourseCode(S, M, x), total: C.total, final: C.final, pending, missing: k6Missing(M), hasCourse: M.crs.length > 0};
  }).sort(k6Order);
}
async function k6Load() {
  const [D, s, x] = await Promise.all([loadMarkData(), API.getSetting('k6').catch(() => null), API.getSetting('k6students').catch(() => null)]);
  return {D, S: k6Settings(s), X: x?.students || {}};
}

/* ---------- K-6 page ---------- */
async function k6View(main) {
  loading(main, 'Format K-6');
  let {D, S, X} = await k6Load();
  const batches = [...new Set(D.users.filter(u => u.role === 'student').map(u => (u.batch || '').trim()).filter(Boolean))].sort();
  const render = () => {
    const fb = store.get('batchFilter', ''); const rows = k6Rows(S, D, X, fb);
    const pend = rows.reduce((n, r) => n + r.pending, 0), noCode = rows.filter(r => r.crs > 0 && !r.code).length, noEnrol = rows.filter(r => !r.enrol).length;
    const gaps = K6_PARTS.map(([, label]) => [label, rows.filter(r => r.missing.includes(label)).length]).filter(([, n]) => n);
    const none = rows.length && rows.every(r => r.missing.length === K6_PARTS.length);
    const note = pend ? `PROVISIONAL: ${pend} evaluation${pend === 1 ? '' : 's'} pending` : none ? 'PROVISIONAL: nothing allotted' : gaps.length ? 'PROVISIONAL: not all allotted' : ''; // short: it must fit in the heading of the sheet
    const verdict = !rows.length ? '' : none ? `<div class="verdict bad"><span>No activity is allotted to these students yet, so all marks are 0. Allot the micro-project, assignments and online course first. Until then the K-6 is marked <b>PROVISIONAL</b>.</span></div>`
      : !note ? `<div class="verdict ok"><span>Micro-project, assignments and online course are allotted and evaluated for all ${rows.length} students. The K-6 is final.</span></div>`
      : `<div class="verdict bad"><span>${pend ? `${pend} evaluation${pend === 1 ? ' is' : 's are'} still pending (allotted work not yet submitted or not yet marked). ` : ''}${gaps.length ? `Not allotted yet, so counted as 0: ${gaps.map(([label, n]) => `<b>${label}</b> (${n === rows.length ? 'all students' : n + ' student' + (n === 1 ? '' : 's')})`).join(', ')}. ` : ''}You can generate the K-6 now, but it is marked <b>PROVISIONAL</b>.</span></div>`;
    const n2 = v => esc(String(v));
    main.innerHTML = `<div class="wrap">
      <header class="vhead"><div class="eyebrow"><a href="#students">Students and marksheets</a><span>›</span><span>Format K-6</span></div>
        <h1>Format K-6: SLA marks</h1>
        <p class="lede hint">The MSBTE K-6 sheet for ${fb ? 'batch ' + esc(fb) : 'all students'}: micro-project (${SCHEME.microproject}), common assignments (${SCHEME.assignment}), any one course (${SCHEME.course}), total ${SCHEME_TOTAL} and SLA marks out of ${FINAL_OUT_OF}, taken from the marksheets. Generate it when all activities are evaluated.</p>
        <div class="row"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Batch<select id="k6Batch"><option value="">All batches</option>${batches.map(b => `<option${b === fb ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label></div>
        ${verdict}
        ${noEnrol ? `<div class="verdict idle">${noEnrol} student${noEnrol === 1 ? ' has' : 's have'} no enrolment number yet. Type them below, or fill them from your K-6 Excel file.</div>` : ''}
        ${noCode ? `<div class="verdict idle">${noCode} student${noCode === 1 ? '' : 's'} completed a course but it is not matched to NIS-1, NIS-2 or NIS-3. Choose the course column below.</div>` : ''}
        <div class="row"><button class="btn primary" id="k6Print" ${rows.length ? '' : 'disabled'}>Print K-6</button><button class="btn" id="k6Pdf" ${rows.length ? '' : 'disabled'}>Download K-6 (PDF)</button><button class="btn" id="k6Xlsx" ${rows.length ? '' : 'disabled'}>Download K-6 (Excel)</button></div></header>
      ${sec('Students', `${rows.length} student${rows.length === 1 ? '' : 's'}`, rows.length ? `<div class="tw"><table class="t"><thead><tr><th>Roll</th><th>Enrolment No</th><th>Exam Seat No</th><th>Name of the student</th><th class="num">Micro-project (${SCHEME.microproject})</th><th class="num">Assignments (${SCHEME.assignment})</th><th>Course (${SCHEME.course})</th><th class="num">Total (${SCHEME_TOTAL})</th><th class="num">SLA (${FINAL_OUT_OF})</th><th>Evaluation</th></tr></thead><tbody>
        ${rows.map(r => `<tr data-k6row="${esc(r.u.uid)}"><td class="mono">${esc(r.roll)}</td><td><input type="text" inputmode="numeric" data-k6="enrol" data-uid="${esc(r.u.uid)}" value="${esc(r.enrol)}" style="width:130px" aria-label="${esc('Enrolment number of ' + r.name)}"></td><td><input type="text" data-k6="seat" data-uid="${esc(r.u.uid)}" value="${esc(r.seat)}" style="width:100px" aria-label="${esc('Exam seat number of ' + r.name)}"></td>
          <td>${esc(r.name)}${r.name !== r.u.name ? `<br><span class="small muted">In the app: ${esc(r.u.name || '')}</span>` : ''}</td><td class="num">${n2(r.mp)}</td><td class="num">${n2(r.asg)}</td>
          <td class="small">${r.hasCourse ? `<b>${n2(r.crs)}</b> in <select data-k6="course" data-uid="${esc(r.u.uid)}" aria-label="${esc('Course column for ' + r.name)}"><option value="">Choose…</option>${S.courses.map(c => `<option value="${esc(c.code)}"${r.code === c.code ? ' selected' : ''}>${esc(k6CourseLabel(c))}</option>`).join('')}</select>` : '<span class="muted">No course allotted</span>'}</td>
          <td class="num">${n2(r.total)}</td><td class="num"><b>${n2(r.final)}</b>${r.final < +S.minMarks ? ' <span class="chip bad">Below ' + esc(String(S.minMarks)) + '</span>' : ''}</td><td class="k6state">${r.missing.length === K6_PARTS.length ? '<span class="chip bad">Nothing allotted</span>' : (r.pending ? `<span class="chip bad">${r.pending} pending</span> ` : '') + r.missing.map(m => `<span class="chip bad">${m} not allotted</span>`).join(' ') || '<span class="chip ok">Complete</span>'}</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted hint">Enrolment and seat numbers are saved as you type. Marks come from the marksheets; to change a mark, evaluate the activity again.</p>` : '<div class="empty">No students in this batch.</div>')}
      ${sec('Import', 'Fill enrolment and seat numbers from Excel', `<div class="card stack"><p class="small">Choose your K-6 Excel file (or any sheet with the columns Roll no, Enrolment No, Exam Seat No and Name of the student). Each row is matched to a registered student by name, or by roll number when the names are close. The official name from the file is used on the K-6.</p>
        <label class="f">Excel file (.xlsx)<input type="file" id="k6File" accept=".xlsx"></label><div id="k6ImpOut" class="small"></div></div>`)}
      ${sec('Sheet details', 'Heading and course list of the K-6', `<form class="card stack" id="k6Form" novalidate>
        <label class="f">Institute code and name<input id="k6Inst" value="${esc(S.institute)}"></label>
        <div class="grid3"><label class="f">Academic year<input id="k6Year" value="${esc(S.year)}"></label><label class="f">Semester<input id="k6Sem" value="${esc(S.semester)}"></label><label class="f">Exam<input id="k6Exam" value="${esc(S.exam)}"></label></div>
        <div class="grid3"><label class="f">Program<input id="k6Prog" value="${esc(S.program)}"></label><label class="f">Course and code<input id="k6Course" value="${esc(S.course)}"></label><label class="f">Minimum marks (out of ${FINAL_OUT_OF})<input type="number" id="k6Min" min="0" max="${FINAL_OUT_OF}" value="${esc(String(S.minMarks))}"></label></div>
        <label class="f">Faculty name (printed above "Name &amp; Sign of Faculty")<input id="k6Fac" value="${esc(S.faculty || '')}" placeholder="${esc(ME.name || '')}"></label>
        <b>"Any one course" columns</b><span class="small muted">Students choose one of these when they submit their online course, and the marks go in that column.</span>
        ${S.courses.map((c, i) => `<div class="grid3"><label class="f">Column<input value="${esc(c.code)}" data-cc="${i}" maxlength="12"></label><label class="f">Course name<input value="${esc(c.name)}" data-cn="${i}" placeholder="e.g. Cyber security basics"></label><label class="f">Course link<input type="url" value="${esc(c.link)}" data-cl="${i}" placeholder="https://"></label></div>`).join('')}
        <div class="verdict bad" id="k6Err" hidden></div>
        <div class="row"><button class="btn primary" type="submit">Save sheet details</button></div></form>`)}
    </div>`;
    $('#k6Batch').onchange = e => { store.set('batchFilter', e.target.value); render(); };
    const now = () => k6Rows(S, D, X, fb); // with the numbers typed since the page was drawn
    const gen = mode => k6PDF(mode, S, now(), fb, note);
    $('#k6Print').onclick = () => gen('print'); $('#k6Pdf').onclick = () => gen('download');
    $('#k6Xlsx').onclick = async e => { const b = e.target; b.disabled = true; b.textContent = 'Preparing…'; try { await k6Excel(S, now(), fb, note); } catch (er) { toast(errMsg(er)); } b.disabled = false; b.textContent = 'Download K-6 (Excel)'; };
    /* enrolment, seat and course column: save shortly after typing */
    const timers = {};
    $$('[data-k6]').forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => {
      const uid = i.dataset.uid, f = i.dataset.k6, v = i.value.trim(); X[uid] = {...(X[uid] || {}), [f]: v};
      clearTimeout(timers[uid + f]); timers[uid + f] = setTimeout(async () => { try { await API.saveSetting('k6students', {students: {[uid]: {[f]: v}}}); if (f === 'course') render(); } catch (er) { toast('Not saved: ' + errMsg(er)); } }, f === 'course' ? 0 : 600);
    }));
    /* put the rows in order when the user leaves the boxes, not while typing down the column */
    const reorder = () => { const tr = Object.fromEntries($$('[data-k6row]').map(x => [x.dataset.k6row, x])); for (const r of now()) tr[r.u.uid]?.parentNode.append(tr[r.u.uid]); };
    $$('[data-k6="seat"]').forEach(i => i.addEventListener('blur', () => setTimeout(() => { if (i.isConnected && !document.activeElement?.dataset?.k6) reorder(); }, 0)));
    $('#k6File').onchange = async e => { const f = e.target.files[0]; if (!f) return; const out = $('#k6ImpOut'); out.textContent = 'Reading the file…';
      try { const r = await k6Import(f, D, X, fb); X = r.X; render(); $('#k6ImpOut').innerHTML = r.report; } catch (er) { out.textContent = errMsg(er); } };
    $('#k6Form').addEventListener('submit', async ev => {
      ev.preventDefault(); const err = $('#k6Err'); err.hidden = true;
      const courses = S.courses.map((c, i) => ({code: $(`[data-cc="${i}"]`).value.trim() || c.code, name: $(`[data-cn="${i}"]`).value.trim(), link: $(`[data-cl="${i}"]`).value.trim()}));
      const bad = courses.find(c => c.link && !safeUrl(c.link)); if (bad) { err.textContent = 'This link does not start with https:// : ' + bad.link; err.hidden = false; return; }
      const min = +$('#k6Min').value; if (!(min >= 0 && min <= FINAL_OUT_OF)) { err.textContent = `Minimum marks must be between 0 and ${FINAL_OUT_OF}.`; err.hidden = false; return; }
      const data = {institute: $('#k6Inst').value.trim(), year: $('#k6Year').value.trim(), semester: $('#k6Sem').value.trim(), exam: $('#k6Exam').value.trim(), program: $('#k6Prog').value.trim(), course: $('#k6Course').value.trim(), minMarks: min, faculty: $('#k6Fac').value.trim(), courses};
      try { await API.saveSetting('k6', data); S = k6Settings({...S, ...data}); toast('Sheet details saved.'); render(); } catch (er) { err.textContent = errMsg(er); err.hidden = false; }
    });
  };
  render();
}

/* ---------- import enrolment / seat numbers from an Excel sheet ---------- */
async function k6Import(file, D, X, batch) {
  const ExcelJS = await loadExcelJS(); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0]; if (!ws) throw new Error('The file has no sheet.');
  /* find the header row and the columns by their titles */
  let hdr = 0, col = {};
  ws.eachRow((row, r) => { if (hdr) return; const t = {}; row.eachCell((c, ci) => { const v = cellText(c.value).toLowerCase(); if (/roll/.test(v)) t.roll = ci; else if (/enrol/.test(v)) t.enrol = ci; else if (/seat/.test(v)) t.seat = ci; else if (/name of the student|^name/.test(v)) t.name = ci; }); if (t.name && (t.enrol || t.roll)) { hdr = r; col = t; } });
  if (!hdr) throw new Error('No header row with "Name of the student" and "Enrolment No" or "Roll no" was found.');
  const recs = []; ws.eachRow((row, r) => { if (r <= hdr) return; const g = k => col[k] ? cellText(row.getCell(col[k]).value).trim() : ''; const name = g('name'); if (name && !/name & sign|faculty/i.test(name)) recs.push({roll: g('roll'), enrol: g('enrol'), seat: g('seat'), name}); });
  const studs = D.users.filter(u => u.role === 'student' && (!batch || (u.batch || '').trim() === batch));
  const used = new Set(), upd = {}, miss = [];
  const tok = s => new Set(normName(s).split(' ').filter(Boolean));
  for (const r of recs) {
    const nn = normName(r.name);
    let u = studs.find(s => !used.has(s.uid) && ((r.enrol && (X[s.uid]?.enrol === r.enrol || s.enrol === r.enrol)) || normName(s.name) === nn));
    if (!u && r.roll) { const t = tok(r.name); u = studs.find(s => !used.has(s.uid) && String(s.roll || '').trim() === r.roll && [...tok(s.name)].some(w => t.has(w))); }
    if (!u) { miss.push(r); continue; }
    used.add(u.uid); upd[u.uid] = {name: r.name, ...(r.enrol ? {enrol: r.enrol} : {}), ...(r.seat ? {seat: r.seat} : {})};
  }
  if (Object.keys(upd).length) await API.saveSetting('k6students', {students: upd});
  const X2 = {...X}; for (const [k, v] of Object.entries(upd)) X2[k] = {...(X2[k] || {}), ...v};
  const notIn = studs.filter(s => !used.has(s.uid));
  const report = `<div class="verdict ok">${Object.keys(upd).length} of ${recs.length} rows matched and saved.</div>
    ${miss.length ? `<p><b>${miss.length} row${miss.length === 1 ? '' : 's'} in the file did not match a registered student</b> (not registered yet, or the name differs): ${esc(miss.slice(0, 40).map(m => (m.roll ? m.roll + ' ' : '') + m.name).join(', '))}${miss.length > 40 ? ' …' : ''}</p>` : ''}
    ${notIn.length ? `<p><b>${notIn.length} registered student${notIn.length === 1 ? ' was' : 's were'} not found in the file:</b> ${esc(notIn.map(s => (s.roll ? s.roll + ' ' : '') + s.name).join(', '))}. Type their numbers in the table.</p>` : ''}`;
  return {X: X2, report};
}

/* ---------- PDF ---------- */
async function k6PDF(mode, S, rows, batch, note) {
  if (!rows.length) return toast('Nothing to include.');
  const J = window.jspdf?.jsPDF; if (!J || !J.API?.autoTable) return toast('The PDF library did not load. Check your internet connection and reload the page.');
  const w = mode === 'print' ? window.open('', '_blank') : null;
  if (w) { try { w.document.write('<p style="font:16px system-ui;padding:24px">Preparing the K-6…</p>'); } catch {} }
  try {
    const doc = new J({unit: 'mm', format: 'a4', orientation: 'landscape'}); const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), C = W / 2;
    const T = (t, x, y, size, bold, align = 'center') => { doc.setFont('times', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.text(PDFX(t), x, y, {align}); };
    T(S.board, C, 13, 17, true); T('K-6', W - 12, 13, 14, true, 'right');
    T('SELF LEARNING ASSESSMENT (SLA)', C, 20, 13, true);
    T('Micro Project / Assignments / Activities for specific learning / Skill development', C, 26, 11.5, true);
    T('Institute Code and Name : ' + S.institute, C, 32.5, 11, true);
    T('Academic Year : ' + S.year, 12, 39, 10.5, true, 'left'); T('Semester : ' + S.semester, C, 39, 10.5, true); T('Exam : ' + S.exam, W - 12, 39, 10.5, true, 'right');
    T('Program : ' + S.program, 12, 45, 10.5, true, 'left'); T('Course : ' + S.course, W - 12, 45, 10.5, true, 'right');
    T('Minimum Marks : ' + S.minMarks, C - 30, 51, 10.5, true); T('Maximum Marks : ' + FINAL_OUT_OF, C + 30, 51, 10.5, true);
    if (note) { doc.setTextColor(180, 0, 0); T(note, 12, 51, 9.5, true, 'left'); doc.setTextColor(20); }
    if (batch) T('Batch : ' + batch, W - 12, 51, 9.5, false, 'right');
    const cc = S.courses.map(c => c.code);
    const head = [
      [{content: 'Roll no', rowSpan: 3}, {content: 'Enrolment No', rowSpan: 3}, {content: 'Exam Seat No', rowSpan: 3}, {content: 'Name of the student', rowSpan: 3}, {content: 'SLA Activities', colSpan: 5}, {content: `Total ${SCHEME_TOTAL} marks`, rowSpan: 3}, {content: `SLA Marks according to LE scheme (${FINAL_OUT_OF})`, rowSpan: 3}, {content: 'Student Signature', rowSpan: 3}],
      [{content: `Micro-\nProject (${SCHEME.microproject})`, rowSpan: 2}, {content: `Common\nAssignments (${SCHEME.assignment})`, rowSpan: 2}, {content: `Any one Course (${SCHEME.course})`, colSpan: 3}],
      cc.map(PDFX)];
    const body = rows.map(r => [r.roll, r.enrol, r.seat, clip(r.name, 44), String(r.mp), String(r.asg), ...cc.map(c => r.code === c ? String(r.crs) : ''), String(r.total), String(r.final), '']);
    doc.autoTable({startY: 55, head, body: body.map(x => x.map(PDFX)), theme: 'grid', showHead: 'everyPage', margin: {left: 10, right: 10, bottom: 24},
      styles: {font: 'times', fontSize: 9.5, cellPadding: 1.4, minCellHeight: 7.5, valign: 'middle', halign: 'center', lineColor: 30, lineWidth: 0.2, textColor: 15},
      headStyles: {fillColor: [255, 255, 255], textColor: 15, fontStyle: 'bold', fontSize: 9, lineColor: 30, lineWidth: 0.2},
      columnStyles: {0: {cellWidth: 13}, 1: {cellWidth: 27}, 2: {cellWidth: 22}, 3: {halign: 'left'}, 4: {cellWidth: 23}, 5: {cellWidth: 25}, 6: {cellWidth: 16}, 7: {cellWidth: 16}, 8: {cellWidth: 16}, 9: {cellWidth: 18}, 10: {cellWidth: 25, fontStyle: 'bold'}, 11: {cellWidth: 26}}});
    let y = doc.lastAutoTable.finalY; if (y > H - 30) { doc.addPage(); y = 20; }
    y = Math.max(y + 18, H - 16);
    doc.setDrawColor(40); doc.setLineWidth(0.2);
    if (S.faculty) T(S.faculty, 75, y - 2, 10, false);
    doc.line(40, y, 110, y); T('Name & Sign of Faculty', 75, y + 5, 10.5, true);
    doc.line(W - 70, y, W - 20, y); T('IMC', W - 45, y + 5, 10.5, true);
    const pages = doc.getNumberOfPages(); for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120); doc.text(PDFX(`Generated ${new Date().toLocaleString()} by ${ME.name || ME.email} · NIS-SLA`), 10, H - 5); doc.text(`Page ${p} of ${pages}`, W - 10, H - 5, {align: 'right'}); doc.setTextColor(20); }
    const fname = ('NIS-K6' + (batch ? '-' + batch : '') + (note ? '-provisional' : '')).replace(/[^\w.-]+/g, '-') + '.pdf';
    if (mode === 'print') { doc.autoPrint(); const url = doc.output('bloburl'); if (w && !w.closed) w.location.href = url; else if (!window.open(url, '_blank')) { toast('Your browser blocked the print tab, so the PDF was downloaded instead. Open it and print.'); await saveFile(fname, doc.output('blob')); } }
    else await saveFile(fname, doc.output('blob'));
  } catch (e) { console.error(e); if (w && !w.closed) w.close(); toast(errMsg(e)); }
}

/* ---------- Excel, laid out like the department's K-6 sheet ---------- */
let exceljsP = null;
const loadExcelJS = () => exceljsP || (exceljsP = new Promise((res, rej) => {
  if (window.ExcelJS) return res(window.ExcelJS);
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
  s.onload = () => res(window.ExcelJS); s.onerror = () => { exceljsP = null; rej(new Error('The Excel library did not load. Check your internet connection and try again.')); };
  document.head.appendChild(s);
}));
async function k6Excel(S, rows, batch, note) {
  const ExcelJS = await loadExcelJS(); const wb = new ExcelJS.Workbook(); wb.creator = 'NIS-SLA';
  const ws = wb.addWorksheet('K-6', {pageSetup: {paperSize: 9, orientation: 'landscape', horizontalCentered: true, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '8:10', margins: {left: 0.3, right: 0.25, top: 0.5, bottom: 0.5, header: 0, footer: 0}}});
  [5.9, 13.5, 11, 35.4, 10.6, 13.3, 9.9, 8.4, 8.4, 9.4, 12, 12.7].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const TNR = (size, bold = true, extra = {}) => ({name: 'Times New Roman', size, bold, ...extra});
  const put = (ref, value, font, merge, align = {horizontal: 'center', vertical: 'middle', wrapText: true}) => { if (merge) ws.mergeCells(merge); const c = ws.getCell(ref); c.value = value; c.font = font; c.alignment = align; return c; };
  const left = {horizontal: 'left', vertical: 'middle'};
  put('A1', S.board, TNR(20), 'A1:K1'); put('L1', 'K-6', TNR(14));
  put('A2', 'SELF LEARNING ASSESSMENT (SLA)', TNR(17), 'A2:L2');
  put('A3', 'Micro Project / Assignments / Activities for specific learning / Skill development', TNR(15), 'A3:L3');
  put('A4', 'Institute Code and Name : ' + S.institute, TNR(14), 'A4:L4');
  put('A5', 'Academic Year : ' + S.year, TNR(12), 'A5:D5', left); put('E5', 'Semester : ' + S.semester, TNR(12), 'E5:F5', left); put('J5', 'Exam : ' + S.exam, TNR(12), 'J5:L5', left);
  put('A6', 'Program : ' + S.program, TNR(12), 'A6:D6', left); put('J6', 'Course : ' + S.course, TNR(12), 'J6:L6', left);
  put('D7', 'Minimum Marks : ' + S.minMarks, TNR(12)); put('F7', 'Maximum Marks : ' + FINAL_OUT_OF, TNR(12), 'F7:K7');
  if (note) put('A7', note, TNR(10, true, {color: {argb: 'FFC00000'}}), 'A7:C7', left);
  [[1, 29.25], [2, 29.25], [3, 29.25], [4, 29.25], [5, 27], [6, 25.5], [7, 24.75], [8, 20.25], [9, 28.5], [10, 31.5]].forEach(([r, h]) => { ws.getRow(r).height = h; });
  const hf = TNR(11);
  put('A8', 'Roll no', hf, 'A8:A10'); put('B8', 'Enrolment No', hf, 'B8:B10'); put('C8', 'Exam Seat No', hf, 'C8:C10'); put('D8', 'Name of the student', hf, 'D8:D10');
  put('E8', 'SLA Activities', TNR(12), 'E8:I8'); put('E9', `Micro- Project\n(${SCHEME.microproject})`, hf, 'E9:E10'); put('F9', `Common\nAssignments\n(${SCHEME.assignment})`, hf, 'F9:F10'); put('G9', `Any one Course\n(${SCHEME.course})`, hf, 'G9:I9');
  S.courses.forEach((c, i) => { const cell = put(String.fromCharCode(71 + i) + '10', c.link && safeUrl(c.link) ? {text: c.code, hyperlink: c.link, tooltip: c.name || c.link} : c.code, c.link ? {name: 'Calibri', size: 12, bold: true, underline: true, color: {argb: 'FF0000FF'}} : hf); });
  put('J8', `Total ${SCHEME_TOTAL} marks`, hf, 'J8:J10'); put('K8', `SLA Marks according to LE scheme\n(${FINAL_OUT_OF})`, hf, 'K8:K10'); put('L8', 'Student Signature', hf, 'L8:L10');
  const num = v => (v === '' || v === null || v === undefined) ? null : +v;
  rows.forEach((r, i) => {
    const row = ws.getRow(11 + i); row.height = 26.25;
    const vals = [/^\d+$/.test(r.roll) ? +r.roll : r.roll, r.enrol, r.seat, r.name, num(r.mp), num(r.asg), ...S.courses.map(c => r.code === c.code ? num(r.crs) : null), num(r.total), num(r.final), null];
    vals.forEach((v, ci) => { const c = row.getCell(ci + 1); c.value = v === '' ? null : v; c.font = {name: ci === 3 ? 'Times New Roman' : 'Calibri', size: 11, bold: ci === 10}; c.alignment = {horizontal: ci === 3 ? 'left' : 'center', vertical: 'middle', wrapText: ci === 3}; if (ci === 1 || ci === 2) c.numFmt = '@'; });
  });
  const last = 10 + rows.length;
  for (let r = 8; r <= last; r++) for (let c = 1; c <= 12; c++) ws.getCell(r, c).border = {top: {style: 'thin'}, left: {style: 'thin'}, bottom: {style: 'thin'}, right: {style: 'thin'}};
  const fr = last + 3;
  if (S.faculty) put('C' + (fr - 1), S.faculty, TNR(11, false), `C${fr - 1}:F${fr - 1}`);
  put('C' + fr, 'Name & Sign of Faculty', TNR(12), `C${fr}:F${fr}`); put('K' + fr, 'IMC', TNR(12));
  ws.views = [{state: 'frozen', ySplit: 10}];
  const buf = await wb.xlsx.writeBuffer();
  const fname = ('NIS-K6' + (batch ? '-' + batch : '') + (note ? '-provisional' : '')).replace(/[^\w.-]+/g, '-') + '.xlsx';
  await saveFile(fname, new Blob([buf], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
