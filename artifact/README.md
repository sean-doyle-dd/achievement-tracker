# Achievement Tracker (Claude Artifact)

One HTML page, published as a private Claude Artifact on claude.ai.

## What it does

- **Log achievements:** Import from Slack & Zendesk (Slack kudos that mention you, good CSAT, and complex tickets you solved), Fill with Claude (paste text or a screenshot), or add them manually. **Suggest with Claude** drafts the impact and notes.
- **Review summary:** pick H1 or H2, then **Copy as text** for your self-review.
- **Manager view:** your manager comments and endorses; only you can add, edit or delete. New comments get a **New** tag.
- **Names:** everyone sets a name on first visit. Your own comments show as **You**.
- **Backups:** a weekly copy (Friday 16:00 by default, change it in the footer) goes to an **Achievement Tracker backups** folder in your Google Drive. **Back up now** does it straight away.

## Set up

1. Clone this repo and open the `artifact/` folder in Claude Code.
2. Ask: *"Publish index.html as an artifact with the capabilities in capabilities.json."* You get a private claude.ai link.
3. In claude.ai **Settings → Connectors**, add **Slack** and **Zendesk** (for Import) and **Google Drive** (for backups).
4. Open your link and allow the connectors when asked.
5. Share it with your manager: **Share** → add them → set access to **Contributor** (not Editor). They need to be in the same claude.ai organization.

Coming from the Datadog App? Use **JSON backup** there, then **Import JSON** here.

## Good to know

- Your data lives in the artifact's own database, never in this repo. Deleting the artifact deletes it, which is why the Drive backup exists.
- The backup runs when the page is open after the scheduled time. To restore, download a backup from Drive and use **Import JSON**.
- To see what your manager sees, click **Preview manager view** at the bottom of the page.

| File | What it is |
|---|---|
| `index.html` | The whole app |
| `capabilities.json` | What the page may use: its database, who's viewing, Claude, downloads, and the Slack, Zendesk and Google Drive connectors |
