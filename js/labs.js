/* NIS-SLA: learning content, labs and AI tutor */
/* ---------- utilities ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc = new TextEncoder(), dec = new TextDecoder();
const subtle = crypto.subtle;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const fp = b => hex(b).toUpperCase().match(/../g).join(':');
const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const short = (s, n = 64) => s.length > n ? s.slice(0, n) + '…' : s;
const ms = v => v < 1 ? v.toFixed(3) + ' ms' : v < 100 ? v.toFixed(2) + ' ms' : v.toFixed(0) + ' ms';
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const store = {
  get(k, d) { try { const v = localStorage.getItem('nis:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nis:' + k, JSON.stringify(v)); } catch {} }
};
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = o, 1400); }
  catch { toast('Copy is blocked here. Select the text and press Ctrl+C.'); }
}
/* runtime capabilities (absent outside the Claude viewer) */
let dl = null, sampleFn = null;
window.claude?.use?.('downloads').then(d => dl = d).catch(() => {});
window.claude?.use?.('sample').then(s => { sampleFn = s; }).catch(() => {});
async function saveFile(filename, data) {
  if (!dl) { toast('Saving files is not available in this view.'); return false; }
  try { await dl.save({ filename, data }); return true; }
  catch (e) { if (!['cancelled', 'declined', 'dismissed'].includes(e?.code)) toast('Could not save the file (' + (e?.code || 'error') + ').'); return false; }
}

/* ---------- syllabus data ---------- */
const CO = {
  CO1: 'Identify types of cyber attacks and threats.',
  CO2: 'Apply multi-factor user authentication and access control.',
  CO3: 'Implement encryption/decryption techniques.',
  CO4: 'Use tools and techniques to prevent cyber attacks.',
  CO5: 'Apply security on network and database.'
};
const TASKS = [
  {id:'a-signature',g:'Assignments',kind:'Assignment',num:1,nav:'Digital signatures',title:'Digital signatures: authenticity and integrity',co:['CO3'],task:'Explain the role of digital signatures in verifying authenticity and integrity in a communication system.'},
  {id:'a-rsa',g:'Assignments',kind:'Assignment',num:2,nav:'RSA key generation',title:'RSA: generating the public and private key',co:['CO3'],task:'Describe the working of the RSA encryption algorithm showing generation of public and private key.'},
  {id:'a-email',g:'Assignments',kind:'Assignment',num:3,nav:'Securing email',title:'Cryptography in secure email',co:['CO3','CO5'],task:'Illustrate the use of cryptography in securing email communication.'},
  {id:'a-caesar',g:'Assignments',kind:'Assignment',num:4,nav:'Caesar cipher',title:'Caesar cipher: HELLO with a shift of 3',co:['CO3'],task:'Encrypt the message "HELLO" using a Caesar Cipher with a shift of 3.'},
  {id:'a-algos',g:'Assignments',kind:'Assignment',num:5,nav:'Symmetric vs asymmetric',title:'Symmetric and asymmetric algorithms',co:['CO3'],task:'Describe algorithms for symmetric and asymmetric cryptography.'},
  {id:'a-attacks',g:'Assignments',kind:'Assignment',num:6,nav:'Active vs passive attacks',title:'Active and passive security attacks',co:['CO1','CO4'],task:'Explain the difference between active and passive security attacks. Provide examples of each.'},
  {id:'a-access',g:'Assignments',kind:'Assignment',num:7,nav:'DAC, MAC and RBAC',title:'DAC, MAC and RBAC compared',co:['CO2'],task:'Compare and contrast DAC, MAC, and RBAC in terms of security, flexibility, and ease of use.'},
  {id:'mp-audio',g:'Micro projects',kind:'Micro project',num:1,nav:'Audio steganography',title:'Audio steganography with encryption',co:['CO3','CO4'],task:'Implement a communication system using steganography. Encrypt the audio file and message using any cryptography technique.'},
  {id:'mp-image',g:'Micro projects',kind:'Micro project',num:2,nav:'Image steganography',title:'Image steganography with encryption',co:['CO3','CO4'],task:'Implement a communication system using steganography. Encrypt the image and message using any cryptography technique.'},
  {id:'mp-clientserver',g:'Micro projects',kind:'Micro project',num:3,nav:'Client/server crypto',title:'Client/server communication with cryptography',co:['CO3','CO5'],task:'Implement client/server communication using cryptography tools in the laboratory.'},
  {id:'mp-twotech',g:'Micro projects',kind:'Micro project',num:4,nav:'A → B: two techniques',title:'User A to user B: two encryption techniques',co:['CO3'],task:'User A wants to send a message to user B securely on the network. (i) Select any two techniques to encrypt the message, (ii) implement both, (iii) evaluate the results, (iv) compare the complexity of both, (v) prepare a report.'},
  {id:'mp-mfa',g:'Micro projects',kind:'Micro project',num:5,nav:'MFA admin report',title:'Admin report: authentication for fixed employee systems',co:['CO1','CO2'],task:'Prepare an admin-level report for a company that allocates a fixed system to each employee for authentic access. (i) Explain single-level authentication methods, (ii) apply their weaknesses and threats to this problem, (iii) suggest multi-factor authentication, (iv) compare the impact of single and multi-factor authentication.'},
  {id:'mp-cert',g:'Micro projects',kind:'Micro project',num:6,nav:'Digital certificate',title:'Create a digital certificate',co:['CO3','CO5'],task:'Create a digital certificate for your department or personal communication.'},
  {id:'courses',g:'Other',kind:'Other activity',num:'',nav:'Online course',title:'Complete an online NIS course',co:['CO1','CO2','CO3','CO4','CO5'],task:'Complete any course related to Network and Information Security on Infosys Springboard or NPTEL.'}
];
const BANK = [
  {id:'b1',co:'CO1',t:'Map five recent cyber attacks reported in Indian news (phishing, ransomware, data leak, DDoS, UPI fraud) to threat categories and the security goal (C, I or A) each one broke.',p:'List five well-known types of cyber attack seen in India (phishing, ransomware, data breach, DDoS, UPI/OTP fraud). For each, explain in 3 lines how it works, which of confidentiality, integrity or availability it breaks, and one way to prevent it. Do not invent specific incidents or figures.'},
  {id:'b2',co:'CO1',t:'Threat-model your college result portal using STRIDE and rank the threats by risk.',p:'Help me threat-model a college result portal using STRIDE. Ask me 3 questions about how the portal works first, then wait for my answers before listing threats.'},
  {id:'b3',co:'CO2',t:'Evaluate the password policy of any one portal you use against current guidance (length, reuse, MFA, lockout).',p:'Give me a checklist of what a good password policy should contain today (length, complexity, reuse, lockout, MFA, password managers). Explain why each point matters in one line.'},
  {id:'b4',co:'CO2',t:'Explain FAR, FRR and EER for biometric authentication with a worked numerical example.',p:'Explain False Acceptance Rate, False Rejection Rate and Equal Error Rate for a fingerprint system using a worked example with 1000 genuine and 1000 impostor attempts. Then give me 2 numerical questions to solve myself.'},
  {id:'b5',co:'CO3',t:'Encrypt "NETWORK SECURITY" with Vigenère (key: KEY) and Playfair (key: MONARCHY) by hand, then verify.',p:'I will encrypt "NETWORK SECURITY" with the Vigenère cipher using key KEY. Do not give me the answer. Check my working step by step when I paste it, and point out the first wrong letter if any.'},
  {id:'b6',co:'CO3',t:'Differentiate hashing, encryption and encoding with an example of each (SHA-256, AES, Base64).',p:'Explain the difference between hashing, encryption and encoding using SHA-256, AES and Base64 as examples. Include one common misconception students have about each.'},
  {id:'b7',co:'CO4',t:'Create and test an inbound rule in Windows Defender Firewall that blocks a port on your lab machine. Record screenshots.',p:'Give me step-by-step instructions to create an inbound rule in Windows Defender Firewall that blocks TCP port 8080 on my own lab PC, and how to test that the rule works. Also explain what stateful filtering means.'},
  {id:'b8',co:'CO4',t:'Compare IDS and IPS, and signature-based and anomaly-based detection, with one tool example for each (e.g. Snort, Suricata).',p:'Compare IDS vs IPS and signature-based vs anomaly-based detection in a table-free explanation. Name one open-source tool for each and say where it sits in a college network.'},
  {id:'b9',co:'CO4',t:'Scan your own lab VM with Nmap (with permission) and explain each open port and how to close it.',p:'I have permission to scan my own lab virtual machine. Explain what the Nmap options -sS, -sV and -p- do, how to read the output, and how I would decide which open services to disable.'},
  {id:'b10',co:'CO5',t:'Explain IPsec AH and ESP in transport and tunnel mode with packet diagrams.',p:'Explain IPsec AH and ESP in transport mode and tunnel mode. Draw the packet layout for each as plain text boxes and say what is encrypted and what is authenticated.'},
  {id:'b11',co:'CO5',t:'Demonstrate SQL injection on a deliberately vulnerable lab app (e.g. DVWA) and fix it with parameterised queries.',p:'Explain how SQL injection works on a login form, using a vulnerable query as an example, and show the fixed version using parameterised queries in PHP and Python. This is for a lab exercise on my own DVWA setup.'},
  {id:'b12',co:'CO5',t:'Design database access control for a college: create roles and use GRANT/REVOKE for students, faculty and the exam cell.',p:'Help me design database roles for a college system with students, faculty and exam-cell staff. Show the SQL GRANT and REVOKE statements for MySQL and explain the principle of least privilege.'}
];
const PROMPTS = {
  'a-signature':[
    ['Explain','Explain how a digital signature gives authenticity, integrity and non-repudiation, using an online fee payment receipt as the example. Keep it at diploma level and end with 3 self-test questions.'],
    ['Critique','Here is my answer on digital signatures: [paste your answer]. List technical mistakes and missing points. Do not rewrite it for me.'],
    ['Visualise','Draw a plain-text flow diagram of signing and verifying a message with SHA-256 and RSA. Label which key (sender private or sender public) is used at each step.']],
  'a-rsa':[
    ['Explain','Walk me through RSA key generation with p = 61, q = 53 and e = 17. Show n, φ(n), d and how d is found with the extended Euclidean algorithm.'],
    ['Critique','Check my RSA calculation step by step and tell me where I went wrong first: [paste your working].'],
    ['Extend','Why is RSA secure, and why must p and q be very large in practice? Explain the factoring problem in simple words and say what key size is recommended today.']],
  'a-email':[
    ['Explain','Explain how PGP secures an email using both symmetric and asymmetric cryptography plus a digital signature. Show what the sender and receiver each do, step by step.'],
    ['Compare','Compare PGP, S/MIME, TLS (STARTTLS) and SPF/DKIM/DMARC for email security: what each one protects and what it does not.'],
    ['Critique','Review my diagram description of secure email and point out any step where the wrong key is used: [paste your answer].']],
  'a-caesar':[
    ['Explain','Show me how to encrypt HELLO with a Caesar cipher shift of 3 using the formula C = (P + k) mod 26, letter by letter.'],
    ['Practise','Give me 3 Caesar cipher practice questions (one encryption, one decryption, one where I must find the key). Do not show answers until I reply.'],
    ['Extend','Explain why the Caesar cipher is weak, including brute force and frequency analysis, and how the Vigenère cipher improves on it.']],
  'a-algos':[
    ['Explain','Describe the steps of AES (SubBytes, ShiftRows, MixColumns, AddRoundKey) and DES (Feistel rounds) in simple language, with the key and block sizes of each.'],
    ['Compare','Compare symmetric and asymmetric cryptography on speed, key distribution, key size, and typical use. Give two algorithms of each.'],
    ['Practise','Give me a Diffie–Hellman numerical with small numbers (p = 23, g = 5) and let me solve it before you check.']],
  'a-attacks':[
    ['Explain','Explain the difference between active and passive attacks using the X.800 classification. Give two real-world style examples of each.'],
    ['Practise','Give me 8 short scenarios and ask me to classify each as an active or passive attack. Check my answers after I reply.'],
    ['Defend','For eavesdropping, traffic analysis, masquerade, replay, modification and denial of service, name one prevention technique each and explain how it works.']],
  'a-access':[
    ['Explain','Explain DAC, MAC and RBAC with a hospital example: who decides permissions in each model and how access is checked.'],
    ['Compare','Compare DAC, MAC and RBAC on security, flexibility and ease of use. Give a reason for each rating rather than just the rating.'],
    ['Critique','Here is my comparison of DAC, MAC and RBAC: [paste]. Tell me which claims are wrong or too general.']],
  'mp-audio':[
    ['Plan','Help my group plan an audio steganography micro project: LSB embedding in a 16-bit WAV file, AES encryption of the message, and testing. Give a 4-week plan and a report outline.'],
    ['Explain','Explain LSB audio steganography and why it fails if the file is converted to MP3. Suggest a more robust technique for the report\'s future scope section.'],
    ['Evaluate','How should we evaluate an audio steganography system? Explain capacity, imperceptibility (SNR) and robustness, with formulas.']],
  'mp-image':[
    ['Plan','Help my group plan an image steganography micro project using LSB embedding in PNG images with AES-encrypted messages. Give module breakdown, roles for 4 members, and a report outline.'],
    ['Explain','Explain why LSB steganography works in PNG but not JPEG, and what PSNR tells us about image quality after embedding.'],
    ['Code review','Review this Python code for embedding a message into an image with Pillow and suggest fixes: [paste your code].']],
  'mp-clientserver':[
    ['Plan','Help me build a Python client/server chat that encrypts messages with Fernet from the cryptography library. Explain each step and how to run it on two lab PCs.'],
    ['Explain','Explain the TLS 1.3 handshake in simple steps: key exchange, certificate check, and how the session key is derived.'],
    ['Debug','My socket program shows this error: [paste error]. Explain what causes it and how to fix it.']],
  'mp-twotech':[
    ['Plan','We must compare two encryption techniques for sending a message from user A to user B. Suggest a fair evaluation method (time, ciphertext size, key space, attack resistance).'],
    ['Explain','Explain the time complexity of Caesar, Vigenère, AES and RSA encryption in terms of message length and key size.'],
    ['Critique','Review the results section of our report and check whether our conclusions follow from the numbers: [paste].']],
  'mp-mfa':[
    ['Explain','List single-factor authentication methods (knowledge, possession, inherence) with one weakness each, for a company where every employee has a fixed desktop.'],
    ['Design','Suggest a multi-factor authentication design for employees who each use one fixed desktop. Justify each factor and explain what happens when a factor is lost.'],
    ['Critique','Review this admin report section and tell me if it would convince a non-technical manager: [paste].']],
  'mp-cert':[
    ['Explain','Explain what fields an X.509 v3 certificate contains (subject, issuer, validity, public key, extensions, signature) and what each is used for.'],
    ['Lab','Give OpenSSL commands to create a department root CA and then issue a personal certificate signed by it. Explain every option used.'],
    ['Compare','Explain the difference between a self-signed certificate and a CA-issued certificate, and why browsers warn about self-signed ones.']],
  'courses':[
    ['Plan','I want to complete a free online course on network and information security. Suggest how to choose between Infosys Springboard and NPTEL courses and how to plan study time around my diploma classes.'],
    ['Revise','Make me a 10-question revision quiz on cryptography basics. Ask one question at a time and wait for my answer.'],
    ['Reflect','Help me write a short reflection on what I learnt from my online course and how it connects to my NIS course outcomes. Ask me questions first.']]
};

/* ---------- progress ---------- */
let done = store.get('done', {});
const isDone = id => !!done[id];
function toggleDone(id) { done[id] = !done[id]; store.set('done', done); renderNav(); }

/* ---------- shared view pieces ---------- */
function head(t, extra = '') {
  return `<header class="vhead">
    <div class="eyebrow"><span>${esc(t.kind)}${t.num ? ' ' + t.num : ''}</span>${t.co.map(c => `<span class="chip co" title="${esc(CO[c])}">${c}</span>`).join('')}${t.kind === 'Micro project' ? '<span class="chip">Group activity</span>' : ''}</div>
    <h1>${esc(t.title)}</h1>
    <p class="task">${esc(t.task)}</p>
    ${extra}
    <div class="row"><button class="btn${isDone(t.id) ? ' ok' : ''}" data-done="${t.id}">${isDone(t.id) ? 'Completed ✓' : 'Mark as completed'}</button><button class="btn ghost" data-tutor-open>Ask the AI tutor about this</button></div>
  </header>`;
}
function sec(tag, title, body, extra = '') {
  return `<section class="sec"><div class="sh"><span class="tag">${tag}</span><h2>${title}</h2>${extra}</div>${body}</section>`;
}
function promptsBlock(id) {
  const list = PROMPTS[id] || [];
  return sec('AI-assisted activity', 'Use an AI platform, then verify', `
    <p class="lede">Run these prompts in the built-in AI tutor or on any AI platform. Use the answer to learn, then write your submission in your own words.</p>
    <div class="prompts">${list.map(([k, p]) => `<div class="prompt"><span class="k">${esc(k)}</span><q>${esc(p)}</q><div class="row"><button class="btn sm" data-copy="${esc(p)}">Copy prompt</button><button class="btn sm ghost" data-ask="${esc(p)}">Ask tutor</button></div></div>`).join('')}</div>
    <div class="ailog"><b>Record in your SLA log:</b> the prompt you used, one thing you checked against your textbook or this lab, and what you changed in your own answer. AI answers can be wrong; your teacher marks your understanding, not the AI's text.</div>`);
}

