# Achievement Tracker (Claude Artifact)

One HTML page, published as a private Claude Artifact on claude.ai.

## What it does

- **Log achievements:** Import from Slack, Zendesk & 1:1 notes (Slack kudos that mention you, good CSAT, complex tickets you solved, and wins in the 1:1 docs you choose), Fill with Claude (paste text or a screenshot), or add them manually. **Suggest with Claude** drafts the impact and notes.
- **Auto-check:** like the backup, on a schedule you pick (daily or weekly) it searches Slack (kudos that @mention you, plus posts naming you in channels you choose), Zendesk and your own 1:1 notes since the last check. A 1:1 doc with a tab per week is read in full; for a new doc each week (like Gemini notes) add a **series** by title. Finds wait in **Suggestions** until you **Add** or **Dismiss** them. Each person picks their own channels and docs.
- **Side panels:** **Greatest achievements of H1/H2** (top 5, ranked like the Review summary) on the left with **Goals progress** under it (done count, overdue goals and the next three by target date), and **Customer wins** on the right, which steps through every CSAT and then every ticket win. CSAT and ticket wins stay out of the main timeline; **See all as a list** brings them back. On narrow screens the panels sit above the list.
- **Goals:** a list of what you're working towards, which your manager can see. Add **steps** to a goal and tick them off, on the Goals tab or straight from the Goals progress panel (click a goal to open it); the panel's progress counts them. **Done, log it** turns a goal into an achievement.
- **Settings tab:** your name, Preview manager view, backup schedule, auto-check (schedule, Slack channels, 1:1 docs) and your data (downloads, Import JSON) in one place.
- **Review summary:** pick H1 or H2, then **Copy as text** for your self-review.
- **Manager view:** your manager comments and endorses; only you can add, edit or delete. New comments get a **New** tag.
- **Names:** everyone sets a name on first visit. Your own comments show as **You**.
- **Backups:** a weekly copy (Friday 16:00 by default, change it in Settings) goes to an **Achievement Tracker backups** folder in your Google Drive. **Back up now** does it straight away.

## Set up

1. Clone this repo and open the `artifact/` folder in Claude Code.
2. Ask: *"Publish index.html as an artifact with the capabilities in capabilities.json."* You get a private claude.ai link.
3. In claude.ai **Settings → Connectors**, add **Slack** and **Zendesk** (for Import and the auto-check) and **Google Drive** (for backups and 1:1 notes).
4. Open your link, press **Set up** to choose your Slack channels and 1:1 doc, and allow the connectors when asked.
5. Share it with your manager: **Share** → add them → set access to **Contributor** (not Editor). They need to be in the same claude.ai organization.

Coming from the Datadog App? Use **JSON backup** there, then **Import JSON** here.

## Good to know

- Your data lives in the artifact's own database, never in this repo. Deleting the artifact deletes it, which is why the Drive backup exists.
- The backup runs when the page is open after the scheduled time. To restore, download a backup from Drive and use **Import JSON**.
- To see what your manager sees, use **Preview manager view** in Settings.

| File | What it is |
|---|---|
| `index.html` | The whole app |
| `capabilities.json` | What the page may use: its database, who's viewing, Claude, downloads, and the Slack, Zendesk and Google Drive connectors |
