# CAT·LOGUE Privacy Policy

Effective date: August 30, 2026

CAT·LOGUE is a Chrome extension for archiving accessible images and videos from supported social posts to the Eagle desktop app on the same computer or to a local download destination selected by the user.

CAT·LOGUE is an independent project and is not affiliated with the services or desktop app it supports.

## Single purpose

CAT·LOGUE handles website content and page URLs only to provide its user-facing media-archiving workflow: showing an archive button on supported posts, identifying media in the post selected by the user, and saving that media to the local desktop app or the user's computer.

## Data CAT·LOGUE handles

### Supported-page and post data

While a supported site is open, CAT·LOGUE temporarily inspects relevant page data and public-post or timeline API responses made available to that browser session. It uses this data to locate post identifiers, source URLs and accessible image or video URLs and to place the archive button next to eligible posts. Response hooks are limited to post-media response shapes and exclude direct-message and inbox endpoints. CAT·LOGUE does not process personal communications.

This processing occurs in the browser. Full page or API responses are not written to persistent extension storage or sent to the developer. Small in-memory media records are cleared when the tab is closed or reloaded.

### Data used for a requested save

After the user clicks the archive button, CAT·LOGUE processes:

- the selected post's source URL and identifier;
- accessible image or video URLs and media type;
- a generated filename, optional filename prefix and optional desktop-library tags;
- the relevant platform referer needed to retrieve the selected media.

When the desktop app is unavailable and the user selected **Wait for Eagle**, the information required to retry that requested save may remain in a local retry task until it succeeds or is removed.

### Settings and local files

- Filename prefix, tags and unavailable-app behavior are stored with `chrome.storage.sync`. Depending on Chrome settings, the browser may sync these preferences through the user's signed-in Chrome profile.
- Import status and retry tasks are stored in `chrome.storage.local` on the user's device.
- A local download-directory handle chosen by the user is stored in the extension's IndexedDB storage. The handle gives CAT·LOGUE access only to the directory selected by the user, subject to browser permission controls.
- An optional pet photo is processed into resized cutout assets and stored in `chrome.storage.local`. The source photo and processed assets are not uploaded by CAT·LOGUE.

### Background removal

The optional U2-Net ONNX model, ONNX Runtime JavaScript and required WebAssembly files are packaged inside the extension. When the user chooses **Upload & AI cut**, inference runs in the extension context. The pet photo and model input are not sent over the network.

## How data is used

CAT·LOGUE uses the data described above only to:

- identify media in supported posts and show the archive control;
- import user-selected media into the desktop app while preserving its source URL;
- download user-selected media to the configured local destination;
- retry a user-requested import when queue mode is selected;
- store settings and optional pet customization;
- run optional on-device background removal and its preview animation.

CAT·LOGUE does not use this data for advertising, profiling, analytics, market research, credit decisions or any unrelated purpose.

## Network destinations and disclosure

CAT·LOGUE may communicate with the following destinations only as needed for the disclosed features:

- **The supported social platform and its media CDN:** to inspect accessible public-post data in the current browser session and, for a local download, retrieve media selected by the user. External platform and CDN requests use HTTPS.
- **Eagle on the same computer:** selected media URLs, source URL, generated filename, tags and required referer metadata are sent to `http://localhost:41595` or `http://127.0.0.1:41595`. These are local loopback addresses, not internet servers. The desktop app may then retrieve the selected media from its source platform to complete the import.
- **Chrome Sync:** Chrome may sync preferences stored in `chrome.storage.sync` according to the user's browser and account settings.

CAT·LOGUE has no developer-operated analytics, advertising, account, telemetry or upload server. The developer does not receive page URLs, post content, media URLs, pet photos, settings, library data or downloaded files.

CAT·LOGUE does not sell user data. It does not share or transfer user data except where necessary to perform the user-requested workflow described in this policy, comply with applicable law, address security or abuse, or complete another transfer permitted by the Chrome Web Store User Data Policy.

## Data CAT·LOGUE does not request

CAT·LOGUE does not request Chrome's cookies, identity, history, geolocation, payment or browsing-history APIs. It does not ask for passwords or payment information. It does not inspect personal messages or inboxes and does not attempt to bypass logins, paywalls, DRM or access controls.

## Retention and deletion

- In-memory supported-post records are cleared when the relevant tab is closed or reloaded.
- Completed retry tasks are removed. Pending tasks remain in local extension storage until they succeed, extension data is cleared or the extension is uninstalled.
- Pet assets remain in local extension storage until the user selects **Restore default**, clears extension data or uninstalls CAT·LOGUE.
- Settings remain in Chrome storage until the user changes them, clears extension data or removes the extension. Synced-setting retention is also governed by Chrome Sync settings.
- The selected directory handle remains in extension IndexedDB until it is replaced, extension data is cleared or CAT·LOGUE is uninstalled. Browser or operating-system controls may revoke access sooner.
- Files imported into the desktop app or downloaded to the computer are controlled by the user and are not deleted when CAT·LOGUE is removed.
- The packaged background-removal model and runtime contain no user data and are removed with the extension.

Users can remove stored extension data by restoring the default pet where applicable, clearing the extension's data in Chrome, or uninstalling the extension. Files already saved to the desktop app or disk must be managed in those destinations.

## Security

All external network requests initiated by CAT·LOGUE use HTTPS. The only HTTP connection is to the local desktop API on the same computer. Executable JavaScript, WebAssembly and the background-removal model are packaged inside the extension. Pet processing runs in the extension context, and generated assets stay in local extension storage.

No method of storage or transmission is guaranteed to be completely secure, but CAT·LOGUE limits access and retention to what is required for the disclosed features.

## User responsibility

Users are responsible for confirming that they own or have permission to archive the media they save.

## Chrome Web Store Limited Use disclosure

CAT·LOGUE's use of information received from Chrome APIs and supported websites complies with the Chrome Web Store User Data Policy, including its Limited Use requirements:

- **Allowed use:** data is used only to provide or improve the disclosed single-purpose media-archiving features.
- **Allowed transfer:** data is transferred only when necessary to provide those features, comply with applicable law, address security or abuse, or complete another transfer permitted by policy.
- **Advertising prohibition:** data is not used or transferred for personalized, retargeted or interest-based advertising.
- **Human access prohibition:** the developer does not allow humans to read user data except with the user's specific consent for support, when necessary for security, to comply with law, or after aggregation and anonymization for a permitted internal operation.

## Changes to this policy

If CAT·LOGUE's data practices materially change, this policy and the Chrome Web Store disclosures will be updated before the new practices are introduced. The effective date at the top identifies the latest revision.

## Contact

For support or privacy questions, use the CAT·LOGUE GitHub Issues page:

https://github.com/cicicjy/CAT-LOGUE/issues
