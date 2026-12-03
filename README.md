# StudyRoom for Canvas — Website

Static SPA landing page, Privacy Policy (`privacy.html` and `#/privacy`), and Legal notice (`#/legal`) for StudyRoom for Canvas, ready for GitHub Pages.

## Deploy to `https://maxdahal.github.io/studyroom/`

1. Create a new **public** GitHub repository named `studyroom` at `https://github.com/new` (leave it empty with no README/license).
2. Push this folder:
   ```bash
   cd ~/Desktop/Projects/studyroom-site
   git remote add origin git@github.com:maxdahal/studyroom.git
   git push -u origin main
   ```
3. In GitHub repo **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
4. Once deployed (about 30 seconds):
   - Website: `https://maxdahal.github.io/studyroom/`
   - Chrome Web Store Privacy Policy URL: `https://maxdahal.github.io/studyroom/privacy.html`

## Update store & support links

Edit `CONFIG` at the top of `app.js` to set your live `CHROME_STORE_URL` and `COFFEE_URL`, then commit and push to `main`.