/* ---------- classical ciphers ---------- */
const caesar = (s, k) => s.replace(/[A-Za-z]/g, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + k) % 26 + 26) % 26 + b); });
function vigenere(s, key, dir) {
  const k = (key.toUpperCase().replace(/[^A-Z]/g, '') || 'A'); let j = 0;
  return s.replace(/[A-Za-z]/g, c => { const b = c <= 'Z' ? 65 : 97; const sh = (k.charCodeAt(j++ % k.length) - 65) * dir; return String.fromCharCode(((c.charCodeAt(0) - b + sh) % 26 + 26) % 26 + b); });
}
function railPattern(n, r) { const p = []; let i = 0, d = 1; for (let k = 0; k < n; k++) { p.push(i); if (r > 1) { if (i === 0) d = 1; else if (i === r - 1) d = -1; i += d; } } return p; }
function railEnc(s, r) { const ch = [...s]; if (r < 2) return s; const p = railPattern(ch.length, r); const rows = Array.from({length: r}, () => []); ch.forEach((c, k) => rows[p[k]].push(c)); return rows.map(x => x.join('')).join(''); }
function railDec(s, r) { const ch = [...s]; if (r < 2) return s; const p = railPattern(ch.length, r); const cnt = Array(r).fill(0); p.forEach(x => cnt[x]++); const rows = []; let pos = 0; for (let x = 0; x < r; x++) { rows.push(ch.slice(pos, pos + cnt[x])); pos += cnt[x]; } const idx = Array(r).fill(0); return p.map(x => rows[x][idx[x]++]).join(''); }

/* ---------- RSA maths (BigInt) ---------- */
const modpow = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; e >>= 1n; b = b * b % m; } return r; };
function egcd(a, b) { let [or, r] = [a, b], [os, s] = [1n, 0n], [ot, t] = [0n, 1n]; const rows = []; while (r !== 0n) { const q = or / r; rows.push({a: or, b: r, q}); [or, r] = [r, or - q * r]; [os, s] = [s, os - q * s]; [ot, t] = [t, ot - q * t]; } return {g: or, x: os, y: ot, rows}; }
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

/* ---------- payload crypto for steganography ---------- */
async function pwKey(pw, salt) {
  const base = await subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function sealPayload(msg, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({name: 'AES-GCM', iv}, await pwKey(pw, salt), enc.encode(msg)));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, ct.length);
  return {bytes: cat(enc.encode('NIS1'), salt, iv, len, ct), salt, iv, ct};
}
function readBytes(n, offset, getBit) { const o = new Uint8Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | getBit((offset + i) * 8 + j); o[i] = v; } return o; }
async function openPayload(getBit, slots, pw) {
  if (slots < 36 * 8) throw new Error('The carrier is too small to hold a message.');
  const h = readBytes(36, 0, getBit);
  if (dec.decode(h.subarray(0, 4)) !== 'NIS1') throw new Error('No hidden message found. The file was not made by this tool, or it was re-compressed.');
  const len = new DataView(h.buffer).getUint32(32);
  if ((36 + len) * 8 > slots) throw new Error('The hidden length is larger than the carrier. The file is damaged.');
  const ct = readBytes(len, 36, getBit);
  try { return dec.decode(await subtle.decrypt({name: 'AES-GCM', iv: h.subarray(20, 32)}, await pwKey(pw, h.subarray(4, 20)), ct)); }
  catch { throw new Error('Wrong password, or the hidden data was altered. AES-GCM authentication failed.'); }
}

/* ---------- views ---------- */
const VIEWS = {};

/* HOME */
VIEWS.home = {
  ctx: 'Course overview',
  html() {
    const all = [...TASKS, ...BANK.map(b => ({id: b.id, co: [b.co]}))];
    const coRows = Object.keys(CO).map(c => { const ts = all.filter(t => t.co.includes(c)); const d = ts.filter(t => isDone(t.id)).length; const pct = ts.length ? Math.round(d / ts.length * 100) : 0;
      return `<div class="coitem"><span class="code">${c}</span><span>${esc(CO[c])}<br><span class="small muted">${d} of ${ts.length} tasks done</span></span><span class="stack" style="gap:4px"><div class="bar ok"><i style="width:${pct}%"></i></div><span class="small muted pct">${pct}%</span></span></div>`; }).join('');
    const matrix = TASKS.map(t => `<tr><td><a href="#${t.id}">${esc(t.kind === 'Assignment' ? 'A' + t.num : t.kind === 'Micro project' ? 'MP' + t.num : 'Other')} · ${esc(t.nav)}</a></td>${Object.keys(CO).map(c => `<td class="c">${t.co.includes(c) ? `<span class="dot${isDone(t.id) ? ' done' : ''}" title="${c}"></span>` : ''}</td>`).join('')}</tr>`).join('');
    const bankCO = Object.keys(CO).map(c => `<td class="c small muted">${BANK.filter(b => b.co === c).length}</td>`).join('');
    return `<div class="wrap">
      <section class="hero">
        <div class="stack" style="gap:14px">
          <div class="eyebrow"><span>Self-learning assessment</span><span class="chip key">AI-assisted</span></div>
          <h1>Network and Information Security, worked through in the lab</h1>
          <p class="lede">Every SLA assignment and micro project from the syllabus, each with short notes, a working lab you can run in the browser, and AI prompts that help you learn without copying. Your progress is saved in this browser.</p>
          <div class="row"><a class="btn primary" href="#a-signature">Start with Assignment 1</a><a class="btn" href="#mp-image">Open a micro project</a></div>
        </div>
        <div class="cipherstrip" aria-hidden="true">
          <div>plain&nbsp;&nbsp;<i>H E L L O</i></div>
          <div>k = 3&nbsp;&nbsp;<b>K H O O R</b></div>
          <div>sha256&nbsp;<span id="heroHash">…</span></div>
          <div>rsa&nbsp;&nbsp;&nbsp;&nbsp;n = 3233, e = 17, d = <b>2753</b></div>
          <div>dh&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;5<sup>6</sup> mod 23 = <i>8</i></div>
        </div>
      </section>
      ${sec('Course outcomes', 'Your progress by CO', `<div class="card colist">${coRows}</div>`)}
      ${sec('Coverage', 'Which task covers which CO', `<p class="lede">The syllabus asks teachers to set assignments that cover all five COs. The listed assignments focus on CO3, so the <a href="#bank">assignment bank</a> adds tasks for CO1, CO2, CO4 and CO5.</p>
        <div class="tw"><table class="t"><thead><tr><th>Task</th>${Object.keys(CO).map(c => `<th class="c">${c}</th>`).join('')}</tr></thead><tbody>${matrix}<tr><td><a href="#bank">Assignment bank (tasks per CO)</a></td>${bankCO}</tr></tbody></table></div>`)}
      ${sec('Ground rules', 'Using AI platforms in SLA work', `<div class="grid3">
        <div class="card stack"><h3>Learn with it</h3><p class="small">Ask for explanations, worked examples, practice questions and feedback on your own draft. Each task has three ready prompts: explain, practise or critique, and extend.</p></div>
        <div class="card stack"><h3>Verify it</h3><p class="small">Check every AI answer against your textbook, your teacher's notes and the lab on this page. RSA numbers, cipher outputs and command options are easy to test here.</p></div>
        <div class="card stack"><h3>Declare it</h3><p class="small">Write the final answer yourself. Note the prompts you used in your SLA log. Micro projects are group work, so each member records their own contribution.</p></div></div>`)}
      ${sec('From the syllabus', 'Notes for students and faculty', `<div class="card notes small"><ul>
        <li>The listed assignments and micro projects are suggestions. Faculty prepare their own bank in a similar way and allocate a judicious mix based on each student's strengths and weaknesses.</li>
        <li>Micro projects are completed as group activities.</li>
        <li>SLA marks are awarded from the continuous assessment record. Teachers assign tasks and record marks from the teacher dashboard.</li>
        <li>For courses without an SLA component these tasks are optional, and may be used for tutorials or FA-PR evaluation.</li></ul></div>`)}
    </div>`;
  },
  async init() { const h = await subtle.digest('SHA-256', enc.encode('HELLO')); const el = $('#heroHash'); if (el) el.textContent = hex(h).slice(0, 24) + '…'; }
};

/* A1 DIGITAL SIGNATURE */
VIEWS['a-signature'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'What a digital signature proves', `<div class="grid2">
      <div class="notes"><p>A digital signature is a value computed from a message and the sender's <b>private key</b>. Anyone with the sender's <b>public key</b> can check it.</p>
      <ol><li><b>Sign:</b> the sender hashes the message (e.g. SHA-256) and encrypts the hash with their private key.</li>
      <li><b>Send:</b> message + signature travel together.</li>
      <li><b>Verify:</b> the receiver hashes the received message, and checks the signature with the sender's public key. If both hashes match, the signature is valid.</li></ol></div>
      <div class="notes"><ul><li><b>Integrity:</b> changing even one character changes the hash, so verification fails.</li>
      <li><b>Authenticity:</b> only the holder of the private key could produce a signature that the matching public key accepts.</li>
      <li><b>Non-repudiation:</b> the sender cannot later deny signing, because nobody else has the private key.</li>
      <li>A signature does <b>not</b> give confidentiality. The message is still readable unless it is also encrypted.</li>
      <li>Public keys are bound to identities by <b>digital certificates</b> issued by a Certificate Authority.</li></ul></div></div>`)}
    ${sec('Lab', 'Sign, tamper, verify', `<div class="card stack">
      <ol class="steps">
        <li><div class="stack"><b>Sender Priya generates an RSA-2048 key pair</b><div class="row"><button class="btn primary" id="sgGen">Generate key pair</button><span class="small muted" id="sgKeyInfo">No key yet</span></div></div></li>
        <li><div class="stack"><b>Priya writes and signs the message</b><label class="f">Message<textarea id="sgMsg">Fee receipt No. 2481: Rs 12,500 received from Arjun Patil for Semester 5.</textarea></label>
          <button class="btn" id="sgSign" disabled>Hash and sign</button>
          <div class="small muted">SHA-256 hash of message</div><div class="out" id="sgHash">—</div>
          <div class="small muted">Signature (base64, 256 bytes)</div><div class="out key" id="sgSig">—</div></div></li>
        <li><div class="stack"><b>The message crosses the network</b><p class="small muted">Edit the received copy, or let an attacker change it, before verifying.</p>
          <label class="f">Message as received by the college office<textarea id="sgRecv"></textarea></label>
          <div class="row"><button class="btn sm" id="sgTamper">Attacker changes the amount</button><button class="btn sm ghost" id="sgReset">Restore original</button></div></div></li>
        <li><div class="stack"><b>Office verifies</b><div class="row"><button class="btn primary" id="sgVerify" disabled>Verify with Priya's public key</button><button class="btn" id="sgImpostor" disabled>Verify with an impostor's public key</button></div>
          <div class="verdict idle" id="sgVerdict">Sign the message first.</div></div></li>
      </ol></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const alg = {name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'};
    let keys, imp, sig, signed;
    const v = (cls, txt) => { const el = $('#sgVerdict'); el.className = 'verdict ' + cls; el.textContent = txt; };
    $('#sgGen').onclick = async () => { $('#sgGen').disabled = true; const t0 = performance.now(); keys = await subtle.generateKey(alg, true, ['sign', 'verify']); imp = await subtle.generateKey(alg, true, ['sign', 'verify']);
      const spki = await subtle.exportKey('spki', keys.publicKey); const f = await subtle.digest('SHA-256', spki);
      $('#sgKeyInfo').textContent = 'Key ready in ' + ms(performance.now() - t0) + ' · public key fingerprint ' + fp(f).slice(0, 23) + '…'; $('#sgSign').disabled = false; $('#sgGen').disabled = false; };
    $('#sgSign').onclick = async () => { signed = $('#sgMsg').value; $('#sgHash').textContent = hex(await subtle.digest('SHA-256', enc.encode(signed)));
      sig = await subtle.sign(alg, keys.privateKey, enc.encode(signed)); $('#sgSig').textContent = b64(sig); $('#sgRecv').value = signed; $('#sgVerify').disabled = $('#sgImpostor').disabled = false; v('idle', 'Signed. Now verify, or tamper with the received message first.'); };
    $('#sgTamper').onclick = () => { $('#sgRecv').value = ($('#sgRecv').value || signed || '').replace(/12,500/, '1,250').replace(/Arjun Patil/, 'Eve Sharma'); };
    $('#sgReset').onclick = () => { $('#sgRecv').value = signed || ''; };
    const verify = async key => { const r = $('#sgRecv').value; const ok = await subtle.verify(alg, key, sig, enc.encode(r)); const rh = hex(await subtle.digest('SHA-256', enc.encode(r)));
      if (ok) v('ok', '✓ Signature valid. The message is unchanged (integrity) and was signed with Priya\'s private key (authenticity).');
      else if (key === imp.publicKey) v('bad', '✗ Signature invalid. This public key does not belong to the signer, so authenticity cannot be confirmed.');
      else v('bad', '✗ Signature invalid. The received message hashes to ' + rh.slice(0, 16) + '…, which does not match what Priya signed. Integrity is broken.'); };
    $('#sgVerify').onclick = () => verify(keys.publicKey);
    $('#sgImpostor').onclick = () => verify(imp.publicKey);
  }
};

/* A2 RSA */
VIEWS['a-rsa'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'How RSA works', `<div class="grid2"><div class="notes"><p>RSA is an <b>asymmetric</b> algorithm (Rivest, Shamir, Adleman, 1977). Its security rests on the difficulty of factoring a very large <i>n</i> back into its two primes.</p>
      <ol><li>Choose two large primes <i>p</i> and <i>q</i>.</li><li>Compute <i>n = p × q</i> (the modulus).</li><li>Compute <i>φ(n) = (p − 1)(q − 1)</i>.</li><li>Choose <i>e</i> with 1 &lt; e &lt; φ(n) and gcd(e, φ(n)) = 1.</li><li>Compute <i>d</i> so that <i>d × e ≡ 1 (mod φ(n))</i>.</li></ol></div>
      <div class="notes"><ul><li><b>Public key:</b> (e, n). <b>Private key:</b> (d, n).</li><li><b>Encrypt:</b> C = M<sup>e</sup> mod n</li><li><b>Decrypt:</b> M = C<sup>d</sup> mod n</li><li><b>Sign:</b> S = H(M)<sup>d</sup> mod n, verify with e.</li><li>Real keys use primes of about 1024 bits each, giving a 2048-bit or larger n. The small numbers below are for learning only.</li></ul></div></div>`)}
    ${sec('Lab', 'Generate a key pair step by step', `<div class="card stack">
      <div class="grid3"><label class="f">Prime p<input type="number" id="rsP" value="61" min="2"></label><label class="f">Prime q<input type="number" id="rsQ" value="53" min="2"></label><label class="f">Public exponent e<input type="number" id="rsE" value="17" min="3"></label></div>
      <div class="row"><button class="btn primary" id="rsGo">Generate keys</button><button class="btn" id="rsRand">Random small primes</button></div>
      <div id="rsSteps"></div></div>
      <div class="card stack"><h3>Encrypt and decrypt with your key</h3><label class="f">Message (each character is encrypted as its character code; n must be above 255)<input type="text" id="rsMsg" value="HI"></label>
      <div class="tw"><table class="t" id="rsTable"></table></div></div>
      <div class="card stack"><h3>Compare: a real RSA-2048 key</h3><p class="small muted">Your browser's crypto engine generates a key of the size used on the web today.</p><div class="row"><button class="btn" id="rsReal">Generate RSA-2048</button></div><div class="out" id="rsRealOut">—</div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    let key = null;
    const go = () => {
      const p = +$('#rsP').value, q = +$('#rsQ').value; let e = +$('#rsE').value; const box = $('#rsSteps');
      if (!isPrime(p) || !isPrime(q)) { box.innerHTML = `<div class="verdict bad">Both p and q must be prime. ${!isPrime(p) ? p + ' is not prime.' : ''} ${!isPrime(q) ? q + ' is not prime.' : ''}</div>`; key = null; table(); return; }
      if (p === q) { box.innerHTML = `<div class="verdict bad">p and q must be different primes.</div>`; key = null; table(); return; }
      if (p * q > 1e12) { box.innerHTML = `<div class="verdict bad">Keep p and q under 1,000,000 for this demo.</div>`; key = null; table(); return; }
      const n = p * q, phi = (p - 1) * (q - 1);
      if (e <= 1 || e >= phi || gcd(e, phi) !== 1) { const sug = [3, 5, 7, 11, 13, 17, 19, 23, 65537].filter(x => x < phi && gcd(x, phi) === 1).slice(0, 5); box.innerHTML = `<div class="verdict bad">e = ${e} is not valid: it must satisfy 1 &lt; e &lt; φ(n) = ${phi} and gcd(e, ${phi}) = 1. Try ${sug.join(', ')}.</div>`; key = null; table(); return; }
      const r = egcd(BigInt(e), BigInt(phi)); const d = ((r.x % BigInt(phi)) + BigInt(phi)) % BigInt(phi);
      key = {n: BigInt(n), e: BigInt(e), d};
      box.innerHTML = `<ol class="steps">
        <li><div>p = <b>${p}</b>, q = <b>${q}</b> (both prime)</div></li>
        <li><div>n = p × q = ${p} × ${q} = <b>${n}</b></div></li>
        <li><div>φ(n) = (p − 1)(q − 1) = ${p - 1} × ${q - 1} = <b>${phi}</b></div></li>
        <li><div>e = <b>${e}</b>; gcd(${e}, ${phi}) = 1 ✓</div></li>
        <li><div class="stack"><div>Find d with d × ${e} ≡ 1 (mod ${phi}) using the extended Euclidean algorithm:</div>
          <div class="tw"><table class="t"><thead><tr><th class="num">a</th><th class="num">b</th><th class="num">q = ⌊a/b⌋</th><th class="num">a mod b</th></tr></thead><tbody>${r.rows.map(x => `<tr><td class="num">${x.a}</td><td class="num">${x.b}</td><td class="num">${x.q}</td><td class="num">${x.a % x.b}</td></tr>`).join('')}</tbody></table></div>
          <div>Back-substitution gives d = <b>${d}</b>. Check: ${d} × ${e} = ${d * BigInt(e)} = ${(d * BigInt(e)) / BigInt(phi)} × ${phi} + 1 ✓</div></div></li>
      </ol>
      <div class="grid2"><div class="out key">Public key  (e, n) = (${e}, ${n})</div><div class="out key">Private key (d, n) = (${d}, ${n})</div></div>`;
      table();
    };
    const table = () => {
      const tb = $('#rsTable'); if (!key) { tb.innerHTML = '<tbody><tr><td class="muted">Generate a valid key first.</td></tr></tbody>'; return; }
      if (key.n <= 255n) { tb.innerHTML = '<tbody><tr><td class="muted">n is ' + key.n + '. Pick larger primes so that n &gt; 255 and every character code fits.</td></tr></tbody>'; return; }
      const chars = [...$('#rsMsg').value].slice(0, 16);
      tb.innerHTML = `<thead><tr><th>Char</th><th class="num">M (code)</th><th class="num">C = M^${key.e} mod ${key.n}</th><th class="num">M' = C^d mod n</th><th>OK</th></tr></thead><tbody>${chars.map(ch => { const m = BigInt(ch.codePointAt(0)); if (m >= key.n) return `<tr><td>${esc(ch)}</td><td class="num">${m}</td><td colspan="3" class="muted">Code is larger than n; skipped.</td></tr>`; const c = modpow(m, key.e, key.n), m2 = modpow(c, key.d, key.n); return `<tr><td>${esc(ch)}</td><td class="num">${m}</td><td class="num">${c}</td><td class="num">${m2}</td><td>${m === m2 ? '✓' : '✗'}</td></tr>`; }).join('')}</tbody>`;
    };
    $('#rsGo').onclick = go; $('#rsMsg').oninput = table;
    $('#rsRand').onclick = () => { const primes = []; for (let i = 101; i < 400; i++) if (isPrime(i)) primes.push(i); const p = primes[Math.floor(Math.random() * primes.length)]; let q; do { q = primes[Math.floor(Math.random() * primes.length)]; } while (q === p); $('#rsP').value = p; $('#rsQ').value = q; const phi = (p - 1) * (q - 1); $('#rsE').value = [17, 5, 7, 11, 13, 19, 23, 3].find(x => gcd(x, phi) === 1); go(); };
    $('#rsReal').onclick = async () => { const o = $('#rsRealOut'); o.textContent = 'Generating…'; const t0 = performance.now(); const k = await subtle.generateKey({name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['encrypt', 'decrypt']); const dt = performance.now() - t0; const j = await subtle.exportKey('jwk', k.publicKey); const nBytes = Uint8Array.from(atob(j.n.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - j.n.length % 4) % 4)), c => c.charCodeAt(0)); const nBig = BigInt('0x' + hex(nBytes));
      o.textContent = `Generated in ${ms(dt)}\ne = 65537\nn has ${nBig.toString().length} decimal digits (${nBytes.length * 8} bits):\n${short(nBig.toString(), 180)}\n\nFactoring this n back into p and q is not feasible with known methods, which is why the private key stays secret.`; };
    go();
  }
};

