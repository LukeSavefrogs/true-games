# Preview cleanup

Render's GitHub App creates a GitHub deployment for each push to a pull request, in an environment named `<branch> - veroplay PR #<N>`. Without cleanup they pile up on the repository page (Deployments and Settings → Environments).

The **Preview cleanup** workflow (`.github/workflows/preview-cleanup.yml`) deletes them:

- **When a PR is merged or closed**: the deployments of that PR and its environment.
- **By hand** (Actions → Preview cleanup → Run workflow): the deployments and environments of every PR that isn't open. Tick **dry_run** to only list what would be deleted.

It only touches environments ending in ` PR #<N>`: never `production` or `main - veroplay`. A reopened PR gets a new environment at its next push.

## Token

`GITHUB_TOKEN` can delete deployments but not environments, which need the repository's Administration permission. Without the token below, the workflow still deletes the deployments, and leaves the environments with a warning.

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new): resource owner your account, **Only select repositories** → `true-games`, repository permissions **Administration: Read and write** and **Deployments: Read and write**. Choose an expiration (it stops working after it: renew it then).
2. Add it as a repository secret named `PREVIEW_CLEANUP_TOKEN` (Settings → Secrets and variables → Actions → New repository secret).
3. Run the workflow by hand once to clean up the old leftovers.

With the token the workflow also uses it for the deployments (5,000 requests an hour instead of 1,000), so a full cleanup of hundreds of deployments fits in one run.
