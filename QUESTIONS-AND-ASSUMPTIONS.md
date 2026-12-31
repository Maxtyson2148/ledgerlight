# Questions & Assumptions

**The Invoice That Almost Got Paid · Shaik Shoeb**

## Questions already sent

On 31 December I asked the hiring team which system the council uses, what determines approval, which fields are compulsory and whether they could share a more detailed brief. The supplied challenge page shows no answers yet. The decisions below are provisional. None is a confirmed council rule.

## Decisions that affect a real payment

| Question for the council | Assumption in this prototype | What would change with an answer |
| --- | --- | --- |
| Which finance system receives invoices? Does it have a sandbox, API, import schema or idempotency key? | A clerk downloads JSON. There is no connection to a payment system. | Map and validate the approved schema, then test retries against a sandbox. |
| What made the last duplicate possible? Was it a rescan, email reissue, supplier alias, split delivery or a repeated posting? | A repeat file or a normalised supplier and invoice number is enough to stop the later entry locally. | Agree a stable supplier ID and a central check covering paid, pending and voided entries. Perform a final atomic check at posting. |
| Can vendors reuse numbers by financial year or branch? Which punctuation is meaningful? | Case, spaces and punctuation are ignored. Leading zeroes remain. A corrected invoice with a reused number still needs investigation. | Match the agreed series, branch and year. Define who can resolve a legitimate match and log why. |
| Who has authority to approve? Which thresholds, segregation of duties and escalation rules apply? | One clerk checks the transcription. A separate council process authorises payment. | Enforce named roles, dual review and escalation before integration. |
| What evidence is mandatory? Do we need supplier ID, purchase order, goods receipt, tax registration and bank validation? | The required fields are vendor, number, issue and due dates, currency, at least one item, subtotal, tax and total. Each item has description, quantity, unit price and amount. | Add authoritative PO and receipt matching. Route changed bank details to an independent verification process. |
| Which documents are in scope? How should credits, deposits, partial payments and statements be processed? | One positive invoice per file, up to six pages. Clearly labelled credit or paid documents are held. Other exceptions need a clerk. | Define separate workflows and supplier correction procedures. |
| What language, currency, tax and rounding conventions apply? Is a due date derived from terms acceptable? | Printed English, explicit dates, day first when ambiguous with a warning, decimal point, two minor digits, positive quantities up to three decimals and half-up line rounding. Missing tax stays blank. | Use supplier-specific locale, precision and tax-inclusive rules. Add confirmed payment terms and tolerances. |
| Can document images leave the council? What must be retained, for how long and by whom? | No external document service. Files and edits stay in the tab. Reviewed file and supplier-number fingerprints persist locally. JSON is a deliberate download. | Define retention, deletion, backups, access logs, device controls and approved hosting with the data owner. |
| What does a successful pilot look like? | A clerk can trace values and see why a record is blocked. Seven synthetic documents demonstrate behaviour only. | Have two clerks independently label a representative redacted set. Track field errors, missed duplicates, false holds, missed exceptions and time per invoice against the current workflow. |

## What a clerk should do

- **Ready to review** means the implemented checks pass. Compare every field with the document and check the council system before recording a review.
- **Check details** means uncertainty remains. Read the highlighted evidence and confirm only what can be substantiated.
- **On hold** or **Duplicate** prevents marking the record reviewed. Correct an extraction error against the original. If the source itself is wrong, request a corrected document. Never change the figures just to clear a warning.
- **Reviewed** records a transcription check only. The council still decides whether to pay.