/* A3 EMAIL */
VIEWS['a-email'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'Where cryptography sits in email', `<div class="grid2"><div class="notes"><p>Secure email systems such as <b>PGP</b> and <b>S/MIME</b> combine three tools:</p>
      <ol><li><b>Hash + digital signature</b> (sender's private key) for authenticity and integrity.</li><li><b>Symmetric encryption</b> (a random one-time session key, e.g. AES) for the body, because it is fast.</li><li><b>Asymmetric encryption</b> (receiver's public key, e.g. RSA) to wrap the session key, so only the receiver can unwrap it.</li></ol>
      <p>The receiver reverses this: unwrap the session key with their private key, decrypt the body, then verify the signature with the sender's public key.</p></div>
      <div class="tw"><table class="t"><thead><tr><th>Mechanism</th><th>Protects</th></tr></thead><tbody>
      <tr><td>PGP / OpenPGP</td><td>End-to-end confidentiality and signature; web of trust</td></tr>
      <tr><td>S/MIME</td><td>End-to-end, using X.509 certificates from a CA</td></tr>
      <tr><td>TLS / STARTTLS</td><td>Mail in transit between servers only</td></tr>
      <tr><td>SPF, DKIM, DMARC</td><td>Sender domain authenticity, anti-spoofing</td></tr></tbody></table></div></div>`)}
    ${sec('Lab', 'Seal an email the PGP way', `<div class="grid2">
      <div class="card stack"><h3>Sender: riya@college.edu</h3>
        <label class="f">To<input type="text" id="emTo" value="arjun@college.edu"></label>
        <label class="f">Subject<input type="text" id="emSub" value="Internal exam paper – Unit 3"></label>
        <label class="f">Body<textarea id="emBody" rows="4">Arjun, the Unit 3 paper is attached in the shared drive. Access code: 7Q-41. Do not forward.</textarea></label>
        <button class="btn primary" id="emSeal">Sign, encrypt and send</button>
        <ol class="steps small" id="emLog"></ol></div>
      <div class="card stack"><h3>On the wire</h3><p class="small muted">This is all a mail server or an eavesdropper can see. The subject line stays visible in PGP.</p><div class="out" id="emWire" style="max-height:340px">Nothing sent yet.</div>
        <div class="row"><button class="btn" id="emOpen" disabled>Open as Arjun</button><button class="btn sm ghost" id="emFlip" disabled>Corrupt one byte in transit</button></div>
        <div class="verdict idle" id="emVerdict">Waiting for a message.</div><div class="out" id="emPlain" hidden></div></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const sAlg = {name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'};
    const oAlg = {name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'};
    let riya, arjun, pkt;
    const log = (s) => { const li = document.createElement('li'); li.innerHTML = '<div>' + s + '</div>'; $('#emLog').append(li); };
    $('#emSeal').onclick = async () => {
      $('#emLog').innerHTML = ''; $('#emSeal').disabled = true;
      riya = riya || await subtle.generateKey(sAlg, true, ['sign', 'verify']); arjun = arjun || await subtle.generateKey(oAlg, true, ['encrypt', 'decrypt']);
      log('Keys ready: Riya\'s signing key pair, Arjun\'s encryption key pair (both RSA-2048).');
      const body = $('#emBody').value; const h = await subtle.digest('SHA-256', enc.encode(body));
      const sig = new Uint8Array(await subtle.sign(sAlg, riya.privateKey, enc.encode(body)));
      log('SHA-256 of body = <span class="mono">' + hex(h).slice(0, 20) + '…</span>, signed with <b>Riya\'s private key</b>.');
      const sk = await subtle.generateKey({name: 'AES-GCM', length: 256}, true, ['encrypt', 'decrypt']); const raw = new Uint8Array(await subtle.exportKey('raw', sk));
      log('Random one-time session key (AES-256): <span class="mono">' + hex(raw).slice(0, 20) + '…</span>');
      const iv = crypto.getRandomValues(new Uint8Array(12)); const inner = enc.encode(JSON.stringify({body, sig: b64(sig)}));
      const ct = new Uint8Array(await subtle.encrypt({name: 'AES-GCM', iv}, sk, inner));
      log('Body + signature encrypted with the session key (AES-GCM).');
      const wrapped = new Uint8Array(await subtle.encrypt({name: 'RSA-OAEP'}, arjun.publicKey, raw));
      log('Session key wrapped with <b>Arjun\'s public key</b> (RSA-OAEP), so only Arjun can unwrap it.');
      pkt = {wrapped, iv, ct};
      showWire(); $('#emOpen').disabled = $('#emFlip').disabled = false; $('#emSeal').disabled = false;
      const v = $('#emVerdict'); v.className = 'verdict idle'; v.textContent = 'Message delivered to Arjun\'s inbox.'; $('#emPlain').hidden = true;
    };
    const showWire = () => { const wrap = s => s.match(/.{1,64}/g).join('\n'); $('#emWire').textContent = `From: riya@college.edu\nTo: ${$('#emTo').value}\nSubject: ${$('#emSub').value}\n\n-----BEGIN NIS ENCRYPTED MESSAGE-----\nWrapped-Key: ${wrap(b64(pkt.wrapped))}\nIV: ${b64(pkt.iv)}\n\n${wrap(b64(pkt.ct))}\n-----END NIS ENCRYPTED MESSAGE-----`; };
    $('#emFlip').onclick = () => { pkt.ct[5] ^= 0x01; showWire(); toast('One bit of the ciphertext was flipped in transit.'); };
    $('#emOpen').onclick = async () => {
      const v = $('#emVerdict'), pl = $('#emPlain');
      try {
        const raw = await subtle.decrypt({name: 'RSA-OAEP'}, arjun.privateKey, pkt.wrapped);
        const sk = await subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
        const inner = JSON.parse(dec.decode(await subtle.decrypt({name: 'AES-GCM', iv: pkt.iv}, sk, pkt.ct)));
        const ok = await subtle.verify(sAlg, riya.publicKey, unb64(inner.sig), enc.encode(inner.body));
        v.className = 'verdict ' + (ok ? 'ok' : 'bad'); v.textContent = ok ? '✓ Decrypted with Arjun\'s private key. Signature verified with Riya\'s public key: the mail is from Riya and unchanged.' : '✗ Decrypted, but the signature check failed.';
        pl.hidden = false; pl.textContent = inner.body;
      } catch { v.className = 'verdict bad'; v.textContent = '✗ Could not decrypt: the AES-GCM integrity check failed because the ciphertext was altered in transit.'; pl.hidden = true; }
    };
  }
};

/* A4 CAESAR */
VIEWS['a-caesar'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'Substitution by shifting', `<div class="grid2"><div class="notes"><p>The Caesar cipher replaces each letter with the letter <i>k</i> places further along the alphabet, wrapping from Z back to A.</p><ul><li>Number the letters A = 0 … Z = 25.</li><li><b>Encrypt:</b> C = (P + k) mod 26</li><li><b>Decrypt:</b> P = (C − k) mod 26</li></ul></div>
      <div class="notes"><ul><li>Only 25 useful keys, so a brute-force attack tries them all in seconds.</li><li>Letter frequencies survive encryption (the double L in HELLO becomes a double O), so frequency analysis also breaks it.</li><li>It is a <b>monoalphabetic substitution</b> cipher and a special case of the affine cipher.</li></ul></div></div>`)}
    ${sec('Lab', 'Encrypt HELLO', `<div class="card stack">
      <div class="grid3"><label class="f">Text<input type="text" id="csIn" value="HELLO"></label><label class="f">Shift k = <span id="csKv">3</span><input type="range" id="csK" min="0" max="25" value="3"></label><label class="f">Mode<select id="csMode"><option value="e">Encrypt</option><option value="d">Decrypt</option></select></label></div>
      <div class="out big" id="csOut"></div>
      <div class="tw"><table class="t" id="csTable"></table></div></div>
      <div class="card stack"><h3>Answer for the assignment</h3><p>H(7) → (7+3) mod 26 = 10 → <b>K</b>; E(4) → 7 → <b>H</b>; L(11) → 14 → <b>O</b>; L → <b>O</b>; O(14) → 17 → <b>R</b>.</p><p>So <span class="mono">HELLO</span> encrypted with shift 3 is <span class="mono"><b>KHOOR</b></span>.</p></div>
      <div class="card stack"><h3>Attack it: brute force all 25 keys</h3><label class="f">Ciphertext<input type="text" id="csBf" value="KHOOR"></label><div class="out" id="csBfOut" style="max-height:220px"></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const run = () => { const k = +$('#csK').value, d = $('#csMode').value === 'd'; $('#csKv').textContent = k; const s = $('#csIn').value; const out = caesar(s, d ? -k : k); $('#csOut').textContent = out || ' ';
      const rows = [...s].filter(c => /[A-Za-z]/.test(c)).slice(0, 26).map(c => { const P = c.toUpperCase().charCodeAt(0) - 65; const C = ((P + (d ? -k : k)) % 26 + 26) % 26; return `<tr><td>${c.toUpperCase()}</td><td class="num">${P}</td><td class="num">(${P} ${d ? '−' : '+'} ${k}) mod 26 = ${C}</td><td><b>${String.fromCharCode(65 + C)}</b></td></tr>`; }).join('');
      $('#csTable').innerHTML = `<thead><tr><th>${d ? 'Cipher' : 'Plain'}</th><th class="num">Index</th><th class="num">Formula</th><th>${d ? 'Plain' : 'Cipher'}</th></tr></thead><tbody>${rows}</tbody>`; };
    const bf = () => { const c = $('#csBf').value; $('#csBfOut').textContent = Array.from({length: 25}, (_, i) => `k = ${String(i + 1).padStart(2)} → ${caesar(c, -(i + 1))}`).join('\n'); };
    ['#csIn', '#csK', '#csMode'].forEach(s => $(s).oninput = run); $('#csBf').oninput = bf; run(); bf();
  }
};

