# Achievement Tracker

A private page for logging your work wins (courses, certs, ticket wins, knowledge sharing, mentoring, kudos, CSAT, tools you've built) so your half-year review writes itself. Your manager can read it, comment and endorse.

## What it does

- **Finds your wins for you:** the auto-check runs daily or weekly and searches Slack (kudos that mention you, plus posts naming you in channels you choose, private ones included if you're in them), Zendesk (good CSAT, complex tickets you solved) and your 1:1 notes (every weekly tab, or a whole series of docs). Finds wait in **Suggestions** until you add or dismiss them.
- **Side panels:** **Greatest achievements** of the half (your top 5) with **Goals progress** under it on the left, and **Customer wins** (CSAT and ticket wins) on the right, so the timeline isn't cluttered.
- **Add achievements fast:** Import on demand, or paste text or a screenshot and let Claude fill in the form.
- **Goals:** what you're working towards, with steps you tick off, visible to your manager. **Done, log it** turns a goal into an achievement.
- **Review summary:** pick the half-year and copy everything, grouped by type, into your self-review.
- **Manager comments:** your manager can comment and endorse, but can't change your achievements.
- **Settings tab:** your name, manager preview, backup and auto-check schedules, channels and docs, and your data.
- **Weekly backup** to your own Google Drive.

Each person's channels, docs and suggestions are saved privately for them, so the same page works for anyone.

## Set up

Use the Claude Artifact version in [`artifact/`](artifact). Setup takes a few minutes: see [artifact/README.md](artifact/README.md).

The older Datadog App version is kept in [`datadog-app/`](datadog-app) for reference.
