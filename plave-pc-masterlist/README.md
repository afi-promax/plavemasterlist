# PLAVE photocard masterlist

Track your PLAVE album photocards: which cards you pulled, which album and shop
each one came from, your spares, and what you still need. Starts with HYPERDRIVE.

**Your list is saved online.** Every change uploads within a second or two, and
every phone and computer where you enter the password shows the same list.
The button at the top right always tells you where things stand:

- **Saved** (green): everything is online.
- **Saving**: uploading your latest change.
- **Offline** (yellow): no signal. Changes are kept on this device and upload by themselves when you’re back.
- **Not saved** (red): the server had a problem. The site keeps trying; tap it to try now.
- **Not set up** (red): this copy was uploaded without its online part. See step 4.

Password: `namyejun`

---

## Set it up (one time, about 10 minutes, on a computer)

Online saving needs a small piece of server code. Netlify only runs it when the site
comes from GitHub, so dragging the folder onto Netlify won’t work anymore.
Both accounts are free.

### 1. Make a GitHub account
Go to https://github.com/signup and sign up.

### 2. Make a private repository
Click **+** (top right) > **New repository**. Name it `plave-masterlist`,
choose **Private**, and click **Create repository**.

### 3. Upload the files
On the new repository page, click the link **uploading an existing file**.
Unzip `plave-pc-masterlist.zip`, open the `plave-pc-masterlist` folder, select
**everything inside it** (`README.md`, `netlify.toml`, `package.json`, `package-lock.json`, and the
`netlify` and `site` folders) and drag it onto the page. Wait until every file is
listed, then click **Commit changes**.

### 4. Connect it to Netlify
To keep your current link (recommended):
open your site in Netlify > **Project configuration** > **Build & deploy** >
**Link repository** (it may say “Link to Git”) > **GitHub** > allow access >
pick `plave-masterlist`. Leave every build setting empty and click **Deploy**.

Or start fresh with a new link: **Add new project** > **Import an existing project** >
**GitHub** > pick `plave-masterlist` > **Deploy**.

### 5. Check it works
Open the site and enter `namyejun`. The button at the top right should turn
green and say **Saved**. Open the site on your phone too: same list.

---

## Getting back your old list

The old version saved only inside the browser where you used it, at that exact link.

- **If you linked your existing site in step 4**, the link stays the same. Open the site
  on the phone or browser where you originally logged your cards (including a Home Screen
  icon if you used one). Anything still saved there uploads automatically and joins your
  online list.
- **If your old list is at a different link** (for example an older Netlify site), open
  that old link on the device where you logged everything, open the menu (top right),
  tap **Save a backup**. Then open the new site > menu > **Add from a backup**.
  Adding a backup never removes anything already logged.

---

## Updating the site later (new albums, fixes)

Change files on GitHub, not on Netlify: open the file on GitHub, click the pencil,
edit, **Commit changes**. Or **Add file** > **Upload files** to replace a file.
Netlify updates the site by itself within a minute.

**Don’t drag the folder onto Netlify again.** That publishes a copy without online
saving, and the site will tell you it’s “Not set up”.

On Netlify’s current free plan every update uses credits: 300 a month, and each update
costs 15, so about 20 updates a month. Put several changes into one upload when you can.
Logging cards doesn’t count as an update. If the credits run out, Netlify pauses the site
until the next month starts; your list is not deleted.

## Adding the next album

Edit `site/data/albums.js`. Copy the template at the bottom, fill in the versions and
card sets, and commit. Each album gets its own tab. Never change an album’s `id` or a
card set’s `id` after you start logging, because that’s how your cards are matched.

## Change the password

In Netlify: **Project configuration** > **Environment variables** > **Add a variable**.
Key: `MASTERLIST_PASSWORD`, value: your new password. Then **Deploys** > **Trigger deploy**.
Every device will ask for the new password. Anything logged on a device but not yet
saved is kept and uploads once you’re back in.

## Safety nets

- **Earlier versions** (menu): the site keeps your list from every hour you change it,
  plus a copy right before any Clear or Go back, for 30 days. Going back to one replaces
  the list on every device, and the version you left is kept too.
- **Save a backup** (menu): a file you keep yourself, photos included.
- **Lock this device** (menu): for shared phones or computers. Signs out and removes the
  copy kept on that device. Your list stays online.

Your list is stored with your Netlify site (Netlify Blobs). Deleting the site in Netlify
deletes the list, so save a backup first if you ever do that.

## Card photos

Tap a card > **Add photo**. Photos upload with your list and show on every device.

To use your own image files instead, put them in a folder such as
`site/images/hyperdrive/`, name each after the card id, and set
`imageFolder: 'images/hyperdrive/'` in `site/data/albums.js`.

HYPERDRIVE card ids:

- starshard-yejun, starshard-noah, starshard-bamby, starshard-eunho, starshard-hamin
- unit-01 … unit-10
- group-01, group-02
- solo-1-yejun … solo-1-hamin, solo-2-yejun … solo-2-hamin, solo-3-yejun … solo-3-hamin
- drawing-, doodle-, clear-, instant-, lenticular- + member (for example `doodle-bamby`)
- lyric-yejun … lyric-hamin

## Files

- `site/` the website: `index.html`, `app.js`, `styles.css`, `data/albums.js` (albums and cards)
- `netlify/functions/masterlist.mjs` online saving and the password check
- `netlify.toml`, `package.json` tell Netlify how to run it