/* A5 ALGORITHMS */
VIEWS['a-algos'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'The two families', `<div class="grid2"><div class="card notes"><h3>Symmetric (secret key)</h3><p class="small">One shared key encrypts and decrypts. Fast; suited to bulk data. Problem: the key must reach the receiver securely.</p>
      <ul class="small"><li><b>DES</b>: 64-bit block, 56-bit key, 16 Feistel rounds. Broken by brute force.</li><li><b>3DES</b>: DES applied three times (EDE), 112/168-bit key. Retired.</li><li><b>AES</b> (Rijndael): 128-bit block; 128/192/256-bit key; 10/12/14 rounds of SubBytes, ShiftRows, MixColumns, AddRoundKey.</li><li><b>Blowfish</b>: 64-bit block, 32–448-bit key, 16 rounds.</li><li><b>RC4</b>: stream cipher, now insecure.</li></ul></div>
      <div class="card notes"><h3>Asymmetric (public key)</h3><p class="small">A key pair: the public key encrypts or verifies, the private key decrypts or signs. Solves key distribution, but is much slower.</p>
      <ul class="small"><li><b>RSA</b>: based on factoring; 2048-bit keys or more.</li><li><b>Diffie–Hellman</b>: key agreement over an open channel; based on discrete logarithms.</li><li><b>ECC</b> (ECDH, ECDSA): same security as RSA with much smaller keys (256-bit ECC ≈ 3072-bit RSA).</li><li><b>ElGamal</b> and <b>DSA</b>: discrete-log encryption and signatures.</li></ul></div></div>
      <p class="lede">In practice both are combined (hybrid encryption): asymmetric crypto agrees or wraps a symmetric key, and the symmetric key encrypts the data. TLS, PGP and SSH all work this way.</p>`)}
    ${sec('Lab', 'Same message, both families', `<div class="card stack"><label class="f">Message (up to 190 bytes for RSA-OAEP)<input type="text" id="alMsg" value="Practical exam starts at 10:30 in Lab 4."></label><button class="btn primary" id="alRun">Run AES-256 and RSA-2048</button>
      <div class="tw"><table class="t" id="alTable"><tbody><tr><td class="muted">Press run to measure in your browser.</td></tr></tbody></table></div></div>
      <div class="card stack"><h3>Diffie–Hellman with small numbers</h3><p class="small muted">Public: p = 23, g = 5. Each side keeps its own secret.</p>
        <div class="grid2"><label class="f">Alice's secret a = <span id="dhAv">6</span><input type="range" id="dhA" min="2" max="21" value="6"></label><label class="f">Bob's secret b = <span id="dhBv">15</span><input type="range" id="dhB" min="2" max="21" value="15"></label></div>
        <div class="out" id="dhOut"></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const dh = () => { const a = +$('#dhA').value, b = +$('#dhB').value; $('#dhAv').textContent = a; $('#dhBv').textContent = b; const P = 23n, G = 5n; const A = modpow(G, BigInt(a), P), B = modpow(G, BigInt(b), P), s1 = modpow(B, BigInt(a), P), s2 = modpow(A, BigInt(b), P);
      $('#dhOut').textContent = `Alice sends A = g^a mod p = 5^${a} mod 23 = ${A}\nBob   sends B = g^b mod p = 5^${b} mod 23 = ${B}\nAlice computes B^a mod p = ${B}^${a} mod 23 = ${s1}\nBob   computes A^b mod p = ${A}^${b} mod 23 = ${s2}\nShared secret = ${s1} ${s1 === s2 ? '✓ (equal, never sent over the network)' : '✗'}`; };
    $('#dhA').oninput = $('#dhB').oninput = dh; dh();
    $('#alRun').onclick = async () => {
      const btn = $('#alRun'); btn.disabled = true; const m = enc.encode($('#alMsg').value); const tb = $('#alTable');
      if (m.length > 190) { tb.innerHTML = '<tbody><tr><td class="muted">The message is ' + m.length + ' bytes. RSA-OAEP with a 2048-bit key and SHA-256 can encrypt at most 190 bytes in one block.</td></tr></tbody>'; btn.disabled = false; return; }
      let t0 = performance.now(); const ak = await subtle.generateKey({name: 'AES-GCM', length: 256}, true, ['encrypt', 'decrypt']); const akT = performance.now() - t0;
      t0 = performance.now(); const rk = await subtle.generateKey({name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['encrypt', 'decrypt']); const rkT = performance.now() - t0;
      const N = 50, iv = crypto.getRandomValues(new Uint8Array(12)); let ac, rc;
      t0 = performance.now(); for (let i = 0; i < N; i++) ac = await subtle.encrypt({name: 'AES-GCM', iv}, ak, m); const aeT = (performance.now() - t0) / N;
      t0 = performance.now(); for (let i = 0; i < N; i++) await subtle.decrypt({name: 'AES-GCM', iv}, ak, ac); const adT = (performance.now() - t0) / N;
      t0 = performance.now(); for (let i = 0; i < N; i++) rc = await subtle.encrypt({name: 'RSA-OAEP'}, rk.publicKey, m); const reT = (performance.now() - t0) / N;
      t0 = performance.now(); for (let i = 0; i < 10; i++) await subtle.decrypt({name: 'RSA-OAEP'}, rk.privateKey, rc); const rdT = (performance.now() - t0) / 10;
      tb.innerHTML = `<thead><tr><th></th><th>AES-256-GCM (symmetric)</th><th>RSA-2048-OAEP (asymmetric)</th></tr></thead><tbody>
        <tr><td>Keys</td><td>1 shared secret key, 256 bits</td><td>Public (e, n) + private (d, n), 2048-bit n</td></tr>
        <tr><td>Key generation</td><td class="mono">${ms(akT)}</td><td class="mono">${ms(rkT)}</td></tr>
        <tr><td>Encrypt (avg of ${N})</td><td class="mono">${ms(aeT)}</td><td class="mono">${ms(reT)}</td></tr>
        <tr><td>Decrypt</td><td class="mono">${ms(adT)}</td><td class="mono">${ms(rdT)}</td></tr>
        <tr><td>Ciphertext size</td><td class="mono">${ac.byteLength} bytes (message + 16-byte tag)</td><td class="mono">${rc.byteLength} bytes (always one 256-byte block)</td></tr>
        <tr><td>Ciphertext</td><td><div class="hexline">${hex(ac).slice(0, 64)}…</div></td><td><div class="hexline">${hex(rc).slice(0, 64)}…</div></td></tr></tbody>`;
      btn.disabled = false;
    };
  }
};

/* A6 ATTACKS */
const ATTACKS = [
  {id: 'eaves', n: 'Eavesdropping', type: 'Passive', what: 'Eve copies the packet and reads it.', bob: 'Pay Rs 500 to Ravi, a/c 4471', eve: 'Captured: "Pay Rs 500 to Ravi, a/c 4471"', ex: 'Sniffing an open café Wi-Fi with a packet analyser to read unencrypted logins.', def: 'Encrypt traffic: TLS/HTTPS, VPN, WPA3.'},
  {id: 'traffic', n: 'Traffic analysis', type: 'Passive', what: 'The packet is encrypted, but Eve logs who talks to whom, when and how much.', bob: 'Pay Rs 500 to Ravi, a/c 4471', eve: 'Logged: Alice → Bob, 23:40, 312 bytes, 5th message tonight', ex: 'Guessing an upcoming exam leak from late-night traffic between two staff PCs.', def: 'Traffic padding, dummy traffic, onion routing.'},
  {id: 'masq', n: 'Masquerade', type: 'Active', what: 'Eve sends her own message pretending to be Alice.', bob: '"From Alice": Please send me the lab server password', eve: 'Sent a forged message as Alice', ex: 'A phishing email that spoofs the principal\'s address.', def: 'Strong authentication, digital signatures, SPF/DKIM/DMARC.'},
  {id: 'replay', n: 'Replay', type: 'Active', what: 'Eve records a valid packet and sends it again later.', bob: 'Pay Rs 500 to Ravi (received twice)', eve: 'Re-sent a captured valid packet', ex: 'Re-using a captured login token to open a session.', def: 'Timestamps, nonces, sequence numbers, one-time tokens.'},
  {id: 'modify', n: 'Modification', type: 'Active', what: 'Eve intercepts the packet and changes its contents.', bob: 'Pay Rs 50,000 to Eve, a/c 9902', eve: 'Changed the amount and account', ex: 'A man-in-the-middle altering a bank transfer request.', def: 'Hashes with MAC/HMAC, digital signatures, TLS.'},
  {id: 'dos', n: 'Denial of service', type: 'Active', what: 'Eve floods the link or the server so the packet never arrives.', bob: '(nothing arrives)', eve: 'Flooding Bob with junk requests', ex: 'A SYN flood that takes the results portal offline on results day.', def: 'Firewalls, rate limiting, IPS, DDoS protection services.'}
];
const QUIZ = [
  ['An attacker records café Wi-Fi traffic to read emails later.', 'Passive'],
  ['A student changes marks in a result file while it is being uploaded.', 'Active'],
  ['Someone notes which IP addresses talk to the exam server and at what times.', 'Passive'],
  ['A botnet floods the admissions website with requests.', 'Active'],
  ['A captured login packet is re-sent to log in as a teacher.', 'Active'],
  ['A sniffer reads plain-text FTP passwords on a lab switch port.', 'Passive'],
  ['An email pretending to be from the principal asks staff for passwords.', 'Active']
];
VIEWS['a-attacks'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'Listening versus interfering', `<div class="tw"><table class="t"><thead><tr><th></th><th>Passive attack</th><th>Active attack</th></tr></thead><tbody>
      <tr><td>What the attacker does</td><td>Observes or monitors transmissions</td><td>Modifies, creates, replays or blocks data</td></tr>
      <tr><td>Goal threatened</td><td>Confidentiality</td><td>Integrity, authenticity and availability</td></tr>
      <tr><td>System affected?</td><td>No change to data or resources</td><td>Data or service is altered</td></tr>
      <tr><td>Detection</td><td>Very hard; nothing changes</td><td>Easier; effects are visible</td></tr>
      <tr><td>Main defence</td><td>Prevention (encryption)</td><td>Detection and recovery (integrity checks, IDS, backups)</td></tr>
      <tr><td>Types (ITU-T X.800)</td><td>Release of message contents, traffic analysis</td><td>Masquerade, replay, modification, denial of service</td></tr></tbody></table></div>`)}
    ${sec('Lab', 'Attack simulator', `<div class="card stack">
      <div class="row" id="atBtns">${ATTACKS.map(a => `<button class="btn sm" data-at="${a.id}">${a.n} <span class="chip ${a.type === 'Passive' ? 'key' : 'bad'}">${a.type}</span></button>`).join('')}</div>
      <div class="stage" id="atStage"><div class="node" style="left:4%;top:96px"><span class="av">A</span>Alice</div><div class="node" style="right:4%;top:96px"><span class="av">B</span>Bob</div><div class="node eve" style="left:50%;top:12px;transform:translateX(-50%)"><span class="av">E</span>Eve</div><div class="wire"></div><div class="tap" id="atTap"></div><div class="pkt" id="atPkt">msg</div><canvas class="flood" id="atFlood" width="600" height="190" style="border:0;background:transparent;width:100%;height:100%"></canvas></div>
      <div class="grid2"><div class="stack"><div class="small muted">Bob receives</div><div class="out" id="atBob">Choose an attack above.</div></div><div class="stack"><div class="small muted">Eve's notebook</div><div class="out key" id="atEve">—</div></div></div>
      <div class="notes small" id="atInfo"></div></div>
      <div class="card stack"><h3>Quick check: active or passive?</h3><div class="stack" id="qz">${QUIZ.map((q, i) => `<div class="row" style="justify-content:space-between;gap:12px"><span style="flex:1;min-width:200px">${esc(q[0])}</span><span class="row"><button class="btn sm" data-q="${i}" data-a="Passive">Passive</button><button class="btn sm" data-q="${i}" data-a="Active">Active</button><span class="chip" id="qr${i}" hidden></span></span></div>`).join('')}</div><div class="small muted" id="qzScore"></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; let floodTimer;
    const flood = on => { const c = $('#atFlood'), x = c.getContext('2d'); clearInterval(floodTimer); x.clearRect(0, 0, c.width, c.height); if (!on) return; const col = cssVar('--bad'); floodTimer = setInterval(() => { x.clearRect(0, 0, c.width, c.height); x.fillStyle = col; for (let i = 0; i < 40; i++) { x.globalAlpha = Math.random() * .7 + .2; x.fillRect(300 + Math.random() * 230, 110 + Math.random() * 40, 6, 6); } x.globalAlpha = 1; }, 120); setTimeout(() => { clearInterval(floodTimer); }, 4000); };
    $$('[data-at]').forEach(b => b.onclick = () => {
      const a = ATTACKS.find(x => x.id === b.dataset.at); const pkt = $('#atPkt'); const tap = $('#atTap');
      tap.classList.toggle('on', a.type === 'Passive'); pkt.classList.remove('evil'); pkt.textContent = a.id === 'traffic' ? '🔒 312 B' : 'msg'; flood(false);
      const frames = a.id === 'dos' ? [{left: '8%'}, {left: '46%'}] : [{left: '8%'}, {left: '50%'}, {left: '92%'}];
      if (!reduce) { const anim = pkt.animate(frames, {duration: 1400, fill: 'forwards', easing: 'ease-in-out'}); if (['masq', 'modify', 'replay'].includes(a.id)) setTimeout(() => pkt.classList.add('evil'), 700); } else { pkt.style.left = frames[frames.length - 1].left; if (a.type === 'Active') pkt.classList.add('evil'); }
      if (a.id === 'dos') flood(true);
      $('#atBob').textContent = a.bob; $('#atEve').textContent = a.eve;
      $('#atInfo').innerHTML = `<p><b>${esc(a.n)}</b> <span class="chip ${a.type === 'Passive' ? 'key' : 'bad'}">${a.type}</span> ${esc(a.what)}</p><p><b>Example:</b> ${esc(a.ex)}</p><p><b>Prevention:</b> ${esc(a.def)}</p>`;
    });
    const ans = {};
    $$('[data-q]').forEach(b => b.onclick = () => { const i = +b.dataset.q; const right = QUIZ[i][1] === b.dataset.a; ans[i] = right; const r = $('#qr' + i); r.hidden = false; r.className = 'chip ' + (right ? 'ok' : 'bad'); r.textContent = right ? 'Correct' : 'It is ' + QUIZ[i][1].toLowerCase(); const n = Object.keys(ans).length; $('#qzScore').textContent = `Score: ${Object.values(ans).filter(Boolean).length} / ${n} answered (${QUIZ.length} total)`; });
  }
};

