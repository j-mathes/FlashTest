# FlashTest

FlashTest is a browser-based assessment system with two GitHub Pages applications:

- **[Author and grading app](author/)**: create a multiple-choice test, manage a roster, create one assignment package per student, and regrade returned result codes against the original author-held test record.
- **[Student test-taking app](student/)**: load an instructor-issued assignment, take a randomized test, and copy a completion code to send back to the instructor.

Both applications are static files and work on GitHub Pages without a server or build step.

## Initial Workflow

1. Open the Author app and save the test details, including an optional time limit and allowed-attempt limit. Set allowed attempts to `0` for no local limit.
2. Add multiple-choice questions manually or import a FlashQuiz CSV deck. Use the Question bank to search, filter, select, organize, and preview questions without creating a student record.
3. Add roster entries individually or import a CSV roster. Existing emails are skipped, so imports safely merge into an existing roster without altering issued assignments.
4. Generate protected student packages. FlashTest creates one AES-GCM-encrypted `.ftest` file and a unique password for each roster entry, then makes an author-only tracking CSV available for download.
5. The student opens only the Student app, loads their package, enters the separately supplied password, completes the test, and sends the complete delimited result block to the instructor.
6. The instructor pastes the code into the Author app. It is accepted only when the package assignment, test, student identity, and attempt number match that browser's author record, then it is regraded from the original test answer key and added to the gradebook.

Send the package and its password through separate channels where practical. Keep the tracking CSV private: it contains each student's generated password and assignment ID.

> **Current workflow note:** generating packages again replaces the active assignment records for the current test. Download the tracking CSV and import all expected result codes before regenerating packages. Do not remove a roster entry after issuing its package: the author app needs that entry to match and grade the student's returned code.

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

References appear after submission when the feedback policy is **Correct answers and references**. Markdown image URLs in imported text can render, but FlashQuiz rich image cells and local image-library references are not supported. Importing a deck replaces the active test questions and clears existing assignment and result records, preventing results from being associated with a changed test.

FlashQuiz bundle ZIPs can also be imported when they contain one CSV, XLSX, or XLS deck. FlashTest imports that deck and ignores `manifest.txt` and bundled local-image files because it does not provide FlashQuiz's local image library.

Use **Download deck CSV** or **Download deck XLSX** to save the current question bank, including its pre-test information card, levels, references, and every wrong-answer column. In the Question bank, level and text filters control **Download shown CSV/XLSX**, while question checkboxes control **Download selected CSV/XLSX**. Filtered and selected exports retain the information card but do not alter the master test. Deck exports do not include roster, assignment, password, or result data.

For student assessments, use **Generate shown-question ZIP** after filtering the Question bank by level or text, or **Generate selected-question ZIP** after checking the intended questions. FlashTest creates one encrypted `.ftest` file per roster student with only that subset. It replaces active assignment records, and returned results are regraded against the question set issued in each assignment. Full-test package actions continue to include every master-test question.

## Question Authoring

Manual question authoring requires one correct answer and at least one wrong answer; use **Add wrong answer** for additional choices. It also supports an optional free-form level tag and optional reference text. The Student app randomizes every configured answer choice and displays the level tag while the question is open. Reference text is shown only after submission when the author selects **Correct answers and references**.

Use **Pre-test information card** in Test details for instructions, source material, or a reference card that students need before starting. It is copied into each newly generated package and supports the same inline formatting and image URLs as questions. Updating it after packages have been generated does not alter packages already sent.

The Question bank provides text search across questions, answers, references, and levels; inclusive level filters; missing-level and missing-image filters; filtered or selected deck exports; individual or shift-range selection; bulk level assignment; bulk removal; and an individual-question preview that includes its level and reference. Level tags remain independent text labels: there is no central level manager, colors, or saved filter sets.

