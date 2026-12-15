/* NIS-SLA: accounts, roles, task assignment, submission and grading.
   Backend: Firebase (Auth + Firestore) when firebase-config.js is filled in,
   otherwise a demo backend that keeps everything in this browser's localStorage. */

const CFG = window.NIS_CONFIG || {};
const FB_OK = !!(CFG.firebase && CFG.firebase.apiKey && !/^PASTE/.test(CFG.firebase.apiKey) && window.firebase);
const ADMIN_EMAILS = (CFG.adminEmails || []).map(e => String(e).trim().toLowerCase());
const ROLES = ['student', 'teacher', 'admin'];
const isStaff = u => u && (u.role === 'teacher' || u.role === 'admin');
/* batch: chosen from this list, or typed under Other */
const BATCHES = ['Batch-A', 'Batch-B', 'Batch-C'];
const batchText = b => /^batch/i.test(b || '') ? b : 'Batch ' + b;
const batchField = (id, value = '', must = true) => {
  const v = (value || '').trim(), known = BATCHES.find(b => b.toLowerCase() === v.toLowerCase()), other = !!v && !known;
  return `<div class="grid2"><label class="f"><span${must ? ' class="req"' : ''}>Batch</span><select id="${id}Batch" data-batchsel="${id}"><option value="">Choose batch</option>${BATCHES.map(b => `<option${b === known ? ' selected' : ''}>${b}</option>`).join('')}<option value="other"${other ? ' selected' : ''}>Other</option></select></label><label class="f" id="${id}BatchOther"${other ? '' : ' hidden'}>Batch name<input type="text" maxlength="30" value="${other ? esc(v) : ''}"></label></div>`;
};
/* the chosen batch; null when Other is chosen but nothing is typed */
const batchValue = id => { const v = $('#' + id + 'Batch').value; if (v !== 'other') return v; const t = $('#' + id + 'BatchOther input').value.trim(); return t ? BATCHES.find(b => b.toLowerCase() === t.toLowerCase()) || t : null; };
/* students must give all three; returns the message for the first one missing */
const missingDetail = p => !p.roll ? 'Enter your roll number.' : !p.enrol ? 'Enter your enrolment number.' : p.batch === null ? 'Type your batch name.' : !p.batch ? 'Choose your batch.' : '';
document.addEventListener('change', e => { const id = e.target.dataset?.batchsel; if (!id) return; const o = $('#' + id + 'BatchOther'); o.hidden = e.target.value !== 'other'; if (!o.hidden) o.querySelector('input').focus(); });
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const byRoll = (a, b) => String(a.batch || '').localeCompare(String(b.batch || '')) || String(a.roll || '').localeCompare(String(b.roll || ''), undefined, {numeric: true}) || String(a.name || '').localeCompare(String(b.name || ''));
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'}) : 'No due date';
const fmtTime = t => t ? new Date(t).toLocaleString('en-IN', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true}) : '—';
const safeUrl = u => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
const ERR = {
  'auth/invalid-credential': 'Email or password is incorrect.', 'auth/wrong-password': 'Email or password is incorrect.', 'auth/user-not-found': 'Email or password is incorrect.',
  'auth/invalid-login-credentials': 'Email or password is incorrect.', 'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/weak-password': 'Use a password of at least 6 characters.', 'auth/invalid-email': 'Enter a valid email address.', 'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection to the server. Check your internet and try again.', 'permission-denied': 'You do not have permission to do that. Ask the admin to check your role.',
  'unavailable': 'The database is unreachable. Check your internet and try again.',
  'app/removed': 'This account was removed by the admin and can no longer use the app. Contact your teacher if you think this is a mistake.'
};
const errMsg = e => ERR[e?.code] || e?.message || 'Something went wrong. Try again.';