/* A7 ACCESS CONTROL */
const SUBJ = {mehta: {n: 'Dr. Mehta', role: 'Doctor', lvl: 2}, priya: {n: 'Nurse Priya', role: 'Nurse', lvl: 1}, rohan: {n: 'Rohan (reception)', role: 'Receptionist', lvl: 0}};
const OBJ = {patient: {n: 'Patient record', owner: 'mehta', lvl: 1}, billing: {n: 'Billing ledger', owner: 'rohan', lvl: 0}, research: {n: 'Research data', owner: 'mehta', lvl: 2}};
const LVL = ['Unclassified', 'Confidential', 'Secret'];
const RBAC = {Doctor: {patient: 'rw', research: 'rw'}, Nurse: {patient: 'r'}, Receptionist: {billing: 'rw'}};
VIEWS['a-access'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'Who decides who gets in', `<div class="grid3">
      <div class="card notes small"><h3>DAC</h3><p><b>Discretionary</b>: the owner of an object decides who may access it, using access control lists (ACLs). Example: sharing a file in Windows or <span class="mono">chmod</span> in Linux.</p></div>
      <div class="card notes small"><h3>MAC</h3><p><b>Mandatory</b>: the system enforces labels. Subjects get clearances, objects get classifications, and users cannot change them. Bell–LaPadula: no read up, no write down. Example: military systems, SELinux.</p></div>
      <div class="card notes small"><h3>RBAC</h3><p><b>Role-based</b>: permissions attach to roles (Doctor, Nurse), and users are assigned roles. Example: ERP, hospital and college systems, database roles.</p></div></div>
      <div class="tw"><table class="t"><thead><tr><th>Criterion</th><th>DAC</th><th>MAC</th><th>RBAC</th></tr></thead><tbody>
        <tr><td>Security</td><td><div class="bar bad"><i style="width:35%"></i></div><span class="small">Low: owners can over-share; Trojan horses inherit the user's rights</span></td><td><div class="bar ok"><i style="width:95%"></i></div><span class="small">Highest: central policy, users cannot override</span></td><td><div class="bar key"><i style="width:72%"></i></div><span class="small">Good: least privilege per role, separation of duties</span></td></tr>
        <tr><td>Flexibility</td><td><div class="bar ok"><i style="width:95%"></i></div><span class="small">Highest: any owner can grant anyone</span></td><td><div class="bar bad"><i style="width:25%"></i></div><span class="small">Low: changes need the security administrator</span></td><td><div class="bar key"><i style="width:70%"></i></div><span class="small">Good: change a role once, all members follow</span></td></tr>
        <tr><td>Ease of use</td><td><div class="bar ok"><i style="width:88%"></i></div><span class="small">Easy for users; hard to audit at scale</span></td><td><div class="bar bad"><i style="width:30%"></i></div><span class="small">Hard: labels must be planned and maintained</span></td><td><div class="bar key"><i style="width:75%"></i></div><span class="small">Easy once roles are designed; role explosion is a risk</span></td></tr>
        <tr><td>Who controls</td><td>Object owner</td><td>System / security officer</td><td>Administrator through roles</td></tr>
        <tr><td>Typical use</td><td>Personal files, small offices</td><td>Defence, government, high-security OS</td><td>Enterprises, hospitals, colleges, databases</td></tr></tbody></table></div>`)}
    ${sec('Lab', 'One request, three decisions', `<div class="card stack">
      <div class="grid3"><label class="f">Subject<select id="acS">${Object.entries(SUBJ).map(([k, s]) => `<option value="${k}">${esc(s.n)} · ${s.role} · ${LVL[s.lvl]}</option>`).join('')}</select></label>
        <label class="f">Object<select id="acO">${Object.entries(OBJ).map(([k, o]) => `<option value="${k}">${esc(o.n)} · ${LVL[o.lvl]}</option>`).join('')}</select></label>
        <label class="f">Action<select id="acA"><option value="r">Read</option><option value="w">Write</option></select></label></div>
      <label class="row small"><input type="checkbox" id="acShare"> Dr. Mehta (owner) shares <b>Research data</b> with Rohan for read access</label>
      <div class="grid3" id="acOut"></div>
      <p class="small muted">Try Rohan → Research data → Read with and without sharing. DAC follows the owner's choice; MAC and RBAC still refuse. That gap is DAC's main weakness.</p></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const run = () => {
      const s = $('#acS').value, o = $('#acO').value, a = $('#acA').value; const S = SUBJ[s], O = OBJ[o];
      const acl = {patient: {mehta: 'rw', priya: 'r'}, billing: {rohan: 'rw'}, research: {mehta: 'rw'}};
      if ($('#acShare').checked) acl.research.rohan = 'r';
      const dacOk = (acl[o][s] || '').includes(a);
      const macOk = a === 'r' ? S.lvl >= O.lvl : S.lvl <= O.lvl;
      const rbOk = (RBAC[S.role][o] || '').includes(a);
      const act = a === 'r' ? 'read' : 'write';
      const card = (name, ok, why) => `<div class="stack"><b>${name}</b><div class="verdict ${ok ? 'ok' : 'bad'}">${ok ? '✓ Allowed' : '✗ Denied'}</div><span class="small">${why}</span></div>`;
      $('#acOut').innerHTML =
        card('DAC', dacOk, `ACL set by owner ${esc(SUBJ[O.owner].n)} gives ${esc(S.n)}: <span class="mono">${acl[o][s] || 'no entry'}</span>.`) +
        card('MAC', macOk, a === 'r' ? `Read needs clearance ≥ label: ${LVL[S.lvl]} ${S.lvl >= O.lvl ? '≥' : '<'} ${LVL[O.lvl]} (no read up).` : `Write needs clearance ≤ label: ${LVL[S.lvl]} ${S.lvl <= O.lvl ? '≤' : '>'} ${LVL[O.lvl]} (no write down).`) +
        card('RBAC', rbOk, `Role <b>${S.role}</b> has <span class="mono">${RBAC[S.role][o] || 'no'}</span> permission on ${esc(O.n)} to ${act}.`);
    };
    ['#acS', '#acO', '#acA', '#acShare'].forEach(x => $(x).onchange = run); run();
  }
};

/* ASSIGNMENT BANK */
VIEWS.bank = {
  ctx: 'Assignment bank covering CO1–CO5',
  html() { return `<div class="wrap"><header class="vhead"><div class="eyebrow"><span>Assignment bank</span><span class="chip key">AI-assisted</span></div><h1>More practice across all five COs</h1>
      <p class="lede">Teachers must cover every CO. These additional tasks fill CO1, CO2, CO4 and CO5, each with a starter prompt for an AI platform. Tick a task when you finish it.</p></header>
      ${Object.keys(CO).map(c => sec(c, esc(CO[c]), `<div class="stack">${BANK.filter(b => b.co === c).map(b => `<div class="card stack"><label class="row" style="align-items:flex-start;gap:10px;flex-wrap:nowrap"><input type="checkbox" data-bank="${b.id}" ${isDone(b.id) ? 'checked' : ''} style="margin-top:4px"><span>${esc(b.t)}</span></label>
        <div class="prompt" style="background:var(--bg)"><span class="k">Starter prompt</span><q>${esc(b.p)}</q><div class="row"><button class="btn sm" data-copy="${esc(b.p)}">Copy prompt</button><button class="btn sm ghost" data-ask="${esc(b.p)}">Ask tutor</button></div></div></div>`).join('') || '<p class="muted small">The listed assignments already cover this CO.</p>'}</div>`)).join('')}
      <div class="ailog">Tasks that involve scanning or attacking systems (Nmap, DVWA) must only be done on lab machines you are authorised to test.</div></div>`; },
  init() { $$('[data-bank]').forEach(c => c.onchange = () => { done[c.dataset.bank] = c.checked; store.set('done', done); renderNav(); }); }
};

/* MP1 AUDIO STEGO */
function makeWav(samples, rate) { const n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf); const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, samples[i], true); return new Uint8Array(buf); }
function parseWav(u8) { const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); const str = (o, l) => String.fromCharCode(...u8.subarray(o, o + l));
  if (u8.length < 44 || str(0, 4) !== 'RIFF' || str(8, 4) !== 'WAVE') throw new Error('This is not a WAV file.');
  let p = 12, fmt = null, data = null; while (p + 8 <= u8.length) { const id = str(p, 4), size = v.getUint32(p + 4, true); if (id === 'fmt ') fmt = {format: v.getUint16(p + 8, true), channels: v.getUint16(p + 10, true), rate: v.getUint32(p + 12, true), bits: v.getUint16(p + 22, true)}; else if (id === 'data') { data = {offset: p + 8, size: Math.min(size, u8.length - p - 8)}; break; } p += 8 + size + (size & 1); }
  if (!fmt || !data) throw new Error('The WAV file has no audio data.'); if (fmt.format !== 1 || fmt.bits !== 16) throw new Error('Use an uncompressed 16-bit PCM WAV file.'); return {...fmt, ...data, samples: data.size >> 1}; }
function sampleWav() { const rate = 16000, n = rate * 3, s = new Int16Array(n); const notes = [[261.6, 329.6, 392], [293.7, 370, 440], [329.6, 415.3, 493.9], [261.6, 329.6, 392]];
  for (let i = 0; i < n; i++) { const t = i / rate, seg = Math.min(3, Math.floor(t / .75)), lt = t - seg * .75, env = Math.min(1, lt * 30) * Math.exp(-lt * 2.2); let x = 0; for (const f of notes[seg]) x += Math.sin(2 * Math.PI * f * t); s[i] = Math.round(x / 3 * env * 0.45 * 32767 + (Math.random() - .5) * 60); }
  return makeWav(s, rate); }
function drawWave(canvas, u8, info) { const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height; x.clearRect(0, 0, W, H); const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); x.strokeStyle = cssVar('--accent'); x.beginPath(); const step = Math.max(1, Math.floor(info.samples / W));
  for (let px = 0; px < W; px++) { let mn = 0, mx = 0; for (let k = 0; k < step; k += Math.max(1, step >> 4)) { const i = px * step + k; if (i >= info.samples) break; const v = dv.getInt16(info.offset + i * 2, true) / 32768; if (v < mn) mn = v; if (v > mx) mx = v; } x.moveTo(px + .5, H / 2 - mx * H / 2); x.lineTo(px + .5, H / 2 - mn * H / 2); } x.stroke(); }
let actx;
async function playWav(u8) { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') await actx.resume(); const buf = await actx.decodeAudioData(u8.slice().buffer); const src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination); src.start(); }
VIEWS['mp-audio'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'Hide encrypted bits in sound', `<div class="grid2"><div class="notes"><p><b>Steganography</b> hides the existence of a message; <b>cryptography</b> hides its meaning. This project uses both.</p><ol><li>Encrypt the message with <b>AES-256-GCM</b>; the key is derived from a password with PBKDF2 (100,000 rounds).</li><li>Write each bit of the ciphertext into the <b>least significant bit</b> of one 16-bit audio sample.</li><li>Changing the LSB alters the sample by at most 1 in 32,768, which is inaudible.</li></ol></div>
      <div class="notes"><ul><li><b>Capacity:</b> 1 bit per sample, so 3 s at 16 kHz holds about 6 KB.</li><li><b>Imperceptibility:</b> measured by SNR (dB) between original and stego audio.</li><li><b>Robustness:</b> LSB data is destroyed by MP3 compression or resampling. Keep the file as WAV.</li><li>Payload format: <span class="mono">"NIS1" | salt(16) | IV(12) | length(4) | ciphertext</span></li></ul></div></div>`)}
    ${sec('Lab', 'Sender: embed', `<div class="card stack">
      <div class="row"><button class="btn" id="auSample">Use sample tune (3 s)</button><label class="btn">Upload WAV<input type="file" id="auFile" accept=".wav,audio/wav" hidden></label><span class="small muted" id="auInfo"></span></div>
      <canvas id="auWave1" width="900" height="90"></canvas>
      <div class="grid2"><label class="f">Secret message<textarea id="auMsg">Meet at Lab 4 after the practical. The router admin password changes tonight.</textarea></label><label class="f">Shared password<input type="text" id="auPw" value="nis-group-7"></label></div>
      <div class="row"><button class="btn primary" id="auEmbed">Encrypt and embed</button><button class="btn" id="auPlay1">Play original</button><button class="btn" id="auPlay2" disabled>Play stego</button><button class="btn" id="auSave" disabled>Save stego WAV</button></div>
      <canvas id="auWave2" width="900" height="90"></canvas><div class="out" id="auStats">—</div></div>`)}
    ${sec('Lab', 'Receiver: extract', `<div class="card stack"><div class="row"><label class="btn">Load a stego WAV<input type="file" id="auFile2" accept=".wav,audio/wav" hidden></label><span class="small muted" id="auSrc">Uses the stego audio above by default.</span></div>
      <label class="f">Password<input type="text" id="auPw2" value="nis-group-7"></label><button class="btn primary" id="auExtract">Extract and decrypt</button><div class="verdict idle" id="auRes">Nothing extracted yet.</div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    let orig, oinfo, stego, sinfo, recv, rinfo;
    const load = (u8, label) => { try { oinfo = parseWav(u8); orig = u8; stego = null; $('#auPlay2').disabled = $('#auSave').disabled = true; $('#auInfo').textContent = `${label}: ${oinfo.rate} Hz, ${oinfo.channels} ch, ${oinfo.samples.toLocaleString()} samples · capacity ${Math.floor(oinfo.samples / 8 - 36).toLocaleString()} bytes`; drawWave($('#auWave1'), orig, oinfo); $('#auWave2').getContext('2d').clearRect(0, 0, 900, 90); } catch (e) { toast(e.message); } };
    load(sampleWav(), 'Sample tune');
    $('#auSample').onclick = () => load(sampleWav(), 'Sample tune');
    $('#auFile').onchange = async e => { const f = e.target.files[0]; if (f) load(new Uint8Array(await f.arrayBuffer()), f.name); };
    $('#auEmbed').onclick = async () => {
      const {bytes, ct} = await sealPayload($('#auMsg').value, $('#auPw').value); const need = bytes.length * 8;
      if (need > oinfo.samples) { $('#auStats').textContent = `Message too long: needs ${need} samples, the file has ${oinfo.samples}. Shorten the message or use a longer WAV.`; return; }
      stego = orig.slice(); sinfo = oinfo; let changed = 0;
      for (let k = 0; k < need; k++) { const bit = (bytes[k >> 3] >> (7 - (k & 7))) & 1, idx = oinfo.offset + k * 2; const nb = (stego[idx] & 0xFE) | bit; if (nb !== stego[idx]) changed++; stego[idx] = nb; }
      const dv1 = new DataView(orig.buffer), dv2 = new DataView(stego.buffer); let ps = 0, pn = 0; for (let i = 0; i < oinfo.samples; i++) { const a = dv1.getInt16(oinfo.offset + i * 2, true), b = dv2.getInt16(oinfo.offset + i * 2, true); ps += a * a; pn += (a - b) * (a - b); }
      const snr = pn ? (10 * Math.log10(ps / pn)).toFixed(1) + ' dB' : '∞ (no samples changed)';
      drawWave($('#auWave2'), stego, sinfo); $('#auPlay2').disabled = $('#auSave').disabled = false; recv = null;
      $('#auSrc').textContent = 'Uses the stego audio above by default.';
      $('#auStats').textContent = `Ciphertext: ${ct.length} bytes (AES-256-GCM)  →  payload ${bytes.length} bytes = ${need} bits\nSamples used: ${need.toLocaleString()} of ${oinfo.samples.toLocaleString()} (${(need / oinfo.samples * 100).toFixed(1)}%)\nSamples actually changed: ${changed.toLocaleString()} (about half, as expected)\nSNR original vs stego: ${snr}\nCiphertext (hex): ${hex(ct).slice(0, 96)}…`;
    };
    $('#auPlay1').onclick = () => playWav(orig).catch(() => toast('This browser could not play the audio.'));
    $('#auPlay2').onclick = () => playWav(stego).catch(() => toast('This browser could not play the audio.'));
    $('#auSave').onclick = async () => { if (await saveFile('stego-audio.wav', new Blob([stego], {type: 'audio/wav'}))) toast('Saved stego-audio.wav'); };
    $('#auFile2').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const u = new Uint8Array(await f.arrayBuffer()); rinfo = parseWav(u); recv = u; $('#auSrc').textContent = 'Using ' + f.name; } catch (er) { toast(er.message); } };
    $('#auExtract').onclick = async () => { const u = recv || stego, info = recv ? rinfo : sinfo; const r = $('#auRes'); if (!u) { r.className = 'verdict bad'; r.textContent = 'Embed a message first, or load a stego WAV.'; return; }
      try { const msg = await openPayload(k => u[info.offset + k * 2] & 1, info.samples, $('#auPw2').value); r.className = 'verdict ok'; r.textContent = '✓ Recovered: ' + msg; } catch (e) { r.className = 'verdict bad'; r.textContent = '✗ ' + e.message; } };
  }
};

/* MP2 IMAGE STEGO */
function drawSampleImage(c) { c.width = 480; c.height = 300; const x = c.getContext('2d', {willReadFrequently: true}); const g = x.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#2B5876'); g.addColorStop(.6, '#E2A26B'); g.addColorStop(1, '#F3D9A4'); x.fillStyle = g; x.fillRect(0, 0, 480, 300);
  x.fillStyle = '#FFE9B0'; x.beginPath(); x.arc(340, 170, 38, 0, 7); x.fill();
  const hill = (y0, a, f, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 300); for (let i = 0; i <= 480; i += 4) x.lineTo(i, y0 + Math.sin(i * f) * a + Math.sin(i * f * 2.7) * a * .4); x.lineTo(480, 300); x.fill(); };
  hill(205, 18, .012, '#5C6B4E'); hill(235, 14, .02, '#3E4C36'); hill(265, 10, .03, '#27321F');
  const d = x.getImageData(0, 0, 480, 300); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * 14; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0);
  x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 15px system-ui'; x.fillText('Sinhagad, Pune · NIS lab sample', 14, 24); }