Question, answer, and reference fields support safe inline Markdown: `**bold**`, `*italic*`, `` `code` ``, `~~strike~~`, `__underline__`, line breaks, and image syntax such as `![diagram](https://example.com/image.png)`. Images may use HTTPS URLs or Base64 `data:image/...` URLs. The missing-image filter checks referenced HTTPS images at authoring time; it does not upload files, host images, or support FlashQuiz's local image library syntax.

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

Each Result intake entry includes **Print report**. It opens a printable attempt report with the student identity, score, answers, correct answers, references, and only the questions issued in that assignment. Use the browser print dialog to print it or save it as a PDF. FlashTest does not generate a standalone PDF file.

## Package Boundary

The student receives a version 2 `FlashTest Encrypted Student Assignment` package. Its visible file contents contain only encryption metadata and ciphertext; the inner `FlashTest Student Assignment` is available only after password unlock. The Author app does not import either assignment format: it only creates assignments and accepts `FlashTest Student Result` codes. This keeps the standard application workflow separate and ensures a result code is useful only alongside the author-held test, roster, and assignment records.

Student packages use AES-256-GCM with a unique 16-character generated password, a random salt and initialization vector, and a PBKDF2-SHA-256-derived key with 310,000 iterations. Use **Generate individual packages** to download each `.ftest` file separately, or **Generate packages ZIP** to download all `.ftest` files in one archive. The ZIP contains no passwords or tracking file; download the author-only tracking CSV or XLSX separately. It contains student name, email, test title, assignment ID, password, and issue time. This prevents casual inspection of a package file; it does not protect answers from a determined student after the package has been unlocked in their browser. Reliable prevention of answer extraction, identity fraud, timer manipulation, or retake resets requires a server-side validation service. FlashQuiz bundle import, a local image library, centralized attempt enforcement, and PDF reporting are planned next.

## Author Backup

Use **Download author backup** to save the complete author workspace as a `FlashTest Author Backup` JSON file: the master test, roster, assignment records, generated passwords, imported results, and assignment question scopes. Use **Restore author backup** to replace the current browser workspace from one of these files. Backup files are sensitive because they contain passwords and student data; store and transfer them privately. This is the supported way to move author records between browsers or recover them after browser storage is cleared.

## GitHub Pages

After publishing the repository's `main` branch root with GitHub Pages, use:

- `https://j-mathes.github.io/FlashTest/` for the launcher
- `https://j-mathes.github.io/FlashTest/author/` for authoring and grading
- `https://j-mathes.github.io/FlashTest/student/` for students

Author tests, rosters, assignment records, passwords, and imported results are stored only in that browser's `localStorage`; use an author backup before clearing browser data or moving devices. Creating or unlocking protected packages uses the browser's Web Crypto API, which requires a secure context. GitHub Pages provides this through HTTPS; for local development, serve the files through `localhost` rather than relying on `file:` URLs. XLSX imports/exports use the SheetJS browser library and package ZIP generation uses JSZip, both loaded from cdnjs. CSV and JSON author backups remain available when offline, but XLSX and ZIP operations require an internet connection when the Author app loads.

## Current Scope

The first implemented slice supports hand-authored multiple-choice tests with variable answer choices, level tags, references, safe inline formatting, and HTTPS/Base64 images; pre-test information cards; a searchable/filterable Question bank with missing-content diagnostics, selection, bulk level assignment, previews, and filtered exports; FlashQuiz CSV/XLSX/XLS and bundle ZIP deck import plus CSV/XLSX deck export; configurable time and local attempt limits; manual and CSV/XLSX/XLS roster import; roster status, assignment tracking, final-grade CSV/XLSX, and private author-backup JSON exports; full-test, level-filtered, or question-selected ZIP downloads of generated per-student AES-GCM-encrypted packages; latest-attempt question performance charts; printable assignment-scoped student reports; randomized student question order; timed test sessions; delimited result codes; and author-side result matching/regrading. It deliberately does not yet support a local image library, multi-device author records, rich media beyond inline image URLs, or direct standalone PDF generation.

## License

FlashTest is licensed under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](LICENSE).