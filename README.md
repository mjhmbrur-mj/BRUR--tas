# BRUR-TAS — Begum Rokeya University Teachers Assessment System

**Final brand:** BRUR-TAS · **Colours:** Navy Blue & White · **Logo:** `assets/logo.png`

Students rate only their own department's teachers, 1–10, with anonymous
written feedback. Teachers see only their own feedback — never who gave it.
Best Teacher per department + University Top 10.

**Hosting cost: ৳0 / $0** on GitHub Pages and Firebase's Spark plan, within
their free quotas. Firebase handles student registration, Google sign-in
and profiles; ratings and feedback are still browser-local in this migration step.

---

## What is inside

| File | What it is |
|---|---|
| `index.html` | The whole site — Home, All Departments, All Teachers, Top 10, teacher pages, Profile |
| `styles.css` | Navy & white premium design, responsive for mobile / tablet / PC |
| `app.js` | All logic: sign-in, rating, ranking, privacy rules, admin |
| `firebase-auth.js` | Firebase student registration, Google sign-in and Firestore profile storage |
| `firestore.rules` | Owner-only student information and profile access; all other database access is denied |
| `data.js` | **216 real teachers, 22 departments, 6 faculties** — scraped from brur.ac.bd on 2026-12-09 |
| `data/teachers.json` | Same teacher list as JSON (source of truth) |
| `data/teachers.csv` | Same teacher list as CSV, for easy editing in Excel / Sheets |
| `assets/logo.png` | Your BRUR-TAS logo |

### Teacher data — read this first

The 216 names + designations are real, taken from each department's
`faculty-members` page on https://brur.ac.bd/ (for example
`brur.ac.bd/department/department-of-computer-science-and-engineering-cse/faculty-members`).

**BRUR does not publish teachers' official emails on its public profile
pages.** I checked the profile pages — they show name and designation only,
no email and no photo. So I did **not** invent any email addresses.
In `data.js`, `officialEmail` is `null` for every teacher.

Teacher sign-in works like this in this build:
1. Teacher picks their listed BRUR profile (name + department).
2. Teacher enters their own official `@brur.ac.bd` email.
3. Teacher signs in with Firebase Google Authentication using that exact,
   verified email.
4. Their name / designation / department are auto-filled from the BRUR list.

Teacher email verification confirms the Google account, and the UI checks
that it ends in `@brur.ac.bd`. It does not check an official eligible-email
roster; one has not been provided.

Department counts: Bangla 11, English 10, History and Archaeology 8,
Economics 10, Sociology 10, Political Science 10, Gender and Development
Studies 10, Mass Communication and Journalism 9, Public Administration 10,
Accounting and Information Systems 10, Management Studies 9, Marketing 9,
Finance and Banking 10, Management Information Systems 5, Mathematics 10,
Statistics 9, Physics 12, Chemistry 12, CSE 11, EEE 11, Geography and
Environmental Science 10, Disaster Management 10. Total **216**.

---

## Run it on GitHub — free, 5 minutes

### Option A — GitHub Pages (recommended, free)

1. Go to https://github.com/new and create a **public** repository, e.g. `brur-tas`.
   Do **not** tick “Add a README” — you already have one in this zip.
2. On your computer, unzip `BRUR-TAS.zip`, open a terminal in the folder, and run:
   ```bash
   git init
   git add .
   git commit -m "BRUR-TAS first version"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/brur-tas.git
   git push -u origin main
   ```
   Or use GitHub Desktop / the GitHub web “upload files” button instead — same result.
3. On GitHub, go to **Settings → Pages → Build and deployment → Source:
   Deploy from a branch → Branch: `main`, Folder: `/ (root)` → Save.**
4. Wait 1–2 minutes. Your site is live at:
   `https://YOUR-USERNAME.github.io/brur-tas/`
5. That is it. No build step, no server, no payment.

The included `.github/workflows/deploy.yml` also works if you prefer
GitHub Actions, but the Branch method above is enough.

Before using sign-in, in Firebase Console open **Authentication → Sign-in
method** and enable both **Google** and **Anonymous**. Anonymous sign-in is
used only to save a student's submitted information before linking Google.
Under **Authentication → Settings →
Authorized domains**, add `localhost` for local testing and your deployed
hostname for the live site. In **Firestore Database → Rules**, publish the
contents of `firestore.rules` to enable registration and profile loading.
Keep the project on the Spark plan; stay within Firebase's free quotas.

### Option B — Run on your own computer (test before uploading)

```bash
# Python (easiest)
python3 -m http.server 8000
# then open http://localhost:8000

# or Node
npx serve .
```
Do **not** just double-click `index.html` — the logo and data load best
over `http://localhost`, not `file://`.

---

## How to use it (demo)

### As a guest (no sign-in)
Browse Home, All Departments, All Teachers, Top 10, and every teacher
profile. You can see average ratings and counts, but you cannot rate and
you cannot see any written feedback.

### As a student — Google sign-in
1. Click **Sign in → Student**.
2. Complete and submit the mandatory form: Full Name, Department (dropdown of 22),
   Student ID, Current Year (1st–4th), Current Semester (1st/2nd),
   Session (e.g. `2023-24`). The submitted information is saved privately
   in the Firestore `students info` collection using an anonymous Firebase account.
3. After the save succeeds, choose **Continue with Google**. Google is linked
   to that same Firebase account; the app then creates your student profile.
   No separate email verification or university email roster check is required.