VIEWS['mp-image'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'Hide encrypted bits in pixels', `<div class="grid2"><div class="notes"><ol><li>The message is encrypted with <b>AES-256-GCM</b> (key from the password via PBKDF2).</li><li>Each ciphertext bit replaces the <b>least significant bit</b> of one R, G or B value. A colour value changes by at most 1 out of 255.</li><li>The receiver reads the LSBs back in the same order and decrypts with the same password.</li></ol></div>
      <div class="notes"><ul><li><b>Capacity:</b> 3 bits per pixel, so a 480 × 300 image holds about 54 KB.</li><li><b>Quality:</b> PSNR above 50 dB is invisible to the eye.</li><li>Save as <b>PNG</b> (lossless). JPEG compression rewrites the low bits and destroys the message.</li><li>Encrypting first means that even if someone finds the bits, they read only random-looking ciphertext.</li></ul></div></div>`)}
    ${sec('Lab', 'Sender: embed', `<div class="card stack">
      <div class="row"><button class="btn" id="imSample">Use sample image</button><label class="btn">Upload image<input type="file" id="imFile" accept="image/png,image/jpeg,image/webp,image/bmp" hidden></label><span class="small muted" id="imInfo"></span></div>
      <div class="grid2"><label class="f">Secret message<textarea id="imMsg">Group 3 report: firewall rule F-12 blocks port 23. Submit by Friday.</textarea></label><label class="f">Shared password<input type="text" id="imPw" value="lsb-secret-26"></label></div>
      <div class="row"><button class="btn primary" id="imEmbed">Encrypt and embed</button><label class="row small"><input type="checkbox" id="imDiff"> Show changed pixels</label><button class="btn" id="imSave" disabled>Save stego PNG</button></div>
      <div class="grid2"><div class="stack"><span class="small muted">Cover image</span><canvas id="imC1"></canvas></div><div class="stack"><span class="small muted" id="imC2lbl">Stego image</span><canvas id="imC2"></canvas></div></div>
      <div class="out" id="imStats">—</div><div id="imFallback" hidden class="stack"><span class="small muted">Saving is not available here. Right-click this image and choose “Save image as…” (PNG).</span><img id="imImg" alt="Stego image as PNG" style="max-width:100%;border-radius:6px"></div></div>`)}
    ${sec('Lab', 'Receiver: extract', `<div class="card stack"><div class="row"><label class="btn">Load a stego PNG<input type="file" id="imFile2" accept="image/png" hidden></label><span class="small muted" id="imSrc">Uses the stego image above by default.</span></div>
      <label class="f">Password<input type="text" id="imPw2" value="lsb-secret-26"></label><button class="btn primary" id="imExtract">Extract and decrypt</button><div class="verdict idle" id="imRes">Nothing extracted yet.</div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const c1 = $('#imC1'), c2 = $('#imC2'); let coverData, stegoData, recvData;
    const ctx = c => c.getContext('2d', {willReadFrequently: true});
    const opaque = d => { for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; return d; };
    const setCover = label => { const d = opaque(ctx(c1).getImageData(0, 0, c1.width, c1.height)); ctx(c1).putImageData(d, 0, 0); coverData = d; stegoData = null; c2.width = c1.width; c2.height = c1.height; ctx(c2).clearRect(0, 0, c2.width, c2.height); $('#imSave').disabled = true; $('#imFallback').hidden = true;
      $('#imInfo').textContent = `${label}: ${c1.width} × ${c1.height} px · capacity ${Math.floor(c1.width * c1.height * 3 / 8 - 36).toLocaleString()} bytes`; };
    drawSampleImage(c1); setCover('Sample image');
    $('#imSample').onclick = () => { drawSampleImage(c1); setCover('Sample image'); };
    const loadImg = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Could not read that image.')); im.src = r.result; }; r.onerror = () => rej(new Error('Could not read that file.')); r.readAsDataURL(f); });
    $('#imFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const im = await loadImg(f); const s = Math.min(1, 1024 / Math.max(im.width, im.height)); c1.width = Math.round(im.width * s); c1.height = Math.round(im.height * s); ctx(c1).drawImage(im, 0, 0, c1.width, c1.height); setCover(f.name + (s < 1 ? ' (scaled)' : '')); } catch (er) { toast(er.message); } };
    const slot = s => Math.floor(s / 3) * 4 + s % 3;
    const showDiff = () => { if (!stegoData) return; if ($('#imDiff').checked) { const d = new ImageData(c2.width, c2.height); for (let i = 0; i < d.data.length; i += 4) { const ch = coverData.data[i] !== stegoData.data[i] || coverData.data[i + 1] !== stegoData.data[i + 1] || coverData.data[i + 2] !== stegoData.data[i + 2]; d.data[i] = ch ? 255 : 20; d.data[i + 1] = ch ? 60 : 20; d.data[i + 2] = ch ? 60 : 24; d.data[i + 3] = 255; } ctx(c2).putImageData(d, 0, 0); $('#imC2lbl').textContent = 'Changed pixels (red)'; } else { ctx(c2).putImageData(stegoData, 0, 0); $('#imC2lbl').textContent = 'Stego image'; } };
    $('#imDiff').onchange = showDiff;
    $('#imEmbed').onclick = async () => {
      const {bytes, ct} = await sealPayload($('#imMsg').value, $('#imPw').value); const slots = c1.width * c1.height * 3, need = bytes.length * 8;
      if (need > slots) { $('#imStats').textContent = `Message too long: needs ${need} bits, the image holds ${slots}.`; return; }
      const d = new ImageData(new Uint8ClampedArray(coverData.data), c1.width, c1.height); let changed = 0;
      for (let k = 0; k < need; k++) { const bit = (bytes[k >> 3] >> (7 - (k & 7))) & 1, i = slot(k); const nb = (d.data[i] & 0xFE) | bit; if (nb !== d.data[i]) changed++; d.data[i] = nb; }
      stegoData = d; recvData = null; $('#imSrc').textContent = 'Uses the stego image above by default.'; showDiff();
      let se = 0; for (let i = 0; i < d.data.length; i += 4) for (let c = 0; c < 3; c++) { const e = d.data[i + c] - coverData.data[i + c]; se += e * e; }
      const mse = se / (c1.width * c1.height * 3); const psnr = mse ? (10 * Math.log10(255 * 255 / mse)).toFixed(2) + ' dB' : '∞';
      $('#imStats').textContent = `Ciphertext: ${ct.length} bytes (AES-256-GCM)  →  payload ${bytes.length} bytes = ${need} bits\nColour values used: ${need.toLocaleString()} of ${slots.toLocaleString()} (${(need / slots * 100).toFixed(2)}%)\nValues actually changed by ±1: ${changed.toLocaleString()}\nMSE: ${mse.toFixed(5)}   PSNR: ${psnr}\nCiphertext (hex): ${hex(ct).slice(0, 96)}…`;
      $('#imSave').disabled = false;
    };
    const toPng = () => new Promise(res => { const c = document.createElement('canvas'); c.width = stegoData.width; c.height = stegoData.height; c.getContext('2d').putImageData(stegoData, 0, 0); c.toBlob(res, 'image/png'); });
    $('#imSave').onclick = async () => { const blob = await toPng(); if (dl || !window.claude) { if (await saveFile('stego-image.png', blob)) toast('Saved stego-image.png'); } else { const r = new FileReader(); r.onload = () => { $('#imImg').src = r.result; $('#imFallback').hidden = false; }; r.readAsDataURL(blob); } };
    $('#imFile2').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const im = await loadImg(f); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0); recvData = x.getImageData(0, 0, c.width, c.height); $('#imSrc').textContent = 'Using ' + f.name; } catch (er) { toast(er.message); } };
    $('#imExtract').onclick = async () => { const d = recvData || stegoData, r = $('#imRes'); if (!d) { r.className = 'verdict bad'; r.textContent = 'Embed a message first, or load a stego PNG.'; return; }
      try { const msg = await openPayload(k => d.data[slot(k)] & 1, d.width * d.height * 3, $('#imPw2').value); r.className = 'verdict ok'; r.textContent = '✓ Recovered: ' + msg; } catch (e) { r.className = 'verdict bad'; r.textContent = '✗ ' + e.message; } };
  }
};

/* MP3 CLIENT/SERVER */
const PY_SERVER = `# server.py  -  run on the server PC:  python server.py
# needs:  pip install cryptography
import socket
from cryptography.fernet import Fernet   # AES-128-CBC + HMAC-SHA256

key = Fernet.generate_key()
open("secret.key", "wb").write(key)      # copy this file to the client PC
f = Fernet(key)

with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
    s.bind(("0.0.0.0", 5000))
    s.listen(1)
    print("Server listening on port 5000 ...")
    conn, addr = s.accept()
    with conn:
        print("Connected by", addr)
        while True:
            data = conn.recv(4096)
            if not data:
                break
            print("Ciphertext :", data[:60], "...")
            print("Client says:", f.decrypt(data).decode())
            reply = input("Reply: ")
            conn.sendall(f.encrypt(reply.encode()))`;
const PY_CLIENT = `# client.py  -  run on the client PC:  python client.py
import socket
from cryptography.fernet import Fernet

f = Fernet(open("secret.key", "rb").read())

with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
    s.connect(("192.168.1.10", 5000))     # put the server PC's IP address here
    while True:
        msg = input("You (type exit to quit): ")
        if msg == "exit":
            break
        s.sendall(f.encrypt(msg.encode()))
        print("Server:", f.decrypt(s.recv(4096)).decode())`;
const OPENSSL_CS = `# 1. Server PC: create a key and self-signed certificate
openssl req -x509 -newkey rsa:2048 -nodes -keyout server.key -out server.crt -days 365 -subj "/CN=nis-lab-server"

# 2. Server PC: start a TLS server on port 4433
openssl s_server -accept 4433 -cert server.crt -key server.key

# 3. Client PC: connect, trusting the server's certificate (copy server.crt across first)
openssl s_client -connect 192.168.1.10:4433 -CAfile server.crt

# Type in either window: text travels over TLS. Capture port 4433 in Wireshark
# and compare with the plain-text version:  ncat -l 4444  /  ncat 192.168.1.10 4444`;
VIEWS['mp-clientserver'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'What a secure channel needs', `<div class="grid2"><div class="notes"><ol><li><b>Key exchange:</b> client and server agree a session key over an open network (ECDH / Diffie–Hellman).</li><li><b>Server authentication:</b> the server signs the exchange; the client checks it against the server's certificate, which stops a man-in-the-middle.</li><li><b>Key derivation:</b> HKDF turns the shared secret into an AES key.</li><li><b>Record protection:</b> every message is encrypted and authenticated (AES-GCM).</li></ol></div>
      <div class="notes"><p>This is a simplified TLS 1.3 handshake. In the laboratory, run the same idea with real tools: Python sockets with the <span class="mono">cryptography</span> library, or OpenSSL's <span class="mono">s_server</span> and <span class="mono">s_client</span>, and watch the traffic in Wireshark.</p></div></div>`)}
    ${sec('Lab', 'Handshake and encrypted chat (simulated in the browser)', `<div class="card stack"><div class="row"><button class="btn primary" id="csHs">Run handshake</button><label class="row small"><input type="checkbox" id="csMitm"> Attacker swaps the server's key (MITM)</label></div>
      <div class="grid3"><div class="stack"><b>Client</b><div class="out" id="csC" style="min-height:160px">idle</div></div><div class="stack"><b>Network (what Wireshark shows)</b><div class="out" id="csW" style="min-height:160px">no traffic</div></div><div class="stack"><b>Server</b><div class="out" id="csS" style="min-height:160px">listening on :5000</div></div></div>
      <div class="row"><input type="text" id="csMsg" value="Roll 21: submit practical 9 file" style="flex:1;min-width:200px"><button class="btn" id="csSend" disabled>Send encrypted</button><label class="row small"><input type="checkbox" id="csFlip"> Attacker flips a bit in transit</label></div></div>`)}
    ${sec('Lab kit', 'Run it on two lab PCs', `<div class="stack"><div class="row"><b>Python: server.py</b><button class="btn sm" data-copy-code="PY_SERVER">Copy</button></div><pre class="code">${esc(PY_SERVER)}</pre>
      <div class="row"><b>Python: client.py</b><button class="btn sm" data-copy-code="PY_CLIENT">Copy</button></div><pre class="code">${esc(PY_CLIENT)}</pre>
      <div class="row"><b>OpenSSL TLS client/server</b><button class="btn sm" data-copy-code="OPENSSL_CS">Copy</button></div><pre class="code">${esc(OPENSSL_CS)}</pre>
      <div class="ailog">For the report: include Wireshark screenshots of the same message sent in plain text and encrypted, and explain the difference.</div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    let cKey, sKey, seq = 0;
    const add = (id, s) => { const o = $(id); o.textContent = (o.textContent === 'idle' || o.textContent === 'no traffic' || o.textContent.startsWith('listening') ? '' : o.textContent + '\n') + s; o.scrollTop = o.scrollHeight; };
    const derive = async (priv, pub) => { const bits = await subtle.deriveBits({name: 'ECDH', public: pub}, priv, 256); const base = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']); return subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('nis-lab session')}, base, {name: 'AES-GCM', length: 256}, true, ['encrypt', 'decrypt']); };
    $('#csHs').onclick = async () => {
      $('#csC').textContent = 'idle'; $('#csW').textContent = 'no traffic'; $('#csS').textContent = 'listening on :5000'; $('#csSend').disabled = true; seq = 0;
      const sig = {name: 'ECDSA', namedCurve: 'P-256'}, ec = {name: 'ECDH', namedCurve: 'P-256'};
      const serverId = await subtle.generateKey(sig, true, ['sign', 'verify']);
      add('#csC', 'Pinned server certificate key: ' + fp(await subtle.digest('SHA-256', await subtle.exportKey('spki', serverId.publicKey))).slice(0, 23) + '…');
      const c = await subtle.generateKey(ec, true, ['deriveBits']); const cPub = new Uint8Array(await subtle.exportKey('raw', c.publicKey));
      add('#csC', '→ ClientHello + ECDH share'); add('#csW', 'ClientHello  key_share=' + hex(cPub).slice(0, 24) + '…');
      const s = await subtle.generateKey(ec, true, ['deriveBits']); let sPub = new Uint8Array(await subtle.exportKey('raw', s.publicKey));
      const sigv = await subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, serverId.privateKey, cat(cPub, sPub));
      add('#csS', '← ServerHello + ECDH share, signed with the server\'s identity key');
      let m = null;
      if ($('#csMitm').checked) { m = await subtle.generateKey(ec, true, ['deriveBits']); sPub = new Uint8Array(await subtle.exportKey('raw', m.publicKey)); add('#csW', 'ServerHello  key_share=' + hex(sPub).slice(0, 24) + '…  (swapped by attacker!)'); }
      else add('#csW', 'ServerHello  key_share=' + hex(sPub).slice(0, 24) + '…  sig=' + hex(sigv).slice(0, 16) + '…');
      const ok = await subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, serverId.publicKey, sigv, cat(cPub, sPub));
      if (!ok) { add('#csC', '✗ Signature check FAILED: the key share was not signed by the real server.\nHandshake aborted. A man-in-the-middle was stopped.'); return; }
      add('#csC', '✓ Server signature verified');
      const sPubKey = await subtle.importKey('raw', sPub, ec, true, []); const cPubKey = await subtle.importKey('raw', cPub, ec, true, []);
      cKey = await derive(c.privateKey, sPubKey); sKey = await derive(s.privateKey, cPubKey);
      const f1 = hex(await subtle.digest('SHA-256', await subtle.exportKey('raw', cKey))).slice(0, 16), f2 = hex(await subtle.digest('SHA-256', await subtle.exportKey('raw', sKey))).slice(0, 16);
      add('#csC', 'Session key fingerprint ' + f1); add('#csS', 'Session key fingerprint ' + f2 + (f1 === f2 ? '  (matches client)' : ''));
      $('#csSend').disabled = false;
    };
    $('#csSend').onclick = async () => {
      const msg = $('#csMsg').value; const iv = crypto.getRandomValues(new Uint8Array(12)); const ad = enc.encode('seq:' + seq);
      const ct = new Uint8Array(await subtle.encrypt({name: 'AES-GCM', iv, additionalData: ad}, cKey, enc.encode(msg)));
      add('#csC', '→ "' + msg + '"'); if ($('#csFlip').checked) ct[0] ^= 1;
      add('#csW', `record #${seq}  ${ct.length + 12} B  ${hex(iv).slice(0, 8)}…${hex(ct).slice(0, 32)}…${$('#csFlip').checked ? '  (bit flipped!)' : ''}`);
      try { const pt = dec.decode(await subtle.decrypt({name: 'AES-GCM', iv, additionalData: ad}, sKey, ct)); add('#csS', '✓ #' + seq + ' "' + pt + '"'); }
      catch { add('#csS', '✗ #' + seq + ' rejected: authentication tag mismatch (record was altered)'); }
      seq++;
    };
    const codes = {PY_SERVER, PY_CLIENT, OPENSSL_CS};
    $$('[data-copy-code]').forEach(b => b.onclick = () => copyText(codes[b.dataset.copyCode], b));
  }
};

