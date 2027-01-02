# How we work

One coordinator plans, checks and merges. Subagents build one item each. A subagent starts without any memory of the project, so everything it needs is in its item and in the pages named there.

## The coordinator, before a step

- Wait for the OK of the project owner. Then move the proposals that the step uses to "Decided" in the vault.
- Once, before the first item: make Git and the tests ignore `.claude/worktrees`, where the subagents work.

## The coordinator, for each item

1. **Before:** everything the item needs is merged, and the [contract](../architecture.md) is still right.
2. **Start** a fresh subagent in its own worktree with the message below. At most 4 at the same time: the machine has 4 cores, and drawing 3D without a graphics card needs them.
3. **Check:** read the changes, run tests, build and phone check again, look at the pictures, compare with "Done when". A report is not proof.
4. **Send back** with concrete notes if something is missing. After two rounds without success, the item is wrong: split or rewrite it.
5. **Risky items** (marked with ⚠) get a second subagent that only tries to break them.
6. **Merge** into the working branch, push, set the status in the [plan](../plan.md), remove the worktree.
7. **After each wave:** check the whole game, not only the new part. **After each step:** show it to the project owner. Nothing goes to `main` without their OK.

## Message to a subagent

> You build item **2.7** of Dynasty Reborn in your own worktree. First run `git merge --ff-only <commit>` and `npm ci`. Then read `vault/plan/how-we-work.md` (your rules), `vault/architecture.md` and item 2.7 in `vault/plan/step-2-economy.md`. Open other vault pages only if the item names them. Commit in your worktree. End with the report described in your rules.

The commit is the newest one on the working branch. New worktrees start from `main`, where the plan and the earlier items may be missing.

## Rules for subagents

- **Build only your item.** What is listed under "Not here" belongs to somebody else.
- **Change only the files of your item.** If another file has to change, stop and report it.
- **The contract is fixed.** If it is wrong, report why. Do not work around it.
- **New packages** only if the item names them.
- **Rules of the economy:** write the tests first. **Visible things:** build a demo page and look at your own pictures critically, as a player would.
- **Keep tests fast.** All tests together take less than 20 seconds. Run long comparisons in full once, for your report, and with fewer cases every day.
- **Write simple code.** Short files, clear names, comments only where the reason is not obvious. No options that nobody asked for.
- **All names, texts and art are our own.** No names of AI models in code or texts.
- **Before you commit:** `npm test`, `npm run build` and `npm run shot`, all without errors.
- **Vault:** update the page named in your item in the same commit. Do not touch the plan or its status.
- **Do not** push, merge, publish or start other agents.

**Your report**, at most 20 lines:
1. Done or not done, point by point along "Done when"
2. Files you changed
3. Decisions you made that the item did not settle
4. Result of tests and checks, and where the pictures are
5. What you noticed that others should know

## What every item has to fulfil

- Works on an iPhone 18 Pro, as installed app and in a Safari tab.
- Everything important can be reached with one thumb. Nothing that can be tapped is smaller than 48 points.
- Text is at least 16 points, numbers that change are at least 18.
- No errors in the console, no requests to other servers.
