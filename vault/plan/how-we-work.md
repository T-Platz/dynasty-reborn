# How we work

One coordinator plans, checks and merges. Subagents build one item each, and another one reviews it. A subagent starts without any memory of the project, so everything it needs is in its item and in the pages named there.

## Who does what

| Job | Model and effort |
| --- | --- |
| Build an item | Sonnet 5.6, high |
| Review an item | another Sonnet 5.6, high |
| Build and review a very complex item (⚠) | Opus 5.6, high |
| Sketch, choose and finish art | see "Art" below |

## The coordinator, before a step

- Wait for the OK of the project owner. Then move the proposals that the step uses to "Decided" in the vault.

## The coordinator, for each item

1. **Before:** everything the item needs is merged, and the [contract](../architecture.md) is still right.
2. **Start** a fresh builder in its own worktree. At most 4 builders who draw 3D at the same time: the machine has 4 cores, and without a graphics card drawing needs them. One or two without 3D may come on top.
3. **Review:** a fresh reviewer gives a score out of 10. Below 8, the feedback goes back to the same builder and the cycle repeats. The same reviewer then repeats their own cases and scores the whole item again.
4. **If the score does not rise** after three rounds, the item itself is probably wrong: split or rewrite it, or hand it to Opus.
5. **Accepted:** the coordinator takes another quick look and writes the final feedback into [reviews](../reviews.md).
6. **Merge** into the working branch, push, set the status in the [plan](../plan.md), remove the worktree.
7. **After each wave:** check the whole game, not only the new part. **After each step:** show it to the project owner. Nothing goes to `main` without their OK.
8. **Before a merge to `main`:** run the job [iPhone simulator](../../.github/workflows/iphone.yml) on what will be merged, and wait for green. GitHub offers to start it by hand once the file is on `main`. Until then only a push that changes one of its two files starts it: a re-run checks the same commit again.

## Message to a builder

> You build item **2.7** of Dynasty Reborn in your own worktree. First run `git merge --ff-only <commit>` and `npm ci`. Then read `vault/plan/how-we-work.md` (your rules), `vault/architecture.md` and item 2.7 in `vault/plan/step-2-economy.md`. Open other vault pages only if the item names them. Commit in your worktree. End with the report described in your rules.

The commit is the newest one on the working branch. New worktrees start from `main`, where the plan and the earlier items may be missing.

## Rules for builders

- **Build only your item.** What is listed under "Not here" belongs to somebody else.
- **Change only the files of your item.** If another file has to change, stop and report it.
- **The contract is fixed.** If it is wrong, report why. Do not work around it.
- **New packages** only if the item names them.
- **Rules of the economy:** write the tests first. **Visible things:** build a demo page and look at your own pictures critically, as a player would.
- **Keep tests fast.** All tests together take less than 20 seconds. Run long comparisons in full once, for your report, and with fewer cases every day. If a test measures time, let it take the fastest of several runs: other agents keep the machine busy.
- **Taps:** make everything that can be tapped a button or a link. Safari on the iPhone gives other things no `click` by themselves.
- **Write simple code.** Short files, clear names, comments only where the reason is not obvious. No options that nobody asked for.
- **All names, texts and art are our own.** No names of AI models in code or texts.
- **Before you commit:** `npm test`, `npm run build`, `npm run check` and `npm run shot`, all without errors.
- **Vault:** update the page named in your item in the same commit. Do not touch the plan or its status.
- **No art of your own.** If the item needs a picture or a model that is not there yet, report it. The coordinator starts the art workflow. Plain placeholder shapes are fine where the item asks for them.
- **Do not** push, merge, publish or start other agents.

**Your report**, at most 20 lines:
1. Done or not done, point by point along "Done when"
2. Files you changed
3. Decisions you made that the item did not settle
4. Result of tests and checks, and where the pictures are
5. What you noticed that others should know

## Rules for reviewers

You did not build the item, and you do not change any file. Read the item, the contract and the difference to the working branch. Then try to prove that the work is wrong:
- Run tests, build and checks yourself. Look at every picture yourself.
- Go through "Done when" point by point. Try cases the builder did not think of.
- Look for broken rules: files of other items, changed contract, needless code, numbers outside the data files, an outdated vault.

**Score:** 10 flawless · 8 to 9 can be merged, only small wishes left · 6 to 7 works, but something has to change · 5 or less: a point of "Done when" is not fulfilled. Judge what is there, not the effort.

**Your feedback**, at most 30 lines: the score, what must change (with file and line, and how to see the problem), what could be polished later, what is good.

## Art

Whoever needs a new picture or model gets it in three rounds:

1. **20 Haiku agents, high effort,** each draw a rough sketch. For a 3D asset the sketch shows it from several sides.
2. **5 Sonnet agents, high effort,** each get 4 sketches and make one proposal: the best one, or several combined and polished.
3. **One Opus agent, high effort,** gets the 5 proposals and makes the final asset in the same way. For a 3D asset it also turns the drawing into 3D.

A set that has to look alike, such as the icons, counts as one asset. Models from the library and placeholder shapes do not go through this. The coordinator starts all of these agents.

## What every item has to fulfil

- Works on an iPhone 18 Pro, as installed app and in a Safari tab.
- Everything important can be reached with one thumb. Nothing that can be tapped is smaller than 48 points.
- Text is at least 16 points, numbers that change are at least 18.
- No errors in the console, no requests to other servers.
