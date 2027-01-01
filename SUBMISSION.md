# SmartDocs challenge submission

**Shaik Shoeb · The Invoice That Almost Got Paid**

| Form field | Entry |
| --- | --- |
| Repo link | https://github.com/Maxtyson2148/ledgerlight |
| Interactive demo with chapters | https://maxtyson2148.github.io/ledgerlight/demo.html |
| Demo video with English audio and captions | https://maxtyson2148.github.io/ledgerlight/demo.mp4 |
| Other link | https://maxtyson2148.github.io/ledgerlight/ |
| Development transcript | [AI-TRANSCRIPT.md](AI-TRANSCRIPT.md) |
| Verification | [VERIFICATION.md](VERIFICATION.md) |

## Summary

Ledgerlight reads supplier PDFs and scans inside the browser. It puts the source next to editable fields, highlights where values came from and checks each line, the totals and possible repeats. A clerk can correct the extraction, explain changes and download a structured review record. Recording a review never releases a payment.

Choose **View all 7 → Load all seven**. The second Harbour invoice repeats the first under a slightly different number. Linden Park’s total is £60 higher than its subtotal plus tax. In the Beacon scan, a line through the first item confused OCR. The verification log shows what the reader missed and how the clerk can investigate it.

## Assumptions

I assumed one printed English invoice per file, an explicit due date, amounts with two minor digits, one currency and a separate council payment approval process. Duplicate checks cover the current inbox and local reviewed fingerprints. A shared ledger would be needed to catch repeats across the council. [Questions and assumptions](QUESTIONS-AND-ASSUMPTIONS.md)

## How I used AI tools

I provided the brief and publishing decisions. ChatGPT with Codex implemented the app, prepared the seven synthetic fixtures, tested them, published the demo and drafted the documentation. The development transcript is included in the repository. At runtime, Tesseract’s English neural model performs OCR locally. Deterministic rules calculate the discrepancies. A clerk is responsible for comparing the result against the original.
