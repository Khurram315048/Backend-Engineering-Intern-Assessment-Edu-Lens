# EduLens profile API

Turns short student notes into profile updates. Node 22.13+, TypeScript, Express, SQLite (built into Node).

## Run
    npm install
    npm start        # http://localhost:3000, no API key needed
    npm test
To use Gemini, copy `.env.example` to `.env` and set both Gemini values.

## Try it
    curl -X POST localhost:3000/students/s1/updates -H 'content-type: application/json' \
      -d '{"note":"I dropped biology club, built a Discord bot in TypeScript, and now want a remote backend internship."}'
    curl localhost:3000/students/s1/profile
    # invalid input: returns 400
    curl -X POST localhost:3000/students/s1/updates -H 'content-type: application/json' -d '{"note":"  "}'

## Design
- `notes`: every accepted note, never edited.
- `items`: current state, one row per (student, category, normalised name).
- `changes`: which note added or updated each item.
- Dropped items are marked `dropped`, not deleted.
- A note identical to the student's latest one is ignored. An older sentence can be sent again later, so students can change their minds back.
- The first accepted note creates the student (there is no signup endpoint).

Status codes: 201 applied, 200 duplicate, 400 bad input, 404 unknown student, 413 too long, 422 nothing recognised, 502 AI failure.

## Limits
- The rule-based extractor understands simple English phrasing and a fixed skill list.
- Items match by name only: "biology" and "biology club" are treated as different.
- A new goal does not drop an old one unless the note says so.
- With slow AI calls, an older note could be applied after a newer one.
