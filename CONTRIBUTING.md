# Contributing

Budget is the site at [budget.vahaah.com](https://budget.vahaah.com).

## Setup

```bash
git clone https://github.com/vahaah/uk-public-finances.git
cd uk-public-finances
npm install
npm run dev
```

Node.js 22 or newer. Pages render `fixtures/snapshots` without `BLOB_READ_WRITE_TOKEN`. Cron routes need `CRON_SECRET`. Do not commit either secret, or `INDEXNOW_KEY`.

## Checks

```bash
npm run lint
npm run typecheck
npm run publish-check
npm test
npm run test:e2e
npm run test:layout
npm run test:a11y
```

`publish-check` rebuilds snapshots from `fixtures/raw` and checks `fixtures/releases.json`. `test:e2e` walks the sections. `test:layout` is the viewport and theme guard. `test:a11y` is WCAG AA. CI runs the same set, plus gitleaks.

## Pull requests

Open the pull request against `main`. Before it is merged:

- The pull request body includes screenshots of every visual change, including 1280 dark and 375 light where the layout changed.
- Every review comment is fixed or answered, and every thread is resolved.
- CI is green.
- The branch contains `main`.

Do not merge your own pull request from this automation.
