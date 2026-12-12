/* NIS-SLA settings.
   While apiKey starts with "PASTE", the app runs in DEMO MODE: sample accounts,
   and all data stays in the visitor's own browser.
   Fill these in (see README.md) to give teachers and students shared, real logins. */
window.NIS_CONFIG = {
  // Firebase console → Project settings → General → Your apps → Web app → "firebaseConfig"
  firebase: {
    apiKey: "AIzaSyCdE_g1xUOvwqRs-BcPeikA8EmT4SN-fWQ",
    authDomain: "nis-sla.firebaseapp.com",
    projectId: "nis-sla",
    storageBucket: "nis-sla.firebasestorage.app",
    messagingSenderId: "657741588164",
    appId: "1:657741588164:web:f5a345f857b5b0809d4b91"
  },

  // People who become ADMIN when they register with these emails (write them in lower case).
  // Put the same emails in firestore.rules → isAdminEmail().
  adminEmails: ["drpdpco@gmail.com"],

  // Shown on the sign-in page and the top bar.
  institute: ""
};
