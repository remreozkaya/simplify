# Commits and pushes

- After completing a feature or review, commit your changes with clear, descriptive messages and push the working branch to the remote.
- Leave unrelated changes out of the commits. If a review produces no changes, report the findings without creating an empty commit.

# Branch naming

- Create feature branches as `feature/<name>`.
- Do not create branches with the `codex/` prefix in this project.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
