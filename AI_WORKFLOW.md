# AI workflow

## 1. Why did I use AI?

I used AI (Claude) to build the first version of this project: the database design, the API code, the tests and the README. I also used it when I got stuck while setting it up. It also helped me write this file.

My part was running it on my own Windows laptop. I installed the packages, ran the tests, started the server and sent requests to check the profile and the blank note error.

## 2. How did I use AI to think through the problem?

**Example 1: Building the first version**
I attached the assessment and asked: "solve this step by step".
The AI suggested three tables: `notes` (what the student wrote), `items` (the current profile) and `changes` (which note changed what). So old history is not lost, and a dropped goal is marked `dropped` instead of being deleted.

**Example 2: Setup problem**
`npm install` failed and I shared a screenshot of the error. The AI said Node.js was probably not installed. After that setup, the install and all 4 tests worked.

**A mistake in the AI code**
The first version read "I don't like Python anymore" as a positive interest, and "I never built anything" as an experience. The AI found this while testing its own code, fixed it and added a test. What I learned is that passing tests do not mean every sentence is understood correctly.

## 3. What would break with 50,000 students?

**Slow AI calls.** Right now the request waits for the AI to answer. I would save the note first, reply quickly and process it in a background job.

**Order of updates.** If an old note finishes after a newer one, it could overwrite the newer information. I would process each student's notes one by one, in the order they arrived.

**Cost and AI mistakes.** Every new note can cost one AI call. I would set a limit per student and keep a set of example notes to check accuracy whenever the prompt or model changes. For unclear changes, I would ask the student to confirm.