/* MP4 TWO TECHNIQUES */
let rsaPairMP;
const TECH = {
  caesar: {label: 'Caesar cipher (k = 3)', fam: 'Classical substitution', key: 'Integer shift 3', space: '25 keys', cx: 'O(n)', attack: 'Brute force in under a second; frequency analysis', strength: 1,
    enc: async m => caesar(m, 3), dec: async c => caesar(c, -3), show: c => c},
  vigenere: {label: 'Vigenère (key NETWORK)', fam: 'Polyalphabetic substitution', key: 'Keyword NETWORK (7 letters)', space: '26⁷ ≈ 8.0 × 10⁹', cx: 'O(n)', attack: 'Kasiski / index of coincidence finds the key length, then frequency analysis', strength: 2,
    enc: async m => vigenere(m, 'NETWORK', 1), dec: async c => vigenere(c, 'NETWORK', -1), show: c => c},
  rail: {label: 'Rail fence (3 rails)', fam: 'Transposition', key: 'Number of rails = 3', space: 'about n − 1 rail counts', cx: 'O(n)', attack: 'Try every rail count; letter frequencies are unchanged', strength: 1,
    enc: async m => railEnc(m, 3), dec: async c => railDec(c, 3), show: c => c},
  aes: {label: 'AES-256-GCM', fam: 'Modern symmetric block cipher', key: '256-bit random secret key', space: '2²⁵⁶ ≈ 1.2 × 10⁷⁷', cx: 'O(n): 14 rounds per 16-byte block', attack: 'No practical attack; brute force infeasible', strength: 5,
    async setup() { this.k = this.k || await subtle.generateKey({name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); },
    async enc(m) { const iv = crypto.getRandomValues(new Uint8Array(12)); return cat(iv, new Uint8Array(await subtle.encrypt({name: 'AES-GCM', iv}, this.k, enc.encode(m)))); },
    async dec(c) { return dec.decode(await subtle.decrypt({name: 'AES-GCM', iv: c.subarray(0, 12)}, this.k, c.subarray(12))); }, show: c => b64(c)},
  rsa: {label: 'RSA-OAEP 2048', fam: 'Asymmetric (public key)', key: 'Public (e, n) / private (d, n), 2048-bit n', space: '≈ 112-bit security (factoring n)', cx: 'O(k³) per block for k-bit keys; 190-byte blocks', attack: 'Secure at 2048 bits; vulnerable only if the key is too small', strength: 4,
    async setup() { rsaPairMP = rsaPairMP || await subtle.generateKey({name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, false, ['encrypt', 'decrypt']); },
    async enc(m) { const b = enc.encode(m), parts = []; for (let i = 0; i < Math.max(1, b.length); i += 190) parts.push(new Uint8Array(await subtle.encrypt({name: 'RSA-OAEP'}, rsaPairMP.publicKey, b.subarray(i, i + 190)))); return cat(...parts); },
    async dec(c) { const parts = []; for (let i = 0; i < c.length; i += 256) parts.push(new Uint8Array(await subtle.decrypt({name: 'RSA-OAEP'}, rsaPairMP.privateKey, c.subarray(i, i + 256)))); return dec.decode(cat(...parts)); }, show: c => b64(c)}
};
VIEWS['mp-twotech'] = {
  html(t) { const opts = sel => Object.entries(TECH).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(v.label)}</option>`).join('');
    return `<div class="wrap">${head(t)}
    ${sec('Steps i–ii', 'Select and implement two techniques', `<div class="card stack"><div class="grid3"><label class="f">Technique 1<select id="ttA">${opts('vigenere')}</select></label><label class="f">Technique 2<select id="ttB">${opts('aes')}</select></label><label class="f">Repetitions for timing<input type="number" id="ttN" value="50" min="5" max="500"></label></div>
      <label class="f">Message from user A to user B<textarea id="ttMsg">Dear B, the backup server IP is 10.0.4.22 and the maintenance window is Sunday 02:00-04:00. Regards, A</textarea></label>
      <button class="btn primary" id="ttRun">Run both and evaluate</button></div>`)}
    ${sec('Steps iii–iv', 'Evaluate and compare', `<div class="grid2" id="ttCards"><div class="card muted small">Results appear here after you run.</div></div><div class="tw"><table class="t" id="ttCmp"></table></div>`)}
    ${sec('Step v', 'Report draft', `<div class="card stack"><p class="small muted">Generated from your results. Edit it into your group's own words before submission.</p><textarea id="ttReport" rows="14" style="font-family:var(--f-mono);font-size:.82rem"></textarea><div class="row"><button class="btn" id="ttCopy">Copy report</button><button class="btn" id="ttSave">Save as .md</button><button class="btn ghost" id="ttAsk">Ask tutor to review the conclusions</button></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    let last = null;
    $('#ttRun').onclick = async () => {
      const btn = $('#ttRun'); btn.disabled = true; btn.textContent = 'Running…'; const msg = $('#ttMsg').value, N = Math.min(500, Math.max(5, +$('#ttN').value || 50)); const res = [];
      for (const id of [$('#ttA').value, $('#ttB').value]) {
        const T = TECH[id]; const t0 = performance.now(); if (T.setup) await T.setup(); const setupT = performance.now() - t0;
        let c; let s = performance.now(); for (let i = 0; i < N; i++) c = await T.enc(msg); const eT = (performance.now() - s) / N;
        let p; const dn = id === 'rsa' ? Math.min(N, 20) : N; s = performance.now(); for (let i = 0; i < dn; i++) p = await T.dec(c); const dT = (performance.now() - s) / dn;
        const ctLen = typeof c === 'string' ? enc.encode(c).length : c.length;
        res.push({id, T, setupT, eT, dT, ct: T.show(c), ctLen, ok: p === msg});
      }
      last = {msg, N, res};
      const maxT = Math.max(...res.map(r => r.eT + r.dT)) || 1;
      $('#ttCards').innerHTML = res.map(r => `<div class="card stack"><h3>${esc(r.T.label)}</h3><span class="chip">${esc(r.T.fam)}</span><div class="small muted">Ciphertext sent to B</div><div class="out" style="max-height:120px">${esc(short(r.ct, 400))}</div><div class="verdict ${r.ok ? 'ok' : 'bad'}">${r.ok ? '✓ B decrypted the exact original message' : '✗ Decryption did not match'}</div>
        <div class="stack small"><span>Encrypt + decrypt time per message: <b class="mono">${ms(r.eT + r.dT)}</b></span><div class="bar"><i style="width:${Math.max(2, (r.eT + r.dT) / maxT * 100)}%"></i></div><span>Strength (1–5): <b>${r.T.strength}</b></span><div class="bar ${r.T.strength >= 4 ? 'ok' : 'bad'}"><i style="width:${r.T.strength * 20}%"></i></div></div></div>`).join('');
      const [a, b] = res; const row = (k, f) => `<tr><td>${k}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`;
      $('#ttCmp').innerHTML = `<thead><tr><th>Criterion</th><th>${esc(a.T.label)}</th><th>${esc(b.T.label)}</th></tr></thead><tbody>
        ${row('Family', r => esc(r.T.fam))}${row('Key', r => esc(r.T.key))}${row('Key space', r => esc(r.T.space))}${row('Time complexity', r => esc(r.T.cx))}
        ${row('Key setup', r => `<span class="mono">${ms(r.setupT)}</span>`)}${row('Encrypt (avg)', r => `<span class="mono">${ms(r.eT)}</span>`)}${row('Decrypt (avg)', r => `<span class="mono">${ms(r.dT)}</span>`)}
        ${row('Plaintext → ciphertext', r => `<span class="mono">${enc.encode(msg).length} → ${r.ctLen} bytes</span>`)}${row('Known attacks', r => esc(r.T.attack))}${row('Correct round trip', r => r.ok ? '✓' : '✗')}</tbody>`;
      const better = a.T.strength === b.T.strength ? null : (a.T.strength > b.T.strength ? a : b), faster = a.eT + a.dT <= b.eT + b.dT ? a : b;
      $('#ttReport').value = `# Secure message transfer from user A to user B: comparing ${a.T.label} and ${b.T.label}

## 1. Problem statement
User A must send a confidential message to user B over an untrusted network. We selected two encryption techniques, implemented both, and compared them.

## 2. Techniques selected
- **${a.T.label}**: ${a.T.fam}. Key: ${a.T.key}.
- **${b.T.label}**: ${b.T.fam}. Key: ${b.T.key}.

## 3. Implementation
Both techniques were implemented in JavaScript (browser Web Crypto API for modern ciphers). The test message was ${enc.encode(msg).length} bytes long. Each operation was repeated ${N} times and averaged.

## 4. Results
| Criterion | ${a.T.label} | ${b.T.label} |
|---|---|---|
| Encrypt time (avg) | ${ms(a.eT)} | ${ms(b.eT)} |
| Decrypt time (avg) | ${ms(a.dT)} | ${ms(b.dT)} |
| Key setup | ${ms(a.setupT)} | ${ms(b.setupT)} |
| Ciphertext size | ${a.ctLen} bytes | ${b.ctLen} bytes |
| Key space | ${a.T.space} | ${b.T.space} |
| Correct decryption | ${a.ok ? 'Yes' : 'No'} | ${b.ok ? 'Yes' : 'No'} |

## 5. Complexity comparison
- ${a.T.label}: ${a.T.cx}. Known attacks: ${a.T.attack}.
- ${b.T.label}: ${b.T.cx}. Known attacks: ${b.T.attack}.

## 6. Evaluation and conclusion
${faster.T.label} was faster in our test. ${better ? better.T.label + ' offers far stronger security because of its larger key space and resistance to known attacks.' : 'Both techniques offer a similar level of security.'} [Write your group's conclusion here: which technique would you recommend for A and B, and why? Consider key distribution as well as speed.]

## 7. Group members and contribution
[Name – roll number – contribution]
`;
      btn.disabled = false; btn.textContent = 'Run both and evaluate';
    };
    $('#ttCopy').onclick = e => copyText($('#ttReport').value, e.currentTarget);
    $('#ttSave').onclick = async () => { if ($('#ttReport').value && await saveFile('two-techniques-report.md', $('#ttReport').value)) toast('Saved two-techniques-report.md'); };
    $('#ttAsk').onclick = () => { if (!last) { toast('Run the comparison first.'); return; } openTutor('Review the results and conclusion section of our micro-project report. Check whether the conclusions follow from the numbers and point out anything missing. Do not rewrite it.\n\n' + $('#ttReport').value.slice(0, 6000), true); };
  }
};

/* MP5 MFA REPORT */
const FACTORS = {
  pw: {n: 'Password', cat: 'Knowledge'}, pin: {n: 'PIN', cat: 'Knowledge'},
  card: {n: 'Employee smart card / RFID badge on a desk reader', cat: 'Possession'}, totp: {n: 'Authenticator app OTP (TOTP)', cat: 'Possession'}, fido: {n: 'FIDO2 hardware security key', cat: 'Possession'},
  fp: {n: 'Fingerprint reader', cat: 'Inherence'}, face: {n: 'Face recognition (Windows Hello camera)', cat: 'Inherence'},
  device: {n: 'Assigned-device check (machine certificate in TPM)', cat: 'Context'}
};
const SINGLE = [
  ['Password', 'Knowledge', 'Free and familiar', 'Guessed, reused, phished, written down or shared'],
  ['PIN', 'Knowledge', 'Quick to enter', 'Small key space (10,000 for 4 digits); shoulder surfing'],
  ['Pattern / graphical password', 'Knowledge', 'Easy to remember', 'Smudge attacks; predictable shapes'],
  ['Smart card / ID badge', 'Possession', 'Nothing to remember', 'Lost, stolen, lent or cloned'],
  ['OTP by SMS or token', 'Possession', 'Changes every login', 'SIM swap, interception, real-time phishing'],
  ['Fingerprint', 'Inherence', 'Cannot be forgotten or shared', 'Spoofing with lifted prints; false accept/reject; cannot be changed if leaked'],
  ['Face recognition', 'Inherence', 'Contact-free and fast', 'Photo or mask spoofing on weak cameras; lighting errors; privacy']
];
const THREATS = [
  {n: 'Password guessing / dictionary attack', beats: ['pw', 'pin']},
  {n: 'Phishing email steals the password', beats: ['pw']},
  {n: 'Real-time phishing proxy relays password and OTP', beats: ['pw', 'pin', 'totp']},
  {n: 'Credential stuffing from another site\'s breach', beats: ['pw']},
  {n: 'Shoulder surfing at the desk', beats: ['pw', 'pin']},
  {n: 'Employee shares password; colleague logs in at that desk', beats: ['pw', 'pin', 'device']},
  {n: 'Keylogger malware on the employee\'s PC', beats: ['pw', 'pin', 'device']},
  {n: 'Stolen or lent ID card used at the desk', beats: ['card', 'device']},
  {n: 'Phone stolen or SIM swapped', beats: ['totp']},
  {n: 'Fake fingerprint or photo used on the reader', beats: ['fp', 'face', 'device']}
];
VIEWS['mp-mfa'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Inputs', 'Describe the company', `<div class="card stack"><p class="small muted">Example values are filled in. Replace them with the case your group is studying.</p>
      <div class="grid3"><label class="f">Company (example)<input type="text" id="mfCo" value="Example: Sahyadri Logistics Pvt. Ltd."></label><label class="f">Employees<input type="number" id="mfEmp" value="120"></label><label class="f">Data sensitivity<select id="mfSens"><option>Moderate (internal business data)</option><option selected>High (customer and payment data)</option><option>Very high (regulated or confidential)</option></select></label></div>
      <label class="f">Current single-factor method<select id="mfCur"><option value="pw">Password only</option><option value="pin">PIN only</option><option value="card">Smart card only</option><option value="fp">Fingerprint only</option></select></label>
      <div class="stack"><span class="small" style="font-weight:600;color:var(--muted)">Proposed multi-factor design</span><div class="grid2">${Object.entries(FACTORS).map(([k, f]) => `<label class="row small"><input type="checkbox" data-f="${k}" ${['pw', 'card', 'device'].includes(k) ? 'checked' : ''}> ${esc(f.n)} <span class="chip">${f.cat}</span></label>`).join('')}</div></div>
      <div class="verdict idle" id="mfCheck"></div></div>`)}
    ${sec('Step iv', 'Impact: single versus multi-factor', `<div class="grid2"><div class="card stack"><b>Current: <span id="mfCurLbl"></span></b><div class="bar bad"><i id="mfBar1"></i></div><span class="small" id="mfS1"></span></div><div class="card stack"><b>Proposed MFA</b><div class="bar ok"><i id="mfBar2"></i></div><span class="small" id="mfS2"></span></div></div><div class="tw"><table class="t" id="mfTable"></table></div>`)}
    ${sec('Report', 'Admin-level report (steps i–iv)', `<div class="card stack"><textarea id="mfReport" rows="18" style="font-family:var(--f-mono);font-size:.82rem"></textarea><div class="row"><button class="btn" id="mfCopy">Copy report</button><button class="btn" id="mfSave">Save as .md</button><button class="btn ghost" id="mfAsk">Ask tutor to review for a manager audience</button></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const run = () => {
      const sel = $$('[data-f]').filter(c => c.checked).map(c => c.dataset.f); const cur = $('#mfCur').value; const cats = [...new Set(sel.map(k => FACTORS[k].cat))];
      const chk = $('#mfCheck');
      if (cats.length < 2) { chk.className = 'verdict bad'; chk.textContent = 'This is not multi-factor yet. Pick factors from at least two different categories (knowledge, possession, inherence, context). Two passwords are still one factor.'; }
      else { chk.className = 'verdict ok'; chk.textContent = `✓ ${sel.length} factors across ${cats.length} categories: ${cats.join(', ')}.`; }
      const comp1 = THREATS.map(th => th.beats.includes(cur)); const comp2 = THREATS.map(th => sel.length > 0 && sel.every(f => th.beats.includes(f)));
      const n1 = comp1.filter(Boolean).length, n2 = comp2.filter(Boolean).length;
      $('#mfCurLbl').textContent = FACTORS[cur].n + ' only'; $('#mfBar1').style.width = (n1 / THREATS.length * 100) + '%'; $('#mfBar2').style.width = Math.max(1, n2 / THREATS.length * 100) + '%';
      $('#mfS1').textContent = `${n1} of ${THREATS.length} listed threats lead to account takeover.`; $('#mfS2').textContent = `${n2} of ${THREATS.length} listed threats lead to account takeover.`;
      $('#mfTable').innerHTML = `<thead><tr><th>Threat</th><th>${esc(FACTORS[cur].n)} only</th><th>Proposed MFA</th></tr></thead><tbody>${THREATS.map((th, i) => `<tr><td>${esc(th.n)}</td><td>${comp1[i] ? '<span class="chip bad">Compromised</span>' : '<span class="chip">Not applicable</span>'}</td><td>${comp2[i] ? '<span class="chip bad">Compromised</span>' : comp1[i] ? '<span class="chip ok">Blocked by another factor</span>' : '<span class="chip ok">Blocked</span>'}</td></tr>`).join('')}</tbody>`;
      const co = $('#mfCo').value.replace(/^Example:\s*/, ''); const emp = $('#mfEmp').value;
      $('#mfReport').value = `# Authentication Security Report
Organisation: ${co}
Scope: ${emp} employees, each allocated one fixed desktop system
Data sensitivity: ${$('#mfSens').value}
Prepared by: [group members]   Date: [date]

## 1. Single-level authentication methods available
| Method | Factor type | Strength | Weakness |
|---|---|---|---|
${SINGLE.map(s => `| ${s.join(' | ')} |`).join('\n')}

## 2. Weaknesses and threats applied to this company
Currently each employee logs in with: ${FACTORS[cur].n} only.
Threats that lead to account takeover with this method:
${THREATS.filter((_, i) => comp1[i]).map(t => '- ' + t.n).join('\n') || '- (none of the listed threats)'}
Because each employee has a fixed system, an attacker who obtains one factor can impersonate that employee and access everything their account can reach. Insider misuse (logging in at a colleague's desk) is a particular risk.

## 3. Recommended multi-factor authentication
${sel.map(k => `- ${FACTORS[k].n} (${FACTORS[k].cat})`).join('\n')}
Factor categories covered: ${cats.join(', ') || 'none'}${cats.length < 2 ? '  (WARNING: not multi-factor)' : ''}
Supporting policies: auto-lock after 5 minutes idle, account lockout after 5 failed attempts, card/key revocation on loss, enrolment and recovery procedure handled by IT, audit logging of all logins.

## 4. Impact comparison: single vs multi-factor
| | Single factor (${FACTORS[cur].n}) | Proposed MFA |
|---|---|---|
| Listed threats leading to takeover | ${n1} of ${THREATS.length} | ${n2} of ${THREATS.length} |
| Login effort for employee | Low | Slightly higher (seconds) |
| Cost | Minimal | Readers/keys + setup |
| Insider misuse at another desk | ${comp1[5] ? 'Possible' : 'Limited'} | ${comp2[5] ? 'Possible' : 'Blocked'} |

Remaining risks with MFA:
${THREATS.filter((_, i) => comp2[i]).map(t => '- ' + t.n).join('\n') || '- None of the listed threats defeats every chosen factor on its own.'}

## 5. Recommendation
[Write a short, non-technical recommendation for management: rollout plan, cost estimate, training.]
`;
    };
    $$('[data-f]').forEach(c => c.onchange = run); ['#mfCur', '#mfCo', '#mfEmp', '#mfSens'].forEach(s => $(s).oninput = run); run();
    $('#mfCopy').onclick = e => copyText($('#mfReport').value, e.currentTarget);
    $('#mfSave').onclick = async () => { if (await saveFile('authentication-report.md', $('#mfReport').value)) toast('Saved authentication-report.md'); };
    $('#mfAsk').onclick = () => openTutor('Review this admin-level authentication report for a non-technical manager. Point out unclear parts, missing risks and weak justifications. Do not rewrite it.\n\n' + $('#mfReport').value.slice(0, 7000), true);
  }
};

/* MP6 DIGITAL CERTIFICATE (real X.509 v3, DER built here) */
const derLen = n => { if (n < 128) return [n]; const b = []; while (n > 0) { b.unshift(n & 255); n = Math.floor(n / 256); } return [0x80 | b.length, ...b]; };
const tlv = (tag, c) => { c = c instanceof Uint8Array ? c : new Uint8Array(c); const l = derLen(c.length); return cat(new Uint8Array([tag, ...l]), c); };
const SEQ = (...x) => tlv(0x30, cat(...x)), SETOF = (...x) => tlv(0x31, cat(...x));
function OID(s) { const p = s.split('.').map(Number); const b = [40 * p[0] + p[1]]; for (let i = 2; i < p.length; i++) { let v = p[i]; const t = [v & 127]; v = Math.floor(v / 128); while (v > 0) { t.unshift((v & 127) | 128); v = Math.floor(v / 128); } b.push(...t); } return tlv(0x06, b); }
const INT = bytes => { const b = [...bytes]; while (b.length > 1 && b[0] === 0 && b[1] < 128) b.shift(); if (b[0] >= 128) b.unshift(0); return tlv(0x02, b); };
const UTF8 = s => tlv(0x0c, enc.encode(s)), PRINT = s => tlv(0x13, enc.encode(s)), IA5 = s => tlv(0x16, enc.encode(s));
const BOOL = v => tlv(0x01, [v ? 0xff : 0]), OCTET = b => tlv(0x04, b), NULLV = new Uint8Array([5, 0]);
const BITS = b => tlv(0x03, cat(new Uint8Array([0]), b));
const UTCT = d => { const p = n => String(n).padStart(2, '0'); return tlv(0x17, enc.encode(p(d.getUTCFullYear() % 100) + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z')); };
const pem = (label, der) => `-----BEGIN ${label}-----\n${b64(der).match(/.{1,64}/g).join('\n')}\n-----END ${label}-----\n`;
const OPENSSL_CERT = `# Option A: one self-signed certificate (like the generator above)
openssl req -x509 -newkey rsa:2048 -sha256 -days 365 -nodes \\
  -keyout dept.key -out dept.crt \\
  -subj "/C=IN/ST=Maharashtra/L=Pune/O=Your Polytechnic/OU=Computer Engineering/CN=CO Dept Root CA"

# Option B: department CA signs a personal certificate
openssl req -new -newkey rsa:2048 -nodes -keyout student.key -out student.csr \\
  -subj "/C=IN/O=Your Polytechnic/OU=Computer Engineering/CN=Your Name/emailAddress=you@college.edu"
openssl x509 -req -in student.csr -CA dept.crt -CAkey dept.key -CAcreateserial \\
  -out student.crt -days 365 -sha256

# Inspect and verify
openssl x509 -in student.crt -text -noout
openssl verify -CAfile dept.crt student.crt

# Windows: double-click the .crt, or run certmgr.msc to import it
# Use for email: bundle as .p12 and import into Outlook/Thunderbird
openssl pkcs12 -export -in student.crt -inkey student.key -out student.p12`;
VIEWS['mp-cert'] = {
  html(t) { return `<div class="wrap">${head(t)}
    ${sec('Learn', 'What a certificate binds together', `<div class="grid2"><div class="notes"><p>An <b>X.509 digital certificate</b> binds a public key to an identity, and is signed by an issuer. If the issuer is a trusted Certificate Authority (CA), anyone can trust the key.</p><ul><li><b>Subject</b>: who the key belongs to (CN, O, OU, C, email)</li><li><b>Issuer</b>: who signed it (same as subject when self-signed)</li><li><b>Validity</b>: not before / not after</li><li><b>Public key</b> and <b>serial number</b></li><li><b>Extensions</b>: CA or not, key usage, email address</li><li><b>Signature</b> of the issuer over all of the above</li></ul></div>
      <div class="notes"><p>The generator below builds a genuine X.509 v3 certificate in DER/PEM format, signed with SHA-256 and RSA. You can open it in Windows or inspect it with <span class="mono">openssl x509 -text</span>. The private key never leaves this page unless you save it.</p><p class="small muted">A self-signed certificate is trusted only by people who choose to install it. For the report, also show the CA-signed flow with OpenSSL below.</p></div></div>`)}
    ${sec('Lab', 'Generate your certificate', `<div class="card stack">
      <div class="grid2"><label class="f">Certificate type<select id="ceType"><option value="ca">Department root CA (can sign other certificates)</option><option value="person">Personal / email certificate</option></select></label><label class="f">Common name (CN)<input type="text" id="ceCN" value="Computer Engineering Dept - NIS Lab CA"></label></div>
      <div class="grid3"><label class="f">Organisation (O)<input type="text" id="ceO" value="Government Polytechnic (example)"></label><label class="f">Department (OU)<input type="text" id="ceOU" value="Computer Engineering"></label><label class="f">Email<input type="email" id="ceE" value="nislab@example.edu"></label>
      <label class="f">City (L)<input type="text" id="ceL" value="Pune"></label><label class="f">State (ST)<input type="text" id="ceST" value="Maharashtra"></label><label class="f">Country code (C)<input type="text" id="ceC" value="IN" maxlength="2"></label>
      <label class="f">Valid for (days)<input type="number" id="ceDays" value="365" min="1" max="3650"></label><label class="f">RSA key size<select id="ceBits"><option>2048</option><option>3072</option></select></label></div>
      <div class="row"><button class="btn primary" id="ceGo">Generate certificate</button><span class="small muted" id="ceStatus"></span></div></div>
      <div class="card stack" id="ceResult" hidden><div class="verdict ok" id="ceVer"></div><div class="tw"><table class="t" id="ceFields"></table></div>
        <div class="row"><b>Certificate (PEM)</b><button class="btn sm" id="ceCopy">Copy</button><button class="btn sm" id="ceSaveCrt">Save .crt</button></div><div class="out" id="cePem"></div>
        <div class="row"><b>Private key (PKCS#8 PEM)</b><button class="btn sm" id="ceShowKey">Show</button><button class="btn sm" id="ceSaveKey">Save .key</button></div><div class="out key" id="ceKey" hidden></div>
        <p class="small muted">Keep the private key secret. Submit only the .crt file and screenshots.</p></div>`)}
    ${sec('Lab kit', 'Same result with OpenSSL, plus a CA-signed certificate', `<div class="row"><button class="btn sm" id="ceCopyCmd">Copy commands</button></div><pre class="code">${esc(OPENSSL_CERT)}</pre>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    let out = null;
    $('#ceType').onchange = () => { const ca = $('#ceType').value === 'ca'; $('#ceCN').value = ca ? 'Computer Engineering Dept - NIS Lab CA' : 'Your Name'; $('#ceE').value = ca ? 'nislab@example.edu' : 'yourname@example.edu'; };
    $('#ceCopyCmd').onclick = e => copyText(OPENSSL_CERT, e.currentTarget);
    $('#ceGo').onclick = async () => {
      const f = {C: $('#ceC').value.trim().toUpperCase(), ST: $('#ceST').value.trim(), L: $('#ceL').value.trim(), O: $('#ceO').value.trim(), OU: $('#ceOU').value.trim(), CN: $('#ceCN').value.trim(), E: $('#ceE').value.trim()};
      const st = $('#ceStatus'); if (!f.CN) { st.textContent = 'Enter a common name.'; return; } if (f.C && !/^[A-Z]{2}$/.test(f.C)) { st.textContent = 'Country must be a two-letter code such as IN.'; return; }
      const days = Math.min(3650, Math.max(1, +$('#ceDays').value || 365)); const isCA = $('#ceType').value === 'ca';
      $('#ceGo').disabled = true; st.textContent = 'Generating RSA key…';
      const alg = {name: 'RSASSA-PKCS1-v1_5', modulusLength: +$('#ceBits').value, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'};
      const kp = await subtle.generateKey(alg, true, ['sign', 'verify']);
      const spki = new Uint8Array(await subtle.exportKey('spki', kp.publicKey));
      const rdn = (oid, v, kind) => SETOF(SEQ(OID(oid), kind === 'p' ? PRINT(v) : kind === 'i' ? IA5(v) : UTF8(v)));
      const name = SEQ(...[f.C && rdn('2.5.4.6', f.C, 'p'), f.ST && rdn('2.5.4.8', f.ST), f.L && rdn('2.5.4.7', f.L), f.O && rdn('2.5.4.10', f.O), f.OU && rdn('2.5.4.11', f.OU), rdn('2.5.4.3', f.CN), f.E && rdn('1.2.840.113549.1.9.1', f.E, 'i')].filter(Boolean));
      const serial = crypto.getRandomValues(new Uint8Array(16)); serial[0] = (serial[0] & 0x7f) | 0x10;
      const nb = new Date(Date.now() - 60000), na = new Date(nb.getTime() + days * 864e5);
      const algId = SEQ(OID('1.2.840.113549.1.1.11'), NULLV);
      const skid = new Uint8Array(await subtle.digest('SHA-1', spki));
      const exts = [SEQ(OID('2.5.29.19'), BOOL(true), OCTET(isCA ? SEQ(BOOL(true)) : SEQ())),
        SEQ(OID('2.5.29.15'), BOOL(true), OCTET(tlv(0x03, isCA ? [1, 0x86] : [5, 0xA0]))),
        SEQ(OID('2.5.29.14'), OCTET(OCTET(skid)))];
      if (!isCA) exts.push(SEQ(OID('2.5.29.37'), OCTET(SEQ(OID('1.3.6.1.5.5.7.3.4'), OID('1.3.6.1.5.5.7.3.2')))));
      if (f.E) exts.push(SEQ(OID('2.5.29.17'), OCTET(SEQ(tlv(0x81, enc.encode(f.E))))));
      const tbs = SEQ(tlv(0xa0, INT([2])), INT(serial), algId, name, SEQ(UTCT(nb), UTCT(na)), name, spki, tlv(0xa3, SEQ(...exts)));
      st.textContent = 'Signing…';
      const sig = new Uint8Array(await subtle.sign(alg, kp.privateKey, tbs));
      const der = SEQ(tbs, algId, BITS(sig));
      const ok = await subtle.verify(alg, kp.publicKey, sig, tbs);
      const pk8 = new Uint8Array(await subtle.exportKey('pkcs8', kp.privateKey));
      out = {crt: pem('CERTIFICATE', der), key: pem('PRIVATE KEY', pk8), file: (isCA ? 'dept-ca' : 'personal') };
      const s256 = fp(await subtle.digest('SHA-256', der)), s1 = fp(await subtle.digest('SHA-1', der));
      const dn = [f.CN && 'CN=' + f.CN, f.OU && 'OU=' + f.OU, f.O && 'O=' + f.O, f.L && 'L=' + f.L, f.ST && 'ST=' + f.ST, f.C && 'C=' + f.C, f.E && 'E=' + f.E].filter(Boolean).join(', ');
      $('#ceFields').innerHTML = `<tbody>${[['Version', 'v3'], ['Serial number', fp(serial)], ['Signature algorithm', 'sha256WithRSAEncryption'], ['Issuer', dn + ' (self-signed)'], ['Subject', dn], ['Valid from', nb.toUTCString()], ['Valid to', na.toUTCString()], ['Public key', 'RSA ' + alg.modulusLength + ' bits, e = 65537'], ['Basic constraints', isCA ? 'CA: TRUE (critical)' : 'CA: FALSE (critical)'], ['Key usage', isCA ? 'Digital signature, Certificate sign, CRL sign' : 'Digital signature, Key encipherment'], ['Extended key usage', isCA ? '—' : 'Email protection, Client authentication'], ['Subject key identifier', fp(skid)], ['SHA-256 fingerprint', s256], ['SHA-1 thumbprint', s1], ['Size', der.length + ' bytes DER']].map(([k, v]) => `<tr><td style="white-space:nowrap">${k}</td><td class="mono" style="word-break:break-all">${esc(v)}</td></tr>`).join('')}</tbody>`;
      $('#cePem').textContent = out.crt; $('#ceKey').textContent = out.key; $('#ceKey').hidden = true; $('#ceShowKey').textContent = 'Show';
      $('#ceVer').textContent = ok ? '✓ Certificate built and its self-signature verified.' : '✗ Signature check failed.'; $('#ceResult').hidden = false;
      st.textContent = ''; $('#ceGo').disabled = false;
    };
    $('#ceCopy').onclick = e => out && copyText(out.crt, e.currentTarget);
    $('#ceShowKey').onclick = () => { const k = $('#ceKey'); k.hidden = !k.hidden; $('#ceShowKey').textContent = k.hidden ? 'Show' : 'Hide'; };
    $('#ceSaveCrt').onclick = async () => { if (out && await saveFile(out.file + '.crt', out.crt)) toast('Saved ' + out.file + '.crt'); };
    $('#ceSaveKey').onclick = async () => { if (out && await saveFile(out.file + '.key', out.key)) toast('Saved ' + out.file + '.key'); };
  }
};

/* OTHER: COURSES */
VIEWS.courses = {
  html(t) { const log = store.get('courses', [{p: 'NPTEL', n: '', s: 'Planned', c: ''}]);
    return `<div class="wrap">${head(t)}
    ${sec('Platforms', 'Where to find a course', `<div class="grid2">
      <div class="card stack"><h3>Infosys Springboard</h3><p class="small">Free self-paced courses with certificates. Search the catalogue for <i>cyber security</i>, <i>network security</i> or <i>cryptography</i>.</p><a class="btn" href="https://infyspringboard.onwingspan.com/" target="_blank" rel="noopener">Open Infosys Springboard</a></div>
      <div class="card stack"><h3>NPTEL / SWAYAM</h3><p class="small">University-level courses from IITs and IISc with a proctored certification exam. Look for courses on cyber security, cryptography or computer networks in the current semester.</p><a class="btn" href="https://nptel.ac.in/" target="_blank" rel="noopener">Open NPTEL</a></div></div>`)}
    ${sec('My record', 'Course log', `<div class="card stack"><p class="small muted">Saved in this browser only. Show the certificate to your teacher for the SLA record.</p><div class="tw"><table class="t"><thead><tr><th>Platform</th><th>Course name</th><th>Status</th><th>Certificate ID / link</th><th></th></tr></thead><tbody id="coRows">${log.map((r, i) => `<tr>
      <td><select data-i="${i}" data-k="p" class="cell-input" aria-label="Platform"><option${r.p === 'NPTEL' ? ' selected' : ''}>NPTEL</option><option${r.p === 'Infosys Springboard' ? ' selected' : ''}>Infosys Springboard</option><option${r.p === 'Other' ? ' selected' : ''}>Other</option></select></td>
      <td><input type="text" data-i="${i}" data-k="n" class="cell-input" value="${esc(r.n)}" placeholder="Course title" aria-label="Course name"></td>
      <td><select data-i="${i}" data-k="s" class="cell-input" aria-label="Status">${['Planned', 'Enrolled', 'In progress', 'Completed', 'Certified'].map(s => `<option${r.s === s ? ' selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><input type="text" data-i="${i}" data-k="c" class="cell-input" value="${esc(r.c)}" placeholder="e.g. NPTEL25CS…" aria-label="Certificate"></td>
      <td><button class="btn sm ghost" data-del="${i}" aria-label="Remove row">Remove</button></td></tr>`).join('')}</tbody></table></div><div class="row"><button class="btn" id="coAdd">Add course</button></div></div>`)}
    ${promptsBlock(t.id)}</div>`; },
  init() {
    const get = () => store.get('courses', [{p: 'NPTEL', n: '', s: 'Planned', c: ''}]);
    $$('#coRows [data-k]').forEach(el => el.onchange = () => { const l = get(); l[+el.dataset.i][el.dataset.k] = el.value; store.set('courses', l); });
    $$('#coRows [data-del]').forEach(b => b.onclick = () => { const l = get(); l.splice(+b.dataset.del, 1); store.set('courses', l); route(); });
    $('#coAdd').onclick = () => { const l = get(); l.push({p: 'Infosys Springboard', n: '', s: 'Planned', c: ''}); store.set('courses', l); route(); };
  }
};

/* ---------- AI tutor ---------- */
const RULES = `You are the AI tutor inside "NIS-SLA", a self-learning (SLA) app for the diploma course Network and Information Security.
Course outcomes: CO1 Identify types of cyber attacks and threats. CO2 Apply multi-factor user authentication and access control. CO3 Implement encryption/decryption techniques. CO4 Use tools and techniques to prevent cyber attacks. CO5 Apply security on network and database.
How to answer:
- Teach at diploma level: short paragraphs, numbered steps, small worked examples with real numbers.
- If the student asks you to write a full assignment or report for submission, help them build it: give an outline, the key points and one worked example, and remind them to write it in their own words.
- If the student pastes their own answer or report, review it: list errors, missing points and unclear parts. Do not rewrite it.
- Offensive security topics (scanning, SQL injection, sniffing) are for authorised lab machines only; say so briefly when relevant.
- Keep answers under 350 words unless asked for more. Use plain text, **bold** for key terms, "- " for bullets. No tables.
- End with one short question that checks understanding.`;
let turns = [], tutorCtl = null;
const md = s => esc(s).replace(/```(?:\w+)?\n?([\s\S]*?)```/g, '<pre class="code">$1</pre>').replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/^#{1,4} (.+)$/gm, '<strong class="mdh">$1</strong>');
function renderMsgs() {
  const box = $('#tutorMsgs');
  if (!turns.length) box.innerHTML = `<div class="msg sys">Ask anything about the current topic, or use an “Ask tutor” button on any prompt card. Answers use your own Claude account and are not saved.</div>`;
  else box.innerHTML = turns.map(t => `<div class="msg ${t.role === 'user' ? 'u' : 'a'}">${t.role === 'user' ? esc(t.content) : md(t.content)}</div>`).join('');
  box.scrollTop = box.scrollHeight;
}
function openTutor(text, send) {
  $('#tutor').hidden = false; renderMsgs();
  if (!sampleFn) { const box = $('#tutorMsgs'); box.insertAdjacentHTML('beforeend', `<div class="msg sys">The built-in tutor works when this page is opened in Claude. Elsewhere, copy the prompt and paste it into any AI platform.</div>`); }
  if (text) { $('#tutorInput').value = text; } $('#tutorInput').focus();
  if (send && text && sampleFn) $('#tutorForm').requestSubmit();
}
$('#tutorBtn').onclick = () => { const h = $('#tutor').hidden; if (h) openTutor('', false); else $('#tutor').hidden = true; };
$('#tutorClose').onclick = () => { $('#tutor').hidden = true; };
$('#tutorClear').onclick = () => { tutorCtl?.abort(); turns = []; renderMsgs(); };
$('#tutorStop').onclick = () => tutorCtl?.abort();
$('#tutorInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#tutorForm').requestSubmit(); } });
$('#tutorForm').addEventListener('submit', async e => {
  e.preventDefault(); const text = $('#tutorInput').value.trim(); if (!text) return;
  if (!sampleFn) { toast('The AI tutor is available when this page is opened in Claude. Copy the prompt to another AI platform instead.'); return; }
  if (tutorCtl) return;
  turns.push({role: 'user', content: text}); $('#tutorInput').value = ''; renderMsgs();
  const box = $('#tutorMsgs'); const bubble = document.createElement('div'); bubble.className = 'msg a'; bubble.textContent = 'Thinking…'; box.append(bubble); box.scrollTop = box.scrollHeight;
  tutorCtl = new AbortController(); $('#tutorSend').disabled = true; $('#tutorStop').hidden = false;
  try {
    const recent = turns.slice(-10);
    const {text: ans, truncated} = await sampleFn([{role: 'user', content: RULES + '\n\nThe student is currently on: ' + currentCtx}, ...recent], {cache: false, signal: tutorCtl.signal, onText: ({text}) => { bubble.innerHTML = md(text); box.scrollTop = box.scrollHeight; }});
    turns.push({role: 'assistant', content: ans + (truncated ? '\n\n(Answer cut short. Ask for the rest.)' : '')});
  } catch (er) {
    const msgs = {not_granted: 'The tutor was not allowed to use Claude in this view.', rate_limited: 'Too many requests right now. Wait a minute and try again.', session_expired: 'Your Claude session expired. Sign in again.', refused: 'The tutor could not answer that. Try rephrasing the question.', sampling_disabled: 'Claude is not available for this account.'};
    if (er?.text) turns.push({role: 'assistant', content: er.text + '\n\n(Interrupted.)'});
    else if (er?.code !== 'cancelled') turns.pop();
    if (er?.code !== 'cancelled') toast(msgs[er?.code] || 'The tutor could not answer. Try again.');
  } finally { tutorCtl = null; $('#tutorSend').disabled = false; $('#tutorStop').hidden = true; renderMsgs(); }
});
