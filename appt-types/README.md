# Appointment types usage proof — PASS, local only

Actual doctor portal with PR36 source applied locally; actual Ops portal with PR140 source applied locally; actual loopback RealBackend with the appointment classification code, isolated PostgreSQL and synthetic identities. No mocked API responses. No main merge and no hosted deployment. No video is included.

All four types are visible/selectable: Unqualified, Weight Loss Program, Follow-up, Lab Result Consultation. `manual-count.csv` lists the six invented canonical appointments on 29 December 2026 (Dubai). A mirrored lab appointment is counted once.

Doctor: four rows (one per type) for `engineer_dev_doctor`; own-doctor selector; 30 December has one row and 31 December has none. Ops: manual total six, counts 1/2/2/1; doctor A four, doctor B two; doctor B plus Unqualified zero; 31 December zero. The expanded reference table matches the manual rows. These assertions and HTTP statuses are in `doctor-results.json` and `ops-results.json`.

Exact screenshots:

- `01-sign-in.png`, `02-signed-in.png`
- `doctor-all-four.png`
- `doctor-unqualified.png`, `doctor-weight_loss_program.png`, `doctor-follow_up.png`, `doctor-lab_result_consultation.png`
- `doctor-other-date-one.png`, `doctor-empty-date.png`
- `ops-all-six-manual-count.png`
- `ops-unqualified.png`, `ops-weight_loss_program.png`, `ops-follow_up.png`, `ops-lab_result_consultation.png`
- `ops-doctor-a-four.png`, `ops-doctor-b-two.png`, `ops-doctor-b-unqualified-zero.png`, `ops-empty-date.png`

`usage.log` summarizes the run. External font requests were aborted. The notes run later added one more synthetic follow-up; no row was reset to repeat a completion. The manual count above is the appointment capture's dataset, not a claim about a later fixture state.
