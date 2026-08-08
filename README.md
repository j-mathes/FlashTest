# FlashTest

FlashTest is a browser-based assessment system with two GitHub Pages applications:

- **[Author and grading app](author/)**: create a multiple-choice test, manage a roster, create one assignment package per student, and regrade returned result codes against the original author-held test record.
- **[Student test-taking app](student/)**: load an instructor-issued assignment, take a randomized test, and copy a completion code to send back to the instructor.

Both applications are static files and work on GitHub Pages without a server or build step.

The Author app groups work into four tabs: **Authoring** for test details, image assets, imports/exports, the question deck, and preview; **Test management** for the local library of authored tests; **Classes & roster** for students, assignments, and tracking exports; and **Reporting & grading** for returned result codes, grades, reports, and question analytics. Each saved test retains its own questions, image library, roster, assignments, results, and reports. Use Test management to create, open, duplicate, or delete local test workspaces.

Test management also imports and exports a single **FlashTest Authored Test** JSON file. It transfers the test settings, questions, levels, saved filters, information card, and local image library, but intentionally excludes roster entries, student packages, passwords, submitted results, and grades. Importing an authored-test file creates a new local test workspace.

## Initial Workflow

1. Open the Author app and save the test details, including an optional time limit and allowed-attempt limit. Set allowed attempts to `0` for no local limit.
2. Add multiple-choice questions manually or import a FlashQuiz CSV deck. Use the Question bank to search, filter, select, organize, and preview questions without creating a student record.
3. Add roster entries individually or import a CSV roster. Existing emails are skipped, so imports safely merge into an existing roster without altering issued assignments.
4. Generate protected student packages. FlashTest creates one AES-GCM-encrypted `.ftest` file and a unique password for each roster entry, then makes an author-only tracking CSV available for download.
5. The student opens only the Student app, loads their package, enters the separately supplied password, completes the test, and sends the complete delimited result block to the instructor.
6. The instructor pastes the code into the Author app. It is accepted only when the package assignment, test, student identity, and attempt number match that browser's author record, then it is regraded from the original test answer key and added to the gradebook.

Send the package and its password through separate channels where practical. Keep the tracking CSV private: it contains each student's generated password and assignment ID.

> **Assignment safeguard:** regenerating packages requires confirmation and automatically downloads a private author backup before replacing active assignment records. Removing a roster entry with an issued package or result also requires confirmation and creates a backup. Keep those backups private: they contain student data and generated passwords. An old result code can be graded only after restoring the backup that contains its original assignment and roster record.

Test title, time limit, allowed attempts, pre-test information card, questions, and feedback policy are copied into a package when it is generated. Changing those settings later does not modify packages already sent to students.

## Importing FlashQuiz CSV Decks

The Author app imports and exports FlashQuiz-compatible CSV/XLSX decks. Imports read the first worksheet and accept either supported column layout:

| Format | Required columns |
|---|---|
| FlashQuiz recommended format | `Level`, optional `Reference`, `Question`, `Correct Answer`, and one or more wrong-answer columns |
| Simple format | `Question`, `Correct Answer`, and one or more wrong-answer columns |

Level names and reference text are retained. When a CSV begins with `[INFO_CARD]`, the remaining cells in that row become a pre-test information card shown after package unlock and before the student begins. For example:

```csv
[INFO_CARD],"**Read this first**
Use the formula sheet before beginning."
Level,Reference,Question,Correct Answer,Wrong 1
Unit 1,,What is 2 + 2?,4,5
```

References appear after submission when the feedback policy is **Correct answers and references**. Markdown image URLs in imported text can render. FlashQuiz local-image references such as `[LOCAL:diagram.png]` render when `diagram.png` is present in the Author app's local image library. Importing a deck replaces the active test questions and clears existing assignment and result records, preventing results from being associated with a changed test.

FlashQuiz bundle ZIPs can also be imported when they contain one CSV, XLSX, or XLS deck. FlashTest imports the deck and its PNG, JPEG, GIF, WebP, or SVG image files into the local image library. Use **Download bundle ZIP** to create a FlashQuiz-compatible CSV plus `images/` bundle from the current test and library.

The Authoring tab provides sample deck downloads in every supported deck import format: CSV, XLSX, XLS, and ZIP. Classes & roster similarly provides sample roster downloads in CSV, XLSX, and XLS. These files use the same headers and layout FlashTest expects during import.

