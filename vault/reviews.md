# Reviews

The final feedback for every accepted item, newest step last. "Later" lists what could still be polished. How reviews work: [how-we-work.md](plan/how-we-work.md).

## 2.3 Shared types and data files: 9/10

- **Good:** small and readable. One source for goods and chain order. The guard catches every forbidden import and call that the review tried.
- **Later:** the guard test does not notice `fetch`, `location`, `const { random } = Math` or files that are not `.ts`.
- **Watch in 2.15:** holding a building for 3 seconds already fills its 30 seconds of speed-up, so a busy player could keep many buildings doubled.
