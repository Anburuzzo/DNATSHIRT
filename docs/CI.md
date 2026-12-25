# CI workflow (manual one-time setup)

The Muse GitHub App does not have permission to create files under
`.github/workflows/`, so the CI workflow could not be added automatically
in the Phase 2 PR. To enable CI, create `.github/workflows/ci.yml` with
exactly this content (GitHub web UI: Add file -> Create new file), then
delete this note if you like:

```yaml
name: CI

on:
  push:
  pull_request:

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    env:
      CI: '1'
      EXPO_NO_TELEMETRY: '1'
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - run: npm ci --legacy-peer-deps
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
```

Node 22 and `npm ci --legacy-peer-deps` match the existing Android preview
workflow. Once added, CI runs lint, typecheck, and tests on every push and
pull request.