Use **Download deck CSV** or **Download deck XLSX** to save the current question bank, including its pre-test information card, levels, references, and every wrong-answer column. In the Question bank, level and text filters control **Download shown CSV/XLSX**, while question checkboxes control **Download selected CSV/XLSX**. Filtered and selected exports retain the information card but do not alter the master test. Deck exports do not include roster, assignment, password, or result data.

For student assessments, use **Generate shown-question ZIP** after filtering the Question bank by level or text, or **Generate selected-question ZIP** after checking the intended questions. FlashTest creates one encrypted `.ftest` file per roster student with only that subset. It replaces active assignment records, and returned results are regraded against the question set issued in each assignment. Full-test package actions continue to include every master-test question.

## Question Authoring

Manual question authoring requires one correct answer and at least one wrong answer; use **Add wrong answer** for additional choices. It also supports an optional free-form level tag and optional reference text. The Student app randomizes every configured answer choice and displays the level tag while the question is open. Reference text is shown only after submission when the author selects **Correct answers and references**.

Use **Pre-test information card** in Test details for instructions, source material, or a reference card that students need before starting. It is copied into each newly generated package and supports the same inline formatting and image URLs as questions. Updating it after packages have been generated does not alter packages already sent.

The Question bank provides text search across questions, answers, references, and levels; inclusive level filters; missing-level and missing-image filters; filtered or selected deck exports; individual or shift-range selection; bulk level assignment; bulk removal; and an individual-question preview that includes its level and reference. Use the level manager to assign a persistent color to each level. Save the current search, level, and missing-content filters under a name for reuse, and use **Select shown** to organize the current filtered set in bulk.

Question, answer, reference, and information-card fields support safe inline Markdown: `**bold**`, `*italic*`, `` `code` ``, `~~strike~~`, `__underline__`, line breaks, and image syntax such as `![diagram](https://example.com/image.png)`. In **Add question**, click the field that should contain the image, choose an image in **Add image to the focused field**, and select **Insert image**. FlashTest saves it to the local image library and inserts `[LOCAL:diagram.png]` at the cursor. Images may also use HTTPS URLs or Base64 `data:image/...` URLs. Local images are stored in this browser, included in author backups and encrypted student packages, and can be bundled for FlashQuiz. The missing-image filter checks resolved HTTPS and local-library images at authoring time.

## Author Preview

Use **Preview full test** to move through the complete assessment with randomized answer order, or use the preview control beside a question to open that question alone. Preview never creates a student package, result, attempt, or grade record.

## Student Feedback

The author selects one feedback policy for each test. Feedback appears only after the student submits every answer:

| Setting | Student sees after submission |
|---|---|
| Overall score only | Correct-answer count and percentage |
| Question correctness | Score plus a correct/incorrect result for every question |
| Correct answers and references | Question correctness, the student's answer, correct answer, and any imported reference text |
| No feedback | No score or question feedback |

## Attempt Limits

The Author app packages the selected allowed-attempt limit with each student assignment. `1` is the initial default; use `0` for no local limit. Before starting, the Student app reports the next attempt number and disables the test after all allowed attempts have been completed in that browser. Every result code includes its attempt number. The Author app accepts one result per attempt, keeps every accepted attempt in Result intake, and uses the latest accepted attempt in roster status and final-grade exports.

“Latest” means the highest attempt number, not the highest score. If two accepted results have the same attempt number, the later submission timestamp is used for roster and gradebook display.

This is a local browser control only. Clearing browser storage or using another browser/device can bypass it; use a server-side validation service when reliable cross-device attempt enforcement is required.

## Sending Results

The Student app generates a PEM-style result block for copy/paste into an email:

```text
-----BEGIN FLASHTEST RESULT-----
FT1:...
-----END FLASHTEST RESULT-----
```

Students should include both delimiter lines. The Author app accepts the complete block and also continues to accept the older unwrapped `FT1:` format. The delimiters are copy/paste markers modeled after PEM formatting; they are not a digital signature or certificate.

The `FT1:` payload is Base64-encoded for transport, not encrypted. It includes the student identity, test/assignment IDs, answer selections, and timing information. Send it only to the instructor through an appropriate channel. The Author app recomputes the score from its retained answer key, but an offline-only result block cannot prove that a determined user did not modify it.

## Managing a Roster

The Author app imports a CSV, XLSX, or XLS roster from its first worksheet with a header row containing `Name` and `Email` (also accepts `Student Name`, `Full Name`, `Email Address`, and `Student Email`) or a two-column name/email file without headers. Imported rows merge with the current roster by email address; duplicate emails are skipped and existing assignments remain intact.

