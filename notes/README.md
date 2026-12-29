# Follow-up notes usage proof — PASS, local only

29 December 2026. Actual doctor portal, authenticated local RealBackend, PostgreSQL and synthetic directory. No API responses were mocked. Nonloopback browser requests were aborted; the API and Ops processes had the socket egress guard preloaded and no provider credentials. No video is included, following Aditya's final instruction.

Synthetic doctor: Dr. Engineer Test (dev), `engineer_dev_doctor`. Customer `engineer_dev_customer` has Alex (`engineer_dev_patient_a`) and Blair (`engineer_dev_patient_b`). Both have invented example.com contacts.

| Step | PNG |
|---|---|
| Sign-in screen | `01-sign-in.png` |
| Signed in as synthetic doctor | `02-signed-in.png` |
| Write follow-up note | `03-write-note.png` |
| Save note | `04-save-note.png` |
| Other profile, without Alex's note | `05-other-profile-isolated.png` |
| Reopen Alex and see the saved note | `06-reopen-retained-note.png` |
| Confirm follow-up completion | `07-complete-follow-up-confirm.png` |
| Completed follow-up | `08-follow-up-completed.png` |
| Earlier note retained after completion | `09-earlier-note-after-completion.png` |
| Timeline with source labels | `10-timeline-source-labels.png` |
| Oldest note, beyond former limits | `11-oldest-beyond-display-limit.png` |
| Reload, sign in again and reopen | `12-refresh-and-reopen.png` |

`results.json` contains HTTP statuses and assertions; `usage.log` is the final command result. PASS: follow-up completion HTTP 200 for `engineer_dev_consultation_proof_2`; 114 retained notes, descending timestamps, four sources (clinical, RX consultation, Quick Consult, Ops), Blair's two notes separate from Alex. Earlier consultation text survives completion and remains visible alongside the new summary. Four external font requests were blocked in this final run.

Two earlier recording attempts stopped on ambiguous/hidden text selectors. The selectors were scoped to visible timeline entries. No appointment was reset: a fresh synthetic follow-up was added for the final complete journey. The appointment-type capture preceded that extra follow-up, so its six-row manual count describes its capture dataset. No original note or history was deleted. This is local usage proof, not hosted release qualification.
