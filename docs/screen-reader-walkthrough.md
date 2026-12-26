# Screen-reader walkthrough: script and findings log

For the 1.0 candidate. One person who uses a screen reader every day, about an hour. The automatic audit runs on every page of the Lab, the Studio and the lessons, but it cannot tell whether a page makes sense by ear.

**Status: not run yet.** The log and the results at the end are empty on purpose.

## Who and with what

One person who works with a screen reader daily, not a sighted person trying one out. Let them use their own computer, voice, speed and habits. Two sessions are better than one if you can find a second person on the other system.

| Screen reader | Browser | |
| --- | --- | --- |
| NVDA on Windows | Firefox or Chrome | either one is enough for 1.0 |
| VoiceOver on a Mac | Safari | |

Write down the versions of both. If you share a screen from far away, ask them to share the computer's sound too, so that you hear what they hear.

## Prepare

1. Build the site with `npm run build` and `npm run build:gallery`, and serve it with `npm run serve`, or use the published copy if it has this release.
2. Make three files and send them, so that they open on the person's own computer. In the Lab, open **OAuth sign-in with PKCE** and **How one outlier pulls a least-squares line** from **Get inspired**, tick **Works offline** and press **Download HTML** on version A of each. For the third, press **Export for course** on version A of the projectile example under **Load an example**.
3. For task 6, the Studio runs on the computer it was started on. Either sit together or install it on theirs beforehand ([0.30 guide](v0.30.md)). **Direct** mode needs no sign-in and sends nothing out.
4. Have this table ready to send as text:

   ```
   Region,Q1,Q2
   North,42,51
   South,37,35
   West,29,44
   ```

## Say this first

> I am testing the page, not you. If something makes no sense by ear, that is what I need to know.
>
> Tell me what you hear and what you expected to hear. I will stay quiet and may not answer right away.

## The tasks

Read each one aloud, then stay quiet. Do not name a button or a key unless the task does.

| # | Say this | What to watch for | Done when |
| --- | --- | --- | --- |
| 1 | "Open the sign-in lesson. Tell me what it is about and what is in the picture." | Do they find **Text version of this visual**, the first Tab stop? Is the title enough? | They describe it correctly in their own words |
| 2 | "What happens in the third step?" | The step line reads out while the lesson plays. Is it too much, too fast, or cut off? Can they pause? | They name the step |
| 3 | "Open the outlier lesson. Change one setting and tell me what it did." | Are the slider's name, value and unit read? Does the result line come after the change, and only once? | They say what changed, with a number |
| 4 | "In the same lesson, find the exact value of the result and one row of its data." | Do the headings and tables in the text version make sense by table navigation? Does any label need explaining? | Both are right |
| 5 | "This is a course page. Read it as a learner would, and answer its first question." | Order of the page, the predict and explain prompts, the closed sections at the bottom | They reach the end and know it is the end |
| 6 | "This is the Studio. Turn this table into a picture and save it." | Does anything say that work has started, how far it is and that it is done? Can they tell the versions apart? | A file is saved |
| 7 | "Open the Lab, find a lesson about backlogs and listen to one version." | Search, the list of results, moving between versions, the **Preview** and **Text** tabs | They reach the text of one version |

If they are stuck for two minutes, ask what they would try next. A minute later, help and mark the task **helped**.

## Ask at the end

1. Where did you have to guess?
2. What did you hear too often, and what did you miss?
3. Was the text version enough to learn the point, or only a description of a picture you could not have?
4. Would you hand one of these lessons to another screen-reader user as it is?

Question 3 is the one the automatic audit can never answer.

## Targets

Set before the session.

- Tasks 1 to 5 are done without help. These are the pages learners get.
- Tasks 6 and 7 are done, with help if needed.
- Every number they report is right.
- No trap: they can always leave the picture, the player and an open section with the keyboard.

## Findings log

Write each one down the same day. **Blocking**: a learner could not get the point of a lesson, or got a wrong one. Fix it before 1.0. **Slows**: done, with a detour or help. **Note**: a wish or a remark. A finding that is not fixed gets its reason here and a line in the [backlog](../BACKLOG.md).

| # | Task | What they heard or did, in their words where you can | Severity | Where in the product | Fixed in, or why not |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Results

| | Session 1 | Session 2 |
| --- | --- | --- |
| Screen reader and version | | |
| Browser and version | | |
| 1 What it is about | | |
| 2 The third step | | |
| 3 Change a setting | | |
| 4 Exact values | | |
| 5 Course page | | |
| 6 Studio | | |
| 7 Lab | | |
| Would hand it on | | |

This file is public. Leave out names and anything about the person beyond the tools they used.
