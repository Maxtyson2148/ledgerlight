# Development chat transcript

**The Invoice That Almost Got Paid · Shaik Shoeb**

This is the task conversation through preparation of the submission package. It includes the user request, publication decision and assistant progress messages. Tool calls, browser status markers, private account details and unrelated context are omitted. The original careers page contained application-specific information and is excluded from the public repository. The code, checks, test results and [recording workflow](https://github.com/Maxtyson2148/ledgerlight/actions/runs/53013357261) provide the implementation evidence.

**User** (attached the SmartDocs Careers challenge HTML)

> complete the required challenge by implementing an app that has all the prerequisites mentioned in one repository . Consider all possibilities and required permissions, Make no mistakes, read the challenge html carefully and implement all that is mentioned and all the needed tasks, [https://github.com/Maxtyson2148](https://github.com/Maxtyson2148) Also remember to make it so anyone can install and use it easily with high end UI/UX

**ChatGPT with Codex**

> I’ll read the challenge HTML first, turn its requirements into a checklist, and check what access is available for your GitHub account. Then I’ll build and test the app in one repository.

> The brief calls for extraction, a clear human review step, at least five test invoices, a verification log, an AI transcript, and a live demo or recording. I’ll build a browser app that can read invoices locally without an API key, and test duplicate detection, bad totals, and messy scans. The council questions in the HTML are still unanswered, so I’ll document the assumptions separately.

**ChatGPT with Codex — clarification**

> Your GitHub profile already has a public invoice-evaluator project. May I publish this complete app, synthetic tests, and the challenge’s required chat transcript in a new public Maxtyson2148/ledgerlight repository with GitHub Pages? The existing project would stay untouched.

> What name should appear in the challenge README and demo credits? I’ll use your GitHub handle until you confirm the name.

**User**

> Yes, publish the new public repository and live demo

> Shaik Shoeb

**ChatGPT with Codex**

> I’ll publish Ledgerlight under Maxtyson2148, credit Shaik Shoeb, and leave invoice-evaluator untouched. I’ve bundled the PDF reader and English OCR model so the app can run from a downloaded folder without sending invoices to an external service.

> I’ve created seven synthetic invoices, including a reissue with different punctuation, a skewed JPEG, an image-only PDF, and a two-page invoice. The first OCR run misread part of the skewed scan, which gives me a useful check that the app catches missing amounts and keeps the invoice on hold.

> The first verification run caught the reissued invoice, the £60 difference in the parks invoice, and three missing or ambiguous fields in the transit invoice. It also found two OCR disagreements on digital PDFs. I’ll show those beside the source so a clerk can see which value needs checking.

> The review screen now links fields to their source lines. A clerk can correct transcription errors, explain changes, and export both the original extraction and the corrected record. Unresolved duplicates and arithmetic errors block review, and the app has no payment action.

> [Ledgerlight is live](https://maxtyson2148.github.io/ledgerlight/). I opened the deployed app and verified that it read the first PDF correctly, including all three line items and the USD 572.00 total. All 16 automated tests passed, and the extraction results matched all seven saved test cases. I’ll check the remaining files in the live interface and make the walkthrough.

> The 3-minute 24-second captioned walkthrough is in the repository. Live testing also caught a difference from the automated run. The browser misread the skewed scan’s tax as “5on00”. The app left it blank and blocked review. After I restored the tax and missing row, the totals balanced and the date warning remained visible. I’ll include both results in the verification log.

> I’ve packaged an offline edition as one HTML file and added checks for conflicting invoice numbers, credit notes, and documents marked paid or void. The test suite now has 19 passing checks. I’ll also run the packaged app with the network disconnected at a phone-sized viewport.

> The offline build passed the phone-width test with networking disabled after load. It read the sample PDF, ran OCR, and returned HBR-2048 and 572.00. I also checked the public video played. I’m finishing the README, verification log, transcript, and submission text now.

## Walkthrough follow-up · 1 January 2027

**User**

> Can you make the demo voiced without breaking anything

**ChatGPT with Codex** (selected updates)

> I found 21 captioned scenes in the 3-minute, 24-second demo. I’m timing the English voiceover to those scenes so the numbers and examples match what’s on screen.

> I’m preparing a separate player that can read the walkthrough aloud using the viewer’s device. That keeps the original MP4 and its link intact. I’ll check how it handles pausing, jumping between chapters, and browsers without an English voice.

**User**

> the voice is not there, the narration option doesn't work, remove the narration option with built in voice in the video so users can understand the demo easily

**ChatGPT with Codex** (selected updates)

> I’ll embed an English voice directly in the MP4, remove the device-voice selector, and verify the published audio. I’ll keep the captions, chapters, and original silent recording available.

> The MP4 now contains an English audio track. I listened to every scene and compared all 2,040 video frames with the original. The picture, captions, and timing are unchanged. I’m removing the browser speech controls and making sure future recordings preserve the audio.
