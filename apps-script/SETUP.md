# Set up Varro Leads

The phone app stays on GitHub Pages. Leads are saved in a Google Sheet you own. Zoho is updated from that sheet. You do not put passwords in the website files.

Do these steps in order. The app already shows **Lead backend not set up** until the last website step is done.

## 1. Create the Google Sheet

1. Open [Google Sheets](https://sheets.google.com) while signed in as the Varro owner account.
2. Create a blank spreadsheet.
3. Name it **Varro Leads**.
4. Leave the first tab as is. The script adds a tab named **Leads** and the column headers the first time a lead is saved.

## 2. Add the script

1. In the sheet, choose **Extensions**, then **Apps Script**.
2. Delete any code in `Code.gs`.
3. Paste the entire `Code.gs` file from the `apps-script` folder in this project.
4. Click the gear (**Project Settings**). Check **Show "appsscript.json" manifest file in editor**.
5. Open `appsscript.json` and replace it with the file of the same name from this project.
6. Click **Save**.

At the top of `Code.gs`, the `ZOHO` block chooses the Zoho module and field names. It is set to **Leads**. Change that block only if you move to Contacts or rename fields. You do not need to change it for the first setup.

## 3. Script properties

1. In Apps Script, click the gear (**Project Settings**).
2. Under **Script properties**, add these:

| Property | What to put |
| --- | --- |
| `ALLOWED_DOMAIN` | `varrorestoration.com` |
| `ALLOWED_EMAILS` | Extra Gmail or other addresses, separated by commas. People at the domain above are already allowed. |
| `OAUTH_CLIENT_ID` | The client id from step 4. It ends in `.apps.googleusercontent.com`. |
| `ZOHO_CLIENT_ID` | From the Zoho self client in step 6. |
| `ZOHO_CLIENT_SECRET` | From the same Zoho client. |
| `ZOHO_REFRESH_TOKEN` | From step 6. |
| `ZOHO_ACCOUNTS_URL` | `https://accounts.zoho.com` |
| `ZOHO_API_URL` | `https://www.zohoapis.com` |

You can add the Zoho rows after the website is already saving leads. The sheet still keeps every lead if Zoho is empty or down.

## 4. Create the Google sign-in client

Reps sign in with Google. The script checks that sign-in. This client id is not a password. It is safe to put in the website config.

1. Open [Google Cloud Console](https://console.cloud.google.com/) with the same owner account.
2. Create a project, or use the one that already holds the Solar API key.
3. Go to **APIs & Services**, then **OAuth consent screen**. Choose **External** if it asks. Add the app name **Varro Hail Map**. Add your email as the support email. Add the scope `openid`, `email`, and `profile` if it asks for scopes. Add the rep emails as test users while the app is in testing.
4. Go to **Credentials**, then **Create credentials**, then **OAuth client ID**.
5. Application type: **Web application**.
6. Name: **Varro Hail Map**.
7. **Authorized JavaScript origins**: add `https://fantastiiiico.github.io`. Add `http://localhost:8765` only if you test on a computer.
8. Create it. Copy the **client ID**.
9. Paste that client id into the script property `OAUTH_CLIENT_ID`.

## 5. Deploy the web app

1. In Apps Script, click **Deploy**, then **New deployment**.
2. Click the gear next to **Select type** and choose **Web app**.
3. Execute as: **Me** (the owner).
4. Who has access: **Anyone**. The script still rejects anyone who is not signed in with an allowed Google account. "Anyone" only means the phone can reach the script.
5. Click **Deploy**. Approve the permissions it asks for (it needs the spreadsheet and the right to call Google and Zoho).
6. Copy the **web app URL**. It ends in `/exec`.

If you change the script later, deploy a **new version** of the same web app. Do not copy a new URL unless you mean to switch.

## 6. Zoho self client (US)

Do this in the Zoho account that should receive the leads. US accounts use `accounts.zoho.com` and `www.zohoapis.com`.

1. Open [Zoho API Console](https://api-console.zoho.com/).
2. Click **Add client**, then **Self Client**.
3. Click **Create**. Copy the **Client ID** and **Client Secret** into the script properties.
4. Open the **Generate Code** tab. Scope: `ZohoCRM.modules.ALL`.
5. Set the duration, then click **Create**. Copy the code immediately. It expires quickly.
6. Exchange the code for a refresh token. On a computer, run this in a terminal, with your real id, secret, and code:

```bash
curl -X POST "https://accounts.zoho.com/oauth/v2/token" \
  -d "grant_type=authorization_code" \
  -d "client_id=YOUR_CLIENT_ID" \
  -d "client_secret=YOUR_CLIENT_SECRET" \
  -d "code=YOUR_CODE"
```

7. From the answer, copy `refresh_token` into the script property `ZOHO_REFRESH_TOKEN`. Do not put the refresh token in the website.

The script looks for an existing Zoho lead in this order: phone (digits only), then email, then street plus ZIP. It can also match a lead whose Description contains `Sheet Row ID:` and this row's id. When it finds a lead, it updates that record instead of creating another one. If Zoho is down, it writes the error on the sheet row and tries again 15 minutes later. The sheet row is never deleted.

Lead Source is sent only as **Door Knock**, **Referral**, or **Nextdoor**. Those are the picklist values in Zoho. `sourceFallback` is off, so the script does not rename them. Thumbtack is never sent.

Pay path is sent to Zoho as **Insurance Claim** or **Cash Bid**. Undecided is left blank. A new lead starts at Look Phase **Lead**. An existing lead keeps its current phase.

Rep name, storm date, hail size, roof complexity, and the sheet row id are written into the standard Description field, between `[Varro]` and `[/Varro]`. You do not create custom fields. If someone typed other notes in Description, the next sync replaces only that block and leaves the rest of the text.

## 7. Turn on the 15-minute Zoho run

1. In Apps Script, select the function **installZohoTrigger** in the toolbar.
2. Click **Run**. Approve the permissions.
3. Click the clock icon (**Triggers**). You should see `syncUnsyncedToZoho` set to every 15 minutes.

## 8. Tell the website where to send leads

1. In this project, open `leads-config.js` at the root.
2. Put the web app URL in `VARRO_LEADS_URL`.
3. Put the OAuth client id in `VARRO_OAUTH_CLIENT_ID`.
4. Commit and push that file, then wait for GitHub Pages to update.

Those two values are not passwords. The refresh token and the Zoho secret stay in Script properties only.

## 9. Check it

1. Open the hail map on a phone, signed in to Chrome with an allowed Google account.
2. Open **Settings** (the gear). Under **Leads**, tap **Sign in with Google**.
3. Save a test lead from Canvass.
4. The badge should say **saved to Varro**.
5. The **Leads** tab in the sheet should have one row. Run `syncUnsyncedToZoho` once by hand if you do not want to wait 15 minutes. The Zoho id column fills in when Zoho accepts the row.

If the badge says **Lead backend not set up**, the website config is still empty. If it says **waiting to sync**, the phone has the lead queued and will send it after you sign in or come back online. Personal details are not kept in the phone's long-term storage after the sheet confirms the save.
