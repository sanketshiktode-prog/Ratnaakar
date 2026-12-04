# Bird Song by Ratnaakar · Performance dashboard

A static site for GitHub Pages. It has no server and nothing to build.

## Put it live (one time, about 5 minutes)

1. Create a new **public** repository on GitHub, for example `birdsong-report`.
2. Upload everything in this folder to the repository root, keeping the folders as they are: `index.html`, `assets/`, `data/`, `.nojekyll`, `README.md`. Use **Add file → Upload files** and drag all of it in.
3. Open **Settings → Pages**. Set *Source* to **Deploy from a branch** and pick `main` / `/ (root)`. Click Save.
4. After a minute the site is at `https://<your-username>.github.io/birdsong-report/`.

## Logins

| Who | Username | Password | Sees |
|---|---|---|---|
| PropertyPistol team | `TeamPistol` | `Pistol@123` | Every report tab, plus Data & publish, Visits & EOI, Targets & settings |
| Ratnaakar team | `TeamRatnaakar` | `Ratnaakar@123` | Overall, Daily, Weekly, Monthly, Campaigns (view only) |

Usernames are not case-sensitive. Passwords are.

## Daily routine (PropertyPistol)

1. Download the three files:
   - Google Ads: saved report **Ratnaakar Daily Spends Report** → Download → CSV
   - Meta Ads Manager: report **Ratnaakar Daily Report** → Export → .xlsx (or .csv)
   - CRM: the lead export for the project (CSV)
2. Sign in as `TeamPistol` → **Data & publish** → drop each file in its box. Each box confirms the dates and the spend it read. A file dropped in the wrong box is rejected with a reason.
3. **Visits & EOI**: add site visits, EOI and bookings by date and channel.
4. Check the Overall tab, then click **Publish**.

Re-uploading replaces only the dates the new file covers, so uploading a 7-day report every day is fine.

### Publishing

**With a token (one click):** create a fine-grained token at GitHub → Settings → Developer settings → Fine-grained tokens. Give it access to this one repository only, with **Contents: Read and write**. Paste it in *Publish to GitHub* and tick "Remember". Owner and repository fill in by themselves when the site runs on github.io.

**Without a token:** click **Download data.json**, then on GitHub open the `data` folder → Add file → Upload files → drop it in → Commit.

Either way the Ratnaakar login shows the new numbers within about a minute.

Until you publish, your uploads and entries are saved only in the browser you used. The yellow bar shows that something is not yet published.

## How the numbers are counted

- **Channels**: Website, Incoming_Call_whatsapp and WhatsApp count as Google Search. Google-Discovery counts as Demand Gen. Facebook counts as Meta. CRM enquiries named "… - FB" (Facebook leads logged by telecalling) also count as Meta. You can change any of this in *Targets & settings*.
- **Other sources** (WhatsApp blast, hoarding, telecalling, OppDoc, brochure) are shown on their own line but kept out of totals, CPL and CPQL. You can switch this.
- **Test leads** are dropped: status "Test Lead", or "test" in the customer name or dead-reason comment.
- **Leads** count by CRM *Created At Date*. **QL** = Lead Qualifying Status "Q". QL reflects each lead's status at the time of the latest CRM upload.
- **Spend** comes from the Google Ads *Cost* column and the Meta *Amount spent (INR)* column.
- **Site visits, EOI, bookings** come from what is entered in *Visits & EOI*.
- **Target vs achieved** uses the media plan (₹13,00,000 · 983 leads · 386 QL · 152 site visits). "Due by today" spreads each target evenly across the plan period set in *Targets & settings* (default 26 Nov to 25 Dec 2026).
- Google campaigns are matched to CRM leads by campaign name. Meta leads come into the CRM without a campaign tag, so Meta campaigns show spend only.

## Privacy

`data/data.json` holds only daily counts: spend, number of leads by source, status and campaign. It holds no customer names, phone numbers or comments. In a public repository, though, anyone who finds the file can read it. The login hides the page; it does not lock the file. If that matters, use a private repository (GitHub Pages on a private repo needs a paid GitHub plan).

## Files

```
index.html               page shell and login
assets/core.js           file readers, merging, metric maths
assets/app.js            screens, uploads, publishing
assets/styles.css        styles
assets/vendor/           Chart.js and SheetJS (bundled, no CDN needed)
assets/img/              Ratnaakar and PropertyPistol logos
data/data.json           the published data (seeded with 25 Nov to 4 Dec 2026)
```
