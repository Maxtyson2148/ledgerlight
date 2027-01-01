# Verification log

**31 December 2026 · Seven synthetic invoices · Shaik Shoeb**

The original files and their generation inputs are included. Each example goes through the reader from actual document bytes. The expected results are used only in tests. The app never imports them.

## How the comparison was made

1. Compare the printed values in the linked documents with the known inputs in [samples.cjs](samples.cjs). Recalculate quantities, subtotal, tax and total independently.
2. Run the same reader and English model with a Node canvas adapter. Inspect the extracted values and source rows. Save the observed results in [expected.json](expected.json) and rerun the comparison. The snapshot deliberately includes the missed item. It is a regression baseline, not a correct answer key.
3. Open the hosted app. Start with Harbour, then add the other six through the file chooser in filename order. Compare queue results, source image, OCR text and edit behaviour. Each row below describes a fresh inbox without pre-existing review history.
4. Run [the Chrome checks](https://github.com/Maxtyson2148/ledgerlight/actions/workflows/demo.yml). The browser script imports all seven files, introduces and reverses a tax typo, records a synthetic review, reads the downloaded JSON, checks that payment is unauthorised, checks duplicate and hold states and creates a captioned walkthrough.

## Document results

| Original and expected result | Observed extraction and mistakes | Check and disposition |
| --- | --- | --- |
| [01 · Harbour PDF](01-harbour.pdf) · HBR-2048, 14 May–13 June 2026, USD 572.00 | All eight header and amount fields plus three rows matched. Vendor came from the heading. | 12 × 25 + 8 × 15.50 + 2 × 48 = 520. Tax 52 yields 572. Ready to review, with confirmation still required. |
| [02 · Reissued PDF](02-reissue.pdf) · same bill, different bytes | Supplier changed case and HBR2048 lost the dash. All three rows and amounts matched. | Compared normalised supplier and number to 01. Duplicate blocked with a reference to 01. With no earlier record, a first copy cannot be identified as repeated. |
| [03 · Linden Park](03-park.pdf) · LP-703, GBP 780 printed | PDF text retained 780.00. The Node OCR cross-check read only LP for the number. | 3 × 140 + 4 × 45 = 600. VAT 120 yields 720, so the printed total is 60 too high. Held for supplier clarification. |
| [04 · Beacon JPEG](04-cleaning.jpg) · BC-3017, EUR 336 | A line crosses Hall cleaning. OCR lost that item. Only Window washing at 70 remained. The Node run read tax 56.00. The deployed browser read “5on00” and left tax blank. The date 04/05/2026 is ambiguous. | The source has 3 × 70 + 2 × 35 = 280 and tax 56. Entered the missing row, tax and a note in the browser. The hold changed to Check details. The date still needed confirmation. |
| [05 · Shoreline image-only PDF](05-hardware.pdf) · SH-8871, USD 324 | No embedded text. Neural OCR recovered both rows, dates, ID and totals in the reference run. | 8 × 15 + 3 × 60 = 300, plus 24. An image-only extraction always requires a visual check. |
| [06 · Orbit PDF](06-transit.pdf) · no number, due date or currency code | All three remained empty. The dollar sign alone was insufficient to choose a currency. | 5 × 110 = 550 and tax is explicitly zero. Correct arithmetic cannot compensate for missing identity and dates. On hold. |
| [07 · Keystone PDF](07-repairs.pdf) · KW-901, INR 11,210 over two pages | Both rows were captured. CGST and SGST combined to 1,710. A secondary OCR read returned “ber” for the number in the Node run. The PDF text retained KW-901. | 5 × 1,200 + 10 × 350 + 855 + 855 = 11,210. Verify both tax rows and the number. The initial parser treated the next page’s heading as a possible item. Resetting table state at page boundaries removed that false alarm. |

**Observed initial queue** — one ready for review, one duplicate, three on hold and two needing visual checks. The skewed scan lost one of 15 printed line items across the seven documents. This small, deliberately chosen set cannot establish an accuracy rate for council invoices.

## Regression checks

- [19 rule and input tests](tests.cjs) cover decimal money, grouping, fractional quantities, date order, leap years, unknown currency, missing fields, duplicate keys and file identity, prior reviews, conflicting numbers, split tax, credit documents, bad signatures and page and byte limits.
- [Extraction runner](verify.cjs) compares actual document bytes to the offline examples and checks that installed PDF.js and OCR code match the packaged assets. It uses the packaged WASM and English weights. Font rasterisation, JPEG decoding and browser scaling can change OCR, so examine any diff before accepting a new baseline.
- The live desktop comparison showed the PDF and fields together. A phone-width check showed the preview above the editor. The automated portable test disconnects the browser after loading the self-contained HTML at a width of 390 pixels, then verifies OCR, HBR-2048, 572.00 and page width.
- The MP4 uses timed browser captures with captions. Reading delays are omitted. The MP4 includes an English AAC audio track. The automation checks that FFmpeg decodes the finished file.

## Embedded English audio · 1 January 2027

The first player relied on browser speech, which was unavailable on the test device. The [current player](https://maxtyson2148.github.io/ledgerlight/demo.html) uses a single [MP4](demo.mp4) for the picture and sound. The voice selector and all speech synthesis code have been removed.

- Compared all 2,040 H.264 frames, presentation times and durations in the edited master with the original silent capture. All matched. The video is 1440 × 1000 at 10 frames per second and runs for 3 minutes 24 seconds.
- Decoded the English AAC track at 48 kHz and checked the spoken explanation against each of the 21 scenes. Audio starts in the opening scene. The final reminder to export finishes before the video ends.
- The recorder copies the existing audio without re-encoding it. It checks scene boundaries, track length and audio activity in every scene before replacing the video.

## Published video check · 1 January 2027

- Played the deployed video, tested mute and unmute, and jumped to the duplicate at 1:25. The player showed English audio at full volume and no voice picker.
- Downloaded the file from the public player. It matched the edited master byte for byte. Its SHA-256 is `9a2dc074d02b64981bed764d586b0bf0c0f83a220f19c781f95f27b63b4a2228`.
- The [recording and offline tests](https://github.com/Maxtyson2148/ledgerlight/actions/runs/53150704202) passed. The new browser capture produced different encoded pictures in 127 frames. Its decoded audio was identical to the master. The release keeps the original pictures with the verified audio track.

## Still unverified

Real council forms, handwriting, accessibility testing with assistive technology, simultaneous reviewers, production security, real ledger integration and supplier identity checks need a separate pilot. No council data or actual payment was used.
