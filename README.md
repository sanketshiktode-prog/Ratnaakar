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
| PropertyPistol sales team | `PistolSales` | `Sales@123` | Report tabs plus **Sales upload** (visits, VCM, EOI, bookings) |

Usernames are not case-sensitive. Passwords are.

## Daily routine (PropertyPistol)

1. Download the three files:
   - Google Ads: saved report **Ratnaakar Daily Spends Report** → Download → CSV
   - Meta Ads Manager: report **Ratnaakar Daily Report** → Export → .xlsx (or .csv)
   - CRM: the lead export for the project (CSV)
2. Sign in as `TeamPistol` → **Data & publish** → drop each file in its box. Each box confirms the dates and the spend it read. A file dropped in the wrong box is rejected with a reason.
3. Visits, VCM, EOI and bookings come from the sales team's upload (below). Use **Manual adjustments** only for corrections.
4. Check the Overall tab, then click **Publish**.

Re-uploading replaces only the dates and campaigns the new file covers (a campaign missing from the file keeps its earlier spend and is named in a warning), so uploading a 7-day report every day is fine.

### Creatives

A **creative** is one image or idea. The same creative often runs as several ads (different Ad IDs) across Demand Gen and Meta campaigns and ad sets, so the Creatives tab works on two levels:

- **By creative**: one card per creative with its total spend, leads, QL, CPL, CPQL and site visits across all its ads, a comparison table, and a breakdown by **platform, campaign, ad set or Ad ID**.
- **By ad ID**: every Ad ID with its own numbers. As `TeamPistol`, tick ads here and assign them to a creative.

Setting up (TeamPistol, needs the GitHub token saved under Data & publish; changes go live straight away):
1. *By creative* → **New creative**: give it a name and an image (JPG/PNG, resized and saved to `creatives/` in the repo).
2. *By ad ID (assign)* → tick every Ad ID that uses that creative → choose the creative → **Assign**.
3. Rename, replace the image or delete from the creative's card.

Data the tab needs:
- Google report columns: *Day, Campaign, Campaign type, Ad ID, Ad group ID, Cost*.
- Meta report columns: *Campaign name, Day, Ad ID, Ad set ID, Amount spent (INR)*.
- A lead is matched to its ad by the CRM ad ID (`ads_id`, or `utm_content` for Meta website leads); failing that by its ad group / ad set ID (`ads_group_id`, or `utm_term` for Meta) when that group or set ran one ad; failing that (Google only) by its campaign when the campaign ran one ad. Leads with none of these stay on "Ad not identified".
- Ad set names come from the CRM `ads_set_name`; where the CRM has no name (Meta today), the ad set ID is shown.

### Sales team routine

1. Sign in as `PistolSales` → **Sales upload** → choose the Ratnaakar sales sheet (.xlsx with *Visits* and *EOI* tabs; a *Booking* tab works too).
2. Check the preview: every row shows the platform it counts under. Rows are matched by **Lead Number** to the latest CRM dump (falls back to the sheet's Source column if the lead is not in the dump yet). Telecalling, newspaper, WhatsApp blast and other non-performance sources are shown as "Not counted".
3. Click **Publish to dashboard**. The first time on a computer, paste the GitHub token and tick Remember.

Dates that Excel saved with day and month swapped (4/12 read as 12 April) are corrected automatically and marked "fixed". Uploading the same sheet again does not double count: a lead counts once per type (site visit, VCM, EOI, booking) per date. Wrong rows can be removed from the "Uploaded so far" list.

Publishing from either login reads the live file first and merges, so a sales upload and a PropertyPistol data upload never overwrite each other.

### Publishing

**With a token (one click):** create a fine-grained token at GitHub → Settings → Developer settings → Fine-grained tokens. Give it access to this one repository only, with **Contents: Read and write**. Paste it in *Publish to GitHub* and tick "Remember". Owner and repository fill in by themselves when the site runs on github.io.

**Without a token:** click **Download data.json**, then on GitHub open the `data` folder → Add file → Upload files → drop it in → Commit.

Either way the Ratnaakar login shows the new numbers within about a minute.

Until you publish, your uploads and entries are saved only in the browser you used. The yellow bar shows that something is not yet published.

## How the numbers are counted

- **Channels**: only performance-marketing sources are reported. Website, Incoming_Call_whatsapp and WhatsApp count as Google Search. Google-Discovery counts as Demand Gen. Facebook counts as Meta. You can change this in *Targets & settings*.
- **Everything else** (AI calling, telecalling, WhatsApp blast, hoarding, OppDoc, brochure and any new source) is left out of every number.
- **Test leads** are dropped: status "Test Lead", or "test" in the customer name or dead-reason comment.
- **Leads** count by CRM *Created At Date*. **QL** = Lead Qualifying Status "Q". **TBD** = to be decided. QL reflects each lead's status at the time of the latest CRM upload.
- **Spend** comes from the Google Ads *Cost* column and the Meta *Amount spent (INR)* column.
- **Site visits, VCM, EOI, bookings** come from the sales upload, by D.O.V. date, plus any manual adjustments. Visit Status "Vcm" counts as VCM, anything else on the Visits tab as a site visit. CPSV uses site visits only.
- **Target vs achieved** compares everything achieved inside the plan period (set in *Targets & settings*, default 26 Nov to 25 Dec 2026) with the media plan: ₹13,00,000 · 983 leads · 386 QL · 152 site visits.
- Google campaigns are matched to CRM leads by campaign name. Meta leads come into the CRM without a campaign tag, so Meta campaigns show spend only.

## Privacy

`data/data.json` holds daily counts (spend, number of leads by source, status and campaign) and CRM lead numbers with their source, used to map the sales sheet. It holds no customer names, phone numbers, sales remarks or comments. In a public repository, though, anyone who finds the file can read it. The login hides the page; it does not lock the file. If that matters, use a private repository (GitHub Pages on a private repo needs a paid GitHub plan).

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
