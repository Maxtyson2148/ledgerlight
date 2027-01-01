# The Invoice That Almost Got Paid: Shaik Shoeb

**Ledgerlight** helps an accounts clerk compare an invoice with extracted data, spot a repeated bill and document a review.

[Open the app](https://maxtyson2148.github.io/ledgerlight/) · [Download the offline app](https://github.com/Maxtyson2148/ledgerlight/releases/download/v1.0.0/Ledgerlight.html) · [Watch the narrated demo](https://maxtyson2148.github.io/ledgerlight/demo.html) · [MP4 with English audio](https://maxtyson2148.github.io/ledgerlight/demo.mp4)

**Quick test** — choose **View all 7 → Load all seven** in a fresh browser profile. Open the two Harbour invoices. The second is a different PDF with the same bill number written without a dash. Next, open Linden Park and check why the app holds a clearly printed total.

## The problem, in my words

A clerk can type every digit correctly and still pay the same invoice twice. I want the clerk to see where each value came from, what the arithmetic says and whether the bill has appeared before. A readable invoice can still be wrong. A balanced one can still be a duplicate.

## Questions I asked (and the answers), and questions I'd still ask

I asked which payment system the council uses, how approval works, which fields are mandatory and whether a more detailed brief is available. No reply appeared in the supplied challenge page. I would start the next conversation with the two copies of the invoice that was paid twice. Were they identical files, a reissue under another supplier name, or two valid-looking entries posted by different clerks?

The [Questions & Assumptions note](QUESTIONS-AND-ASSUMPTIONS.md) maps each open question to a provisional decision and what an answer would change.

## Assumptions I made

- A file contains one upright English invoice. Dates and tax must be stated. Ambiguous numeric dates are proposed day first and flagged. A lone dollar sign needs a currency choice.
- A standard item has a description, quantity, unit price and amount. Amounts use a decimal point and two minor units. An explicit zero tax is valid. An absent tax value stays blank.
- Matching file bytes or a normalised vendor and invoice number should stop a later copy for investigation. Only this inbox and the same browser’s reviewed history are available.
- A review confirms the transcription. Purchase orders, goods received, bank details and authority to pay remain separate council checks.

## What I built and how to run it

### For a clerk

1. Open [Ledgerlight](https://maxtyson2148.github.io/ledgerlight/) in a current desktop Chrome or Edge browser, or download [Ledgerlight.html](https://github.com/Maxtyson2148/ledgerlight/releases/download/v1.0.0/Ledgerlight.html) and open that single file. No sign-in, extensions, API keys, administrator access or software installation are required.
2. Browse, drop PDF/JPG/PNG files or try a built-in sample. Select up to ten at once. Each file can be up to 12 MB and six pages. The inbox holds 30 files. Larger images and long documents have additional limits.
3. Open a row. Select a field to highlight the source line when available. Switch between the page image and extracted text, zoom or change pages. Compare amounts before editing.
4. Fix transcription errors against the source and write a review note for any changes. If the document itself is wrong, leave it on hold and contact the supplier. Confirm the comparison before marking a record reviewed.
5. **Export JSON before reloading.** The export contains original and edited values, checks, the note, status, time of review if completed and a file fingerprint. Draft exports show unresolved flags. Every export sets `paymentAuthorised` to `false`.

| Status | Action |
| --- | --- |
| Ready to review | Checks passed. Compare with the original before confirming. |
| Check details | Read the warnings. Verify scan quality, dates, conflicting reads and tax components. |
| On hold | Resolve the blocking fields or seek clarification. |
| Duplicate | Check the named match or the prior local review. A repeat cannot be marked reviewed while the match remains. |
| Reviewed | The transcription is locked in this inbox. Export it for handoff. |
| Failed | Check the file type, size, corruption or password protection. |

### For a developer

This is a static application. To serve the checkout with Python 3, run the following in a terminal.

```sh
git clone https://github.com/Maxtyson2148/ledgerlight.git
cd ledgerlight
python3 -m http.server 3000 --bind 127.0.0.1
```

Open [localhost on port 3000](http://127.0.0.1:3000/). On Windows use `py -m http.server 3000 --bind 127.0.0.1`. A standalone build is also available from `node portable.cjs` with Node 22.16+ and no dependencies. It embeds the scripts, styles, SVGs, model, worker and notices in one file with content-security hashes.

### Design choices

- [reader.js](reader.js) renders pages with PDF.js. The English Tesseract LSTM neural model reads the page image in a Web Worker. PDF text with coordinates is preferred when available and compared with a visual read of the invoice number and total. Scans use OCR words grouped into source lines. The OCR score describes a page, never the probability of correct payment.
- [review.js](review.js) matches labelled values and conventional item rows. It checks calendar validity, due-date order, required values, quantity × unit price, line sums and subtotal plus tax. Money comparisons use integer minor units with half-up line rounding. This makes a discrepancy reproducible.
- [app.js](app.js) holds the queue in memory, links fields to source rows and keeps corrections separate from the original extraction. It compares SHA-256 fingerprints of files and normalised vendor-number pairs. Reviewed fingerprints persist in local storage. **Local processing → Clear duplicate history** removes those prior matches. New browser profiles, different origins and cleared storage do not share history.
- [runtime.js](runtime.js) is a generated asset bundle. [make-runtime.cjs](make-runtime.cjs) rebuilds it using the pinned packages and a path to the English tessdata_fast model, SHA-256 `7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2`. [Notices](THIRD-PARTY.txt) and [Leptonica licence](Leptonica.txt) are included. Hosting uses GitHub Pages from the root of `main`.

### Known limits

This is a prototype for synthetic evaluation. It has no shared payment ledger, identity service, role enforcement, malware scanner, immutable audit history or transaction lock. Fingerprints can still reveal matches. A browser profile on a shared computer is not a private council workspace. Concurrent reviews and supplier aliases can evade detection. Normalising punctuation can also flag different invoices.

Unusual layouts, handwritten or rotated scans, multi-line descriptions, discount rows, inclusive tax, non-English dates, currencies outside the selector and comma decimals need manual review. The parser can miss a row or guess the wrong heading. It cannot prove that all content was extracted. Only use real data after council approval and an appropriate security assessment.

## How I checked it works

Read the [verification log with seven actual inputs and observed errors](VERIFICATION.md). The live queue flagged six examples. On a skewed scan, OCR lost a row and the browser also misread tax. The subtotal check and missing-value check stopped review.

```sh
node tests.cjs
npm install
npm run verify
```

The 19 rule tests need only Node. The second command installs development dependencies for full document verification. The last command processes all seven files and compares with [the recorded baseline](expected.json). Keep original fixtures unchanged for regression testing. To generate fresh synthetic samples in a separate checkout use `npm run samples` with Liberation Sans and Liberation Mono available.

[Chrome automation](.github/workflows/demo.yml) uses the repository’s synthetic files. It checks a downloaded review, verifies the duplicate and discrepancy gates, records the demo and checks the portable HTML with networking disabled after loading at a 390-pixel viewport. [Successful run](https://github.com/Maxtyson2148/ledgerlight/actions/runs/53013357261). The recording job has read access. It reuses the English audio from the checked-in MP4 and tests all 21 scenes before publishing. Keep that file in place when re-recording. A separate job can commit only the generated video through its script. Re-run manually under **Actions → Check app and record demo**, or locally with Chrome, FFmpeg and `playwright-core@1.56.1` available to [record.cjs](record.cjs).

## How I used AI tools

I supplied the challenge, asked ChatGPT with Codex to build and verify the app, chose a separate public repository and confirmed the author credit. The agent implemented the interface and reader, created the synthetic documents, ran tests, recorded the walkthrough and drafted the documentation. The [development chat transcript](AI-TRANSCRIPT.md) records that collaboration. The runtime uses a local neural OCR model with deterministic parsing and checks. No language model decides whether an invoice can be paid.

## What I'd do next with more time

First, reproduce the actual duplicate under controlled conditions and agree on a supplier identifier. Then test with clerks on a redacted, independently labelled sample. Measure missed exceptions and false holds before adding new document formats. A production version needs shared duplicate enforcement at posting, access controls, retention policy, a correction trail and purchase-order and receipt matching.

## Demo: [Watch the 3 minute 24 second walkthrough](https://maxtyson2148.github.io/ledgerlight/demo.html)

Press **Play** to hear the walkthrough. English audio and captions are built into the video. Jump to **1:25** to see how the app catches a duplicate despite a missing dash, or **1:36** to investigate a £60 discrepancy. Use **Download MP4 with audio** to watch offline.

The [MP4 in this repository](demo.mp4) uses real browser captures of the working app. The English voice was generated offline with [Piper](https://github.com/rhasspy/piper/releases/tag/2023.11.14-2) and the Lessac medium voice. Playback does not need a speech engine, browser permission or account. The [original silent recording](https://github.com/Maxtyson2148/ledgerlight/blob/616cd4a85fd03f9b3b74ae111b41da87ea2a7a6c/demo.mp4) remains in the project history. [Submission text](SUBMISSION.md) is provided for the application form.
