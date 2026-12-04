# AnyQuiz — Offline Classroom Quiz Platform for Any Subject

![Python 3.8+](https://img.shields.io/badge/python-3.8%2B-blue) ![No dependencies](https://img.shields.io/badge/dependencies-none-brightgreen) ![Works offline](https://img.shields.io/badge/internet-not%20needed-blueviolet) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

A quiz website for **any subject or class**, made to run in a computer lab of about 70 students **without internet**.
The instructor's laptop runs a small server, and every lab PC opens the quiz in a normal web browser.

Questions come from you: type them in the **question editor** (with images, marks and time per question) or **import a PDF** of MCQs.
The titles follow the subject and quiz title you enter; the logo is the AnyQuiz mark until you add your own in **Branding**.

Built-in sample: *Advanced Machine Learning — Module 1* (108 questions), used until you set your own questions.

| Student join page | Quiz |
|---|---|
| ![Join page](docs/screenshots/join.png) | ![Quiz](docs/screenshots/quiz.png) |
| **Quiz Room (waiting area)** | **Instructor dashboard** |
| ![Quiz Room](docs/screenshots/quiz-room.png) | ![Dashboard](docs/screenshots/dashboard.png) |
| **Projector leaderboard** | **Settings** |
| ![Leaderboard](docs/screenshots/leaderboard.png) | ![Settings](docs/screenshots/settings.png) |

## Quick start

```bash
git clone https://github.com/Likhithgowdam/anyquiz.git
cd anyquiz
python server.py          # Windows: double-click start-server.bat
```

The server prints two addresses: students open the first one, the instructor opens `/host.html` (default PIN `quiz2026`).
No internet, database or `pip install` is needed — only Python 3.8+ and a browser.

---

## Features

**For students**
- Join with name, roll number / USN / student ID and a 4-digit session code (fields are checked as you type).
- Every student gets a **different, topic-balanced set** of questions in a **different order**; answer options are shuffled too.
- Timer per question (default 15 s), answers lock on Submit, no going back — or **exam mode**: one timer for the whole quiz, move freely, **mark for review**, change answers until *Finish quiz*.
- Question types: **multiple choice, True / False, select all that apply, typed answer** (text or number, with a tolerance).
- Optional game features: **speed + streak points**, **instant feedback** (right / wrong + correct answer) and **live rank** after each answer.
- Quiz Room waiting screen with live count of joined students.
- Full-screen quiz, name + roll number watermark, copy / screenshot / shortcut blocking.
- Leaving the window gives a warning; after **3 warnings** (your choice) the quiz **freezes** until the instructor unlocks it.
- Refresh or crash → open the page again and **continue where you left off**.
- Score at the end and an **answer review with explanations** after the instructor ends the quiz.
- Light and dark theme.

**For the instructor**
- PIN-protected dashboard (3 wrong tries → 30 s lock, idle auto-lock).
- **Settings** button: almost everything is your choice — see *Settings you can change* below (questions per student, time, same or different papers, shuffling, skip button, negative marking, pass mark, leave-window rule, full screen, watermark, shortcut blocking, late joining, student ID name and format, accent colour, default theme, background, idle lock).
- Type your own **rules for students** — they appear live on every student screen.
- Live leaderboard, topic accuracy, score distribution, hardest questions, activity feed.
- Pause / resume everyone, send messages, unfreeze students, allow re-entry.
- Projector leaderboard (top-10 podium).
- Export results to **Excel (.xlsx)** or **CSV** — **you choose the columns** (22 to pick from, including **marks or % per topic / module**), the extra sheets (Question Analysis, Topic Summary, Responses, Session) and the order (rank, roll number or name), with a live preview. The choice is remembered.
- "Simulate class" button adds 70 fake students for demos.
- **Branding:** your institution name and logo (upload an image or use letters), shown on every student screen and the projector.
- **Set questions** in the built-in question editor: question text, image, 2–4 options, correct answer, **marks** and **time per question**, topic, explanation, with a live student preview and backup files.
- **Import questions from a PDF** that already contains MCQs — read on the laptop, reviewed and edited before use.

**Server (LAN mode)**
- Python standard library only — **nothing to install** except Python itself.
- The **answer key stays on the instructor's laptop**; students' browsers never receive it.
- PIN is checked on the server; students cannot open the dashboard or send instructor commands.
- Every answer is saved to `data/`. Refreshing the dashboard, closing the browser or restarting the server loses nothing.
- Tested with 70 simulated lab PCs.

---

## Folder structure

```
anyquiz/
├── index.html            Student page (join, Quiz Room, quiz, result, review)
├── host.html             Instructor page (login, dashboard, export, leaderboard)
├── css/style.css         All styling, light + dark themes
├── js/core.js            Shared code: settings, icons, network, theme, background
├── js/student.js         Student logic
├── js/host.js            Instructor logic
├── bg-dotgrid.js         Animated dot background (join + login pages)
├── js/editor.js          Question editor (Set questions)
├── js/branding.js        Branding dialog (institution name, logo)
├── js/settings.js        Settings dialog (questions, topics, fair play, game, look, instructor)
├── js/gradient-text.js   Animated gradient headings
├── js/count-up.js       Rolling timer digits and score count-up
├── js/pdfimport.js       Reads MCQ PDFs and shows the review screen
├── vendor/               pdf.js (Mozilla, Apache-2.0) — reads PDFs offline
├── questions/module1.js  Built-in sample question bank (AML Module 1)
├── samples/              Sample MCQ PDF + aml-modules-1-5.json (50 questions, Modules 1–5)
├── server.py             LAN server
├── server-mode.js        Switches the pages into server mode (replaced by server.py)
├── start-server.bat      Double-click to start the server on Windows
├── HOW-TO-RUN.txt        Short run instructions
├── docs/screenshots/     Pictures used in this README
├── LICENSE               MIT licence
└── data/                 Created by the server: saved sessions, changed PIN, question bank, branding (not committed — see .gitignore)
```

---

## Requirements

- **Instructor laptop:** Windows / macOS / Linux with **Python 3.8+** (python.org — tick *"Add Python to PATH"* on Windows).
- **Student devices:** any modern browser (Chrome, Edge, Firefox, Samsung Internet on a smart TV, phone browsers).
- All devices on the **same network** (lab LAN or Wi-Fi). No internet needed.

---

## Running in the lab (server mode)

1. Connect the laptop and the lab PCs to the same network.
2. On Windows, set the network to **Private**: *Settings → Network & internet → Wi-Fi / Ethernet → Network profile type → Private*.
3. Double-click **`start-server.bat`** (or run `python server.py`).
   If Windows Firewall asks, click **Allow** for *Private networks*.
4. The server window shows the addresses:
   ```
   Students open:    http://192.168.1.5:8000
   Instructor opens: http://192.168.1.5:8000/host.html   (PIN: quiz2026)
   On this laptop:   http://localhost:8000/host.html
   ```
5. Instructor: open the instructor address, log in, show the **session code** on the projector.
6. Students: type the student address in the browser and join.
7. Press **Start quiz**. When done press **End quiz**, then **Excel** to download the marks.
8. Keep the server window open until results are exported.

> Use the address that starts with `192.168…` or `10.…` and ends with `:8000`.
> **`127.0.0.1:5500`** (VS Code Live Server) only works on the laptop itself and is **not** the server.

Options:
```
python server.py --port 8080          # different port
python server.py --module module2     # different question bank
```

---

## Quick test with one other device (TV / phone)

1. Start the server on the laptop as above.
2. On the laptop open `localhost:8000/host.html` and log in.
3. On the TV (*Internet* app) or phone browser, type the **Students open** address, e.g. `192.168.1.5:8000`.
4. Join with the session code, then press **Start quiz** on the laptop.

Notes for smart TVs: use the remote's pointer to click answers; the Back / Home buttons count as leaving the quiz window.

---

## Demo on one computer (no server)

Open `host.html` and `index.html` in **two tabs of the same browser** (double-click, or VS Code *Open with Live Server*).
Live results work between the tabs only. Use **Simulate class** to show a full class.

---

## Settings you can change

Dashboard → **Settings** (top bar) or **More settings** (in the Quiz settings box). Four tabs:

**Questions & marks** — for this session; locked once the quiz starts
| Setting | Default | Meaning |
|---|---|---|
| Quiz mode | Timer per question | Or **Exam**: one timer for the whole quiz (5 min – 3 h), free navigation, mark for review, change answers until Finish |
| Questions per student | 30 | Also in the Quiz settings box |
| Seconds per question | 15 | 5 s – 2 min. Questions with their own time keep it |
| Question papers | Different for each student | Or **the same questions for everyone** |
| Shuffle question order / option order | On / On | Turn off to keep the order of the bank / of the options |
| Sections | Off | Keep each topic together (e.g. Module 1, then Module 2 …). Students see section headings; in **exam mode** they move freely inside a section but cannot return to a finished one |
| Show a Skip button | On | Off = students must answer or let the time run out |
| Negative marking | None | −¼, −⅓, −½ or −full marks per **wrong** answer (unanswered = 0) |
| Pass mark | 0 (off) | e.g. 40 % → students see *Passed / Below the pass mark*; Excel gets a *Result* column |
| Start countdown | 5 s | None, 3, 5 or 10 s in the Quiz Room |
| Show score / answer review | On / On | Also in the Quiz settings box |

**Topics & difficulty** — for this session
| Setting | Default | Meaning |
|---|---|---|
| Topics to include | All | Tick only the topics this quiz should cover |
| Difficulty | Any (balanced by topic) | Or choose how many **easy / medium / hard** questions each student gets (the number available is shown) |

**Game** — only in *Timer per question* mode; marks and Excel are counted as usual
| Setting | Default | Meaning |
|---|---|---|
| Speed + streak points | Off | Correct answers earn 500–1000 points × marks (faster = more), +100 per answer in a streak (max +500). Leaderboard, projector and Excel show points |
| Instant feedback | Off | After each answer: right / wrong, the correct answer and the explanation (best for practice) |
| Live rank | Off | After each answer the student sees their place, e.g. *5th of 62* |

**Fair play** — for this session; locked once the quiz starts
| Setting | Default | Meaning |
|---|---|---|
| When a student leaves the window | Warn, then freeze | Or *Warn and report only*, or *Do nothing* |
| Warnings before freezing | 3 | 1 – 10 |
| Full screen | On | Off = quiz runs in a normal window |
| Name watermark | On | |
| Block copy, right-click, shortcuts, screenshots | On | |
| Allow joining after the quiz has started | On | Off = late students are refused |

**Join page & look** — saved for every screen at once (server: `data/brand.json`)
| Setting | Default | Meaning |
|---|---|---|
| Student ID name | Roll number / USN | e.g. *Register number*, *Admission no.*, *Employee ID* — used on the join page, dashboard and Excel |
| ID example | e.g. 21CS045 | Placeholder in the box |
| Accept any ID format | Off | On = letters, numbers and `. _ @ / -` up to 40 characters |
| Accent colour | Blue | 8 ready colours or any custom colour |
| Default theme for students | Follow the computer | Light or Dark. A student who switches it keeps their own choice |
| Animated dot background | On | |

**Instructor** — this computer only
- Lock the dashboard when idle: never, 5, 10 (default), 15, 30 or 60 minutes.
- Tick **Use these … as my defaults** to start every new session with the same quiz and fair-play settings.
- **Restore all original settings** puts everything back (questions, name and logo are kept).

Advanced (file `js/core.js` → `CONFIG`): default PIN `quiz2026`, PIN lock (3 tries / 30 s), strict ID format `idPattern` (e.g. VTU USN `/^[1-4][A-Z]{2}\d{2}[A-Z]{2}\d{3}$/`), look of the dot background.

**Changing the PIN:** dashboard → key button. In server mode the new PIN is stored in `data/config.json`.
**Forgot the PIN:** stop the server, delete `data/config.json`, start again (PIN returns to `quiz2026`).

---

## Branding (institution name and logo)

On the dashboard top bar click **Branding**:

- **Institution / organisation name** — shown above the quiz name on the join page, result screen, instructor login and projector leaderboard, and in the browser tab.
- **Logo** — **Upload logo image** (PNG, JPG, GIF, WebP or SVG; a square image works best, it is shrunk to 256 px), or leave it empty and type **Logo letters** (up to 4, e.g. `CIT`). With neither, the AnyQuiz mark is shown.
- **Quiz title and subject** belong to the question set — change them in **Set questions**.
- **Save branding** updates every open student screen immediately. **Reset to default** removes the name and logo.
- Server mode keeps it in `data/brand.json`; the one-computer demo keeps it in the browser.

---

## Setting questions (question editor)

On the dashboard, click **Set questions** in the question bank box. The editor opens with the current questions; **New blank** starts an empty set.

1. **+ Add question**, then type the question. You can use `<sub>2</sub>`, `<sup>2</sup>` and `<b>bold</b>` for formulas.
2. **Image (optional):** click *Add an image*, drag a picture onto it, or copy a screenshot and press **Ctrl+V**. PNG, JPG, GIF, WebP; large photos are shrunk automatically.
3. **Question type:** *Multiple choice*, *True / False*, *Select all that apply* (tick every correct option; the student must pick exactly those for the mark) or *Typed answer* (accepted answers one per line — capitals and extra spaces are ignored; for numbers set a tolerance, e.g. 3.14 ± 0.01).
   **Options:** 2 to 4. Click the **circle** next to the correct one (it turns green).
4. **Marks:** what the question is worth (1, 2, 0.5 …). Scores, percentages, the leaderboard and Excel use marks.
5. **Time:** seconds for this question, or *Default* (= *Seconds per question* in Quiz settings).
6. **Topic** groups questions (balanced papers, topic accuracy). **Difficulty** and **Explanation** are optional.
7. The **Student view** on the right shows exactly what students will see. Questions listed in red still need something.
8. **Save & use these questions** — starts a new session (export old results first).
9. **Backup** downloads the questions as a `.json` file; **Open backup** loads it again (later, or on another laptop).

Tips
- To give every student **all** questions (each in a different order), set *Questions per student* to the total number of questions.
- When questions carry different marks and students get different random subsets, each student's total can differ; ranking then uses the **percentage**.
- **How to** in the editor repeats these steps.
- In the one-computer demo, questions with many large images may not fit in the browser's storage — use the LAN server for those.

---

## Downloading results (Excel / CSV)

Click **Excel** or **CSV** on the dashboard. A window opens where you choose:
- **Columns** of the Results sheet — tick what you need (*Basic* = ID, name, score, out of, %, result; *All* = everything). For quizzes with several modules, tick **Marks per topic / module** or **% per topic / module** to get one column per module.
- **Extra sheets** (Excel only) — Question Analysis, **Topic Summary** (class accuracy and average marks per module), Responses (every answer), Session (date, code, settings).
- **Order** — by rank, by roll number / ID, or by name.

A preview shows the first rows. Your choice is remembered on that computer for the next download (*Reset to default* brings back the original set).

---

## Ready-made question set: AML Modules 1–5

`samples/aml-modules-1-5.json` has **50 questions — 10 for each of Modules 1 to 5** of Advanced Machine Learning (AI351), with explanations and easy / medium / hard levels.
To use it: **Set questions → Open backup →** choose the file **→ Save & use these questions**. Each module is a topic, so you can pick modules in *Settings → Topics & difficulty* or turn on **Sections** to run them module by module.

---

## Importing questions from a PDF

On the dashboard, the **question bank** box shows which questions are in use. Click **Import questions from PDF**, then drop a PDF (or a .txt file) on the box or choose it.

The PDF must already contain the questions, options and answers — the site does not write questions from notes. It is read on the laptop; nothing is sent to the internet.

Understood formats (they can be mixed):

```
1. Which of these is a generative classifier?      Q1)  Q.1  Question 1:  also work
A) Logistic regression                            (a)  a.  [A]  also work
B) Naive Bayes
C) SVM
D) Perceptron
Answer: B                                          Ans: (b) / Correct answer: <option text>
Explanation: It models p(x|y) and p(y).            optional, shown in the answer review
```

- Options on one line: `(a) Beta (b) Dirichlet (c) Gaussian (d) Gamma`
- Mark the correct option instead of an Answer line: `*B) Naive Bayes` or `Naive Bayes (correct)`
- Answer key at the end: a heading `Answer Key` followed by `1-B 2-C 3-A …`
- `Topic: …`, `Section: …` or `Chapter 2: …` lines group the questions that follow (used for balanced papers and topic accuracy).
- 2 to 4 options per question.

After reading, a review screen lists every question (use **Open in editor** to add images, marks or time). Questions marked **Need attention** (no answer found, empty option, more than 4 options) can be fixed there — pick the correct option, edit text, add/remove options — or are skipped. Give the quiz a title and click **Use these questions**.

- Switching the question bank starts a **new session** (export results first). Students' pages reload with the new questions.
- **Use built-in Module 1** switches back.
- In server mode the imported bank is saved in `data/active-bank.json` (kept after a restart; answers stay on the laptop). In the one-computer demo it is kept in the browser.
- Try it with `samples/module1-mcq-sample.pdf`. Scanned (image-only) or password-protected PDFs cannot be read.

---

## Adding a built-in question file (advanced)

Most teachers can skip this and use **Set questions** or **Import from PDF** instead.

1. Copy `questions/module1.js` to `questions/module2.js`.
2. Change `"id"`, `"title"` and the line `window.QUIZ_BANKS.module1` to `module2`.
3. Replace the topics and questions. Each question:
   ```json
   {"id": "M2-001", "topic": "key", "d": 1,
    "q": "Question text (HTML like <sub>, <sup> allowed)",
    "o": ["option A", "option B", "option C", "option D"],
    "a": 0, "e": "Short explanation shown in the review"}
   ```
   `d` = difficulty 1–3, `a` = index of the correct option. Keep the file valid JSON between `/*BANK-START*/` and `/*BANK-END*/`.
4. In `js/core.js` set `module: 'module2'`, update `<script src="questions/module1.js">` in `index.html` and `host.html`, and start the server with `python server.py --module module2`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Server window closes immediately | Python not installed or not in PATH. Install Python 3 and tick *Add to PATH*. |
| Student device can't open the page | Check the IP with `ipconfig` (IPv4 under *Wi-Fi*), network set to **Private**, firewall allowed, same Wi-Fi (not a guest network), router "AP / client isolation" off. Try the address on a phone first. |
| "No host found for code" | The dashboard must be open and logged in, and the code typed correctly. |
| Red "connection lost" bar on a student | Wi-Fi dropped or server stopped — it reconnects automatically; answers are kept. |
| Dashboard closed / refreshed by mistake | Open it again and log in — everything is restored from `data/`. |
| Student frozen by mistake | Dashboard → **Unfreeze** next to the student. |
| Student's browser crashed | Reopen the page with the same name, roll number and code — they continue. If shown as *offline*, use **Re-entry**. |
| PDF import finds 0 questions | The PDF is a scan (image only) or uses a different layout. Copy the text into a .txt file in the format above and import that. |
| Port 8000 already in use | `python server.py --port 8080` and use `:8080` in the addresses. |

---

## Notes

- A web page cannot fully stop a student from pressing Esc or switching windows — it detects and reports it. For a locked-down lab, start the browser in kiosk mode:
  `msedge --kiosk http://<laptop-ip>:8000 --edge-kiosk-type=fullscreen`
- In the offline demo mode the answer key is inside the page; use server mode for real tests.

---

## Credits and licence

- AnyQuiz is released under the **MIT licence** — see [LICENSE](LICENSE).
- [pdf.js](https://github.com/mozilla/pdf.js) by Mozilla (Apache-2.0) is included in `vendor/` to read PDFs offline — see `vendor/pdfjs-LICENSE.txt`.
- Theme switch adapted from Uiverse.io (witer33); dot background, gradient headings and rolling numbers ported from the DotGrid, GradientText and CountUp components of React Bits.
