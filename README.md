# NIS-SLA

A web app for the **Network and Information Security** course (self-learning assessment, SLA).

Teachers allot three kinds of activity, each with a start and an end date and time:

| Activity | Done by | What students submit |
|---|---|---|
| **Micro-project** | Group (formed by the teacher) | Summary, report link, GitHub repository, AI declaration. One submission per group, but each member is evaluated individually (see below). |
| **Assignment** | Individual | Answer, optional report/GitHub link, AI declaration |
| **Online course** (Skill India Digital, Alison, Infosys Springboard, NPTEL, …) | Individual | Course name, platform, completion date, certificate link and ID |

- **Teachers** form the micro-project groups and allot a micro project from the shared Micro-Project List to each group. They can add, edit and delete micro projects in that list; only the admin edits the assignments. They allot activities to all students or groups, one batch, or selected students or groups. Then they evaluate submissions, give marks and feedback, or return work for revision.
- **Students** see their activities and deadlines, use the built-in notes, labs and AI prompts, and submit by the deadline. Late submissions are accepted but marked *Late*.
- **Start and end:** students see the title and opening time of an activity before its start, but not the question or files, and cannot submit. It opens by itself at the start. Submissions after the end are accepted and marked *Late*. With Firebase the server's clock is used, and the Firestore rules refuse a submission before the start.
- **One submission only:** once a student (or their group) submits, the work is locked. If it needs changes, the teacher opens it and clicks *Return for resubmission* (with feedback); only then can the student submit again. The Firestore rules enforce this too.
- **Micro-project evaluation is individual:** the teacher records each practical session (date, topic) and ticks who attended (*Attendance* on the dashboard). Each member gets attendance marks (sessions attended ÷ sessions held × the attendance part, 40% of the maximum by default and adjustable) plus the submission marks the teacher gives that member for their part in the group submission. Students see their own attendance and marks; the marksheets show both parts.
- **AI declaration:** every assignment and micro-project submission records the AI tools used (GitHub Copilot, ChatGPT, Claude, Gemini, …) and how they were used, or states that no AI was used. Teachers see it while evaluating, and it is printed on the marksheet.
- **Assignments 1 to 5 and deadlines:** the admin uploads Assignment 1 to 5 to the list over the term and may set a start and end for each. When a teacher allots an assignment, those dates are filled in and the teacher can change them; otherwise the teacher chooses them. The list shows which assignments are allotted and their deadlines. Teachers and the admin can change the start and end of an allotted activity on its *Open and evaluate* page (for example to extend it).
- **Marks scheme:** micro-project 20 + assignments 15 + online course 15 = 50, converted to out of 25 (total ÷ 2, rounded to a whole number). Each category is scaled from all activities allotted in it, so several assignments together count for 15. New activities default to 20 / 15 / 15 marks. The scheme is set at the top of the marksheet section in `js/course.js` (`SCHEME`, `FINAL_OUT_OF`).
- **Format K-6 (MSBTE SLA marks):** teachers and the admin open *Format K-6* (also linked from Students and marksheets) to generate the K-6 sheet for a batch as a PDF (print or download) or an Excel file laid out like the board format: micro-project (20), common assignments (15), any one course (15) in the NIS-1/NIS-2/NIS-3 column, total 50 and SLA marks (25). Enrolment and exam seat numbers are typed in or filled from an existing K-6 Excel file (matched by name). The heading (institute, academic year, semester, exam, program, course code, minimum marks, faculty) and the three course options are edited on the same page. Until every allotted activity is evaluated, the K-6 is marked PROVISIONAL. Students pick NIS-1, NIS-2 or NIS-3 when they submit their online course.
- **Marksheets:** each student can view and print their own marksheet (*My marksheet*). Teachers print any student's marksheet, all individual marksheets of a batch, or the class marksheet (a landscape table of every activity, with totals and percentage). Print opens the PDF with the print dialog; it can also be downloaded.
- **Admin** does everything a teacher does and also sets each user's role (student / teacher / admin), and removes accounts.
- **Working labs in the browser:** digital signatures, RSA, PGP-style email, Caesar, AES and RSA, Diffie–Hellman, an attack simulator, DAC/MAC/RBAC, audio and image steganography, a client/server handshake, a two-technique comparison, an MFA report builder and an X.509 certificate generator.