/* ---------- demo backend (localStorage) ---------- */
async function pwHash(email, pw) {
  const s = email.toLowerCase() + '|' + pw;
  if (window.crypto?.subtle) return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(16);
}
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const Demo = {
  mode: 'demo', KEY: 'nis-demo-db-v3', SKEY: 'nis-demo-session-v3',
  read() { try { return JSON.parse(localStorage.getItem(this.KEY)); } catch { return null; } },
  write() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch { toast('This browser blocked local storage, so demo data will not be kept.'); } },
  async init() {
    this.d = this.read();
    if (!this.d) {
      const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), now = Date.now();
      const mk = async (uid, name, email, role, roll, batch) => ({uid, name, email, role, roll, batch, createdAt: now, pw: await pwHash(email, 'demo1234')});
      const users = [
        await mk('admin1', 'Admin (HOD)', 'admin@demo.nis', 'admin', '', ''),
        await mk('teach1', 'Prof. S. Kulkarni', 'teacher@demo.nis', 'teacher', '', ''),
        await mk('stu1', 'Aarav Shinde', 'aarav@demo.nis', 'student', '01', 'CO5I-A'),
        await mk('stu2', 'Sneha Pawar', 'sneha@demo.nis', 'student', '02', 'CO5I-A'),
        await mk('stu3', 'Omkar Jadhav', 'omkar@demo.nis', 'student', '03', 'CO5I-B')];
      const T = {createdBy: 'teach1', createdByName: 'Prof. S. Kulkarni'};
      const A = [
        {id: 'demoA1', kind: 'assignment', taskId: 'a-caesar', catalogId: 'asg-a-caesar', title: 'Caesar cipher: HELLO PDPOLY with a shift of 3', instructions: 'Encrypt "HELLO PDPOLY" with shift 3. Show the formula and the working for every letter, then explain two weaknesses of the Caesar cipher.', co: ['CO3'], due: day(5), maxMarks: 15, group: false, target: {type: 'all'}, ...T, createdAt: now - 4e5},
        {id: 'demoA2', kind: 'microproject', taskId: 'microproject', title: 'Micro-project', instructions: KINDS.microproject.task, co: ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'], due: day(20), maxMarks: 20, group: true, target: {type: 'all'}, ...T, createdAt: now - 3e5},
        {id: 'demoA3', kind: 'assignment', taskId: 'a-attacks', catalogId: 'asg-a-attacks', title: 'Active and passive security attacks', instructions: 'Explain the difference with a comparison table and give two examples of each. Use the attack simulator and include one observation from it.', co: ['CO1', 'CO4'], due: day(-2), maxMarks: 15, group: false, target: {type: 'all'}, ...T, createdAt: now - 2e5},
        {id: 'demoA4', kind: 'course', taskId: 'courses', title: KINDS.course.title, instructions: KINDS.course.task, co: ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'], due: day(30), maxMarks: 15, group: false, target: {type: 'all'}, ...T, createdAt: now - 1e5}];
      const S = [
        {id: 'demoA1_stu1', assignmentId: 'demoA1', studentId: 'stu1', studentName: 'Aarav Shinde', roll: '01', batch: 'CO5I-A', answer: 'C = (P + k) mod 26 with k = 3\nHELLO PDPOLY → KHOOR SGSROB\n\nWeaknesses: only 25 keys, so brute force is instant; letter frequencies are preserved (LL → OO).', link: '', repo: 'https://github.com/example/caesar-c', aiTools: ['GitHub Copilot'], aiLog: 'Copilot suggested the C loop for shifting letters; I tested it with HELLO PDPOLY and checked the answer in the Caesar lab.', status: 'graded', marks: 9, feedback: 'Correct. Add the decryption output too.', gradedAt: now - 2e4, gradedByName: 'Prof. S. Kulkarni', submittedAt: now - 9e4},
        {id: 'demoA3_stu2', assignmentId: 'demoA3', studentId: 'stu2', studentName: 'Sneha Pawar', roll: '02', batch: 'CO5I-A', answer: 'Passive attacks only observe (eavesdropping, traffic analysis). Active attacks change data or service (masquerade, replay, modification, DoS).', link: '', repo: '', aiTools: [], aiNone: true, aiLog: '', status: 'submitted', submittedAt: now - 3e4}];
      this.d = {users: Object.fromEntries(users.map(u => [u.uid, u])), assignments: Object.fromEntries(A.map(a => [a.id, a])), submissions: Object.fromEntries(S.map(s => [s.id, s]))};
      this.d.catalog = Object.fromEntries(BUILTIN_LIST().map(([id, d]) => [id, {...d, id, attachments: [], links: [], createdAt: now, updatedAt: now}])); this.seedGroups(); this.write();
    }
    try { this.uid = localStorage.getItem(this.SKEY); } catch { this.uid = null; }
  },
  seedGroups() {
    const now = Date.now(), U = this.d.users; const info = ids => ids.filter(id => U[id]).map(id => ({uid: id, name: U[id].name, roll: U[id].roll || ''}));
    this.d.groups = {
      demoG1: {id: 'demoG1', name: 'Group A1 – Cipher Squad', batch: 'CO5I-A', members: ['stu1', 'stu2'], memberInfo: info(['stu1', 'stu2']), mp: 'mp-02', mpTitle: '', guide: 'teach1', guideName: 'Prof. S. Kulkarni', createdAt: now},
      demoG2: {id: 'demoG2', name: 'Group B1 – Rail Runners', batch: 'CO5I-B', members: ['stu3'], memberInfo: info(['stu3']), mp: 'mp-19', mpTitle: '', guide: 'teach1', guideName: 'Prof. S. Kulkarni', createdAt: now}};
  },
  pub(u) { if (!u) return null; const {pw, ...rest} = u; return rest; },
  onAuth(cb) { this.cb = cb; cb(this.pub(this.d.users[this.uid])); },
  setSession(uid) { this.uid = uid; try { uid ? localStorage.setItem(this.SKEY, uid) : localStorage.removeItem(this.SKEY); } catch {} this.cb(this.pub(this.d.users[uid])); },
  async signIn(email, pw) {
    const u = Object.values(this.d.users).find(x => x.email.toLowerCase() === email.toLowerCase());
    if (!u && Object.values(this.d.removed || {}).some(r => r.email.toLowerCase() === email.toLowerCase())) throw {code: 'app/removed'};
    if (!u || u.pw !== await pwHash(email, pw)) throw {code: 'auth/invalid-credential'}; this.setSession(u.uid);
  },
  async signUp({name, email, password, roll, enrol, batch}) {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw {code: 'auth/invalid-email'}; if (password.length < 6) throw {code: 'auth/weak-password'};
    if (Object.values(this.d.users).some(x => x.email.toLowerCase() === email.toLowerCase())) throw {code: 'auth/email-already-in-use'};
    const uid = 'u' + rid(); this.d.users[uid] = {uid, name, email, role: ADMIN_EMAILS.includes(email.toLowerCase()) ? 'admin' : 'student', roll, enrol, batch, createdAt: Date.now(), pw: await pwHash(email, password)}; this.write(); this.setSession(uid);
  },
  async completeProfile() {},
  async signOut() { this.setSession(null); },
  async resetPassword() { throw {message: 'Password reset by email works once Firebase is configured. In demo mode, every sample account uses demo1234.'}; },
  async listUsers() { return Object.values(this.d.users).map(u => this.pub(u)); },
  async updateUser(uid, patch) { Object.assign(this.d.users[uid], patch); this.write(); },
  async removeUser(uid, by) {
    const u = this.d.users[uid]; if (!u) return; this.d.removed = this.d.removed || {};
    this.d.removed[uid] = {uid, email: u.email, name: u.name || '', role: u.role, roll: u.roll || '', batch: u.batch || '', removedAt: Date.now(), removedBy: by, saved: u};
    delete this.d.users[uid]; for (const k of Object.keys(this.d.submissions)) if (this.d.submissions[k].studentId === uid) delete this.d.submissions[k];
    for (const g of Object.values(this.d.groups || {})) if ((g.members || []).includes(uid)) { g.members = g.members.filter(x => x !== uid); g.memberInfo = (g.memberInfo || []).filter(m => m.uid !== uid); }
    for (const a of Object.values(this.d.assignments || {})) if ((a.target?.studentIds || []).includes(uid)) a.target = {...a.target, studentIds: a.target.studentIds.filter(x => x !== uid)};
    this.write();
  },
  async listGroups() { return Object.values(this.d.groups || {}); },
  async saveGroup(id, data) {
    this.d.groups = this.d.groups || {}; id = id || 'g' + rid(); this.d.groups[id] = {...data, id};
    for (const x of Object.values(this.d.submissions)) if (x.groupId === id) { x.members = data.members; x.groupName = data.name; }
    this.write(); return id;
  },
  async deleteGroup(id) {
    delete this.d.groups[id];
    for (const k of Object.keys(this.d.submissions)) if (this.d.submissions[k].groupId === id) delete this.d.submissions[k];
    this.write();
  },
  /* the block stays, so the person cannot sign in again; their details are erased and they leave the list */
  async eraseRemoved(uid, by) { const r = this.d.removed?.[uid]; if (!r) return; this.d.removed[uid] = {uid, email: r.email, gone: true, removedAt: r.removedAt, removedBy: by}; this.write(); },
  async listRemoved() { return Object.values(this.d.removed || {}).filter(r => !r.gone).map(({saved, ...r}) => r).sort((a, b) => b.removedAt - a.removedAt); },
  async restoreUser(uid) { const r = this.d.removed?.[uid]; if (!r) return; this.d.users[uid] = {...r.saved, role: 'student'}; delete this.d.removed[uid]; this.write(); },
  async listAssignments() { return Object.values(this.d.assignments).sort((a, b) => b.createdAt - a.createdAt); },
  async createAssignment(a) { const id = 'a' + rid(); this.d.assignments[id] = {...a, id}; this.write(); return id; },
  async deleteAssignment(id) { const a = this.d.assignments[id]; (a?.attachments || []).forEach(f => delete (this.d.files || {})[f.id]); delete this.d.assignments[id]; for (const k of Object.keys(this.d.submissions)) if (this.d.submissions[k].assignmentId === id) delete this.d.submissions[k]; this.write(); },
  async updateAssignment(id, patch) { Object.assign(this.d.assignments[id], patch); this.write(); },
  async getSetting(id) { return (this.d.settings || {})[id] || null; },
  async saveSetting(id, data) { /* deep merge, like Firestore set(..., {merge: true}) */
    const merge = (t, src) => { for (const [k, v] of Object.entries(src)) t[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(t[k] && typeof t[k] === 'object' && !Array.isArray(t[k]) ? t[k] : {}, v) : v; return t; };
    this.d.settings = this.d.settings || {}; this.d.settings[id] = merge(this.d.settings[id] || {}, JSON.parse(JSON.stringify(data))); this.write(); },
  async listCatalog() { return Object.values(this.d.catalog || {}); },
  async saveCatalog(id, data) { this.d.catalog = this.d.catalog || {}; id = id || 'c' + rid(); this.d.catalog[id] = {...data, id}; this.write(); return id; },
  async deleteCatalog(id) { const c = this.d.catalog?.[id]; (c?.attachments || []).forEach(f => delete (this.d.files || {})[f.id]); delete this.d.catalog[id]; this.write(); },
  async uploadFile(file) {
    const buf = new Uint8Array(await file.arrayBuffer()); const id = 'f' + rid();
    this.d.files = this.d.files || {}; this.d.files[id] = {name: file.name, type: file.type || 'application/octet-stream', size: buf.length, data: b64(buf)};
    try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch { delete this.d.files[id]; throw {message: 'Demo mode keeps files in this browser, which is out of space. Use a smaller file; with Firebase the limit is 5 MB per file.'}; }
    return {id, name: file.name, size: buf.length, type: this.d.files[id].type};
  },
  async downloadFile(id) { const f = this.d.files?.[id]; if (!f) throw {message: 'This file no longer exists.'}; return new Blob([unb64(f.data)], {type: f.type}); },
  async deleteFiles(ids) { ids.forEach(id => delete (this.d.files || {})[id]); this.write(); },
  async listSubmissions(f = {}) { return Object.values(this.d.submissions).filter(s => (!f.studentId || s.studentId === f.studentId) && (!f.assignmentId || s.assignmentId === f.assignmentId) && (!f.member || (s.members || []).includes(f.member))); },
  async saveSubmission(id, data) { this.d.submissions[id] = {...(this.d.submissions[id] || {}), ...data, id}; this.write(); },
  async deleteSubmission(id) { delete this.d.submissions[id]; this.write(); },
  async gradeSubmission(id, patch) { Object.assign(this.d.submissions[id], patch); this.write(); }
};

/* ---------- Firebase backend ---------- */
const Fire = {
  mode: 'firebase',
  async init() { firebase.initializeApp(CFG.firebase); this.auth = firebase.auth(); this.fs = firebase.firestore(); },
  onAuth(cb) {
    this.cb = cb;
    this.auth.onAuthStateChanged(async u => {
      if (this.creating) return;
      if (!u) return cb(null);
      try {
        const d = await this.fs.collection('users').doc(u.uid).get();
        if (d.exists) return cb({uid: u.uid, ...d.data()});
        let removed = false; try { removed = (await this.fs.collection('removed').doc(u.uid).get()).exists; } catch {}
        cb(removed ? {uid: u.uid, email: u.email, removed: true} : {uid: u.uid, email: u.email, incomplete: true});
      }
      catch (e) { toast(errMsg(e)); cb({uid: u.uid, email: u.email, incomplete: true}); }
    });
  },
  async profileFor(user, {name, roll, enrol, batch}) {
    const p = {name, email: user.email, role: ADMIN_EMAILS.includes((user.email || '').toLowerCase()) ? 'admin' : 'student', roll: roll || '', enrol: enrol || '', batch: batch || '', createdAt: Date.now()};
    await this.fs.collection('users').doc(user.uid).set(p); return {uid: user.uid, ...p};
  },
  async signIn(email, pw) { await this.auth.signInWithEmailAndPassword(email, pw); },
  async signUp({name, email, password, roll, enrol, batch}) {
    this.creating = true;
    try { const c = await this.auth.createUserWithEmailAndPassword(email, password); const p = await this.profileFor(c.user, {name, roll, enrol, batch}); this.creating = false; this.cb(p); }
    finally { this.creating = false; }
  },
  async completeProfile(data) { const p = await this.profileFor(this.auth.currentUser, data); this.cb(p); },
  signOut() { return this.auth.signOut(); },
  resetPassword(email) { return this.auth.sendPasswordResetEmail(email); },
  async listUsers() { const s = await this.fs.collection('users').get(); return s.docs.map(d => ({uid: d.id, ...d.data()})); },
  updateUser(uid, patch) { return this.fs.collection('users').doc(uid).update(patch); },
  async removeUser(uid, by, u = {}) {
    const subs = await this.listSubmissions({studentId: uid}); const b = this.fs.batch();
    subs.forEach(s => b.delete(this.fs.collection('submissions').doc(s.id)));
    b.set(this.fs.collection('removed').doc(uid), {email: u.email || '', name: u.name || '', role: u.role || '', roll: u.roll || '', batch: u.batch || '', removedAt: Date.now(), removedBy: by});
    b.delete(this.fs.collection('users').doc(uid));
    const gs = await this.fs.collection('groups').where('members', 'array-contains', uid).get();
    gs.docs.forEach(d => { const g = d.data(); b.update(d.ref, {members: (g.members || []).filter(x => x !== uid), memberInfo: (g.memberInfo || []).filter(m => m.uid !== uid)}); });
    const as = await this.fs.collection('assignments').where('target.studentIds', 'array-contains', uid).get(); // activities allotted to selected students
    as.docs.forEach(d => b.update(d.ref, {'target.studentIds': firebase.firestore.FieldValue.arrayRemove(uid)}));
    await b.commit();
  },
  async listGroups() { const s = await this.fs.collection('groups').get(); return s.docs.map(d => ({id: d.id, ...d.data()})); },
  async groupDocs(id) { const s = await this.fs.collection('submissions').where('groupId', '==', id).get(); return s.docs; },
  async saveGroup(id, data) {
    const ref = id ? this.fs.collection('groups').doc(id) : this.fs.collection('groups').doc(); await ref.set(data);
    if (id) { const docs = await this.groupDocs(id); for (let i = 0; i < docs.length; i += 400) { const b = this.fs.batch(); docs.slice(i, i + 400).forEach(d => b.update(d.ref, {members: data.members, groupName: data.name})); await b.commit(); } }
    return ref.id;
  },
  async deleteGroup(id) { const docs = await this.groupDocs(id); const b = this.fs.batch(); docs.forEach(d => b.delete(d.ref)); b.delete(this.fs.collection('groups').doc(id)); await b.commit(); },
  /* the entry itself must stay: deleting it would let the person sign in again (that is "Allow back") */
  eraseRemoved(uid, by) { return this.fs.collection('removed').doc(uid).set({gone: true, removedAt: Date.now(), removedBy: by}); },
  async listRemoved() { const s = await this.fs.collection('removed').get(); return s.docs.map(d => ({uid: d.id, ...d.data()})).filter(r => !r.gone).sort((a, b) => b.removedAt - a.removedAt); },
  restoreUser(uid) { return this.fs.collection('removed').doc(uid).delete(); },
  async listAssignments() { const s = await this.fs.collection('assignments').get(); return s.docs.map(d => ({id: d.id, ...d.data()})).sort((a, b) => b.createdAt - a.createdAt); },
  async createAssignment(a) { const r = await this.fs.collection('assignments').add(a); return r.id; },
  async deleteAssignment(id) {
    const ad = await this.fs.collection('assignments').doc(id).get(); const atts = ad.exists ? (ad.data().attachments || []) : [];
    const subs = await this.listSubmissions({assignmentId: id});
    for (let i = 0; i < subs.length; i += 400) { const b = this.fs.batch(); subs.slice(i, i + 400).forEach(s => b.delete(this.fs.collection('submissions').doc(s.id))); await b.commit(); }
    await this.fs.collection('assignments').doc(id).delete();
    if ((await this.fs.collection('assignments').doc(id).get({source: 'server'})).exists) throw {message: 'The database did not delete this activity. Try again.'};
    if (atts.length) await this.deleteFiles(atts.map(f => f.id)).catch(() => {});
  },
  updateAssignment(id, patch) { return this.fs.collection('assignments').doc(id).update(patch); },
  async getSetting(id) { const d = await this.fs.collection('settings').doc(id).get(); return d.exists ? d.data() : null; },
  saveSetting(id, data) { return this.fs.collection('settings').doc(id).set(data, {merge: true}); },
  async listCatalog() { const s = await this.fs.collection('catalog').get(); return s.docs.map(d => ({id: d.id, ...d.data()})); },
  async saveCatalog(id, data) { const ref = id ? this.fs.collection('catalog').doc(id) : this.fs.collection('catalog').doc(); await ref.set(data); return ref.id; },
  async deleteCatalog(id) { const d = await this.fs.collection('catalog').doc(id).get(); const atts = d.exists ? (d.data().attachments || []) : []; await this.fs.collection('catalog').doc(id).delete(); if (atts.length) await this.deleteFiles(atts.map(f => f.id)).catch(() => {}); },
  /* Files are kept in Firestore in 700 KB pieces (Firebase Storage needs the paid plan). */
  async uploadFile(file, onPart) {
    const buf = new Uint8Array(await file.arrayBuffer()); const CH = 700000; const n = Math.max(1, Math.ceil(buf.length / CH));
    const ref = this.fs.collection('files').doc(); const id = ref.id;
    for (let i = 0; i < n; i++) { onPart && onPart(i + 1, n); await this.fs.collection('fileChunks').doc(id + '_' + i).set({fileId: id, i, data: b64(buf.subarray(i * CH, (i + 1) * CH))}); }
    const meta = {name: file.name, type: file.type || 'application/octet-stream', size: buf.length, chunks: n, uploadedBy: ME.uid, createdAt: Date.now()};
    await ref.set(meta); return {id, name: meta.name, size: meta.size, type: meta.type};
  },
  async downloadFile(id) {
    const m = await this.fs.collection('files').doc(id).get(); if (!m.exists) throw {message: 'This file no longer exists.'}; const meta = m.data(); const parts = [];
    for (let i = 0; i < meta.chunks; i++) { const d = await this.fs.collection('fileChunks').doc(id + '_' + i).get(); parts.push(unb64(d.data().data)); }
    return new Blob(parts, {type: meta.type});
  },
  async deleteFiles(ids) {
    for (const id of ids) { const m = await this.fs.collection('files').doc(id).get(); const n = m.exists ? m.data().chunks : 0; const b = this.fs.batch(); for (let i = 0; i < n; i++) b.delete(this.fs.collection('fileChunks').doc(id + '_' + i)); b.delete(this.fs.collection('files').doc(id)); await b.commit(); }
  },
  async listSubmissions(f = {}) { let q = this.fs.collection('submissions'); if (f.studentId) q = q.where('studentId', '==', f.studentId); if (f.assignmentId) q = q.where('assignmentId', '==', f.assignmentId); if (f.member) q = q.where('members', 'array-contains', f.member); const s = await q.get(); return s.docs.map(d => { const x = d.data(); return {id: d.id, ...x, submittedAt: x.serverAt?.toMillis ? x.serverAt.toMillis() : x.submittedAt}; }); },
  /* serverAt is the server's clock, so a wrong date on a student's device cannot hide a late submission */
  saveSubmission(id, data) { return this.fs.collection('submissions').doc(id).set({...data, serverAt: firebase.firestore.FieldValue.serverTimestamp()}, {merge: true}); },
  deleteSubmission(id) { return this.fs.collection('submissions').doc(id).delete(); },
  gradeSubmission(id, patch) { return this.fs.collection('submissions').doc(id).update(patch); }
};

const API = FB_OK ? Fire : Demo;
let ME = null;

/* ---------- helpers on assignments ---------- */
const CATALOG = [...TASKS.map(t => ({id: t.id, label: (t.kind === 'Assignment' ? 'A' + t.num : t.kind === 'Micro project' ? 'MP' + t.num : 'Other') + ' · ' + t.nav, title: t.title, task: t.task, co: t.co, group: t.kind === 'Micro project', marks: t.kind === 'Micro project' ? 25 : 10})),
  ...BANK.map((b, i) => ({id: b.id, link: '', label: 'Bank ' + (i + 1) + ' · ' + b.co + ' · ' + short(b.t, 48), title: short(b.t, 80), task: b.t, co: [b.co], group: false, marks: 10}))];
CATALOG.forEach(c => { if (c.link === undefined) c.link = c.id; });
const catalogItem = id => CATALOG.find(c => c.id === id);
/* micro-project groups (formed by the teacher), cached after sign-in */
let GROUPS = [], groupsLoaded = false;
async function refreshGroups() { try { GROUPS = (await API.listGroups()).sort((a, b) => String(a.batch).localeCompare(String(b.batch)) || String(a.name).localeCompare(String(b.name), undefined, {numeric: true})); } catch { GROUPS = []; } groupsLoaded = true;
  /* a micro project added to the list after this student signed in: load the list again */
  const g = !isStaff(ME) && catalogLoaded && myGroup(ME); if (g && g.mp && g.mp !== 'custom' && !mpItem(g.mp)) await refreshCatalog();
  return GROUPS; }
const myGroup = u => u && GROUPS.find(g => (g.members || []).includes(u.uid));
/* which groups a micro-project activity reaches: all groups, groups of one batch, or selected groups */
const groupTargeted = (a, g) => { const t = a.target; if (!t || t.type === 'all') return true; if (t.type === 'batch') return (g.batch || '').trim().toLowerCase() === (t.batch || '').trim().toLowerCase(); if (t.type === 'groups') return (t.groupIds || []).includes(g.id); if (t.type === 'students') return (g.members || []).some(id => (t.studentIds || []).includes(id)); return false; };
/* whether an activity is allotted to student u: individual activities by target, micro-projects through u's group */
const targets = (a, u) => { if (a.group) { const g = myGroup(u); return !!g && groupTargeted(a, g); } const t = a.target; return !t || t.type === 'all' || (t.type === 'batch' && (u.batch || '').trim().toLowerCase() === (t.batch || '').trim().toLowerCase()) || (t.type === 'students' && (t.studentIds || []).includes(u.uid)); };
const targetLabel = a => { const t = a.target, w = a.group ? 'groups' : 'students'; return !t || t.type === 'all' ? 'All ' + w : t.type === 'batch' ? batchText(t.batch) : t.type === 'groups' ? (t.groupIds || []).length + ' selected groups' : (t.studentIds || []).length + ' selected students'; };
/* this student's submission for each activity: their own, or their group's for a micro-project */
async function mySubMap(as) {
  const [ind, grp] = await Promise.all([API.listSubmissions({studentId: ME.uid}), API.listSubmissions({member: ME.uid})]); const g = myGroup(ME); const m = {};
  for (const a of as) m[a.id] = a.group ? (g ? grp.find(s => s.id === a.id + '_' + g.id) : null) : ind.find(s => s.assignmentId === a.id);
  return m;
}
/* Students see only the notes and labs of what their teacher allotted: the lab linked to each
   allotted activity, and the lab of the micro project allotted to their group. */
let ACCESS = {labs: new Set()};
async function refreshAccess() {
  const labs = new Set();
  try {
    const as = await API.listAssignments(); const g = myGroup(ME); const gl = g ? mpItem(g.mp)?.lab : '';
    if (gl) labs.add(gl);
    for (const a of as) { if (!targets(a, ME)) continue; const lab = a.group ? gl : catalogItem(a.taskId)?.link; if (lab && VIEWS[lab]) labs.add(lab); }
  } catch {}
  ACCESS = {labs}; return ACCESS;
}
/* built-in lab pages are switched off: the app shows only what the admin uploads */
const canOpen = id => false;
const lockedHtml = () => `<div class="wrap"><header class="vhead"><div class="eyebrow"><span>Not available</span></div><h1>This page is not available</h1><p class="lede">${isStaff(ME) ? 'Assignments and micro projects come only from the list the admin uploads.' : 'Everything allotted to you by your teacher is under My activities.'}</p><div class="row"><a class="btn primary" href="#home">${isStaff(ME) ? 'Go to the dashboard' : 'Go to my activities'}</a></div></header></div>`;
function subState(a, s, uid = ME?.uid) {
  if (s?.status === 'graded') { const m = uid ? marksOf(a, s, uid) : null; return {k: 'graded', label: m === null ? 'Evaluated' : `Evaluated ${m}/${a.maxMarks}`, chip: 'ok'}; }
  if (s?.status === 'returned') return {k: 'returned', label: 'Returned: resubmit', chip: 'bad'};
  if (s?.status === 'submitted') return {k: 'submitted', label: 'Submitted', chip: 'key'};
  if (notOpen(a)) return {k: 'upcoming', label: 'Not open yet', chip: ''};
  if (overdue(a)) return {k: 'late', label: 'Deadline passed', chip: 'bad'};
  return {k: 'todo', label: 'Not submitted', chip: ''};
}
const roleChip = r => `<span class="role ${esc(r)}">${esc(r)}</span>`;
const coChips = co => (co || []).map(c => `<span class="chip co" title="${esc(CO[c] || '')}">${esc(c)}</span>`).join('');
const loading = (main, what) => { main.innerHTML = `<div class="wrap"><div class="empty">Loading ${what}…</div></div>`; };
function failed(main, e) { main.innerHTML = `<div class="wrap"><div class="verdict bad">${esc(errMsg(e))}</div><div class="row"><button class="btn" onclick="route()">Try again</button></div></div>`; }
/* two-step delete: first click asks, second click (within 5 s) runs */
function twoStep(btn, ask, run) {
  btn.addEventListener('click', async () => {
    if (btn.dataset.confirm !== '1') { const was = btn.textContent; btn.style.width = btn.getBoundingClientRect().width + 'px'; btn.style.whiteSpace = 'normal'; btn.dataset.confirm = '1'; btn.dataset.was = was; btn.textContent = ask; btn.classList.add('danger'); setTimeout(() => { if (btn.isConnected && btn.dataset.confirm === '1') { btn.dataset.confirm = ''; btn.textContent = btn.dataset.was; btn.classList.remove('danger'); btn.style.width = btn.style.whiteSpace = ''; } }, 8000); return; }
    btn.dataset.confirm = ''; btn.disabled = true; const at = btn.closest('.actrow, .row') || btn.parentNode; at.nextElementSibling?.classList.contains('steperr') && at.nextElementSibling.remove();
    try { await run(); } catch (e) { const m = 'Not done: ' + errMsg(e) + (e?.code && !ERR[e.code] ? ' (' + e.code + ')' : ''); console.error(e); toast(m); if (at.isConnected) at.insertAdjacentHTML('afterend', `<div class="verdict bad small steperr" role="alert"><span>${esc(m)}</span></div>`); btn.disabled = false; btn.textContent = btn.dataset.was; btn.classList.remove('danger'); btn.style.width = btn.style.whiteSpace = ''; }
  });
}
/* ---------- activity files and links uploaded by teachers ---------- */
const MAX_FILE = 5 * 1048576, MAX_FILES = 5;
const FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.c,.cpp,.py,.zip,.png,.jpg,.jpeg';
const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
function checkFiles(files, already = 0) {
  if (files.length + already > MAX_FILES) return `Attach at most ${MAX_FILES} files per activity.`;
  const big = files.find(f => f.size > MAX_FILE); if (big) return `"${big.name}" is ${fmtSize(big.size)}. Each file can be at most 5 MB; for bigger files paste a Google Drive link instead.`;
  const empty = files.find(f => !f.size); if (empty) return `"${empty.name}" is empty.`;
  return '';
}
async function uploadAll(files, show) { const out = []; for (let i = 0; i < files.length; i++) { show(`Uploading ${files[i].name} (${i + 1} of ${files.length})…`); out.push(await API.uploadFile(files[i], (p, n) => n > 1 && show(`Uploading ${files[i].name} (${i + 1} of ${files.length}, part ${p} of ${n})…`))); } return out; }
const parseLinks = txt => txt.split(/\s+/).map(s => s.trim()).filter(Boolean);
function attachmentsHtml(a, staff, title) {
  const files = a.attachments || [], links = a.links || [];
  if (!files.length && !links.length && !staff) return '';
  return `<div class="card stack"${title ? '' : ' id="attBox"'}><h3>${esc(title || (staff ? 'Extra files and links from teachers' : 'Files and links for this activity'))}</h3>
    ${files.length || links.length ? `<ul class="attlist">${files.map(f => `<li><span class="attname">${esc(f.name)}</span><span class="small muted">${esc(fmtSize(f.size))}</span><span class="row" style="gap:6px">${/pdf|image/.test(f.type) ? `<button class="btn sm" data-attopen="${esc(f.id)}">Open</button>` : ''}<button class="btn sm" data-attdl="${esc(f.id)}">Download</button>${staff ? `<button class="btn sm del" data-attrm="${esc(f.id)}">Remove</button>` : ''}</span></li>`).join('')}${links.map((l, i) => `<li><a class="attname" href="${esc(safeUrl(l))}" target="_blank" rel="noopener noreferrer">${esc(short(l, 70))}</a><span class="small muted">Link</span>${staff ? `<span class="row"><button class="btn sm del" data-linkrm="${i}">Remove</button></span>` : ''}</li>`).join('')}</ul>` : '<p class="small muted">No files or links yet.</p>'}
    ${staff ? `<div class="grid2"><label class="f">Add files (PDF, Word, PPT, images, ZIP; up to 5 MB each)<input type="file" id="attAdd" multiple accept="${FILE_ACCEPT}"></label><label class="f">Add a link<span class="row" style="flex-wrap:nowrap;gap:6px"><input type="url" id="attLink" placeholder="https://drive.google.com/…"><button class="btn sm" type="button" id="attLinkBtn">Add</button></span></label></div><div class="small muted" id="attMsg"></div>` : ''}</div>`;
}
async function openAttachment(f, mode) {
  const w = mode === 'open' ? window.open('', '_blank') : null;
  if (w) { try { w.document.write('<p style="font:16px system-ui;padding:24px">Opening ' + esc(f.name) + '…</p>'); } catch {} }
  try { const blob = await API.downloadFile(f.id); if (w && !w.closed) w.location.href = URL.createObjectURL(blob); else await saveFile(f.name, blob); }
  catch (e) { if (w && !w.closed) w.close(); toast(errMsg(e)); }
}
/* wire the file list: downloads for everyone; add/remove for staff (saves on the activity) */
function wireAttachments(a, staff, rerender, extraFiles = []) {
  const find = id => [...(a.attachments || []), ...extraFiles].find(f => f.id === id);
  $$('[data-attopen]').forEach(b => b.onclick = () => openAttachment(find(b.dataset.attopen), 'open'));
  $$('[data-attdl]').forEach(b => b.onclick = () => openAttachment(find(b.dataset.attdl), 'download'));
  if (!staff) return;
  const msg = t => { const m = $('#attMsg'); if (m) m.textContent = t; };
  const save = async patch => { await API.updateAssignment(a.id, patch); Object.assign(a, patch); rerender(); };
  $$('[data-attrm]').forEach(b => twoStep(b, 'Confirm remove', async () => { const id = b.dataset.attrm; await API.deleteFiles([id]); await save({attachments: (a.attachments || []).filter(f => f.id !== id)}); toast('File removed.'); }));
  $$('[data-linkrm]').forEach(b => twoStep(b, 'Confirm remove', async () => { const i = +b.dataset.linkrm; await save({links: (a.links || []).filter((_, j) => j !== i)}); toast('Link removed.'); }));
  $('#attAdd')?.addEventListener('change', async e => {
    const files = [...e.target.files]; const err = checkFiles(files, (a.attachments || []).length); if (err) { msg(err); e.target.value = ''; return; }
    e.target.disabled = true;
    try { const up = await uploadAll(files, msg); await save({attachments: [...(a.attachments || []), ...up]}); toast(up.length === 1 ? 'File added. Students can see it now.' : up.length + ' files added. Students can see them now.'); }
    catch (er) { msg(errMsg(er)); e.target.disabled = false; }
  });
  $('#attLinkBtn')?.addEventListener('click', async () => { const v = $('#attLink').value.trim(); if (!safeUrl(v)) { msg('The link must start with https://'); return; } try { await save({links: [...(a.links || []), v]}); toast('Link added.'); } catch (er) { msg(errMsg(er)); } });
}
function csvDownload(name, rows) { const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"'; return saveFile(name, rows.map(r => r.map(q).join(',')).join('\r\n')); }

/* Downloads outside Claude: a normal browser download */
async function saveFile(filename, data) {
  if (dl) { try { await dl.save({filename, data}); return true; } catch (e) { if (!['cancelled', 'declined', 'dismissed'].includes(e?.code)) toast('Could not save the file.'); return false; } }
  const blob = data instanceof Blob ? data : new Blob([data], {type: 'text/plain;charset=utf-8'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); return true;
}

/* ---------- LMS views ---------- */
const LMS = {};
/* reload the screen at the moment an activity opens, if the student is still on it */
let openTimer;
function routeAt(t) { clearTimeout(openTimer); const d = t - Date.now(), h = location.hash; if (d > 0 && d < 864e5) openTimer = setTimeout(() => { if (location.hash === h) route(); }, d + 500); }
const daysLeft = a => { if (!a.due) return ''; if (overdue(a)) return 'deadline passed'; const d = Math.round((new Date(a.due + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5); return d < 0 ? 'deadline passed' : d === 0 ? 'due today' : d === 1 ? '1 day left' : d + ' days left'; };

/* Student dashboard */
/* the dates of one activity, shown just below it in the student's list */
const taskWhen = (a, k) => `<div class="taskwhen">${a.openAt ? `<span>${notOpen(a) ? 'Opens' : 'Opened'} <b>${esc(fmtWhen(a.openAt))}</b></span>` : ''}<span>Submit up to <b>${esc(fmtDue(a))}</b></span>${['todo', 'late', 'upcoming'].includes(k) ? '<span>After that: marked <b>Late</b></span>' : ''}</div>`;
async function studentHome(main) {
  loading(main, 'your activities'); await refreshGroups();
  const as = await API.listAssignments();
  const mine = as.filter(a => targets(a, ME)); const sm = await mySubMap(mine);
  const st = mine.map(a => ({a, s: sm[a.id], st: subState(a, sm[a.id])}));
  const order = {returned: 0, todo: 1, late: 2, upcoming: 3, submitted: 4, graded: 5}; st.sort((x, y) => order[x.st.k] - order[y.st.k] || dueMs(x.a) - dueMs(y.a));
  const nextOpen = Math.min(...st.filter(x => x.st.k === 'upcoming').map(x => x.a.openAt));
  const g = myGroup(ME); const C = marksheetFor(ME, mine, Object.values(sm).filter(Boolean)).conv;
  const late = st.filter(x => x.st.k === 'late').length;
  main.innerHTML = `<div class="wrap">
    <header class="vhead"><h1>Hello, ${esc((ME.name || 'student').split(' ')[0])}</h1>${ME.batch && ME.enrol ? '' : `<p class="lede">Add your ${[!ME.enrol && 'enrolment number', !ME.batch && 'batch'].filter(Boolean).join(' and ')} in <a href="#profile">My profile</a>.</p>`}</header>
    <div class="stats"><div class="stat"><b>${st.filter(x => ['todo', 'returned'].includes(x.st.k)).length}</b><span>To submit</span></div>${late ? `<div class="stat warn"><b>${late}</b><span>Deadline passed</span></div>` : ''}<div class="stat"><b>${st.filter(x => x.st.k === 'submitted').length}</b><span>Awaiting marks</span></div><a class="stat statlink" href="#marksheet"><b>${C.final}<small>/${FINAL_OUT_OF}</small></b><span>My marks ›</span></a></div>
    ${g ? `<a class="card strip" href="#mygroup"><span class="small muted">My group</span><b>${esc(g.name)}</b><span class="small muted strip-mp">${esc(groupMpText(mpShown(g, mine.some(a => a.group)), 70))}</span><span class="go">›</span></a>` : ''}
    ${sec('', 'My activities', st.length ? `<div class="tasklist">${st.map(({a, s, st}) => `<div class="taskrow s-${st.k}"><div><h3>${esc(actTitle(a, g))}</h3><div class="meta">${kindChip(a)}${a.group ? '<span>Group work · individual marks</span>' : ''}${['todo', 'returned'].includes(st.k) ? `<span>${a.group ? '· ' : ''}${daysLeft(a)}</span>` : ''}${(a.attachments || []).length + (a.links || []).length ? `<span>· ${(a.attachments || []).length + (a.links || []).length} file${(a.attachments || []).length + (a.links || []).length === 1 ? '' : 's'}</span>` : ''}${isLate(a, s) ? '<span class="chip bad">Late</span>' : ''}</div>${taskWhen(a, st.k)}</div><div class="row"><span class="chip ${st.chip}">${esc(st.label)}</span>${st.k === 'upcoming' ? '' : `<a class="btn ${['todo', 'late', 'returned'].includes(st.k) ? 'primary' : ''}" href="#work-${esc(a.id)}">${st.k === 'todo' ? 'Submit' : st.k === 'late' ? 'Submit late' : st.k === 'returned' ? 'Resubmit' : 'View'}</a>`}</div></div>`).join('')}</div>`
      : `<div class="empty">No activities allotted to you yet. They appear here when your teacher allots them.</div>`)}
  </div>`;
  routeAt(nextOpen);
}

/* online course choice: NIS-1..3 cards (platform from the course link) or another course with a platform */
const platformOf = link => /skillindiadigital/i.test(link || '') ? 'Skill India Digital' : /alison/i.test(link || '') ? 'Alison' : /onlinecourses\.nptel|swayam/i.test(link || '') ? 'NPTEL / SWAYAM' : 'Online course';
function courseChoice(S) {
  const pick = $('input[name=cK6]:checked')?.value ?? null, c = S.courses.find(x => x.code === pick);
  return {pick, k6course: c ? c.code : '', platform: c ? platformOf(c.link) : ($('input[name=cPlat]:checked')?.value || '')};
}
function wireCourseChoice(S, locked) {
  const sync = () => { const pick = $('input[name=cK6]:checked')?.value, c = S.courses.find(x => x.code === pick);
    $('#cPlatBox').hidden = !!c; const n = $('#cName');
    if (c) { if (!locked) n.value = c.name || n.value; n.readOnly = locked || !!c.name; }   // the course name fills in from the college list
    else { if (!locked && S.courses.some(x => x.name && x.name === n.value)) n.value = ''; n.readOnly = locked; } };
  $$('input[name=cK6]').forEach(r => r.addEventListener('change', sync)); sync();
}

/* Student: one activity */
async function workView(main, id) {
  loading(main, 'the activity'); await refreshGroups();
  const as = await API.listAssignments(); const a = as.find(x => x.id === id);
  if (!a || (!targets(a, ME) && !isStaff(ME))) { main.innerHTML = `<div class="wrap"><div class="empty">This activity was not found or is not allotted to you. <a href="#home">Back to my activities</a></div></div>`; return; }
  const K = kindOf(a); const g = a.group ? myGroup(ME) : null;
  const s = (await mySubMap([a]))[a.id]; const st = subState(a, s); const locked = !!s && s.status !== 'returned'; // one submission only; the teacher reopens it with Return for resubmission
  if (!s && notOpen(a) && !isStaff(ME)) { // question, files and form stay hidden until the start
    main.innerHTML = `<div class="wrap"><header class="vhead"><div class="eyebrow"><a href="#home">My activities</a></div><h1>${esc(actTitle(a, g, 300))}</h1><div class="row small muted"><span>${esc(KINDS[K].label)}</span><span>· Maximum marks <b>${esc(String(a.maxMarks))}</b></span><span>· Allotted by ${esc(a.createdByName || '')}</span></div></header>
      <div class="card stack opensoon"><span class="small muted">Not open yet</span><h2>Opens ${esc(fmtWhen(a.openAt))}</h2><p>You can see the question and submit from then until <b>${esc(fmtDue(a))}</b>. After that, your submission is marked Late.</p></div></div>`;
    return routeAt(a.openAt);
  }
  const headHtml = `<header class="vhead"><div class="eyebrow"><a href="#home">My activities</a><span>›</span>${kindChip(a)}<span class="chip">${esc(KINDS[K].who)}</span>${coChips(a.co)}</div><h1>${esc(actTitle(a, g, 300))}</h1><p class="task">${esc(a.instructions)}</p>`;
  if (a.group && !g) { main.innerHTML = `<div class="wrap">${headHtml}</header><div class="verdict idle">This is a group activity, and your teacher has not added you to a micro-project group yet.</div></div>`; return; }
  const K6S = K === 'course' ? k6Settings(await API.getSetting('k6').catch(() => null)) : null;
  const mp = g ? mpItem(g.mp) : null; const lab = '';
  /* files from the admin's list (the assignment, or the group's micro project) plus the teacher's own */
  const src0 = a.group ? mp : CATALOG_ITEMS.find(i => i.id === a.catalogId);
  const fileView = {attachments: [...(src0?.attachments || []), ...(a.attachments || [])], links: [...(src0?.links || []), ...(a.links || [])]};
  const dkey = 'draft:' + id + ':' + ME.uid; const draft = store.get(dkey, null);
  const src = s && s.status !== 'returned' ? s : {...(s || {}), ...(draft || {})};
  const v = k => esc(src[k] ?? ''); const ro = locked ? 'readonly' : '', dis = locked ? 'disabled' : '';
  const tools = src.aiTools || [];
  const aiBlock = `<fieldset class="card stack aibox"><legend><span class="req">AI declaration</span></legend>
      <p class="small muted">Tick every AI tool you used for this ${K === 'microproject' ? 'micro-project' : 'assignment'}, for example GitHub Copilot in VS Code or on github.com, or a chat assistant. Using AI is allowed; not declaring it is not.</p>
      <div class="row">${AI_TOOLS.map(t => `<label class="row small"><input type="checkbox" data-ai="${esc(t)}" ${tools.includes(t) ? 'checked' : ''} ${dis}> ${esc(t)}</label>`).join('')}</div>
      <label class="row small"><input type="checkbox" id="wAiNone" ${src.aiNone ? 'checked' : ''} ${dis}> I did not use any AI tool</label>
      <label class="f" id="wAiHow">How did you use AI? Which prompts, what it produced, and what you checked or changed yourself<textarea id="wAi" rows="3" ${ro} placeholder="e.g. Used GitHub Copilot to suggest the C function for rail fence encryption; tested it with 5 inputs and fixed the zig-zag index bug myself.">${v('aiLog')}</textarea></label></fieldset>`;
  const fields = K === 'course' ? `
      <div class="f"><span class="req">Choose your online course</span><div class="pickgrid" role="radiogroup">${K6S.courses.map(c => `<label class="pick"><input type="radio" name="cK6" value="${esc(c.code)}"${src.k6course === c.code ? ' checked' : ''} ${dis}><b>${esc(c.code)}</b><span class="small muted">${esc(c.name || platformOf(c.link))}</span>${safeUrl(c.link) ? `<a class="small" href="${esc(safeUrl(c.link))}" target="_blank" rel="noopener noreferrer">Open course ↗</a>` : ''}</label>`).join('')}<label class="pick"><input type="radio" name="cK6" value="other"${s && !src.k6course ? ' checked' : ''} ${dis}><b>Another course</b><span class="small muted">Any platform</span></label></div></div>
      <div class="f" id="cPlatBox"><span class="req">Platform</span><div class="chipgroup" role="radiogroup">${PLATFORMS.map(p => `<label class="chippick"><input type="radio" name="cPlat" value="${esc(p)}"${(src.platform || PLATFORMS[0]) === p ? ' checked' : ''} ${dis}><span>${esc(p)}</span></label>`).join('')}</div></div>
      <label class="f"><span class="req">Course name</span><input type="text" id="cName" ${ro} value="${v('courseName')}" maxlength="200" placeholder="e.g. Introduction to Cyber Security"></label>
      <div class="grid3"><label class="f"><span class="req">Completed on</span><input type="date" id="cDate" ${ro} value="${v('completedOn')}"></label><label class="f"><span class="req">Certificate link</span><input type="url" id="cUrl" ${ro} value="${v('certUrl')}" placeholder="https://"></label><label class="f">Certificate ID<input type="text" id="cId" ${ro} value="${v('certId')}" maxlength="80"></label></div>
      <label class="f">What did you learn? (optional)<textarea id="wAnswer" rows="4" ${ro}>${v('answer')}</textarea></label>`
    : `<label class="f"><span class="req">${K === 'microproject' ? 'Summary of your micro-project: aim, method, results' : 'Your answer'}</span><textarea id="wAnswer" rows="${K === 'microproject' ? 8 : 12}" ${ro} placeholder="Write in your own words. You can paste lab outputs such as ciphertexts, keys or PSNR values.">${v('answer')}</textarea></label>
      <div class="grid2"><label class="f"><span>${K === 'microproject' ? '<span class="req">Report link</span>' : 'Report or file link'} (Google Drive, OneDrive)</span><input type="url" id="wLink" ${ro} value="${v('link')}" placeholder="https://"></label><label class="f">GitHub repository${K === 'microproject' ? ' (code, if any)' : ''}<input type="url" id="wRepo" ${ro} value="${v('repo')}" placeholder="https://github.com/username/repository"></label></div>
      ${aiBlock}`;
  main.innerHTML = `<div class="wrap">${headHtml}
      <div class="row small muted"><span>${a.openAt ? `Opened ${esc(fmtWhen(a.openAt))} · ` : ''}Deadline <b>${esc(fmtDue(a))}</b>${!s || s.status === 'returned' ? ' (' + daysLeft(a) + ')' : ''}</span><span>· Maximum marks <b>${esc(String(a.maxMarks))}</b></span><span>· Allotted by ${esc(a.createdByName || '')}</span></div>
      ${lab ? `<div class="row"><a class="btn" href="#${esc(lab)}">Open the related notes, lab and AI prompts</a></div>` : ''}</header>
    ${attachmentsHtml(fileView, false)}
    ${a.group ? `<div class="ailog">${mp?.description ? `<div style="white-space:pre-wrap;margin-bottom:6px">${esc(mp.description)}</div>` : ''}<span class="small"><b>${esc(g.name)}</b>: ${esc((g.memberInfo || []).map(m => m.name).join(', '))}. Any member can submit for the group.${s?.submittedByName ? ' Last submitted by ' + esc(s.submittedByName) + '.' : ''}</span>
      <br><span class="small"><b>Marked individually.</b> Your marks: attendance ${esc(String(attMax(a)))} + your part ${esc(String(subMax(a)))} = ${esc(String(a.maxMarks))}. Sessions attended: <b>${esc(attText(attOf(a, ME.uid)))}</b>${attOf(a, ME.uid).total ? ` (${esc(String(attOf(a, ME.uid).marks))}/${esc(String(attMax(a)))} marks)` : ''}.</span></div>` : ''}
    ${s?.status === 'graded' && marksOf(a, s, ME.uid) !== null ? `<div class="feedback"><span class="small muted">Your marks</span><span class="marksbig">${esc(String(marksOf(a, s, ME.uid)))} / ${esc(String(a.maxMarks))}</span>${a.group && s.memberMarks ? `<span class="small">Attendance ${esc(String(attOf(a, ME.uid).marks))}/${esc(String(attMax(a)))} (${esc(attText(attOf(a, ME.uid)))} sessions) + own part ${esc(String(subOf(a, s, ME.uid)))}/${esc(String(subMax(a)))}</span>` : ''}${s.feedback ? `<b>Teacher's feedback</b><div style="white-space:pre-wrap">${esc(s.feedback)}</div>` : ''}<span class="small muted">Evaluated ${esc(fmtTime(s.gradedAt))}${s.gradedByName ? ' by ' + esc(s.gradedByName) : ''}</span></div>` : ''}
    ${s?.status === 'returned' ? `<div class="feedback ret"><b>Returned for resubmission</b><div style="white-space:pre-wrap">${esc(s.feedback || 'Please revise and resubmit.')}</div></div>` : ''}
    ${s?.status === 'submitted' ? `<div class="verdict ok">Submitted ${esc(fmtTime(s.submittedAt))}.${isLate(a, s) ? ' <span class="chip bad">Late</span>' : ''} If you need to change it, ask your teacher to return it for resubmission.</div>` : ''}
    ${!locked && overdue(a) ? '<div class="verdict bad">The deadline has passed. You can still submit, but it will be marked late.</div>' : ''}
    ${sec(locked ? 'Your submission' : 'Submit', locked ? 'What you submitted' : (K === 'course' ? 'Course details' : 'Your submission'), `<form class="card stack" id="subForm" novalidate>${fields}
      ${locked ? '' : `<label class="row small" style="flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" id="wDecl" style="margin-top:3px"> <span>${K === 'course' ? 'I completed this course myself and the certificate is mine.' : K === 'microproject' ? 'Our group did this work ourselves, and all AI help is declared above.' : 'I wrote this myself, and all AI help is declared above.'}</span></label>
      <div class="row"><button class="btn primary" type="submit" id="wSubmit">${s ? 'Resubmit' : overdue(a) ? 'Submit late' : 'Submit'}</button><span class="small muted" id="wDraft">${draft && (!s || s.status === 'returned') ? 'Draft restored from this browser.' : ''}</span></div>`}
      <div class="verdict bad" id="wErr" hidden></div></form>`)}
  </div>`;
  wireAttachments(fileView, false);
  const noneBox = $('#wAiNone'); const syncAi = () => { if (!noneBox) return; const any = $$('[data-ai]').some(c => c.checked); if (noneBox.checked && any) $$('[data-ai]').forEach(c => c.checked = false); $('#wAiHow').hidden = noneBox.checked; };
  if (noneBox && !locked) { noneBox.onchange = syncAi; $$('[data-ai]').forEach(c => c.addEventListener('change', () => { if (c.checked) noneBox.checked = false; syncAi(); })); }
  syncAi();
  if (K === 'course') wireCourseChoice(K6S, locked);
  if (locked) return;
  const collect = () => K === 'course' ? {...courseChoice(K6S), courseName: $('#cName').value.trim(), completedOn: $('#cDate').value, certUrl: $('#cUrl').value.trim(), certId: $('#cId').value.trim(), answer: $('#wAnswer').value.trim()}
    : {answer: $('#wAnswer').value.trim(), link: $('#wLink').value.trim(), repo: $('#wRepo').value.trim(), aiTools: $$('[data-ai]').filter(c => c.checked).map(c => c.dataset.ai), aiNone: $('#wAiNone').checked, aiLog: $('#wAi').value.trim()};
  const f = $('#subForm'); let t;
  f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { if (!f.isConnected) return; store.set(dkey, collect()); $('#wDraft').textContent = 'Draft saved in this browser.'; }, 600); });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#wErr'); err.hidden = true; const fail = m => { err.textContent = m; err.hidden = false; err.scrollIntoView({block: 'center'}); };
    const d = collect();
    if (K === 'course') {
      if (d.pick === null) return fail('Choose your online course (NIS-1, NIS-2, NIS-3 or another course).');
      delete d.pick;
      if (!d.courseName) return fail('Enter the course name.');
      if (!d.completedOn) return fail('Enter the date you completed the course.');
      if (!safeUrl(d.certUrl)) return fail('Add a link to your certificate starting with https:// (for example a Google Drive link set to "anyone with the link").');
    } else {
      if (!d.answer && !d.link && !d.repo) return fail('Write your answer or add a link to your work.');
      if (K === 'microproject' && !d.link) return fail('Add the link to your group\'s micro-project report.');
      if (d.link && !safeUrl(d.link)) return fail('The report link must start with https://');
      if (d.repo && !/^https:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+/i.test(d.repo)) return fail('The GitHub link should look like https://github.com/username/repository');
      if (!d.aiTools.length && !d.aiNone) return fail('Complete the AI declaration: tick the AI tools you used, or tick "I did not use any AI tool".');
      if (d.aiTools.length && d.aiLog.length < 15) return fail('Describe briefly how you used the AI tools you ticked.');
      if (d.aiNone) d.aiLog = '';
      if (d.answer.length > 60000) return fail('The answer is too long. Put long reports in a linked file instead.');
    }
    if (!$('#wDecl').checked) return fail('Tick the declaration to submit.');
    const b = $('#wSubmit'); b.disabled = true; b.textContent = 'Submitting…';
    try {
      const now = (await mySubMap([a]))[a.id]; // someone in the group may have submitted meanwhile
      if (now && now.status !== 'returned') { toast(a.group ? 'Your group has already submitted this.' : 'Already submitted.'); return route(); }
      const common = {...d, assignmentId: id, kind: K, status: 'submitted', submittedAt: Date.now()};
      if (a.group) await API.saveSubmission(id + '_' + g.id, {...common, groupId: g.id, groupName: g.name, batch: g.batch || '', members: g.members, submittedBy: ME.uid, submittedByName: ME.name || ME.email});
      else await API.saveSubmission(id + '_' + ME.uid, {...common, studentId: ME.uid, studentName: ME.name || '', roll: ME.roll || '', batch: ME.batch || ''});
      try { localStorage.removeItem('nis:' + dkey); } catch {}
      toast(overdue(a) ? 'Submitted after the deadline: marked Late.' : 'Submitted. Your teacher can now evaluate it.'); route();
    } catch (er) { fail(er?.code === 'permission-denied' ? 'This could not be submitted. The activity may not be open yet, or it is already submitted. Reload the page and try again.' : errMsg(er)); b.disabled = false; b.textContent = s ? 'Resubmit' : 'Submit'; }
  });
}

/* Teacher dashboard */
async function teacherHome(main) {
  loading(main, 'the dashboard'); await refreshGroups();
  const [as, subs, users] = await Promise.all([API.listAssignments(), API.listSubmissions(), API.listUsers()]);
  const studs = users.filter(u => u.role === 'student'); const have = new Set(users.map(u => u.uid));
  const goneIds = [...new Set(as.flatMap(a => a.group || a.target?.type !== 'students' ? [] : (a.target.studentIds || []).filter(id => !have.has(id))))];
  const removedBy = goneIds.length && ME.role === 'admin' ? Object.fromEntries((await API.listRemoved().catch(() => [])).map(r => [r.uid, r])) : {}; // only the admin may read removed accounts
  const goneText = a => { const ids = a.group || a.target?.type !== 'students' ? [] : (a.target.studentIds || []).filter(id => !have.has(id)); if (!ids.length) return '';
    const named = ids.map(id => removedBy[id]).filter(Boolean).map(r => (r.roll ? r.roll + ' ' : '') + (r.name || r.email || ''));
    return `<br><span class="chip bad" title="These accounts were deleted. Delete the activity, or allot it again to the students you want.">${ids.length} deleted account${ids.length === 1 ? '' : 's'}</span>${named.length ? `<br><span class="muted">${esc(named.join(', '))}</span>` : ''}`; };
  const pending = subs.filter(s => s.status === 'submitted');
  const mineOnly = store.get('mineOnly', false); const list = mineOnly ? as.filter(a => a.createdBy === ME.uid) : as;
  main.innerHTML = `<div class="wrap">
    <header class="vhead"><div class="eyebrow"><span>Teaching</span>${roleChip(ME.role)}</div><h1>Teacher dashboard</h1><p class="lede hint">Allot micro-projects to groups, and assignments and online courses to students, each with a deadline. Evaluate submissions, then print marksheets.</p>
      <div class="row"><a class="btn primary" href="#assign">+ Allot an activity</a></div></header>
    <div class="stats"><div class="stat"><b>${as.length}</b><span>Activities allotted</span></div><div class="stat${pending.length ? ' warn' : ''}"><b>${pending.length}</b><span>Waiting for evaluation</span></div><div class="stat"><b>${GROUPS.length}</b><span>Groups</span></div><div class="stat"><b>${studs.length}</b><span>Students</span></div></div>
    ${sec('Evaluate', 'Waiting for evaluation', pending.length ? `<div class="tw"><table class="t"><thead><tr><th>Student / group</th><th>Activity</th><th>Submitted</th><th></th></tr></thead><tbody>${pending.sort((x, y) => x.submittedAt - y.submittedAt).map(s => { const a = as.find(x => x.id === s.assignmentId); return a ? `<tr><td>${s.groupId ? `<span class="chip">Group</span> ${esc(s.groupName || '')}` : esc(s.roll ? s.roll + ' · ' : '') + esc(s.studentName || '')}<br><span class="small muted">${esc(s.batch || '')}</span></td><td>${kindChip(a)} ${esc(a.title)}</td><td class="small">${esc(fmtTime(s.submittedAt))}${isLate(a, s) ? ' <span class="chip bad">Late</span>' : ''}</td><td><div class="row" style="flex-wrap:nowrap"><a class="btn sm primary" href="#review-${esc(a.id)}" data-pick="${esc(s.groupId || s.studentId)}">Evaluate</a><button class="btn sm del" data-delsub="${esc(s.id)}">Delete</button></div></td></tr>` : ''; }).join('')}</tbody></table></div>` : '<div class="empty">Nothing waiting. New submissions appear here.</div>')}
    ${sec('Activities', 'All allotted activities', `<label class="row small"><input type="checkbox" id="mineOnly" ${mineOnly ? 'checked' : ''}> Show only activities I allotted</label>
      ${list.length ? `<div class="tw"><table class="t"><thead><tr><th>Activity</th><th>Allotted to</th><th>Start and end</th><th class="num">Submitted</th><th class="num">Evaluated</th></tr></thead><tbody>${list.map(a => { const tg = a.group ? GROUPS.filter(g => groupTargeted(a, g)).length : studs.filter(u => targets(a, u)).length; const ss = subs.filter(s => s.assignmentId === a.id); return `<tr><td><b>${esc(a.title)}</b><br><span class="small muted">${kindChip(a)} ${coChips(a.co)} · ${esc(a.createdByName || '')}</span><div class="row actrow"><a class="btn sm" href="#review-${esc(a.id)}">Open and evaluate</a>${a.group ? `<a class="btn sm" href="#sessions-${esc(a.id)}">Attendance (${(a.sessions || []).length})</a>` : ''}<span class="btnpair"><button class="btn sm edit" data-dates="${esc(a.id)}">Edit date and time</button><button class="btn sm del" data-del="${esc(a.id)}">Delete activity</button></span></div></td><td class="small">${esc(targetLabel(a))}<br><span class="muted">${tg} ${a.group ? 'groups' : 'students'}</span>${goneText(a)}</td><td class="small">${a.openAt ? 'Opens ' + esc(fmtWhen(a.openAt)) + '<br>Ends ' : ''}${esc(fmtDue(a))}${notOpen(a) ? ' <span class="chip">Not open yet</span>' : overdue(a) ? ' <span class="chip bad">Passed</span>' : ''}</td><td class="num">${ss.filter(s => s.status !== 'returned').length}/${tg}</td><td class="num">${ss.filter(s => s.status === 'graded').length}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">No activities yet. Start with <a href="#assign">Allot an activity</a>.</div>'}`)}
  </div>`;
  $('#mineOnly').onchange = e => { store.set('mineOnly', e.target.checked); route(); };
  $$('[data-pick]').forEach(b => b.addEventListener('click', () => { pickStudent = b.dataset.pick; }));
  $$('[data-dates]').forEach(b => b.onclick = () => editDates(b.closest('tr'), as.find(a => a.id === b.dataset.dates)));
  $$('[data-del]').forEach(b => twoStep(b, 'Click again to delete', async () => { await API.deleteAssignment(b.dataset.del); toast('Activity and its submissions deleted.'); route(); }));
  $$('[data-delsub]').forEach(b => twoStep(b, 'Confirm delete', async () => { await API.deleteSubmission(b.dataset.delsub); toast('Submission deleted. It can be submitted again.'); route(); }));
}

/* the chosen start and end in words, e.g. "Submit up to 21 Dec 2026, 10:30 am" */
const whenHtml = w => w.error ? `<span>${esc(w.error)}</span>` : `<span>Opens <b>${esc(fmtWhen(w.openAt))}</b></span><span>Submit up to <b>${esc(fmtWhen(w.dueAt))}</b></span><span>After that: marked <b>Late</b></span>`;

/* Teacher dashboard: change an activity's start and end in a row under it (one at a time) */
function editDates(tr, a) {
  const open = $('#datesRow'), same = open?.dataset.id === a.id; open?.remove(); if (same) return;
  const row = document.createElement('tr'); row.id = 'datesRow'; row.dataset.id = a.id;
  row.innerHTML = `<td colspan="${tr.children.length}"><form class="stack datesform" novalidate><b>Date and time of submission: ${esc(a.title)}</b>
    <div class="grid2"><label class="f">Start: opens for students<input type="datetime-local" id="dtOpen" value="${toLocalInput(a.openAt || a.createdAt)}"></label><label class="f">End: submission deadline<input type="datetime-local" id="dtDue" value="${esc(dueInput(a))}"></label></div>
    <div class="indiv" id="dtWhen" aria-live="polite"></div>
    <div class="row"><button class="btn primary" type="submit" id="dtSave">Save</button><button class="btn ghost" type="button" id="dtCancel">Cancel</button></div></form></td>`;
  tr.after(row);
  const read = () => readWindow($('#dtOpen').value, $('#dtDue').value), show = () => { $('#dtWhen').innerHTML = whenHtml(read()); };
  $('#dtOpen').oninput = $('#dtDue').oninput = show; show(); $('#dtDue').focus(); row.scrollIntoView({block: 'nearest'});
  $('#dtCancel').onclick = () => row.remove();
  row.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); const w = read(); if (w.error) return toast(w.error);
    const b = $('#dtSave'), y = scrollY; b.disabled = true;
    try { await API.updateAssignment(a.id, w); toast('Saved. Students can submit up to ' + fmtWhen(w.dueAt) + '.'); if (!row.isConnected) return; await teacherHome($('#view')); scrollTo(0, y); }
    catch (er) { toast(errMsg(er)); b.disabled = false; }
  });
}

/* Teacher: allot an activity */
let assignPrefill = null, pickStudent = null;
async function assignView(main) {
  loading(main, 'students'); await refreshGroups(); await refreshCatalog();
  const users = await API.listUsers(); const studs = users.filter(u => u.role === 'student').sort(byRoll);
  const batches = [...new Set([...studs.map(s => (s.batch || '').trim()), ...GROUPS.map(g => (g.batch || '').trim())].filter(Boolean))].sort();
  const LIST = CATALOG_ITEMS.filter(i => i.kind === 'assignment');
  let pre = assignPrefill; assignPrefill = null;
  /* a lab page's "Allot this assignment" passes the lab id: use the list item for that lab */
  if (pre && !pre.startsWith('cat:') && pre !== 'courses' && pre !== 'microproject') { const c = LIST.find(i => i.lab === pre); pre = c ? 'cat:' + c.id : null; }
  let kind = pre === 'courses' ? 'course' : pre === 'microproject' ? 'microproject' : 'assignment';
  const startDef = toLocalInput(Date.now()), endDef = isoLocal(new Date(Date.now() + 14 * 864e5)) + 'T23:59';
  const MPS = CATALOG_ITEMS.filter(i => i.kind === 'microproject');
  main.innerHTML = `<div class="wrap"><header class="vhead"><div class="eyebrow"><a href="#home">Teacher dashboard</a><span>›</span><span>Allot</span></div><h1>Allot an activity</h1><p class="lede hint">Choose the type, set the deadline and maximum marks, and choose who receives it. Students submit by the deadline you set.</p></header>
    <form class="card stack" id="asForm" novalidate>
      <div class="stack" style="gap:6px"><span class="small" style="font-weight:600;color:var(--muted)">Activity type</span><div class="kindpick">${Object.entries(KINDS).filter(([k]) => k !== 'microproject').concat([['microproject', KINDS.microproject]]).sort((x, y) => ['microproject', 'assignment', 'course'].indexOf(x[0]) - ['microproject', 'assignment', 'course'].indexOf(y[0])).map(([k, K]) => `<div class="kindcell"><label class="kindopt"><input type="radio" name="asKind" value="${k}" ${k === kind ? 'checked' : ''}><b>${K.label}</b><span class="small muted">${K.who}</span></label><div class="kindwhen" data-when="${k}" aria-live="polite"></div></div>`).join('')}</div></div>
      <div class="stack" style="gap:6px"><span class="small" style="font-weight:600;color:var(--muted)">Dates for <span id="asDatesFor"></span></span><div class="grid2"><label class="f"><span class="req">Start: opens for students</span><input type="datetime-local" id="asOpen"></label><label class="f"><span class="req">End: submission deadline</span><input type="datetime-local" id="asDue"></label></div><span class="small muted" id="asDueHint"></span></div>
      <div id="asCatBox" class="stack" style="gap:6px"><label class="f"><span class="req">Assignment from the list</span><select id="asCat">${LIST.length ? '<option value="">Choose an assignment…</option>' : ''}${LIST.map(i => `<option value="cat:${esc(i.id)}">${esc(String(i.no ?? ''))}. ${esc(short(i.title, 110))}${(i.attachments || []).length ? ' (' + i.attachments.length + ' file' + (i.attachments.length === 1 ? '' : 's') + ')' : ''}</option>`).join('')}<option value="">Other: write my own</option></select></label>
        ${LIST.length ? '' : `<span class="small muted">The assignment list is empty. ${ME.role === 'admin' ? 'Upload it under <a href="#catalog">Assignment and micro-project list</a>.' : 'The admin uploads it under Assignment and micro-project list.'}</span>`}</div>
      <label class="f"><span class="req">Title</span><input type="text" id="asTitle" maxlength="160"></label>
      <label class="f"><span class="req">Instructions for students</span><textarea id="asInst" rows="5" maxlength="5000"></textarea></label>
      <div class="card stack" style="background:var(--bg)"><b>Extra files for your class (optional)</b><span class="small muted">Files from the admin's list are shown to students automatically. Add anything extra here; students can open or download it.</span>
        <div class="grid2"><label class="f">Files: PDF, Word, PPT, Excel, images, ZIP (up to ${MAX_FILES} files, 5 MB each)<input type="file" id="asFiles" multiple accept="${FILE_ACCEPT}"></label><label class="f">Links, one per line (Google Drive, YouTube, website)<textarea id="asLinks" rows="2" placeholder="https://drive.google.com/…"></textarea></label></div>
        <div class="small muted" id="asFileInfo"></div></div>
      <div class="stack" style="gap:6px"><span class="small" style="font-weight:600;color:var(--muted)">Course outcomes covered</span><div class="row">${Object.keys(CO).map(c => `<label class="row small" title="${esc(CO[c])}"><input type="checkbox" data-co="${c}"> ${c}</label>`).join('')}</div></div>
      <div class="grid3" id="asMaxBox"><label class="f"><span class="req">Maximum marks</span><input type="number" id="asMax" min="1" max="100" value="10"></label></div>
      <div class="stack" id="asToBox" style="gap:8px"><span class="small" style="font-weight:600;color:var(--muted)">Allot to</span>
        <div class="row"><label class="row small"><input type="radio" name="asT" value="all" checked> <span id="asAllLbl"></span></label><label class="row small"><input type="radio" name="asT" value="batch"> <span id="asBatchLbl"></span></label><label class="row small"><input type="radio" name="asT" value="pick"> <span id="asPickLbl"></span></label></div>
        <div id="asBatchBox" hidden><label class="f">Batch<input type="text" id="asBatch" list="asBatches" placeholder="e.g. Batch-A"><datalist id="asBatches">${[...new Set([...BATCHES, ...batches])].map(b => `<option value="${esc(b)}">`).join('')}</datalist></label></div>
        <div id="asStuBox" hidden class="card" style="max-height:260px;overflow:auto;padding:10px">${studs.length ? studs.map(s => `<label class="row small" style="padding:3px 0"><input type="checkbox" data-stu="${esc(s.uid)}"> ${esc(s.roll ? s.roll + ' · ' : '')}${esc(s.name)} <span class="muted">${esc(s.batch || '')}</span></label>`).join('') : '<span class="muted small">No students have registered yet.</span>'}</div>
        <div id="asGrpBox" hidden class="card" style="max-height:260px;overflow:auto;padding:10px">${GROUPS.length ? GROUPS.map(g => `<label class="row small" style="padding:3px 0"><input type="checkbox" data-grp="${esc(g.id)}"> ${esc(g.name)} <span class="muted">${esc(g.batch || '')} · ${(g.members || []).length} members</span></label>`).join('') : '<span class="muted small">No groups yet. Form them under Groups and micro projects.</span>'}</div>
        <div id="asMpBox" class="stack" style="gap:8px" hidden></div></div>
      <div class="verdict bad" id="asErr" hidden></div>
      <div class="row"><button class="btn primary" type="submit" id="asBtn">Allot activity</button><a class="btn ghost" href="#home">Cancel</a></div>
    </form></div>`;
  const dates = {}; // each activity type keeps its own start and end, shown just below it
  const showWhen = () => {
    dates[kind] = {open: $('#asOpen').value, due: $('#asDue').value};
    $$('[data-when]').forEach(el => { const d = dates[el.dataset.when]; el.innerHTML = d ? whenHtml(readWindow(d.open, d.due)) : '<span>Dates not set yet</span>'; });
  };
  ['#asOpen', '#asDue'].forEach(q => $(q).addEventListener('input', showWhen));
  let lastDefault = '';
  const setKind = k => {
    const prevKind = kind; kind = k; const K = KINDS[k], grp = k === 'microproject';
    const d = dates[k] || {open: startDef, due: endDef}; $('#asOpen').value = d.open; $('#asDue').value = d.due; $('#asDatesFor').textContent = K.label; $('#asDueHint').hidden = k !== 'assignment'; showWhen();
    $('#asCatBox').hidden = k !== 'assignment'; (grp ? $('#asCatBox') : $('#asMaxBox')).after($('#asToBox')); // micro-project: ask for the groups and their micro projects first
    $('#asAllLbl').textContent = grp ? `All groups (${GROUPS.length})` : `Whole class: all students (${studs.length})`;
    $('#asBatchLbl').textContent = grp ? 'Groups of one batch' : 'One batch'; $('#asPickLbl').textContent = grp ? 'Selected groups' : 'Selected students';
    const title = $('#asTitle'), inst = $('#asInst');
    if (k !== 'assignment' && (!title.value || title.value === lastDefault)) { title.value = K.title; inst.value = K.task; lastDefault = K.title; $$('[data-co]').forEach(x => x.checked = true); }
    if (k === 'assignment' && prevKind !== 'assignment' && title.value === lastDefault) { title.value = ''; inst.value = ''; $$('[data-co]').forEach(x => x.checked = false); }
    if (prevKind !== k || !$('#asMax').dataset.touched) $('#asMax').value = K.marks;
    syncT();
  };
  const syncT = () => { const v = $('[name=asT]:checked').value; $('#asBatchBox').hidden = v !== 'batch'; $('#asStuBox').hidden = !(v === 'pick' && kind !== 'microproject'); $('#asGrpBox').hidden = !(v === 'pick' && kind === 'microproject'); mpBox(); };
  /* micro-project: the teacher chooses each group's micro project here; it is saved to the group when the activity is allotted */
  const mpPick = Object.fromEntries(GROUPS.map(g => [g.id, {mp: g.mp === 'custom' ? 'custom' : mpItem(g.mp) ? mpId(g.mp) : '', title: g.mpTitle || ''}]));
  const mpGroups = () => {
    const v = $('[name=asT]:checked').value, ticked = $$('[data-grp]').filter(x => x.checked).map(x => x.dataset.grp);
    return GROUPS.filter(g => v === 'all' || (v === 'batch' ? groupTargeted({target: {type: 'batch', batch: $('#asBatch').value}}, g) : ticked.includes(g.id)));
  };
  const mpOptions = g => MPS.map(m => {
    const given = GROUPS.filter(x => x.id !== g.id && mpPick[x.id].mp === m.id).map(x => x.name).join(', ');
    return `<option value="${esc(m.id)}"${mpPick[g.id].mp === m.id ? ' selected' : ''}>${esc(String(m.no ?? ''))}. ${esc(short(m.title, 100))}${given ? ' (given to ' + esc(given) + ')' : ''}</option>`;
  }).join('');
  const mpRow = g => {
    const p = mpPick[g.id], own = p.mp === 'custom';
    return `<div class="mprow"><div><b>${esc(g.name)}</b><br><span class="small muted">${esc((g.memberInfo || []).map(m => m.name).join(', '))}</span></div><div class="stack" style="gap:6px"><select data-mpfor="${esc(g.id)}" aria-label="Micro project for ${esc(g.name)}"><option value="">Choose a micro project…</option>${mpOptions(g)}<option value="custom"${own ? ' selected' : ''}>Other: write my own</option></select>${own ? `<input type="text" data-mptitle="${esc(g.id)}" maxlength="300" placeholder="Micro-project title" aria-label="Micro-project title for ${esc(g.name)}" value="${esc(p.title)}">` : ''}</div></div>`;
  };
  const mpBox = () => {
    const box = $('#asMpBox'); box.hidden = kind !== 'microproject'; if (box.hidden) return;
    const gs = mpGroups();
    if (!GROUPS.length) { box.innerHTML = '<div class="verdict idle">No groups yet. Form them first under <a href="#groups">Groups</a>.</div>'; return; }
    if (!gs.length) { box.innerHTML = `<span class="small muted">${$('[name=asT]:checked').value === 'pick' ? 'Tick the groups above, then choose their micro projects here.' : 'Enter a batch that has groups.'}</span>`; return; }
    box.innerHTML = `<span class="small" style="font-weight:600;color:var(--muted)"><span class="req">Which micro project for each group?</span></span><div class="mppick">${gs.map(mpRow).join('')}</div>`;
    $$('[data-mpfor]').forEach(s => s.onchange = () => {
      const id = s.dataset.mpfor; mpPick[id].mp = s.value; mpBox();
      const next = $$(s.value === 'custom' ? '[data-mptitle]' : '[data-mpfor]').find(x => (x.dataset.mptitle || x.dataset.mpfor) === id); if (next) next.focus();
    });
    $$('[data-mptitle]').forEach(i => i.oninput = () => { mpPick[i.dataset.mptitle].title = i.value; });
  };
  const saveMpPicks = async gs => {
    const now = await API.listGroups();
    for (const g of gs) {
      const cur = now.find(x => x.id === g.id), p = mpPick[g.id], mpTitle = p.mp === 'custom' ? p.title.trim() : '';
      if (!cur) throw {message: g.name + ' no longer exists. Reload the page and try again.'};
      const was = cur.mp === 'custom' ? 'custom' : cur.mp ? mpId(cur.mp) : '';
      if (was !== p.mp || (cur.mpTitle || '') !== mpTitle) { const {id, ...rest} = cur; await API.saveGroup(id, {...rest, mp: p.mp, mpTitle, updatedAt: Date.now()}); }
    }
  };
  $('#asBatch').addEventListener('input', () => mpBox()); $$('[data-grp]').forEach(c => c.addEventListener('change', () => mpBox()));
  const listItem = v => v && v.startsWith('cat:') ? LIST.find(i => i.id === v.slice(4)) : null;
  const fill = v => { const c = listItem(v); if (!c) return; $('#asTitle').value = c.title; $('#asInst').value = c.description || c.title; $$('[data-co]').forEach(x => x.checked = (c.co || []).includes(x.dataset.co)); $('#asMax').value = c.marks || KINDS[c.kind]?.marks || 15; const hint = $('#asDueHint'), set = c.openAt || c.due; if (set || hint.textContent) { $('#asOpen').value = c.openAt ? toLocalInput(c.openAt) : startDef; $('#asDue').value = dueInput(c) || endDef; } hint.textContent = set ? 'Dates set by the admin; you can change them.' : ''; showWhen(); };
  $$('[name=asKind]').forEach(r => r.onchange = () => setKind(r.value));
  $$('[name=asT]').forEach(r => r.onchange = syncT);
  $('#asMax').addEventListener('input', () => { $('#asMax').dataset.touched = '1'; });
  $('#asCat').onchange = e => fill(e.target.value);
  $('#asFiles').onchange = e => { const fs = [...e.target.files]; const er = checkFiles(fs); $('#asFileInfo').textContent = er || (fs.length ? fs.map(f => f.name + ' (' + fmtSize(f.size) + ')').join(', ') : ''); $('#asFileInfo').style.color = er ? 'var(--bad)' : ''; };
  setKind(kind);
  if (pre && listItem(pre) && kind === 'assignment') { $('#asCat').value = pre; fill(pre); }
  $('#asForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#asErr'); err.hidden = true; const fail = m => { err.textContent = m; err.hidden = false; };
    const title = $('#asTitle').value.trim(), inst = $('#asInst').value.trim(), win = readWindow($('#asOpen').value, $('#asDue').value), max = +$('#asMax').value, co = $$('[data-co]').filter(x => x.checked).map(x => x.dataset.co), tt = $('[name=asT]:checked').value, grp = kind === 'microproject';
    const li = kind === 'assignment' ? listItem($('#asCat').value) : null;
    if (!title || !inst) return fail(kind === 'assignment' && !li ? 'Choose an assignment from the list, or write your own title and instructions.' : 'Enter a title and instructions.');
    if (win.error) return fail(win.error);
    if (!(max >= 1 && max <= 100)) return fail('Maximum marks must be between 1 and 100.');
    if (!co.length) return fail('Tick at least one course outcome.');
    if (grp && !GROUPS.length) return fail('Form the micro-project groups first, under Groups and micro projects.');
    const target = {type: tt === 'pick' ? (grp ? 'groups' : 'students') : tt};
    if (tt === 'batch') { target.batch = $('#asBatch').value.trim(); if (!target.batch) return fail('Enter the batch name.'); }
    if (tt === 'pick' && !grp) { target.studentIds = $$('[data-stu]').filter(x => x.checked).map(x => x.dataset.stu); if (!target.studentIds.length) return fail('Select at least one student.'); }
    if (tt === 'pick' && grp) { target.groupIds = $$('[data-grp]').filter(x => x.checked).map(x => x.dataset.grp); if (!target.groupIds.length) return fail('Select at least one group.'); }
    const mpGs = grp ? mpGroups() : [];
    if (grp && !mpGs.length) return fail('No group is in this batch. Check the batch name.');
    const noMp = mpGs.filter(g => !mpPick[g.id].mp || (mpPick[g.id].mp === 'custom' && !mpPick[g.id].title.trim()));
    if (noMp.length) return fail('Choose the micro project for ' + noMp.map(g => g.name).join(', ') + '.');
    const files = [...$('#asFiles').files]; const fErr = checkFiles(files); if (fErr) return fail(fErr);
    const links = parseLinks($('#asLinks').value); const badL = links.find(l => !safeUrl(l)); if (badL) return fail(`This link does not start with https:// : ${badL}`);
    const b = $('#asBtn'); b.disabled = true; b.textContent = 'Allotting…';
    try {
      const attachments = files.length ? await uploadAll(files, t => { b.textContent = t; }) : [];
      if (grp) await saveMpPicks(mpGs);
      await API.createAssignment({kind, taskId: kind === 'assignment' ? (li?.lab || 'custom') : kind === 'course' ? 'courses' : 'microproject', catalogId: li?.id || '', title, instructions: inst, co, ...win, maxMarks: max, group: grp, target, attachments, links, createdBy: ME.uid, createdByName: ME.name || ME.email, createdAt: Date.now()});
      toast('Activity allotted' + (attachments.length ? ' with ' + attachments.length + ' file' + (attachments.length === 1 ? '' : 's') : '') + '.' + (win.openAt > Date.now() ? ' It opens for students on ' + fmtWhen(win.openAt) + '.' : '')); location.hash = '#home';
    }
    catch (er) { fail(errMsg(er)); b.disabled = false; b.textContent = 'Allot activity'; }
  });
}

