# Studio user test: facilitator script and findings log

For the 0.32 user test. Three people, one at a time, about 45 minutes each. Each person brings a goal of their own, because a goal from us would only test our own examples.

**Status: not run yet.** The log and the results at the end are empty on purpose.

## Who to ask

Three people who explain things as part of their job and have not used the Lab: ideally one architect, one trainer or course designer, and one person who mostly makes slides. Ask each to think of one thing they have to explain in the next month. It must not contain confidential or personal data. If they have numbers, a table of 2 to 32 rows is enough, with made-up values if the real ones are private.

## Before each session (10 minutes)

- Use one computer with the Studio installed ([0.30 guide](v0.30.md)) and `visualization-lab setup` done. Run one build yourself first.
- Decide the mode. **Claude** mode is what most people will use, so run at least two of the three sessions in it. In Claude mode the brief, the table and pictures of the versions go to Claude. Say so and ask if that is fine; if not, use **Direct** mode.
- Open `visualization-lab studio` at the first screen, clear the brief and the table, and have the log below open where they cannot see it.
- Ask before you record the screen or their voice. Notes are enough.

## Say this first

> Thank you for helping. I am testing the tool, not you. If something is confusing, that is what I need to hear.
>
> Please say what you are thinking as you go: what you look for, what you expect to happen, what surprises you.
>
> I may not answer some questions right away, because I want to see what the page tells you. You can stop whenever you like.

## The tasks

Read each task aloud, then stay quiet. Write down the clock time when they start and when they say they are done.

| # | Say this | Done when | Target |
| --- | --- | --- | --- |
| 1 | "Get the tool to make some visuals for the thing you want to explain." | The build has started from their own words | 5 minutes, no help |
| 2 | "While it works, tell me what you think is happening, and what left this computer." | They can say both, roughly | Both right |
| 3 | "Which of these would you use, and why?" | They pick one and give a reason about their audience | A reason about the explanation, not only the look |
| 4 | "Check whether you can trust it. Show me how you would." | They find the numbers, the checks or the assumptions | 2 minutes |
| 5 | "Change one thing about it." | A new revision shows the change | 5 minutes, no help |
| 6 | "Take it with you, so that you could show it tomorrow." | A file is saved and they can say what is in it | 2 minutes |

If they are stuck for two minutes, ask "What would you try next?" If they are still stuck a minute later, help, and mark the task **helped**. Do not explain the design, defend it or suggest a better brief.

## Ask at the end

1. What would you have done without this tool, and how long would it have taken?
2. What was the most confusing moment?
3. Is anything in the picture wrong or misleading about your subject? Show me where.
4. Would you show this to your audience as it is? If not, what is missing?
5. How likely are you to use it again next month, 1 (not) to 5 (surely)?

Question 3 matters most: they know the subject, and neither Claude nor the automatic checks do.

## Targets

Set before the first session, so the results cannot move them.

- At least two of the three finish tasks 1, 3, 5 and 6 without help.
- All three can say what left the computer.
- Nobody takes home a picture with a wrong fact that nobody pointed out.
- At least two of the three answer 4 or 5 to question 5.

Three people find the large problems. They do not give a percentage, so report "2 of 3", never "67%".

## Findings log

One row for each thing that went wrong or surprised someone, written the same day.

- **Blocking**: they could not finish a task, or would have left with something wrong. Fix it before 0.32 is called done, or list it as open with the reason.
- **Slows**: they finished, with delay or help.
- **Note**: a wish or a remark.

| # | Person | Task | What happened, in their words where you can | Severity | Where in the product | Fixed in, or why not |
| --- | --- | --- | --- | --- | --- | --- |
| | P1 | | | | | |

## Session results

| | P1 | P2 | P3 |
| --- | --- | --- | --- |
| Role (no names) | | | |
| Mode | | | |
| 1 Start a build: minutes, helped? | | | |
| 2 What is happening, what left | | | |
| 3 Pick and reason | | | |
| 4 Trust it | | | |
| 5 Change something: minutes, helped? | | | |
| 6 Save it: minutes, helped? | | | |
| Versions built, versions that passed at first | | | |
| Anything wrong in the picture | | | |
| Use again, 1 to 5 | | | |

This file is public. Use P1, P2 and P3 here, describe a goal in general words, and keep the names and the real briefs somewhere private.
