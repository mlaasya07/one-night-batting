# How to contribute

Thanks for helping out! This repo is a study archive: notes, question banks, keys, lab codes and papers, shown on the website through a catalogue (`data.js`). Follow the steps below so your files show up correctly.

## The short version

1. Make a branch (never push straight to `main`).
2. Put your file in the right folder.
3. Run `node tools/build-data.mjs` to update the catalogue.
4. Run `node checkpoint.js` and make sure it says "data.js is up to date".
5. Commit, push your branch, open a pull request.

## Before you start

- Install [Node.js](https://nodejs.org) (version 20 or newer) and Git.
- Fork the repo or ask for access, then clone it.
- Create a branch for your change:
  ```
  git checkout -b add-cc-unit3-notes
  ```

## Where files go

Folder pattern: `Category/Year-Semester/Subject/file`

| Category | What goes in it |
|---|---|
| `CSE` | CSE branch material |
| `DS` | Data Science branch material |
| `Lab_Codes` | lab programs and records |
| `PYQs` | previous year question papers |
| `Keys` | exam key pages (`.html`) |
| `ZtoA files` | calendars, syllabus, templates, project docs |
| `Placement_Cell` | placement prep material |

Example: `DS/4thyrSem1/Cloud_Computing/CC_Unit3.pdf`

If your subject folder is new, add a line for it under `"subjects"` in `catalogue.json`, for example:
```
"DS/4thyrSem1/Cloud_Computing": "Cloud Computing"
```
Without this, the subject label is guessed from the folder name.

## File rules

- **Allowed:** PDF, DOCX, PPTX, TXT, HTML (keys only), JPG/PNG (papers and templates).
- **Names:** clear and short, no personal info. Prefer `Unit3_Notes.pdf` over `final final (2).pdf`.
- **Size:** files over **10 MB** become download-only (no preview on the site). Compress big PDFs if you can.
- **Textbooks:** full commercial textbooks are download-only. Only upload material you have the right to share. No pirated or paid-course content.
- **No duplicates:** check the folder first.
- **Do not edit `data.js` by hand.** It is generated. Change card titles or labels in `catalogue.json`, then rebuild.

## Updating the catalogue

After adding, renaming or deleting files:

```
node tools/build-data.mjs
node checkpoint.js
```

`checkpoint.js` must print `data.js is up to date`. Commit both your file and the regenerated `data.js`.

To give a file a custom card title, add an entry in `catalogue.json` under `"entries"`:
```
"DS/4thyrSem1/Cloud_Computing/CC_Unit3.pdf": { "name": "Cloud Computing-Unit 3" }
```

## Windows users: PDFs and line endings

This repo marks PDFs as binary in `.gitattributes`, so Git will not change them. If CI complains about a size mismatch for a file, delete it, run `git checkout -- <file>`, then rebuild the catalogue.

## Commits and pull requests

- Commit messages should say what changed: `Add CC unit 3 notes`, not `update`.
- One topic per pull request.
- Open your PR against `main`. The `Catalogue check` runs automatically.
- A PR can only be merged when the check is green (🟢). If it is red (🔴), open the log, read the "First mismatch" line, rebuild `data.js` and push again.
- PRs are merged with **Squash and merge**.

## What happens after merge

A bot adds a row to [contributions-log.md](https://github.com/mlaasya07/one-night-batting/blob/contributions-log/contributions-log.md) with the date, author, files changed and whether the check passed. Newest contributions are at the top. Please do not edit that file or that branch.

## Rules of conduct

- Be respectful in PR comments.
- Do not upload exam leaks, private data or anyone's personal documents.
- The maintainer may reject or remove files that break these rules.

## Stuck?
Open an issue with the error message and the command you ran.