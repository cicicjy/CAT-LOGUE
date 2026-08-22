# X-Eagle Privacy Policy

Effective date: 2026-08-15

X-Eagle is a client-side Chrome extension that lets a user send media from the currently open X, Instagram, or Xiaohongshu post to the user's local Eagle library. X-Eagle is not affiliated with X, Instagram, Meta, Xiaohongshu, or Eagle.

## Information handled

When the user activates X-Eagle on a supported page, the extension temporarily processes:

- the current page URL and the public post or note identifier;
- media URLs exposed by that post;
- the user's optional name prefix and Eagle tags;
- an optional pet photo the user uploads in Settings (cropped, segmented, and stored only in Chrome's local storage on the user's device; never uploaded or transmitted);
- on first use of the AI cut tool, a public U2-Net segmentation model (~4.5 MB) is downloaded from a CDN and cached locally; this is a public model file, not user data;
- local import status and queued import tasks when Eagle is unavailable;
- when Eagle is not running, the selected media file is downloaded to the destination the user configured (a folder chosen in Settings, or Chrome's Downloads folder) so the save still works without Eagle.

The extension does not read passwords, cookies, private messages, authentication tokens, browser history, or content from unsupported sites.

## Permissions

X-Eagle requests only the permissions its features require:

- `activeTab`: Used only for the full-screen celebration that plays on the active tab after a successful save. After the user clicks the save button, X-Eagle plays a short, transparent full-screen animation of the user's pet. If the active tab does not already have X-Eagle's content script (for example, the user is on an unsupported site), the `activeTab` permission lets the extension inject a small self-contained animation player into that tab for that one occasion. It grants temporary, one-time access to the current tab only, triggered solely by the user's own click.
- `downloads`: Powers the built-in fallback for users without Eagle. When Eagle is not running, clicking the save button downloads the post's media instead of failing: files are saved to a folder the user picks once in Settings, or to Chrome's Downloads folder (optionally opening the system Save As dialog each time). The permission is exercised only when the user clicks the save button while Eagle is unavailable.
- `scripting`: Used together with `activeTab` to play the full-screen celebration. When a save succeeds and the active tab has no X-Eagle content script, the extension injects `rain_player.js` — a small, self-contained animation player — into that tab. Injection targets only the current active tab, happens only in response to the user's click, and the injected script is removed automatically when the animation finishes.
- `storage` and `alarms`: store settings/status/pending tasks in Chrome storage and retry pending local imports once per minute while Eagle is unavailable.
- Host access (supported sites, media CDNs, and the local Eagle API): adds the save button and reads the selected post's public media fields; fetches the selected media only for the no-Eagle download fallback; sends the selected media URL and source metadata to the Eagle desktop app on the user's own computer.

## How information is used

X-Eagle uses this information only to show its save control, identify the media in the selected post, preserve the original source URL when importing to Eagle, and either import the selected media into Eagle or save it to the user's configured local download destination. The extension stores settings, status, retry tasks, and the selected folder handle locally so the feature can work across restarts.

## Sharing and transmission

When Eagle import is used, selected media URLs, the original post URL, the generated filename, tags, and the relevant platform referer are sent only to the Eagle application running on the user's own computer at `localhost:41595` or `127.0.0.1:41595`. X-Eagle has no developer-operated analytics, advertising, account, or upload server and does not sell or share user data with third parties.

Eagle may fetch the selected media directly from the source platform in order to import it. That local Eagle transfer is necessary for the extension's single purpose.

When Eagle is not running and the user's fallback setting is active, the selected media file is instead downloaded to the user's own computer — a folder chosen once in Settings, or Chrome's Downloads folder. It is never sent to any server operated by the developer.

## Retention and deletion

Settings, status, and pending retry tasks remain in Chrome storage until the user changes them, clears extension data, or uninstalls X-Eagle. Imported files and their metadata are controlled by the user's Eagle library.

## User responsibility

Users are responsible for confirming that they own or have permission to archive the media they save. X-Eagle does not bypass logins, paywalls, DRM, or access controls.

## Limited Use statement

X-Eagle's use of website content and page URLs is limited to providing the user-facing media archiving feature described in the Chrome Web Store listing and in the extension interface. The data is not used for advertising, profiling, credit decisions, or unrelated purposes, and is not made available for human review by the developer.

## Contact

For support or privacy questions, use the Issues page of the X-Eagle GitHub repository: https://github.com/cicicjy/x-eagle/issues
