# Contributing to Homie

**English** · [Tiếng Việt](CONTRIBUTING.vi.md)

How the team works with Git so pull requests merge smoothly. Commands work in PowerShell and Git Bash.

## 1. Branches

- `main` always works. It changes only through a pull request. Nobody pushes to `main` directly, and nobody force-pushes it.
- Branch names: `<type>/<HM-id>-<short-description>`, lowercase, hyphens. Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`. Example: `feat/HM-30-search-endpoint`. The existing branches `feat/web-ui-port` and `feat/api-backend` keep their names.
- One branch per task (or per part of a task). A branch lives at most 2 days. Always start from the latest `main`.

## 2. Daily flow

```powershell
# Start
git switch main
git pull --ff-only
git switch -c feat/HM-30-search-endpoint

# Work: small commits, check before each one
npm run lint
npm run typecheck
git add <files>
git commit -m "feat(api): add search endpoint"

# Share early so others can see the work
git push -u origin feat/HM-30-search-endpoint

# Stay current when main has moved (merge, not rebase, so nobody needs a force push)
git fetch origin
git merge origin/main
# resolve conflicts locally, run the checks, then
git push
```

Never use `git push --force` on a shared branch. On your own branch use `git push --force-with-lease`, and only after you rebased.

## 3. Commits

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): subject`.

- Imperative mood, under 72 characters, no full stop.
- Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`, `deps`.
- Scopes: `web`, `api`, `docs`, `ci`, `deps`, `repo`.
- The body explains why when it is not obvious.
- One logical change per commit. No commits that only change line endings or formatting across many files.

```text
feat(api): add search endpoints
fix(web): keep the compare bar above the footer
docs(repo): add contributing guide
ci(ci): cache npm in the CI workflow
deps(api): add zod for request validation
```

## 4. Pull requests

- Open the PR when the work is reviewable, not when it is perfect. Use a **draft** PR for work in progress.
- Title: `type(scope): subject (HM-xx)`. Example: `feat(api): add search endpoints (HM-30)`.
- Size: aim for under 400 changed lines, not counting `package-lock.json`. Split larger work into several PRs.
- Fill in the PR template. Link the Timeline task id. Add screenshots for UI changes and example requests and responses for API changes.
- The reviewer is the task's **Người check**. At least 1 approval and a green **CI** check are needed before merge. The author does not merge their own PR without approval. Reply to every review comment; the reviewer resolves the threads.
- Merge method: **squash merge**, with the PR title as the commit message. Delete the branch after the merge.
- After the merge: paste the PR link in **Link minh chứng** on the Timeline and move the task to Chờ review or DONE following the team rules.

## 5. Avoiding conflicts

- **Ownership by area:** `apps/web` is the frontend, `apps/api` is the backend. A feature PR changes only its own area plus its own tests and docs.
- **Shared files** (root `package.json`, `package-lock.json`, tsconfig, ESLint, Prettier, CI, README) are changed in their own small PR, merged quickly, and then everyone merges `main`.
- **`package-lock.json`:** never edit it or resolve it by hand. On a conflict, take main's version, run `npm install`, and commit the result:

  ```powershell
  git checkout origin/main -- package-lock.json
  npm install
  git add package-lock.json
  git commit -m "chore(deps): refresh package-lock.json"
  ```

- Add dependencies only with `npm install <pkg> --workspace @homie/<app>`, in the same PR that uses them.
- Run Prettier before committing (`npm run format`). `.gitattributes` enforces LF. Never reformat files you did not change.
- Do not rename or move files in a PR that also changes their content, unless that is the point of the PR.
- Merge `main` into your branch at least once a day while the PR is open, and always right before asking for review.

## 6. Definition of done for a PR

- `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass locally and in CI.
- New logic has tests.
- Docs are updated.
- No secrets, no `.env` files, no generated files, no `.design-reference`.

## 7. Repository settings (leader checklist)

These cannot be set from code. The repository leader configures them on GitHub (Settings):

- [ ] Protect `main`: require a pull request, 1 approval, the status check **CI** passing, the branch up to date before merging; no force pushes; no deletion.
- [ ] Allow **squash merging** only.
- [ ] Automatically delete head branches after merge.
- [ ] Default branch is `main`.

## 8. Fix common problems

**`git push` was rejected.** Someone pushed to your branch, or your branch is behind. Run `git fetch origin`, then `git merge origin/main` (or `git pull` if the remote copy of your own branch moved), run the checks and push again. Do not force push.

**Merge conflict in `package-lock.json`.** Do not edit it. Take main's copy and let npm rebuild it:

```powershell
git checkout origin/main -- package-lock.json
npm install
git add package-lock.json
git commit
```

**I committed to `main` by mistake.** If you have not pushed, move the commits to a new branch and put local `main` back:

```powershell
git switch -c feat/HM-xx-my-change   # the new branch keeps your commits
git switch main
git reset --hard origin/main         # only because nothing was pushed
```

`git reset --hard` throws away uncommitted work, so run `git status` first. If you already pushed to `main`, stop and tell the leader; do not try to fix it with a force push.

**Wrong line endings.** `.gitattributes` and `.editorconfig` expect LF. If a file shows as fully changed, run `git add --renormalize .` and look at `git diff --stat`. Do not commit a change that only flips line endings.
