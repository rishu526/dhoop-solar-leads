# Dhoop Rooftop: solar leads

A website for a rooftop solar company. Visitors see how many panels their roof needs, then book a visit. The sales team gets each enquiry scored, sorted and ready to call.

The company is made up for the demonstration.

![Website](docs/website.png)

![Team page](docs/team.png)

![n8n workflow](docs/n8n-workflow.png)

## What it does

### For the visitor

- Moves a slider for the electricity bill and picks the free roof space. Panels appear on the drawing, and the price, saving and payback time change at once.
- Books a roof visit and gets a lead number and the time by which the team will call.

### For the sales team, at `/team`

- Sees every lead under New, Contacted, Site visit, Won or Lost.
- Sees which calls are late and what the open leads are worth.
- Opens a lead to call, add notes and move it to the next stage.
- Searches, and downloads the list as a CSV file.

### What n8n does by itself

- Works out the solar system and scores the lead out of 100 from the bill, roof owner, timing and roof type.
- Sets the call deadline: 2 hours for hot, 24 for warm and 72 for cool.
- Saves the lead and answers the website.
- Tells sales on Slack about hot leads and emails the customer, once you connect those accounts.
- Every morning at 9:00, posts the list of people to call.

## How the parts fit together

```text
Visitor or team  ->  website on Vercel  ->  api/desk.js  ->  n8n workflow  ->  n8n data table
                                            (keeps the key secret)          ->  Slack and Gmail
```

With no settings, the site runs as a **demo**: it uses sample records and keeps new ones in the visitor's own browser. A bar at the top says so. Once the three settings below are in place, it uses n8n.

## 1. Put it on GitHub

1. On github.com choose **New repository** and name it `dhoop-solar-leads`.
2. Choose **uploading an existing file**, drag in everything from this folder, then **Commit changes**.

Or from a terminal in this folder:

```bash
git init -b main
git add .
git commit -m "First version"
git remote add origin https://github.com/YOUR-NAME/dhoop-solar-leads.git
git push -u origin main
```

## 2. Put it on Vercel

1. Log in to vercel.com with GitHub.
2. Choose **Add New**, then **Project**, and import `dhoop-solar-leads`.
3. Leave the build settings as they are and choose **Deploy**.

The demo is now live. The team page is at `/team`. Every later change you push to GitHub goes live by itself.

Vercel's free Hobby plan is for personal, non-commercial use. A site for a business needs the Pro plan.

## 3. Connect n8n

Vercel cannot run n8n. Use n8n Cloud, or n8n on a server with HTTPS.

1. In n8n, create a data table with three text columns: `ref`, `status` and `data`.
2. Create a workflow, open the **⋯** menu, choose **Import from File** and pick `n8n/workflow.json`.
3. Open the data table and copy the ID from the end of its web address. Paste it into the **Settings** step.
4. Open the **Website and Team Page** step and create a **Header Auth** credential. Name: `x-api-key`. Value: a long random key.
5. Activate the workflow (newer versions say **Publish**) and copy the step's **Production URL**.
6. In Vercel, open the project's **Settings**, then **Environment Variables**, and add:

| Name | Value |
| --- | --- |
| `N8N_WEBHOOK_URL` | the Production URL, ending in `/webhook/dhoop-leads` |
| `N8N_KEY` | the same key as in step 4 |
| `TEAM_PASSCODE` | a long passcode for the team page |

7. Redeploy the project. The demo bar disappears and the team page asks for the passcode.

If you host n8n yourself with its built-in SQLite database, set `DB_SQLITE_POOL_SIZE=4`, as in `n8n/docker-compose.yml`. Without it, records that arrive at the same moment can fail to save.

Slack and Gmail are switched off in the workflow. To use one, open the grey step, connect your account, check the channel or text, then right-click the step and choose **Activate**.

## Run it on your computer

You need Node.js 22.9 or later. There is nothing to install.

```bash
npm run dev
```

Open http://localhost:3000. To connect n8n, copy `.env.example` to `.env` and fill it in.

## Make it yours

- **Company name and words:** `public/index.html`
- **Electricity price, panel size, price per kW:** `settings` at the top of `public/js/rules.js`
- **Colours:** the first lines of `public/css/base.css`

If you change `settings` or the scoring, make the same change in the code steps of the n8n workflow. They hold a copy.

The prices and savings are sample figures. Replace them with the installer's own before real customers see them.

## Before real customers use it

- Add a privacy notice that says what you keep and for how long.
- Everyone on the team shares one passcode. Change it when somebody leaves.
- Turn on Vercel's firewall rate limiting for `/api/desk` to slow down spam and passcode guessing.
- Never commit `.env`.

Built and tested with n8n 1.123.112. Fonts are under the SIL Open Font License; see `public/fonts`.
