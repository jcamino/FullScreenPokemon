# Running tests in this sandbox

`npm install` fails because `node-sass@4` needs `node-gyp` to compile, and the
container's Python doesn't satisfy old node-gyp's `print "..."` probe. Skip the
native build step and point puppeteer at the system Chromium.

```bash
# One-time, from repo root:
npm install --no-audit --no-fund --ignore-scripts      # ~15s
npm run test:setup                                     # generates test/ harness
                                                       # (tsc errors in node_modules/undici-types
                                                       #  are noise — emit still happens)

# Run the suite:
npx tsc -p .                                           # recompile after src edits (errors in
                                                       #   node_modules/undici-types are noise)
npx mocha-headless-chrome \
  --file test/index.html \
  --executablePath /opt/pw-browsers/chromium-1194/chrome-linux/chrome \
  -a no-sandbox
```

Notes:
- `--ignore-scripts` skips node-sass's `node-gyp rebuild`. We don't need SCSS to
  run the TS unit tests.
- TypeScript 2.7 chokes on the modern `.d.ts` files in `node_modules`
  (`undici-types`, newer `@types/chai`, etc.) — those errors aren't from `src/`
  and tsc still emits the `.js` we need.
- Puppeteer's bundled chromium isn't downloaded (also skipped by
  `--ignore-scripts`); use the playwright chromium that ships in this image.
  `--no-sandbox` is required because the container runs as root.
- Chromium path is stable for this image; if it moves, find it with
  `ls /opt/pw-browsers/chromium-*/chrome-linux/chrome`.

# Bugs already fixed on `claude/review-code-bugs-hzRoZ`

- `Equations.canCatchPokemon` / `numBallShakes` — bitwise-or precedence collapsed
  `f` to a constant 255 (always-catch).
- `Equations.numBallShakes` — denominator used `health.normal` (HPmax) where the
  Bulbapedia formula uses HPcurrent.
- `Inputs.keyDownMute` — `setMuted(getMuted())` was a no-op.
- `Inputs.keyUpUp` / `keyUpDown` — magic `0` / `2` replaced with `Direction.Top`
  / `Direction.Bottom`.
- `createMenuGrapher` — settings prop renamed `gameStarter` → `eightBitter` to
  match the bundled `menugraphr@0.7.16`.

# Upstream-API renames that have been bridged in FSP

- `timehandlr` split its class-cycle methods into a separate `classcyclr`
  package. FSP now has `createClassCycler` and a `classCycler` component;
  the five callsites in `Cycling`, `Actions`, `Physics`, and `actions/Walking`
  use it instead of `timeHandler.{add,cancel}ClassCycle` /
  `timeHandler.cancelAllCycles`.
- `menugraphr` calls `eightBitter.death.killNormal`; FSP exposes `death` as a
  getter aliasing `physics`, which already has `killNormal`.

Suite status after these changes: **47 passing, 0 failing**.
