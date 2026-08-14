# X-Eagle Privacy Policy

Effective date: 2026-08-15

X-Eagle is a client-side Chrome extension that lets a user send media from the currently open X, Instagram, or Xiaohongshu post to the user's local Eagle library. X-Eagle is not affiliated with X, Instagram, Meta, Xiaohongshu, or Eagle.

## Information handled

When the user activates X-Eagle on a supported page, the extension temporarily processes:

- the current page URL and the public post or note identifier;
- media URLs exposed by that post;
- the user's optional name prefix and Eagle tags;
- local import status and queued import tasks when Eagle is unavailable.

The extension does not read passwords, cookies, private messages, authentication tokens, browser history, or content from unsupported sites.

## How information is used

X-Eagle uses this information only to show its save control, identify the media in the selected post, preserve the original source URL, and import the selected media into Eagle. The extension stores settings, status, and retry tasks in Chrome's local or sync storage so the feature can work across restarts.

## Sharing and transmission

Selected media URLs, the original post URL, the generated filename, tags, and the relevant platform referer are sent only to the Eagle application running on the user's own computer at `localhost:41595` or `127.0.0.1:41595`. X-Eagle has no developer-operated analytics, advertising, account, or upload server and does not sell or share user data with third parties.

Eagle may fetch the selected media directly from the source platform in order to import it. That local Eagle transfer is necessary for the extension's single purpose.

## Retention and deletion

Settings, status, and pending retry tasks remain in Chrome storage until the user changes them, clears extension data, or uninstalls X-Eagle. Imported files and their metadata are controlled by the user's Eagle library.

## User responsibility

Users are responsible for confirming that they own or have permission to archive the media they save. X-Eagle does not bypass logins, paywalls, DRM, or access controls.

## Limited Use statement

X-Eagle's use of website content and page URLs is limited to providing the user-facing media archiving feature described in the Chrome Web Store listing and in the extension interface. The data is not used for advertising, profiling, credit decisions, or unrelated purposes, and is not made available for human review by the developer.

## Contact

For support or privacy questions, use the Issues page of the X-Eagle GitHub repository: https://github.com/cicicjy/x-eagle/issues