4. Open your dashboard. Only your profile
   photo can be edited; your department is locked.
5. Go to your department, open a teacher, pick a score 1–10, write
   Positive / Negative / Where to improve, and submit.
6. Rules enforced: one rating per teacher per calendar year (2026),
   only your own department, and you never see other students' feedback.

**Try it:** sign in as a student of **Finance and Banking**, try to rate
a Marketing teacher — the button is locked and explains why.

### As a teacher — verified Google account
1. Click **Sign in → Teacher**.
2. Pick your department, then pick your name from the real BRUR list.
3. Enter your official `@brur.ac.bd` email and click **Continue with Google**.
4. Choose that exact university Google account. Firebase verifies the Google
   identity; the email must match the one entered.
5. Your profile is auto-filled from BRUR. You can now see **only your
   own** anonymous feedback in Profile → Your feedback dashboard,
   and on your own teacher page. You cannot rate anyone.

**Try it:** pick your own listed teacher profile and sign in with that
teacher's real university Google account. A made-up email will not work.

### Profile
Every signed-in user has a Profile page. You can **only change your
photo** there. Name, department, ID, year, etc. are locked. Contact the
developer (admin) for corrections.

### Developer Admin (only you)
Footer → **Developer Admin**. Default passcode: `brur-admin-2026`
— **change it in `app.js`** (`ADMIN_PASSCODE`) before you share the site.
Admin can: reset all demo data, see reported feedback and restore it,
see accounts, and export
ratings + users as JSON.

---

## Features — final list (as you finalised it)

1. **Registration / login** — students submit their information before
   linking Google; teachers use their exact verified BRUR email.
   One email = one account, never both roles.
2. **3 main pages** — Home, All Departments, All Teachers (+ Profile
   and individual teacher pages).
3. **Teacher profiles** — photo initials, name, designation, department,
   average /10, total ratings, rating distribution, Best Teacher badge.
4. **Student rating** — only own department, 1–10, positive / negative /
   improvement, once per teacher per calendar year, multiple teachers
   allowed. Students cannot see other students' written feedback.
5. **Teacher dashboard** — teachers cannot rate, see only their own
   feedback, immediately, anonymously. Cannot see other teachers' feedback.
6. **Ranking & awards** — Best Teacher per department (annual), University
   Top 10 (annual). Order: highest average → most ratings → earliest
   first rating (Top 10 only, so ranks 1–10 are unique, no ties).
   Department ties: if average **and** count are both equal, joint award.
   Evaluation period: 1 Jan – 31 Dec. Awards announced 1 Jan for the
   completed previous year.
7. **Admin & security** — only the developer is admin. Access rules are
   enforced in the browser in this demo, not server-side (see Limitations).
8. **Public access** — anyone can view profiles, ratings, rankings and
   awards. Only registered students can vote. Other universities cannot vote.
9. **Design & tech** — professional, premium, navy & white, fully
   responsive, fast (no heavy libraries, no build step).

---

## Ratings and rankings

The site does not generate or include sample ratings or feedback.
Rankings and awards are based only on ratings actually submitted in this
browser. With no ratings, rankings are empty and teacher scores show no
rating yet.

Profiles are stored in Firestore after its rules are published. Ratings
and feedback are still stored in each visitor's browser (`localStorage`):
they are not shared across devices and can be erased by clearing browser
data. Do not treat ratings as shared or secure yet.

---

## Make data shared and enforce rules — when you are ready

Firebase Authentication and profile storage now use Firebase. Publish
`firestore.rules` in the Firebase Console to enable profiles. Ratings and
feedback have not been migrated and remain browser-local.

Next, migrate ratings and anonymous feedback with rules that restrict each
student to their department and each teacher to their own feedback. Do not
put service-account credentials in frontend files.

Until then, treat this zip as a **complete working demo / prototype**
for GitHub Pages, not as a production system holding real student data.

---

## Limitations (honest)

- Google sign-in uses Firebase Authentication. Google must be enabled in the
  Firebase console and the website hostname must be an authorized domain.
- Teacher eligibility currently checks the verified `@brur.ac.bd` address,
  not a university-provided eligible-email roster. The roster is not available
  in this project, so this check alone is not production-grade teacher approval.
- Ratings and feedback are still browser-local; profile documents are
  shared through Firestore after `firestore.rules` is published.
- No real server-side enforcement — the rules are enforced in `app.js`
  in the browser. A technical user could bypass them locally. Real
  enforcement needs database security rules and trusted server-side logic.
- Teacher emails are not published by BRUR, so they are not in the data.
  Do not add guessed emails.

## Update the teacher list

1. Edit `data/teachers.json` and `data/teachers.csv` (same change in both).
2. Regenerate `data.js`:
   ```bash
   python3 - << 'PY'
   import json
   d=json.load(open('data/teachers.json'))
   js="// BRUR-TAS data — scraped from https://brur.ac.bd/\nconst DEPARTMENTS = "+json.dumps(d['departments'],ensure_ascii=False,indent=2)+";\n\nconst TEACHERS = "+json.dumps(d['teachers'],ensure_ascii=False,indent=2)+";\n"
   open('data.js','w',encoding='utf-8').write(js)
   PY
   ```
3. Commit and push — GitHub Pages updates in 1–2 minutes.

## Support

Source: https://brur.ac.bd/ · Brand: BRUR-TAS, Navy Blue & White.
If a teacher's name is wrong or missing, correct `data/teachers.json`
from the BRUR faculty page for that department — do not guess.