/* Teacher: evaluate one activity */
async function reviewView(main, id) {
  loading(main, 'submissions'); await refreshGroups();
  const [as, subs, users] = await Promise.all([API.listAssignments(), API.listSubmissions({assignmentId: id}), API.listUsers()]);
  const a = as.find(x => x.id === id); if (!a) { main.innerHTML = `<div class="wrap"><div class="empty">This activity no longer exists. <a href="#home">Back to the dashboard</a></div></div>`; return; }
  const G = !!a.group, K = kindOf(a); const key = s => G ? s.groupId : s.studentId;
  const catSrc = !G && a.catalogId ? CATALOG_ITEMS.find(i => i.id === a.catalogId) : null;
  /* rows are students for individual activities, groups for the micro-project */
  const studs = G ? GROUPS.filter(g => groupTargeted(a, g)).map(g => ({uid: g.id, roll: '', name: g.name, batch: g.batch, members: (g.memberInfo || []).map(m => (m.roll ? m.roll + ' ' : '') + m.name).join(', '), mp: groupMpText(g, 60)}))
    : users.filter(u => u.role === 'student' && targets(a, u)).sort(byRoll);
  const sm = Object.fromEntries(subs.filter(s => key(s)).map(s => [key(s), s]));
  for (const s of subs) if (key(s) && !studs.some(u => u.uid === key(s))) studs.push(G ? {uid: s.groupId, roll: '', name: s.groupName, batch: s.batch, members: ''} : {uid: s.studentId, name: s.studentName, roll: s.roll, batch: s.batch});
  let sel = pickStudent && sm[pickStudent] ? pickStudent : null; pickStudent = null;
  /* micro-project: the members of a group submission, each evaluated individually */
  const membersOf = s => { const g = GROUPS.find(x => x.id === s.groupId); return g ? [...(g.memberInfo || [])].sort(byRoll) : (s.members || []).map(uid => { const u = users.find(x => x.uid === uid); return {uid, name: u?.name || u?.email || uid, roll: u?.roll || ''}; }); };
  const rangeOf = s => { const ms = membersOf(s).map(m => marksOf(a, s, m.uid)).filter(v => v !== null); if (!ms.length) return s.marks ?? ''; const lo = Math.min(...ms), hi = Math.max(...ms); return lo === hi ? String(lo) : lo + '–' + hi; };
  const A = attMax(a), S = subMax(a), nSes = (a.sessions || []).length;
  const L = (label, val) => val ? `<div class="small"><b>${label}:</b> ${val}</div>` : '';
  const link = u => safeUrl(u) ? `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">${esc(short(u, 80))}</a>` : (u ? `<span class="mono">${esc(u)}</span> <span class="muted">(not https, not opened)</span>` : '');
  const render = () => {
    const s = sel && sm[sel];
    main.innerHTML = `<div class="wrap"><header class="vhead"><div class="eyebrow"><a href="#home">Teacher dashboard</a><span>›</span>${kindChip(a)}<span class="chip">${esc(KINDS[K].who)}</span>${coChips(a.co)}</div><h1>${esc(a.title)}</h1><p class="task">${esc(a.instructions)}</p>
      <div class="row small muted"><span>${esc(targetLabel(a))}</span><span>· ${a.openAt ? (notOpen(a) ? 'Opens ' : 'Opened ') + esc(fmtWhen(a.openAt)) + ' · ' : ''}Deadline ${esc(fmtDue(a))}</span><span>· Max ${esc(String(a.maxMarks))} marks</span><span>· ${subs.filter(x => key(x) && x.status !== 'returned').length}/${studs.length} ${G ? 'groups' : 'students'} submitted</span></div>
      <div class="row" style="align-items:flex-end"><label class="f">Start<input type="datetime-local" id="rvOpen" value="${toLocalInput(a.openAt || a.createdAt)}"></label><label class="f">End<input type="datetime-local" id="rvDue" value="${esc(dueInput(a))}"></label><button class="btn" id="rvDueSave">Change dates</button></div>
      <div class="row">${G ? `<a class="btn" href="#sessions-${esc(a.id)}">Practical sessions and attendance (${nSes})</a>` : ''}<button class="btn" id="rvCsv">Export marks (CSV)</button><button class="btn del" id="rvDel">Delete this activity</button></div></header>
      ${catSrc ? attachmentsHtml(catSrc, false, G ? 'Micro-project files from the list (each group sees its own micro project)' : 'Files from the assignment list (uploaded by the admin)') : ''}
      ${attachmentsHtml(a, true)}
      ${G ? `<div class="indiv"><b>Individual marks</b><span>Each student is marked separately: attendance ${A} + own part ${S} = ${esc(String(a.maxMarks))}. One report per group.</span></div>` : ''}
      <div class="tw"><table class="t"><thead><tr><th>${G ? 'Group' : 'Roll'}</th><th>${G ? 'Members and micro project' : 'Student'}</th><th>Batch</th><th>Status</th><th>Submitted</th><th>AI declared</th><th class="num">Marks</th><th></th></tr></thead><tbody>${studs.map(u => { const x = sm[u.uid], st = subState(a, x); return `<tr class="${sel === u.uid ? 'sel' : ''}">${G ? `<td><b>${esc(u.name || '')}</b></td><td class="small">${esc(u.members || '')}${u.mp ? '<br><span class="muted">' + esc(u.mp) + '</span>' : ''}</td>` : `<td class="mono">${esc(u.roll || '')}</td><td>${esc(u.name || '')}</td>`}<td>${esc(u.batch || '')}</td><td><span class="chip ${st.chip}">${esc(st.k === 'graded' ? 'Evaluated' : st.label)}</span></td><td class="small">${esc(x ? fmtTime(x.submittedAt) : '—')}${isLate(a, x) ? ' <span class="chip bad">Late</span>' : ''}</td><td class="small">${K === 'course' ? '—' : esc(x ? aiText(x) : '')}</td><td class="num">${x?.status === 'graded' ? esc(String(G ? rangeOf(x) : x.marks)) : ''}</td><td>${x ? `<button class="btn sm${sel === u.uid ? ' primary' : ''}" data-open="${esc(u.uid)}">${x.status === 'submitted' ? 'Evaluate' : 'Open'}</button>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="8" class="muted">No ${G ? 'groups' : 'students'} match this activity yet.${G ? ' Form groups under <a href="#groups">Groups and micro projects</a>.' : ''}</td></tr>`}</tbody></table></div>
      ${s ? sec('Submission', G ? esc('Group: ' + (s.groupName || '')) : esc((s.roll ? s.roll + ' · ' : '') + s.studentName), `<div class="card stack">
        <div class="small muted">Submitted ${esc(fmtTime(s.submittedAt))}${G && s.submittedByName ? ' by ' + esc(s.submittedByName) : ''}${s.batch ? ' · ' + esc(s.batch) : ''}${isLate(a, s) ? ' · <b>after the deadline</b>' : ''}</div>
        ${K === 'course' ? `${L('Course', esc(s.courseName || ''))}${L('Platform', esc(s.platform || ''))}${L('Completed on', s.completedOn ? esc(fmtDate(s.completedOn)) : '')}${L('Certificate', link(s.certUrl))}${L('Certificate ID', esc(s.certId || ''))}` : ''}
        ${s.answer ? `<div class="answer">${esc(s.answer)}</div>` : (K === 'course' ? '' : '<div class="muted small">No written answer.</div>')}
        ${L('Report link', link(s.link))}${L('GitHub repository', link(s.repo))}
        ${K === 'course' ? '' : `<div class="ailog"><b>AI declaration:</b> ${s.aiNone ? 'No AI tool used.' : (s.aiTools || []).length ? esc(s.aiTools.join(', ')) + (s.aiLog ? '<br>' + esc(s.aiLog) : '') : (s.aiLog ? esc(s.aiLog) : '<i>Not declared.</i>')}</div>`}
        ${G ? `<div class="stack"><b>Individual marks for each member</b>
          ${A > 0 && !nSes ? `<div class="verdict bad">No practical sessions are recorded yet, so every member gets 0 of ${A} attendance marks. <a href="#sessions-${esc(a.id)}">Record the sessions and attendance first</a>.</div>` : ''}
          <div class="tw"><table class="t"><thead><tr><th>Roll</th><th>Member</th><th class="num">Sessions attended</th><th class="num">Attendance marks</th><th class="num">Own part (out of ${S})</th><th class="num">Total</th></tr></thead><tbody>${membersOf(s).map(m => { const t = attOf(a, m.uid), sub = subOf(a, s, m.uid); return `<tr><td class="mono">${esc(m.roll || '')}</td><td>${esc(m.name || '')}</td><td class="num">${esc(attText(t))}</td><td class="num">${t.marks}/${A}</td><td class="num"><input type="number" data-mm="${esc(m.uid)}" data-att="${t.marks}" min="0" max="${S}" step="0.5" style="width:90px" aria-label="${esc('Submission marks for ' + (m.name || ''))}" value="${sub === null ? '' : esc(String(sub))}"></td><td class="num"><b data-tot="${esc(m.uid)}">${sub === null ? '—' : esc(String(Math.min(+a.maxMarks, t.marks + sub)))}</b>/${esc(String(a.maxMarks))}</td></tr>`; }).join('')}</tbody></table></div>
          <p class="small muted">Mark each student for their own contribution, presentation and viva. Attendance marks come from the register.</p></div>`
        : `<div class="grid3"><label class="f">Marks out of ${esc(String(a.maxMarks))}<input type="number" id="gMarks" min="0" max="${esc(String(a.maxMarks))}" step="0.5" value="${s.status === 'graded' ? esc(String(s.marks)) : ''}"></label></div>`}
        <label class="f">Feedback to the ${G ? 'group' : 'student'}<textarea id="gFb" rows="3">${esc(s.feedback || '')}</textarea></label>
        <div class="verdict bad" id="gErr" hidden></div>
        <div class="row"><button class="btn primary" id="gSave">Save marks</button><button class="btn" id="gRet">Return for resubmission</button><button class="btn del" id="gDel">Delete submission</button>${s.status === 'graded' ? `<span class="small muted">Evaluated ${esc(fmtTime(s.gradedAt))}${s.gradedByName ? ' by ' + esc(s.gradedByName) : ''}</span>` : ''}</div></div>`) : ''}
    </div>`;
    $$('[data-open]').forEach(b => b.onclick = () => { sel = b.dataset.open; render(); ($('#gMarks') || $('[data-mm]'))?.scrollIntoView({behavior: 'smooth', block: 'center'}); });
    wireAttachments(a, true, render, catSrc?.attachments || []);
    $('#rvDueSave').onclick = async () => {
      const w = readWindow($('#rvOpen').value, $('#rvDue').value); if (w.error) return toast(w.error);
      try { await API.updateAssignment(a.id, w); Object.assign(a, w); toast('Dates changed. Students see the new start and end.'); render(); } catch (e) { toast(errMsg(e)); }
    };
    $('#rvCsv').onclick = () => G ? csvDownload(('marks-' + a.title).replace(/[^\w-]+/g, '-').slice(0, 60) + '.csv', [['Group', 'Roll', 'Name', 'Batch', 'Status', 'Submitted', 'Late', 'AI tools', 'Sessions attended', 'Sessions held', 'Attendance marks (of ' + A + ')', 'Submission marks (of ' + S + ')', 'Total marks', 'Max marks', 'Feedback'],
      ...studs.flatMap(u => { const x = sm[u.uid], g = GROUPS.find(y => y.id === u.uid); const ms = g ? [...(g.memberInfo || [])].sort(byRoll) : x ? membersOf(x) : [];
        return ms.map(m => { const t = attOf(a, m.uid), sub = subOf(a, x, m.uid), mk = marksOf(a, x, m.uid); return [u.name, m.roll || '', m.name || '', u.batch || '', subState(a, x, m.uid).label, x ? fmtTime(x.submittedAt) : '', isLate(a, x) ? 'yes' : '', x ? aiText(x) : '', t.present, t.total, t.marks, sub ?? '', mk ?? '', a.maxMarks, x?.feedback || '']; }); })])
      : csvDownload(('marks-' + a.title).replace(/[^\w-]+/g, '-').slice(0, 60) + '.csv', [[G ? 'Group' : 'Roll', G ? 'Members' : 'Name', 'Batch', 'Status', 'Submitted', 'Late', 'AI tools', 'Marks', 'Max marks', 'Feedback'], ...studs.map(u => { const x = sm[u.uid]; return [G ? u.name : u.roll, G ? u.members : u.name, u.batch, subState(a, x).label, x ? fmtTime(x.submittedAt) : '', isLate(a, x) ? 'yes' : '', x ? aiText(x) : '', x?.status === 'graded' ? x.marks : '', a.maxMarks, x?.feedback || '']; })]);
    twoStep($('#rvDel'), `Confirm: delete activity and ${subs.length} submission${subs.length === 1 ? '' : 's'}`, async () => { await API.deleteAssignment(a.id); toast('Activity and its submissions deleted.'); location.hash = '#home'; });
    if (!s) return;
    twoStep($('#gDel'), 'Confirm: delete this submission', async () => {
      await API.deleteSubmission(s.id); const k = key(s); delete sm[k]; const ix = subs.indexOf(s); if (ix >= 0) subs.splice(ix, 1); sel = null;
      toast(G ? 'Submission deleted. The group can submit again.' : 'Submission deleted. The student can submit again.'); render();
    });
    const err = $('#gErr'); const fail = m => { err.textContent = m; err.hidden = false; };
    const tot = i => { const b = $(`[data-tot="${CSS.escape(i.dataset.mm)}"]`); const n = +i.value; b.textContent = i.value === '' || !(n >= 0 && n <= S) ? '—' : String(Math.min(+a.maxMarks, +i.dataset.att + n)); };
    $$('[data-mm]').forEach(i => i.oninput = () => tot(i));
    
    $('#gSave').onclick = async () => {
      let grade;
      if (G) {
        const memberMarks = {};
        for (const i of $$('[data-mm]')) { const n = +i.value; if (i.value === '' || !(n >= 0 && n <= S)) { i.focus(); return fail(`Enter own-part marks between 0 and ${S} for every member.`); } memberMarks[i.dataset.mm] = {sub: n}; }
        if (!Object.keys(memberMarks).length) return fail('This group has no members to evaluate.');
        grade = {marks: null, memberMarks};
      } else {
        const m = $('#gMarks').value; const n = +m;
        if (m === '' || !(n >= 0 && n <= a.maxMarks)) return fail(`Enter marks between 0 and ${a.maxMarks}.`);
        grade = {marks: n};
      }
      const patch = {...grade, feedback: $('#gFb').value.trim(), status: 'graded', gradedAt: Date.now(), gradedBy: ME.uid, gradedByName: ME.name || ME.email};
      try { await API.gradeSubmission(s.id, patch); Object.assign(s, patch); toast('Marks saved.'); const next = studs.find(u => sm[u.uid]?.status === 'submitted'); sel = next ? next.uid : sel; render(); } catch (e) { fail(errMsg(e)); }
    };
    $('#gRet').onclick = async () => {
      const fb = $('#gFb').value.trim(); if (!fb) return fail('Write feedback that says what to change.');
      const patch = {status: 'returned', feedback: fb, marks: null, ...(G ? {memberMarks: null} : {}), gradedAt: Date.now(), gradedBy: ME.uid, gradedByName: ME.name || ME.email};
      try { await API.gradeSubmission(s.id, patch); Object.assign(s, patch); toast('Returned. The student can now resubmit.'); render(); } catch (e) { fail(errMsg(e)); }
    };
  };
  render();
}

/* Teacher: students and marksheets */
async function studentsView(main) {
  loading(main, 'students'); const D = await loadMarkData();
  const studs = D.users.filter(u => u.role === 'student').sort(byRoll);
  const batches = [...new Set(studs.map(s => (s.batch || '').trim()).filter(Boolean))].sort(); const fb = store.get('batchFilter', '');
  const shown = fb ? studs.filter(s => (s.batch || '').trim() === fb) : studs;
  const rows = shown.map(u => ({u, M: marksheetFor(u, D.as, D.subs)}));
  const cell = (M, k) => M.totals[k].count ? `<span title="${M.totals[k].got} of ${M.totals[k].max} marks">${M.conv[k]}</span>` : '—';
  main.innerHTML = `<div class="wrap"><header class="vhead"><div class="eyebrow"><a href="#home">Teacher dashboard</a><span>›</span><span>Marksheets</span></div><h1>Students and marksheets</h1><p class="lede hint">Marks from the micro-project (group), assignments and online courses (individual). Print one student's marksheet, every student's, or the class marksheet for ${fb ? 'batch ' + esc(fb) : 'all students shown'}.</p>
    <div class="row"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Batch<select id="stBatch"><option value="">All batches</option>${batches.map(b => `<option${b === fb ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label></div>
    <div class="row"><button class="btn primary" id="stClassPrint" ${rows.length ? '' : 'disabled'}>Print class marksheet</button><a class="btn" href="#k6">K-6 format</a><details class="more"><summary class="btn">More</summary><div class="menu"><button class="btn ghost" id="stAllPrint" ${rows.length ? '' : 'disabled'}>Print every student's marksheet (${rows.length})</button><button class="btn ghost" id="stClassPdf" ${rows.length ? '' : 'disabled'}>Download class marksheet (PDF)</button><button class="btn ghost" id="stCsv">Export marks (CSV)</button></div></details></div></header>
    ${rows.length ? `<div class="tw"><table class="t"><thead><tr><th>Roll</th><th>Name</th><th>Group</th><th class="num">MP (${SCHEME.microproject})</th><th class="num">Assign. (${SCHEME.assignment})</th><th class="num">Course (${SCHEME.course})</th><th class="num">Total (${SCHEME_TOTAL})</th><th class="num">Final (${FINAL_OUT_OF})</th><th></th></tr></thead><tbody>${rows.map(({u, M}) => `<tr><td class="mono">${esc(u.roll || '')}</td><td><a class="plain" href="#marksheet-${esc(u.uid)}"><b>${esc(u.name || '')}</b></a></td><td class="small muted">${M.g ? esc(M.g.name) : '<span class="chip bad">No group</span>'}</td><td class="num">${cell(M, 'microproject')}</td><td class="num">${cell(M, 'assignment')}</td><td class="num">${cell(M, 'course')}</td><td class="num">${M.conv.total}</td><td class="num"><b>${M.conv.final}</b></td><td><button class="btn sm" data-print="${esc(u.uid)}">Print</button></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted hint">${esc(schemeText)}. Each category is scaled from the marks of all activities allotted in it (small grey figure: marks obtained of the maximum), so several assignments together count for ${SCHEME.assignment}. Work not yet evaluated counts 0 until marks are given.</p>` : '<div class="empty">No students have registered yet. Share the app link with your class; they register themselves.</div>'}
  </div>`;
  $('#stBatch').onchange = e => { store.set('batchFilter', e.target.value); route(); };
  const list = rows.map(r => r.u);
  $('#stClassPrint').onclick = () => marksheetPDF('class', list, 'print', D);
  $('#stClassPdf').onclick = () => marksheetPDF('class', list, 'download', D);
  $('#stAllPrint').onclick = () => marksheetPDF('student', list, 'print', D);
  $$('[data-print]').forEach(b => b.onclick = () => marksheetPDF('student', [list.find(u => u.uid === b.dataset.print)], 'print', D));
  $('#stCsv').onclick = () => { const acts = D.as.filter(a => list.some(u => targets(a, u))); csvDownload('nis-sla-marksheet' + (fb ? '-' + fb : '') + '.csv', [['Roll', 'Enrolment No.', 'Name', 'Email', 'Batch', 'Group', ...acts.map(a => '[' + KINDS[kindOf(a)].label + '] ' + a.title + ' (/' + a.maxMarks + ')'), `Micro-project (${SCHEME.microproject})`, `Assignments (${SCHEME.assignment})`, `Course (${SCHEME.course})`, `Total (${SCHEME_TOTAL})`, `Final (${FINAL_OUT_OF})`],
    ...rows.map(({u, M}) => [u.roll, u.enrol || '', u.name, u.email, u.batch, M.g?.name || '', ...acts.map(a => { const i = M.items.find(x => x.a.id === a.id); return !i ? 'NA' : i.graded ? i.marks : i.s ? i.s.status : 'not submitted'; }), M.conv.microproject, M.conv.assignment, M.conv.course, M.conv.total, M.conv.final])]); };
}

/* Admin: users and roles */
async function usersView(main) {
  loading(main, 'users');
  const [all, removed, subs] = await Promise.all([API.listUsers(), API.listRemoved().catch(() => []), API.listSubmissions().catch(() => [])]);
  const users = all.sort((a, b) => ROLES.indexOf(b.role) - ROLES.indexOf(a.role) || String(a.batch).localeCompare(String(b.batch)) || String(a.roll).localeCompare(String(b.roll), undefined, {numeric: true}) || String(a.name).localeCompare(String(b.name)));
  const batches = [...new Set(users.map(u => (u.batch || '').trim()).filter(Boolean))].sort();
  const f = store.get('usersFilter', {role: '', batch: ''});
  const shown = users.filter(u => (!f.role || u.role === f.role) && (!f.batch || (u.batch || '').trim() === f.batch));
  const subCount = uid => subs.filter(s => s.studentId === uid).length;
  const sel = new Set();
  main.innerHTML = `<div class="wrap"><header class="vhead"><div class="eyebrow"><span>Administration</span>${roleChip('admin')}</div><h1>Users and roles</h1><p class="lede">Everyone registers as a student. Give teachers the <b>teacher</b> role here, and remove accounts that should no longer use the app, such as students who have left or a batch that has finished the course.</p></header>
    <div class="row"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Role<select id="ufRole"><option value="">All roles</option>${ROLES.map(r => `<option${r === f.role ? ' selected' : ''}>${r}</option>`).join('')}</select></label>
      <label class="f" style="flex-direction:row;align-items:center;gap:8px">Batch<select id="ufBatch"><option value="">All batches</option>${batches.map(b => `<option${b === f.batch ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
      <span class="spacer" style="flex:1"></span><button class="btn" id="uRemoveSel" disabled>Remove selected</button></div>
    <div id="uConfirm" hidden></div>
    <div class="tw"><table class="t"><thead><tr><th><input type="checkbox" id="uAll" aria-label="Select all shown users"></th><th>Name</th><th>Email</th><th>Roll</th><th>Enrolment No.</th><th>Batch</th><th class="num">Submissions</th><th>Role</th><th></th></tr></thead><tbody>${shown.map(u => { const me = u.uid === ME.uid; return `<tr><td>${me ? '' : `<input type="checkbox" data-sel="${esc(u.uid)}" aria-label="Select ${esc(u.name || u.email || '')}">`}</td><td>${esc(u.name || '')}</td><td class="small">${esc(u.email || '')}</td><td class="mono">${esc(u.roll || '')}</td><td class="mono">${esc(u.enrol || '')}</td><td>${esc(u.batch || '')}</td><td class="num">${subCount(u.uid) || ''}</td><td>${me ? roleChip(u.role) + ' <span class="small muted">(you)</span>' : `<select data-role="${esc(u.uid)}" aria-label="Role for ${esc(u.name || '')}">${ROLES.map(r => `<option${r === u.role ? ' selected' : ''}>${r}</option>`).join('')}</select>`}</td><td>${me ? '' : `<button class="btn sm ghost" data-remove="${esc(u.uid)}">Remove</button>`}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No users match this filter.</td></tr>'}</tbody></table></div>
    ${sec('Removed', 'Removed accounts', removed.length ? `<p class="small muted">These people are blocked from the app. Their profile, submissions and marks were deleted. <b>Remove permanently</b> also erases their name and details from this list; they stay blocked and cannot be allowed back. ${API.mode === 'firebase' ? 'To let someone register again with the same email, first delete their login in Firebase console → Authentication → Users.' : ''}</p>
      <div class="tw"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Roll</th><th>Batch</th><th>Removed</th><th></th></tr></thead><tbody>${removed.map(r => `<tr><td>${esc(r.name || '')}</td><td class="small">${esc(r.email || '')}</td><td class="mono">${esc(r.roll || '')}</td><td>${esc(r.batch || '')}</td><td class="small">${esc(fmtTime(r.removedAt))}</td><td><div class="row"><span class="btnpair"><button class="btn sm" data-restore="${esc(r.uid)}">Allow back</button><button class="btn sm del" data-erase="${esc(r.uid)}">Remove permanently</button></span></div></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">No removed accounts.</div>')}</div>`;
  const setF = (k, v) => { f[k] = v; store.set('usersFilter', f); route(); };
  $('#ufRole').onchange = e => setF('role', e.target.value); $('#ufBatch').onchange = e => setF('batch', e.target.value);
  const syncSel = () => { const b = $('#uRemoveSel'); b.disabled = !sel.size; b.textContent = sel.size ? `Remove selected (${sel.size})` : 'Remove selected'; };
  $$('[data-sel]').forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); syncSel(); });
  $('#uAll').onchange = e => { $$('[data-sel]').forEach(c => { c.checked = e.target.checked; c.checked ? sel.add(c.dataset.sel) : sel.delete(c.dataset.sel); }); syncSel(); };
  const confirmRemove = uids => {
    const list = users.filter(u => uids.includes(u.uid)); const n = list.length, ns = list.reduce((k, u) => k + subCount(u.uid), 0);
    const box = $('#uConfirm'); box.hidden = false;
    box.innerHTML = `<div class="feedback ret"><b>Remove ${n === 1 ? esc(list[0].name || list[0].email) : n + ' accounts'}?</b>
      <span>${n === 1 ? '' : esc(list.slice(0, 6).map(u => u.name || u.email).join(', ')) + (n > 6 ? ' and ' + (n - 6) + ' more. ' : '. ')}This deletes ${n === 1 ? 'their' : 'their'} profile${n === 1 ? '' : 's'} and ${ns} submission${ns === 1 ? '' : 's'} with marks, and blocks ${n === 1 ? 'the account' : 'these accounts'} from the app. Submissions and marks cannot be recovered, so export the marks register first if you need it.</span>
      <div class="row"><button class="btn primary" id="uDoRemove">Remove ${n === 1 ? 'account' : n + ' accounts'}</button><button class="btn" id="uCancel">Cancel</button><span class="small muted" id="uProg"></span></div></div>`;
    box.scrollIntoView({behavior: 'smooth', block: 'center'});
    $('#uCancel').onclick = () => { box.hidden = true; };
    $('#uDoRemove').onclick = async () => {
      const b = $('#uDoRemove'); b.disabled = true; $('#uCancel').disabled = true; let ok = 0;
      for (const u of list) { $('#uProg').textContent = `Removing ${ok + 1} of ${n}…`; try { await API.removeUser(u.uid, ME.uid, u); ok++; } catch (e) { toast(errMsg(e)); break; } }
      toast(ok === n ? (n === 1 ? 'Account removed.' : n + ' accounts removed.') : `Removed ${ok} of ${n}. The rest were not removed.`); route();
    };
  };
  $('#uRemoveSel').onclick = () => confirmRemove([...sel]);
  $$('[data-remove]').forEach(b => b.onclick = () => confirmRemove([b.dataset.remove]));
  $$('[data-erase]').forEach(b => twoStep(b, 'Confirm: cannot be undone', async () => { const y = scrollY; await API.eraseRemoved(b.dataset.erase, ME.uid); toast('Removed permanently. The account stays blocked.'); await usersView(main); scrollTo(0, y); }));
  $$('[data-restore]').forEach(b => b.onclick = async () => { b.disabled = true; try { await API.restoreUser(b.dataset.restore); toast(API.mode === 'firebase' ? 'Allowed back. They will set up their profile again at their next sign-in.' : 'Account restored as a student.'); route(); } catch (e) { toast(errMsg(e)); b.disabled = false; } });
  $$('[data-role]').forEach(s => s.onchange = async () => { s.disabled = true; try { await API.updateUser(s.dataset.role, {role: s.value}); toast('Role updated to ' + s.value + '.'); } catch (e) { toast(errMsg(e)); route(); } s.disabled = false; });
}

/* Profile */
async function profileView(main) {
  const must = !isStaff(ME), star = must ? ' class="req"' : '';
  main.innerHTML = `<div class="wrap"><header class="vhead"><div class="eyebrow"><span>Account</span>${roleChip(ME.role)}</div><h1>My profile</h1><p class="lede">${esc(ME.email || '')}</p></header>
    <form class="card stack" id="pfEdit" novalidate><label class="f">Full name<input type="text" id="peName" value="${esc(ME.name || '')}"></label>
    <div class="grid2"><label class="f"><span${star}>Roll number</span><input type="text" id="peRoll" maxlength="20" value="${esc(ME.roll || '')}"></label><label class="f"><span${star}>Enrolment No.</span><input type="text" id="peEnrol" inputmode="numeric" maxlength="20" value="${esc(ME.enrol || '')}"></label></div>
    ${batchField('pe', ME.batch, must)}
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-signout>Sign out</button></div></form></div>`;
  $('#pfEdit').addEventListener('submit', async e => { e.preventDefault(); const p = {name: $('#peName').value.trim(), roll: $('#peRoll').value.trim(), enrol: $('#peEnrol').value.trim(), batch: batchValue('pe')}; if (!p.name) return toast('Enter your name.'); const miss = must ? missingDetail(p) : p.batch === null ? 'Type your batch name.' : ''; if (miss) return toast(miss); try { await API.updateUser(ME.uid, p); Object.assign(ME, p); paintUser(); toast('Profile saved.'); } catch (er) { toast(errMsg(er)); } });
}

/* ---------- navigation ---------- */
function renderNav() {
  const cur = (location.hash || '#home').slice(1);
  const link = (id, label, numTxt = '', tickable = false) => `<a class="navlink${cur === id || (id === 'home' && /^work-/.test(cur)) || (id === 'home' && /^review-/.test(cur)) || (id === 'groups' && /^group-/.test(cur)) || (id === 'students' && /^marksheet-/.test(cur)) ? ' active' : ''}" href="#${id}">${tickable ? `<span class="tick${isDone(id) ? ' on' : ''}">${isDone(id) ? '✓' : ''}</span>` : ''}<span>${esc(label)}</span>${numTxt ? `<span class="num">${numTxt}</span>` : ''}</a>`;
  const grp = g => TASKS.filter(t => t.g === g).map(t => link(t.id, t.nav, t.kind === 'Assignment' ? 'A' + t.num : t.kind === 'Micro project' ? 'MP' + t.num : '', true)).join('');
  const staff = isStaff(ME);
  if (!staff) {
    /* students: only their own work, and the notes and labs of what was allotted to them */
    const labs = TASKS.filter(t => ACCESS.labs.has(t.id));
    $('#side').innerHTML = `
      <div class="navgroup"><div class="lbl">My work</div>${link('home', 'My activities') + link('mygroup', 'My group') + link('marksheet', 'My marksheet') + link('profile', 'My profile')}</div>`;
    return;
  }
  $('#side').innerHTML = `
    <div class="navgroup"><div class="lbl">Teaching</div>${link('home', 'Dashboard') + link('assign', 'Allot activity') + link('groups', 'Groups') + link('students', 'Marksheets') + link('k6', 'K-6 format') + (ME.role === 'admin' ? link('users', 'Users') : '')}${link('catalog', ME.role === 'admin' ? 'Assignment & MP list' : 'Micro-Project List')}${link('profile', 'My profile')}</div>`;
}
function closeMenu() { $('#side').classList.remove('open'); $('#scrim').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn').onclick = () => { const o = !$('#side').classList.contains('open'); $('#side').classList.toggle('open', o); $('#scrim').classList.toggle('open', o); $('#menuBtn').setAttribute('aria-expanded', String(o)); };
$('#scrim').onclick = closeMenu;

/* panel on a learning page: student's assignment status, or teacher's assign button */
async function taskPanel(main, taskId) {
  const hd = main.querySelector('.vhead'); if (!hd) return;
  const box = document.createElement('div'); hd.after(box);
  if (isStaff(ME)) {
    box.className = 'panel-assign';
    if (taskId === 'courses') { box.innerHTML = `<span>Want your students to do an online course?</span><button class="btn primary sm" id="tpAssign">Allot a course activity</button>`; $('#tpAssign').onclick = () => { assignPrefill = 'courses'; location.hash = '#assign'; }; return; }
    box.innerHTML = `<span>Assignments and micro projects are allotted from the admin's list. In the list, set "Related lab" to link an item to this page.</span><a class="btn primary sm" href="#catalog">Assignment and micro-project list</a>`; return;
  }
  try {
    const as = await API.listAssignments(); const gl = mpItem(myGroup(ME)?.mp)?.lab;
    const mine = as.filter(a => (a.taskId === taskId || catalogItem(a.taskId)?.link === taskId || (a.group && gl === taskId)) && targets(a, ME)); if (!mine.length || !box.isConnected) { box.remove(); return; }
    const subs = await mySubMap(mine); if (!box.isConnected) return;
    box.className = 'stack';
    box.innerHTML = mine.map(a => { const s = subs[a.id], st = subState(a, s); return `<div class="panel-assign"><span><b>Allotted to you</b> by ${esc(a.createdByName || 'your teacher')} · deadline ${esc(fmtDue(a))} · <span class="chip ${st.chip}">${esc(st.label)}</span></span><a class="btn primary sm" href="#work-${esc(a.id)}">${s ? 'Open my submission' : 'Submit'}</a></div>`; }).join('');
  } catch { box.remove(); }
}

/* ---------- router ---------- */
let currentCtx = 'Course overview';
VIEWS.library = VIEWS.home;
/* The dashboards load the activities once. Load them again when the user comes back to the tab, and every minute
   while it is open, so an activity deleted or allotted in another login shows up here too. Not while the user is in the
   middle of something (a box in focus, or a button waiting for its second click). */
let lastRoute = 0;
const busy = () => { const e = document.activeElement; return (e && e.matches('input:not([type=checkbox]),textarea,select')) || !!$('[data-confirm="1"]') ; };
function freshen(minAge) { if (!ME || ME.incomplete || document.hidden || $('#view').dataset.view !== 'home' || Date.now() - lastRoute < minAge || busy()) return; route(); }
document.addEventListener('visibilitychange', () => freshen(10000));
window.addEventListener('focus', () => freshen(10000));
setInterval(() => freshen(55000), 60000);
async function route() {
  lastRoute = Date.now();
  if (!ME || ME.incomplete) return;
  const id = (location.hash || '#home').slice(1); const main = $('#view');
  const sameView = main.dataset.view === id, sy = window.scrollY; main.dataset.view = id;
  try { if (!groupsLoaded) await refreshGroups(); if (!catalogLoaded) await refreshCatalog(); if (!isStaff(ME)) await refreshAccess(); } catch {}
  renderNav(); closeMenu();
  const staffOnly = ['assign', 'students'].includes(id) || id.startsWith('review-');
  try {
    if (await courseRoute(main, id)) { /* handled by course.js */ }
    else if (staffOnly && !isStaff(ME)) { main.innerHTML = `<div class="wrap"><div class="empty">This page is for teachers. <a href="#home">Go to my tasks</a></div></div>`; }
    else if (id === 'users' && ME.role !== 'admin') { main.innerHTML = `<div class="wrap"><div class="empty">Only the admin can manage roles.</div></div>`; }
    else if (id === 'home') { currentCtx = isStaff(ME) ? 'Teacher dashboard' : 'Student task list'; await (isStaff(ME) ? teacherHome(main) : studentHome(main)); }
    else if (id === 'assign') { currentCtx = 'Assigning a task'; await assignView(main); }
    else if (id === 'students') { currentCtx = 'Student marks register'; await studentsView(main); }
    else if (id === 'users') { await usersView(main); }
    else if (id === 'profile') { await profileView(main); }
    else if (id.startsWith('work-')) { await workView(main, id.slice(5)); const a = main.querySelector('h1'); currentCtx = 'Working on the assigned task: ' + (a ? a.textContent : ''); }
    else if (id.startsWith('review-')) { currentCtx = 'Reviewing submissions'; await reviewView(main, id.slice(7)); }
    else if (!canOpen(id)) { currentCtx = 'Student activities'; main.innerHTML = lockedHtml(); }
    else {
      const v = VIEWS[id] || VIEWS.library; const t = TASKS.find(x => x.id === id);
      main.innerHTML = v.html(t);
      currentCtx = t ? `${t.kind}${t.num ? ' ' + t.num : ''}: ${t.title}. Task: ${t.task}` : v.ctx || 'Course overview';
      try { v.init && v.init(t); } catch (e) { console.error(e); }
      if (t) taskPanel(main, t.id);
    }
  } catch (e) { console.error(e); failed(main, e); }
  $('#tutorCtx').textContent = 'Context: ' + short(currentCtx, 90);
  if (sameView) window.scrollTo(0, sy); else window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const d = e.target.closest('[data-done]'); if (d) { toggleDone(d.dataset.done); const on = isDone(d.dataset.done); d.classList.toggle('ok', on); d.textContent = on ? 'Completed ✓' : 'Mark as completed'; return; }
  const c = e.target.closest('[data-copy]'); if (c) { copyText(c.dataset.copy, c); return; }
  const a = e.target.closest('[data-ask]'); if (a) { openTutor(a.dataset.ask, false); return; }
  if (e.target.closest('[data-tutor-open]')) { openTutor('', false); return; }
  if (e.target.closest('[data-signout]')) { history.replaceState(null, '', location.pathname + location.search); $('#view').innerHTML = ''; $('#view').dataset.view = ''; $('#tutor').hidden = true; API.signOut(); return; }
});

/* ---------- auth screens ---------- */
const show = which => { $('#bootScreen').hidden = which !== 'boot'; $('#authScreen').hidden = which !== 'auth'; $('#appScreen').hidden = which !== 'app'; };
function authTab(t) {
  $$('[data-authtab]').forEach(b => b.classList.toggle('on', b.dataset.authtab === t));
  $('#signinForm').hidden = t !== 'in'; $('#signupForm').hidden = t !== 'up'; $('#profileForm').hidden = t !== 'profile';
  $('.tabs').hidden = t === 'profile'; $('#authErr').hidden = true; $('#authOk').hidden = true;
}
const authErr = e => { const el = $('#authErr'); el.textContent = errMsg(e); el.hidden = false; $('#authOk').hidden = true; };
$$('[data-authtab]').forEach(b => b.onclick = () => authTab(b.dataset.authtab));
$$('[data-batchfor]').forEach(d => { d.innerHTML = batchField(d.dataset.batchfor); });
$('#signinForm').addEventListener('submit', async e => {
  e.preventDefault(); const email = $('#inEmail').value.trim(), pw = $('#inPw').value; if (!email || !pw) return authErr({message: 'Enter your email and password.'});
  const b = $('#inBtn'); b.disabled = true; b.textContent = 'Signing in…';
  try { await API.signIn(email, pw); } catch (er) { authErr(er); } finally { b.disabled = false; b.textContent = 'Sign in'; }
});
$('#signupForm').addEventListener('submit', async e => {
  e.preventDefault(); const data = {name: $('#upName').value.trim(), email: $('#upEmail').value.trim(), password: $('#upPw').value, roll: $('#upRoll').value.trim(), enrol: $('#upEnrol').value.trim(), batch: batchValue('up')};
  if (!data.name) return authErr({message: 'Enter your full name.'}); if (!data.email) return authErr({code: 'auth/invalid-email'}); if (data.password.length < 6) return authErr({code: 'auth/weak-password'}); const miss = missingDetail(data); if (miss) return authErr({message: miss});
  const b = $('#upBtn'); b.disabled = true; b.textContent = 'Creating account…';
  try { await API.signUp(data); } catch (er) { authErr(er); } finally { b.disabled = false; b.textContent = 'Create account'; }
});
$('#profileForm').addEventListener('submit', async e => {
  e.preventDefault(); const name = $('#pfName').value.trim(); if (!name) return authErr({message: 'Enter your full name.'});
  const data = {name, roll: $('#pfRoll').value.trim(), enrol: $('#pfEnrol').value.trim(), batch: batchValue('pf')}, miss = missingDetail(data); if (miss) return authErr({message: miss});
  try { await API.completeProfile(data); } catch (er) { authErr(er); }
});
$('#forgotBtn').onclick = async () => {
  const email = $('#inEmail').value.trim(); if (!email) return authErr({message: 'Type your email above first, then choose Forgot password.'});
  try { await API.resetPassword(email); const ok = $('#authOk'); ok.textContent = 'If an account exists for ' + email + ', a reset link has been sent. Check your inbox and spam folder.'; ok.hidden = false; $('#authErr').hidden = true; } catch (er) { authErr(er); }
};
function paintUser() { $('#who').innerHTML = `<span class="nm">${esc(ME.name || ME.email)}</span>${roleChip(ME.role)}`; }

let removedNotice = false;
function onUser(u) {
  ME = u; groupsLoaded = false; GROUPS = []; catalogLoaded = false; CATALOG_ITEMS = [];
  if (u && u.removed) { ME = null; removedNotice = true; API.signOut(); return; }
  if (!u) { show('auth'); authTab('in'); if (removedNotice) { removedNotice = false; authErr({code: 'app/removed'}); } return; }
  if (u.incomplete) { show('auth'); authTab('profile'); return; }
  show('app'); paintUser(); route();
}

/* ---------- boot ---------- */
(async () => {
  if (CFG.institute) { $('#instName').textContent = CFG.institute + ' · Network & Information Security'; $('#topSub').textContent = CFG.institute + ' · NIS (SLA)'; }
  if (!window.claude) document.body.classList.add('no-ai');
  try { await API.init(); }
  catch (e) { console.error(e); $('#bootScreen').innerHTML = `<div class="verdict bad" style="max-width:480px">Could not start: ${esc(errMsg(e))} Check the settings in firebase-config.js.</div>`; return; }
  if (API.mode === 'demo') {
    $('#demoBanner').hidden = false; $('#demoStrip').hidden = false;
    $('#demoAccounts').innerHTML = [['admin@demo.nis', 'Admin'], ['teacher@demo.nis', 'Teacher'], ['aarav@demo.nis', 'Student 1'], ['sneha@demo.nis', 'Student 2']].map(([e, l]) => `<button class="btn sm" type="button" data-demo="${e}">${l}</button>`).join('');
    $$('[data-demo]').forEach(b => b.onclick = () => { authTab('in'); $('#inEmail').value = b.dataset.demo; $('#inPw').value = 'demo1234'; $('#signinForm').requestSubmit(); });
  }
  API.onAuth(onUser);
})();

/* close an open "More" menu when clicking elsewhere or choosing an item */
document.addEventListener('click', e => { document.querySelectorAll('details.more[open]').forEach(d => { if (!d.contains(e.target) || e.target.closest('.menu')) d.open = false; }); });
