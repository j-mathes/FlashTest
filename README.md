# FlashTest

FlashTest is a browser-based assessment system with two GitHub Pages applications:

- **[Author and grading app](author/)**: create a multiple-choice test, manage a roster, create one assignment package per student, and regrade returned result codes against the original author-held test record.
- **[Student test-taking app](student/)**: load an instructor-issued assignment, take a randomized test, and copy a completion code to send back to the instructor.

Both applications are static files and work on GitHub Pages without a server or build step.

## Initial Workflow

1. Open the Author app and save the test details.
2. Add multiple-choice questions manually or import a FlashQuiz CSV deck, then preview the full test or an individual question without creating a student record.
3. Add roster entries.
4. Generate protected student packages. FlashTest creates one AES-GCM-encrypted `.ftest` file and a unique password for each roster entry, then makes an author-only tracking CSV available for download.
5. The student opens only the Student app, loads their package, enters the separately supplied password, completes the test, and sends the `FT1:` completion code to the instructor.
6. The instructor pastes the code into the Author app. It is accepted only when the package assignment, test, and student identity match that browser's author record, then it is regraded from the original test answer key.

Send the package and its password through separate channels where practical. Keep the tracking CSV private: it contains each student's generated password and assignment ID.

## Importing FlashQuiz CSV Decks

The Author app imports FlashQuiz CSV decks with either supported column layout:

| Format | Required columns |
|---|---|
| FlashQuiz recommended format | `Level`, optional `Reference`, `Question`, `Correct Answer`, and one or more wrong-answer columns |
| Simple format | `Question`, `Correct Answer`, and one or more wrong-answer columns |

Level names are retained for author reference. References and rich image cells are not yet rendered in FlashTest. Importing a deck replaces the active test questions and clears existing assignment and result records, preventing results from being associated with a changed test.

## Author Preview

Use **Preview full test** to move through the complete assessment with randomized answer order, or use the preview control beside a question to open that question alone. Preview never creates a student package, result, attempt, or grade record.

## Package Boundary

The student receives a version 2 `FlashTest Encrypted Student Assignment` package. Its visible file contents contain only encryption metadata and ciphertext; the inner `FlashTest Student Assignment` is available only after password unlock. The Author app does not import either assignment format: it only creates assignments and accepts `FlashTest Student Result` codes. This keeps the standard application workflow separate and ensures a result code is useful only alongside the author-held test, roster, and assignment records.

Student packages use AES-256-GCM with a unique 16-character generated password, a random salt and initialization vector, and a PBKDF2-SHA-256-derived key with 310,000 iterations. The author-only tracking CSV contains student name, email, test title, assignment ID, password, and issue time. This prevents casual inspection of a package file; it does not protect answers from a determined student after the package has been unlocked in their browser. Reliable prevention of answer extraction, identity fraud, timer manipulation, or retake resets requires a server-side validation service. ZIP packages, FlashQuiz bundle/Excel import, image support, attempt tracking, analytics, and PDF reporting are planned next.

## GitHub Pages

After publishing the repository's `main` branch root with GitHub Pages, use:

- `https://j-mathes.github.io/FlashTest/` for the launcher
- `https://j-mathes.github.io/FlashTest/author/` for authoring and grading
- `https://j-mathes.github.io/FlashTest/student/` for students

Browser storage keeps initial author data on that browser only. Creating or unlocking protected packages uses the browser's Web Crypto API, which requires a secure context. GitHub Pages provides this through HTTPS; for local development, serve the files through `localhost` rather than relying on `file:` URLs.

## Current Scope

The first implemented slice supports hand-authored multiple-choice tests, FlashQuiz CSV deck import, no-record author previews of a complete test or a single question, roster entries, generated per-student AES-GCM-encrypted packages and passwords, author-only password-tracking CSV export, randomized student question order, timed test sessions, opaque result codes, and author-side result matching/regrading. It deliberately does not yet support FlashQuiz bundle/Excel imports, ZIP packaging, CSV/XLSX roster import/export, multi-device author records, rich media, reports, or charts.

## License

FlashTest is licensed under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](LICENSE).