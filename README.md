# FlashTest

FlashTest is a static, browser-based system for creating multiple-choice tests, issuing protected packages to named students, and grading returned result codes. It has no server or build step.

**Live demo:** [j-mathes.github.io/FlashTest](https://j-mathes.github.io/FlashTest)

- [Author workspace](author/): author tests, manage classes, issue packages, and grade results.
- [Student app](student/): unlock an instructor-issued package, take the test, and return a completion code.

## Start Here

1. In the Author workspace, create or import a test and save its details.
2. Add students manually or import a roster.
3. Generate one encrypted `.ftest` package and password for each student.
4. Send each student their package and password separately.
5. Students unlock their package in the Student app, complete the test, and return the complete result block.
6. Paste each result block into **Reporting & grading**. FlashTest validates it against the author-held test, assignment, and roster record, then regrades it from the original answer key.

Keep the assignment tracking export and author backups private: both contain generated passwords and student data.

## Author Workspace

The Author workspace has four tabs. Every saved local test has its own questions, images, roster, assignments, results, and reports.

| Tab | Use it for |
|---|---|
| **Authoring** | Test settings, images, deck import/export, question bank, and preview |
| **Test management** | Create, open, duplicate, delete, import, and export authored tests |
| **Classes & roster** | Students, protected packages, and package tracking |
| **Reporting & grading** | Result intake, final grades, reports, and question performance |

### Test Management and Portability

Use **Test management** to keep multiple authored tests in this browser. Duplicate a test to make an editable copy without assignments or results. Select two or more tests and use **Combine selected tests** to create a new authored workspace. The review lets you choose duplicate-question, same-name-image, and level-color conflict handling. Class, assignment, and grade data are never combined.

- **FlashTest Authored Test** export is one self-contained JSON file. It includes test settings, questions, the information card, level settings, saved filters, and the complete local image library. Images are stored as embedded data URLs, so they do not need to accompany the JSON as separate files.
- It intentionally excludes roster entries, student packages, passwords, results, grades, and reports. Importing it creates a new local test workspace.
- **Download author backup** is the complete private workspace backup. It also includes roster, assignments, generated passwords, results, and issued-question scopes. Restoring a backup replaces the current workspace.

The authored-test JSON is separate from both FlashQuiz deck bundles and student packages. Use it to transfer reusable assessment content; use an author backup to move or recover private class records.

### Tests and Questions

Set an optional time limit and allowed-attempt limit. Use `0` allowed attempts for no local limit. Enable **Allow students to save and resume on this browser** when an assignment may be paused; this option is copied into newly generated packages. Choose what students see after submission:

| Feedback policy | Student sees after submission |
|---|---|
| Overall score only | Correct-answer count and percentage |
| Question correctness | Score and correct/incorrect status per question |
| Correct answers and references | Question correctness, submitted and correct answers, and references |
| No feedback | No score or answer feedback |

Each question needs one correct answer and at least one wrong answer. Questions can also have a level and reference. Answer order is randomized for each student, and level labels are shown while testing.

The optional **Pre-test information card** appears after package unlock and before the test starts. Test settings and questions are copied into packages at generation time, so later edits do not change packages already sent.

### Question Bank

Search questions, answers, references, and levels; filter by one or more levels, missing levels, or missing images. Level filters work independently: **All levels** selects every level, and question numbers keep their original test position while results are filtered. Save a filter for reuse. Check individual questions, or Shift+click a checkbox to select a range; **Select shown** selects every question matching the active filters.

Selected questions can be assigned a level or removed in bulk, exported, packaged, or turned into a new authored test with **Create test from selected**. **Manage levels** opens a FlashQuiz-style dialog for adding, removing, renaming, and recoloring level definitions, plus assigning each level to **All Qs** or **Untagged** questions. Renaming a definition does not retag existing questions; use the assignment controls when needed. Preview the whole test or an individual question without creating an attempt, package, result, or grade.

### Text and Images

Question, answer, reference, and information-card fields support `**bold**`, `*italic*`, `` `code` ``, `~~strike~~`, `__underline__`, line breaks, HTTPS image URLs, Base64 `data:image/...` URLs, Markdown images, and local-image references such as `[LOCAL:diagram.png]`.

Add local images to the image library, then insert their reference into the focused authoring field. Assign uploads to a named group and download a chosen group or the complete library as a ZIP. ZIP imports use the manifest group name, or the ZIP filename when no group is declared. Imports report manifest files that are missing or unlisted. Local images are included in authored-test exports, author backups, FlashQuiz bundle exports, and encrypted student packages. Click rendered images to open a lightbox with zoom controls, mouse-wheel/pinch zoom, and drag-to-pan.

## Importing and Exporting

### Question Decks

Import FlashQuiz-compatible `CSV`, `XLSX`, `XLS`, or bundle `ZIP` decks. The first worksheet is used for spreadsheets. Download example deck files in each accepted format from the Authoring tab.

| Layout | Required columns |
|---|---|
| Recommended | `Level`, optional `Reference`, `Question`, `Correct Answer`, and one or more wrong-answer columns |
| Simple | `Question`, `Correct Answer`, and one or more wrong-answer columns |

An optional first row beginning with `[INFO_CARD]` supplies the pre-test information card:

```csv
[INFO_CARD],"**Read this first**
Use the formula sheet before beginning."
Level,Reference,Question,Correct Answer,Wrong 1
Unit 1,,What is 2 + 2?,4,5
```

FlashQuiz bundle ZIPs may contain one deck plus PNG, JPEG, GIF, WebP, or SVG images. FlashTest imports those images into the local library. **Download bundle ZIP** creates a FlashQuiz-compatible CSV deck plus an `images/` folder containing the current local image library.

Export the complete deck as `CSV`, `XLSX`, `XLS`, or a bundle ZIP. Export the currently shown or selected questions as CSV/XLSX. All deck exports retain the information card, but never include student, assignment, password, or grade data.

Importing a deck replaces the active questions and clears its assignment and result records so old results cannot be attached to changed questions.

### Rosters and Grades

Import a `CSV`, `XLSX`, or `XLS` roster from the first worksheet. A header row may use `Name` and `Email`, `Student Name`, `Full Name`, `Email Address`, or `Student Email`; a headerless two-column name/email file also works. Imports merge by email, skip duplicates, and preserve existing assignments.

Download roster examples in every accepted format. Roster exports are available as CSV, XLSX, and XLS. Assignment tracking and final-grade exports are CSV/XLSX; tracking files contain passwords and must remain private. Final grades include each roster entry's latest accepted attempt, score, counts, submission time, assignment ID, and status, but not passwords.

### Scoped Packages

Create packages for the full test, the questions currently shown by the Question bank filters, or selected questions. Each package contains only its issued questions; returned results are regraded against that assignment-specific scope. Package generation replaces active assignment records, so FlashTest asks for confirmation and downloads a private backup first.

## Students, Results, and Reports

Each student receives a version 2 `FlashTest Encrypted Student Assignment` `.ftest` package and a unique 16-character password. Packages use AES-256-GCM with a random salt and initialization vector and a PBKDF2-SHA-256-derived key with 310,000 iterations. Generate individual files or a ZIP of all packages. Package ZIPs contain no passwords; download the author-only tracking file separately.

The Student app unlocks a package, shows its information card, randomizes question and answer order, and counts down any time limit. When time expires, FlashTest automatically submits the answers completed so far. If the instructor enabled resume before generating the package, students can **Save and exit** and later resume that assignment from the next unanswered question in the same browser and student profile. The saved snapshot retains the original timer start time, so elapsed time continues to count. Resume is unavailable when the instructor did not enable it, browser storage is cleared, the profile changes, or the student uses another device.

The app records attempts in that browser only. It disables a package after its configured limit, but clearing browser storage or changing browser/device can bypass this control. The author workspace keeps every accepted attempt and uses the highest attempt number for roster status and final grades; a later submission time breaks ties.

Students send this complete block to the instructor:

```text
-----BEGIN FLASHTEST RESULT-----
FT1:...
-----END FLASHTEST RESULT-----
```

The Author app also accepts the older unwrapped `FT1:` form. The delimiters are copy/paste markers, not a signature. The payload is Base64-encoded, not encrypted, and includes student identity, assignment IDs, answers, and timing. The author app recalculates the score, but an offline result cannot prove that a determined student did not alter it.

Result intake provides assignment-scoped **Print report** and text-first **Download PDF** reports with student identity, score, answers, correct answers, and references. Question performance uses each student's latest accepted attempt, sorts questions by incorrect-answer count, and reports unanswered responses separately.

Removing a roster entry with an issued package or result requires confirmation and creates a private backup. An old result can be graded only after restoring the backup with its original assignment and roster record.

## Storage and Limits

Author data is stored only in this browser's `localStorage`; back up before clearing browser data or moving to another device. Student attempt records and optional resume snapshots are also browser-local.

Both apps provide local named profiles plus role-level appearance preferences for light/dark theme and question, answer, feedback, and reference font family/size; the Author app also has report-row colors. Author profiles keep separate local test workspaces; student profiles keep separate resume snapshots. Profiles are local organization, not authentication, and do not transfer between devices.

Author and Student are separately installable Progressive Web Apps. Install the Author app from `/author/` and the Student app from `/student/`; each has its own manifest and service-worker scope. Installed apps show an **Update available** refresh control when a newer version is ready.

FlashTest remains assessment-focused rather than a full FlashQuiz clone: it does not provide FlashQuiz flashcard mode or learner-oriented retry-incorrect rounds. Its assessment features include separate author/student apps, named rosters, encrypted student packages, result matching and regrading, grade exports, and assignment-scoped reports.

Browser-only encryption and local controls prevent casual package inspection, but cannot reliably prevent answer extraction after unlock, identity fraud, timer manipulation, modified result codes, or cross-device retakes. Use a server-side assessment system when those controls are required.

## Hosting

Publish the repository's `main` branch root with GitHub Pages:

- `https://j-mathes.github.io/FlashTest/` - launcher
- `https://j-mathes.github.io/FlashTest/author/` - Author workspace
- `https://j-mathes.github.io/FlashTest/student/` - Student app

Web Crypto requires a secure context. GitHub Pages provides HTTPS; for local development, serve the files through `localhost` instead of opening them with `file:` URLs. SheetJS (spreadsheets), JSZip (ZIP files), and jsPDF (direct reports) load from cdnjs, so CSV and JSON work offline after load but spreadsheet, ZIP, and direct-PDF operations require internet access when the Author app starts.

## License

FlashTest is licensed under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](LICENSE).