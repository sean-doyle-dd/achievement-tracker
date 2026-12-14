# Achievement Tracker (Claude Artifact version)

The same tracker as [`../datadog-app`](../datadog-app), rebuilt as one HTML page published as a private Claude Artifact on claude.ai. Nothing here runs inside Datadog.

## Why this version exists

Running the Datadog App in the main Datadog org (DDOG HQ) puts your entries in Datastores in a company-wide org. Org admins, and anyone the Datastores' org-wide defaults let in, could read your review notes. An Artifact is private to you by default: only the people you share it with can open it.

## What's the same, what's different

| | Datadog App | Artifact |
|---|---|---|
| Timeline, filters, H1/H2 periods, star, Review summary + Wrapped | Yes | Yes |
| Manager comments and endorsements | Yes | Yes, with a **New** tag until you open them |
| Names on comments | No (the app can't tell who wrote a comment) | Each person sets their name on first visit. Your own comments show as **You**; others see your name |
| Manager view (no adding or editing) | Automatic, from Datastore permissions | Automatic: anyone who isn't the owner gets it |
| Fill entries automatically | Fill with Bits (reads links) | **Fill with Claude** (reads pasted text and screenshots; can't open links), plus **Suggest with Claude** on the Impact and Notes fields |
| Credly sync | Yes | No (the page can't call other sites). Paste the badge details instead. |
| Import from Slack & Zendesk | No | Yes: finds Slack kudos that mention you and your good CSAT with comments for the selected period, drafted by Claude without customer names; you pick which to keep, then each one opens in the edit form to check before it's saved. Uses your own connectors. Needs the Zendesk and Slack connectors added in claude.ai Settings → Connectors. |
| Storage | 2 Datadog Datastores | The artifact's own database (`entries`, `comments`, `names`) |
| Export | JSON, CSV, Markdown | JSON, CSV, Markdown, copy as text |
| Backups | Manual JSON backup | Weekly automatic backup to your Google Drive, plus **Back up now** |

## Set up your own copy

1. In Claude Code, from this folder, ask: *"Publish `index.html` as an artifact with the capabilities in `capabilities.json`."* You get a private claude.ai link.
2. Open it. To bring entries over from the Datadog App, use **JSON backup** there, then **Import JSON** here. It skips duplicates and fills in blank fields.
3. Give your manager access (see [Give your manager access](#give-your-manager-access)). The access levels:

| Manager's access | What they can do |
|---|---|
| **Contributor** | Read everything, comment and endorse (recommended) |
| Viewer or Commenter | Read only, no comments |
| ~~Editor~~ | Don't use: Editors can publish new versions of the page, which could change its rules |

Nobody but you can add, edit, star or delete entries: the database rule `entries: write owner` enforces it, not just the page. Names follow the same idea: everyone reads `names`, but each person can only write their own (`names/{self}`).

## Give your manager access

1. Open your artifact on claude.ai and click **Share**.
2. Add your manager by name or email.
3. Set their access to **Contributor** and confirm.
4. Send them the link. When they open it they see a **Manager view** badge and no Add or Import buttons. They can browse, comment and **Endorse**.

To check what they'll see before you share, click **Preview manager view** in the page footer. In preview, their comments show as **You** and yours show your name, just as your manager sees them.

The first time anyone opens the page it asks for their name. Change it later with **Your name** in the footer. Comments carried over from the Datadog App have no author, so they're treated as your manager's.

Use **Contributor**, not Editor: Editors can publish new versions of the page, which could change its rules. Your manager must be in the same claude.ai organization.

## Backups

The artifact's database is the only live copy, and deleting the artifact deletes it. So the page backs up to your own Google Drive:

- **Weekly**, by default Friday at 16:00. Change the day and time with **Weekly: …** in the footer.
- **Back up now** in the footer saves a copy straight away.
- Each backup is a new JSON file (entries, comments and names) in an **Achievement Tracker backups** folder that the page creates in your My Drive. You can move the folder; backups follow it.
- The page only runs while it's open. If it isn't open at the scheduled time, the backup runs the next time you open it.
- Only the owner sees the backup controls. The page can only search and create files in Drive, never edit or delete, so old backups are safe.
- To restore, download a backup from Drive and use **Import JSON**. It skips duplicates.

Needs the **Google Drive** connector in claude.ai **Settings → Connectors**. Backup settings and history are stored privately to you (`data/users/<you>/backup`).

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app: styles, logic (ported from `datadog-app/src/lib`) and UI |
| `capabilities.json` | What the page is allowed to use: its database (owner-only entries; each person writes only their own name), who's viewing, Claude for Fill with Claude, file downloads, read-only Slack and Zendesk search, and Google Drive search and create (for backups) |

Your entries are never in this repo; they live in your artifact's database.