Use **Download roster CSV** or **Download roster XLSX** to export student name, email, assignment status (`Not issued`, `Issued`, or `Submitted`), and any submitted score. This is separate from the assignment tracking export, which is available as CSV or XLSX and contains generated student passwords. Keep either tracking format private.

After at least one result is imported, use **Download final grades CSV** or **Download final grades XLSX** for the full roster. It includes assignment IDs, the latest accepted attempt, score, correct/total counts, submission time, and status. It does not include generated passwords. This export is a gradebook snapshot, while Result intake retains the attempt-level audit list.

## Question Performance

The Author app shows a correct/incorrect bar for every question after results are imported. It uses only each student's latest accepted attempt and sorts questions by incorrect answers, putting the most commonly missed material first. The percentage uses answered responses as its denominator. Unanswered questions are reported separately and do not count as correct or incorrect.

## Student Reports

Each Result intake entry includes **Print report** and **Download PDF**. Both use only the questions issued in that assignment and include the student identity, score, answers, correct answers, and references. Print report preserves inline image rendering through the browser print dialog. Download PDF creates a standalone, text-first PDF directly in the browser.

## Package Boundary

The student receives a version 2 `FlashTest Encrypted Student Assignment` package. Its visible file contents contain only encryption metadata and ciphertext; the inner `FlashTest Student Assignment` is available only after password unlock. The Author app does not import either assignment format: it only creates assignments and accepts `FlashTest Student Result` codes. This keeps the standard application workflow separate and ensures a result code is useful only alongside the author-held test, roster, and assignment records.

Student packages use AES-256-GCM with a unique 16-character generated password, a random salt and initialization vector, and a PBKDF2-SHA-256-derived key with 310,000 iterations. Use **Generate individual packages** to download each `.ftest` file separately, or **Generate packages ZIP** to download all `.ftest` files in one archive. The ZIP contains no passwords or tracking file; download the author-only tracking CSV or XLSX separately. It contains student name, email, test title, assignment ID, password, and issue time. This prevents casual inspection of a package file; it does not protect answers from a determined student after the package has been unlocked in their browser. Reliable prevention of answer extraction, identity fraud, timer manipulation, or retake resets requires a server-side validation service. FlashQuiz bundle import, a local image library, centralized attempt enforcement, and PDF reporting are planned next.

## Author Backup

Use **Download author backup** to save the complete author workspace as a `FlashTest Author Backup` JSON file: the master test, local image library, level settings, saved filters, roster, assignment records, generated passwords, imported results, and assignment question scopes. Use **Restore author backup** to replace the current browser workspace from one of these files. Backup files are sensitive because they contain passwords and student data; store and transfer them privately. This is the supported way to move author records between browsers or recover them after browser storage is cleared.

## GitHub Pages

After publishing the repository's `main` branch root with GitHub Pages, use:

- `https://j-mathes.github.io/FlashTest/` for the launcher
- `https://j-mathes.github.io/FlashTest/author/` for authoring and grading
- `https://j-mathes.github.io/FlashTest/student/` for students

Author tests, rosters, assignment records, passwords, and imported results are stored only in that browser's `localStorage`; use an author backup before clearing browser data or moving devices. Creating or unlocking protected packages uses the browser's Web Crypto API, which requires a secure context. GitHub Pages provides this through HTTPS; for local development, serve the files through `localhost` rather than relying on `file:` URLs. XLSX imports/exports use the SheetJS browser library, package ZIP generation uses JSZip, and direct reports use jsPDF; all are loaded from cdnjs. CSV and JSON author backups remain available when offline, but XLSX, ZIP, and direct PDF operations require an internet connection when the Author app loads.

## Current Scope

The first implemented slice supports hand-authored multiple-choice tests with variable answer choices, colored managed levels, saved filters, references, safe inline formatting, and HTTPS/Base64/local-library images; pre-test information cards; a searchable/filterable Question bank with missing-content diagnostics, selection, bulk level assignment, previews, and filtered exports; FlashQuiz CSV/XLSX/XLS and local-image bundle ZIP import plus CSV/XLSX/bundle ZIP deck export; configurable time and local attempt limits; manual and CSV/XLSX/XLS roster import; roster status, assignment tracking, final-grade CSV/XLSX, and private author-backup JSON exports; full-test, level-filtered, or question-selected ZIP downloads of generated per-student AES-GCM-encrypted packages; latest-attempt question performance charts; assignment-scoped printable and direct-PDF student reports; randomized student question order; timed test sessions; delimited result codes; and author-side result matching/regrading. It deliberately does not yet support multi-device author records or rich media beyond inline images.

## License

FlashTest is licensed under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](LICENSE).