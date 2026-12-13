# Muhilan M — Portfolio

This folder contains the full Vercel project. The public homepage builds from initial.json and assets/photo.jpg. The contact form uses the existing Web3Forms public access key in assets/site.js.

## Deploy on Vercel

1. Extract the ZIP. Upload the contents together to the root of your GitHub repository. Keep api, assets and templates as folders. The package.json and vercel.json files belong at the top level. Do not upload a filled .env or any Firebase private key.
2. In Vercel, use the Other preset with root directory ./ and Node.js 24. Leave build and output overrides disabled. The included vercel.json runs node build-portfolio.mjs and publishes dist.
3. Commit to the connected production branch or deploy from Vercel. Open the production address when it shows Ready. The homepage works without Firebase.
4. If upgrading the old SQLite version, the old access.json, firebase-config.json, server.mjs, app.mjs, content.mjs and test.mjs are unnecessary. Keep a private backup of local data before retiring that version. This project does not migrate SQLite data.

## Enable admin edits

Keep existing Vercel Production variables if already configured. The blank .env.example lists their names.

- ADMIN_EMAILS holds the three approved Google email addresses separated by commas. Use no more than three.
- ADMIN_PIN holds a new six-digit code. Avoid reusing a previously shared code.
- FIREBASE_API_KEY and FIREBASE_APP_ID come from Firebase Project settings → General → Your apps → Web app.
- FIREBASE_SERVICE_ACCOUNT_JSON holds the entire service account JSON. Paste it directly in the Vercel variable value. Keep it private.

In the same Firebase project, enable Google under Authentication → Sign-in method, add your Vercel hostname under Authentication → Settings → Authorized domains, and create the default Firestore database in production mode. Use a dedicated project and deny direct client reads and writes. Only the server needs Firestore access. Redeploy after changing environment variables.

Enter the six digits in Pair with me, then sign in with an approved Google account. The editor saves changes to Firestore. Reload the homepage to verify. If the API is down, slow, or the visitor interacts before updates load, the public page uses the built-in copy. Keep initial.json and the portrait current for that fallback. A ZIP of the source excludes live Firestore data and private settings.

## Local preview

Use Node.js 24 and run these commands from the extracted folder.

```sh
npm ci
npm test
npm start
```

Open http://127.0.0.1:3000. The local preview is for checking the public portfolio. Use the HTTPS deployment for full Google sign-in and secure session cookies. Run npm run build to regenerate dist. If a function fails, open the Vercel project Logs tab and reload the site to see runtime errors.
