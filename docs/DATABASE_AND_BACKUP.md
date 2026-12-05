# HSC Study OS — Database Schema & Backup Format

## IndexedDB Architecture (`hsc-study-os-db`, Version 1)

| Object Store | Key Path | Indexes | Purpose |
| :--- | :--- | :--- | :--- |
| `profile` | `id` | — | Student academic year, board, group, daily goal, theme, notification & timer preferences |
| `subjects` | `id` | — | Compulsory, group, optional, and custom subjects with syllabus version flag |
| `chapters` | `id` | `by-subject` | Chapters, 8-task checklists, topics/subtopics, stage statuses, notes, formulas, definitions, resources, test history |
| `tasks` | `id` | `by-date` | Study planner tasks with estimated/actual duration, priority, and status |
| `sessions` | `id` | `by-date` | Saved focus timer and manual study sessions |
| `revisions` | `id` | `by-date` | Scheduled 1/3/7/15/30-day and custom spaced revision items |
| `exams` | `id` | `by-date` | Upcoming and completed MCQ, CQ, Chapter, Model, and Mock exams |
| `events` | `id` | `by-date` | Custom calendar deadlines and personal events |
| `achievements` | `id` | — | Unlocked milestone IDs and unlock timestamps |
| `meta` | out-of-line key | — | `activeTimer` timestamp snapshot and optional `cloudConfig` |

---

## JSON Backup Format (`hsc-study-os-backup-YYYY-MM-DD.json`)

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-01T00:00:00.000Z",
  "app": "HSC Study OS",
  "profile": { "...": "UserProfile object" },
  "subjects": [],
  "chapters": [],
  "tasks": [],
  "sessions": [],
  "revisions": [],
  "exams": [],
  "events": [],
  "achievements": []
}
```

### Safety & Validation Rules on Import
1. Rejects files larger than **15 MB**.
2. Validates JSON syntax and verifies `app === "HSC Study OS"` (or valid `subjects` array).
3. Performs an atomic IndexedDB readwrite transaction across stores so partial/corrupted writes never occur.
