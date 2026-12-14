# Achievement Tracker

A personal log of work achievements (Bits of Learning, certs, ticket wins, knowledge sharing, tools built, kudos, CSAT) with a half-year **Review summary** your manager can read, endorse and comment on.

There are two versions in this repo. They do the same core job; they differ in where your data lives and what each can connect to.

| Folder | Runs as | Data lives in | Status |
|---|---|---|---|
| [`artifact/`](artifact) | A private Claude Artifact (one HTML page on claude.ai) | The artifact's own database | **Main version.** Use this one. |
| [`datadog-app/`](datadog-app) | A Datadog App (React + DRUIDS) | Two Datadog Datastores | Kept for reference and for people with their own Datadog org (for example a sandbox) |

## Why the main version moved off Datadog Apps

The plan was to host the Datadog App in DDOG HQ. That raised problems:

- **Privacy.** Review notes and manager comments would sit in Datastores in a company-wide org. New Datastores can start with org-wide access, and org admins can see them. One wrong default and colleagues could read your review prep.
- **The app can't tell who is viewing.** Datadog only passes the theme to an app, so "manager view" had to be guessed by trying a write to the Datastore and seeing if it was refused.
- **Limited connections.** In Datadog an app reaches other systems only through a Bits agent and Datadog's HTTP action. There's no way to use your Slack or Zendesk logins to find kudos and CSAT.
- **Setup friction.** Each copy needs its own app ID, two Datastores, a Bits agent and an upload. Datastores with automatic key generation also needed workarounds.

The Artifact version fixes each of these:

- **Private by default.** Only you, plus the people you share it with, can open it.
- **Knows who is viewing.** Anyone who isn't the owner automatically gets manager view, and a database rule makes sure only you can add, edit or delete achievements.
- **Backs itself up.** A weekly copy goes to a folder in your own Google Drive (Friday 16:00 by default, editable on the page), plus a **Back up now** button.
- **Uses your own claude.ai connectors.** **Import from Slack & Zendesk** finds kudos that mention you and good CSAT with comments. Claude drafts each one without customer names, and you review each in the edit form before it's saved.
- **Claude built in.** **Fill with Claude** reads pasted text and screenshots. **Suggest with Claude** drafts the impact line and notes.
- **One file, no deploy step.** Publish it and you have a private link.

## What both versions share

The timeline, H1/H2 periods, starred highlights, the Review summary with its "Wrapped" page, manager comments and endorsements, the duplicate check, and JSON/CSV/Markdown export. Highlights scoring and the review export work the same in both.

The Artifact version also marks new comments: the latest one shows under each achievement with a **New** tag, plus a banner and a filter, until you open it. What you've seen is tracked per person. It also asks each person for a name on their first visit, so comments show who wrote them (your own show as **You**).

## Give your manager access (Artifact version)

1. Open your artifact on claude.ai and click **Share**.
2. Add your manager by name or email.
3. Set their access to **Contributor** and confirm.
4. Send them the link. When they open it they see a **Manager view** badge and no Add or Import buttons. They can browse, comment and **Endorse**.

To check what they'll see before you share, click **Preview manager view** in the page footer.

Use **Contributor**, not Editor. Only you can add, edit or delete achievements whatever level you give.

Each folder has its own README with setup steps. Neither version stores your entries in this repo.
