# Reporting an event

A person with any role except Viewer can report an incident, a near miss or an observation: **Report an event** on Home or Events. `/events?report=1` opens the form directly, so it can be linked to or put behind a QR code on site.

## What is asked

| Question | Required | Stored as |
|---|---|---|
| Incident, near miss or observation | Yes | `event_type` |
| What happened | Yes | `description` |
| When | Yes, filled in with the current time | `event_time` (UTC) |
| Category | No | `event_subtype` |
| How serious it was (incident) | No | `severity` |
| How serious it could have been (near miss, unsafe observation) | No | `potential_severity` |
| Site, and where exactly | No | `site_id`, `location` |

SIE sets the rest: status `OPEN`, source `SIE`, a reference and the reported time.

## How it works

- **API:** `POST /api/v1/events?organization_id=...` (`backend/app/api/v1/events.py`), human only, `safety_data:write`.
- **One write path:** it uses the same `safety_event_ingestion_service` as integrations, so reports count in intelligence like any other event.
- **Strict:** a wrong value is refused (422) rather than stored and flagged. That includes a future time, a time without a UTC offset, or the severity field that belongs to another type.
- **Categories:** `REPORT_CATEGORIES` in `backend/app/schemas/events.py`, mirrored by `src/features/events/eventReport.ts`. The values match what Commercial Core's indicators look for ("vehicle", "injury", "property_damage", "unsafe"). There is no "other" value: it would group unrelated events into a false recurring pattern.
- **Sending twice:** the form sends an `Idempotency-Key`, so repeating a report after a lost connection returns the first event.
- **Audit:** `SAFETY_EVENT_REPORTED`, with the reporter as `user_id`, committed together with the event. It never contains the description.

## Limits

- The reporter is in the audit log only; the event page doesn't show who reported it.
- A report can't be edited, closed or given photos yet.
- There is no offline queue. An unsent report stays in the form while the page is open.