It is a static site, so it is hosted free on **GitHub Pages**. Logins and data use **Firebase** (free Spark plan).

---

## Try it first (demo mode)

Until you fill in `firebase-config.js`, the app runs in **demo mode**. It has sample accounts, and data stays in your own browser. Every sample account uses the password `demo1234`:

| Role | Email |
|---|---|
| Admin | admin@demo.nis |
| Teacher | teacher@demo.nis |
| Student (batch CO5I-A) | aarav@demo.nis, sneha@demo.nis |
| Student (batch CO5I-B) | omkar@demo.nis |

Run it locally with any static server, from this folder:

```
npx serve .
```

or `python -m http.server 8000`. Then open the address it prints. Opening `index.html` by double-click also works, but some browsers turn off the crypto labs on `file://` pages.

---

## Set up real logins (Firebase, about 15 minutes)

1. Go to <https://console.firebase.google.com> → **Add project** (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.**
3. **Build → Firestore Database → Create database.** Choose *production mode* and a region near you (e.g. `asia-south1`, Mumbai).
4. **Firestore → Rules:** paste the contents of `firestore.rules`. Replace `admin@yourcollege.edu` with your admin email in lower case, then **Publish**.
5. **Project settings (gear) → General → Your apps → Web (`</>`)**: register an app. Copy the `firebaseConfig` values into `firebase-config.js`. Put the same admin email in `adminEmails`, and set `institute`.
   *The Firebase web API key is meant to be public. Security comes from the Firestore rules in step 4.*
6. **Authentication → Settings → Authorized domains → Add domain:** `YOUR-GITHUB-USERNAME.github.io`.
7. Open the site and **register with the admin email**. That account becomes admin.
8. Ask teachers to register. In **Users and roles**, change their role to *teacher*.
9. Share the link with students. They register with their name, roll number, enrolment number and batch (Batch-A, Batch-B, Batch-C, or Other to type a name). The enrolment number fills the K-6 sheet.

## Publish on GitHub Pages

1. Create a new repository on GitHub (e.g. `NIS-SLA`) and upload all files in this folder, keeping the `css/` and `js/` folders.
   With Git:
   ```
   git init
   git add .
   git commit -m "NIS-SLA"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/NIS-SLA.git
   git push -u origin main
   ```
2. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save.**
3. After about a minute the site is live at `https://YOUR-USERNAME.github.io/NIS-SLA/`.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell: sign-in screen and app layout |
| `firebase-config.js` | Your Firebase keys, admin emails and institute name |
| `firestore.rules` | Who can read and write what (paste into Firebase) |
| `js/lms.js` | Accounts, roles, assigning, submitting, grading, marks register |
| `js/labs.js` | Learning content, interactive labs and AI prompts |
| `css/app.css`, `css/lms.css` | Styles (light and dark themes) |

## Notes

- **What students submit:** a written answer (up to 60,000 characters), plus a link to files on Google Drive, GitHub or OneDrive. The app does not upload files; Firebase file storage needs a paid plan.
- **Who can see what:** students can read only their own submissions and can never set marks. Once work is graded, the student cannot change it. A teacher can *Return for revision* to reopen it.
- **Removing accounts:** in **Users and roles**, the admin can remove a student or teacher. You can select several at once, for example a whole batch at the end of the year. Removing deletes their profile and all their submissions and marks, and blocks the account from the app. **Allow back** lifts the block. A website cannot delete someone else's Firebase login without a paid-plan server function. So to delete the login itself and free the email address, also delete the user in Firebase console → Authentication → Users.
- **The AI tutor:** the in-app tutor works only when the page is opened inside Claude. On GitHub Pages, students copy the ready prompts into any AI platform. Each submission includes an AI-usage log.
- **Free-plan limits:** the Firebase free plan allows 50,000 reads and 20,000 writes per day, which is plenty for a class.
