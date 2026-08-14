# X-Eagle Roadmap

## Custom Mascot Kit

**Status:** Planned for a later release; not included in v3.5.1.

Let users replace the default cat with their own pet, object, or visual mark:

- upload one image in Settings;
- crop and preview it locally;
- remove the background and keep the main subject;
- adjust outline thickness and preview the three platform button icons;
- use the generated subject cutout for the success animation;
- apply the same custom mascot to X, Instagram, and Xiaohongshu.

### Technical direction

1. Keep image processing local in the extension. Store the small, processed assets in IndexedDB/local extension storage; keep only lightweight preferences in sync storage.
2. Generate a transparent subject PNG plus an outline asset from its alpha mask. The existing shared UI layer can inject the outline into all three platforms.
3. Start with a guided crop and automatic segmentation. Add a small erase/restore cleanup step for hair, whiskers, shadows, and difficult backgrounds.
4. Cache the generated assets and use a modest preview size (256–512 px) so button rendering stays fast.

### Acceptance criteria

- No image is uploaded to an X-Eagle server by default.
- A user can reset to the built-in cat at any time.
- The three platform icons share one generated outline while respecting the chosen stroke width.
- The success animation uses the same custom subject and remains readable at small sizes.
- The Settings page clearly explains local processing and storage.

### Feasibility

Upload, crop, storage, outline generation, and success-image replacement are high-feasibility. Fully automatic background removal is the main medium-complexity part; local segmentation is practical, but fine hair and irregular edges need a cleanup control for consistently good results.
