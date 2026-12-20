# Pinraft

Sketch a flow, link the screens and send someone a single HTML file they can play **and edit offline**.

[React SDK](https://github.com/pinraft/pinraft-sdk) · [Collaboration server](https://github.com/pinraft/pinraft-server) · [简体中文](README.zh-CN.md) · MIT · Alpha

![Three editable frames from the Alpine Club trip planner connected on the Pinraft canvas](docs/board.png)

## Open a board without installing anything

[Download the standalone HTML from GitHub Releases](https://github.com/pinraft/pinraft/releases). Open the HTML attachment in a modern desktop browser. It works offline. Use Ctrl/⌘ S to keep your edits in a new file. For automatic local saves or collaboration, use the options below.

Open the **Pinraft** menu for a blank board or choose **Templates**. The gallery includes a retrospective, project board, branching flow and clickable trip prototype. All shapes, cards and connectors are editable.

![Four board templates with editable cards and connectors](docs/templates.png)

## Try it locally

With Node.js 22.18+ or 24, run the following in this checkout.

~~~sh
npm ci
npm run dev
~~~

Open [localhost:4100](http://127.0.0.1:4100). The app works without an account or a backend. The build also produces **dist/index.html**, which you can open directly in a modern browser.

1. Choose **Present** and follow the Alpine Club trip from discovery to a trail pass.
2. Return to the canvas. Double-click a title to change it. Select a button and change its color to restyle all three buttons.
3. Choose **Link to object** and select a different frame. Play the flow again.
4. Choose **Export → Editable HTML**. Open the downloaded file with the network disconnected and keep editing. Save another copy with Ctrl/⌘ S.

Only open executable HTML from trusted authors. Exchange plain **.pinraft** data with others when you want to open a document inside your own installation. An export includes the entire current board and its embedded images. It omits room credentials, undo history and the collaboration log.

## Self-host with collaboration

~~~sh
git clone https://github.com/pinraft/pinraft.git
cd pinraft
docker compose up -d --build --wait
~~~

Open [localhost:4100](http://127.0.0.1:4100) and choose **Share → Open shared copy**. Open the same link in another browser. The original local board stays separate. Anyone with the link can edit the copy. Save the link to revisit that room.

The SDK and sync service are pinned to public Git commits. The initial build needs network access. Compose exposes only the web service on loopback. SQLite lives in the boards volume. Run `docker compose down` to stop without deleting it. For shared deployments read the [server security notes](https://github.com/pinraft/pinraft-server#deployment-boundary) first. Use TLS and access control. This alpha is intended for trusted collaborators.

## Draw and organize

| Action | How |
| --- | --- |
| New board, reopen a local board or import a file | Pinraft menu |
| Move around | Space + drag, hand tool or trackpad |
| Zoom to fit | 1 |
| Add a sticky, text, frame or button | N, T, F or B, then click or drag |
| Rectangle, ellipse or pen | R, O or P |
| Connect objects | L, click a source and a destination |
| Multi-select | Shift + click or drag a selection box |
| Make a grid or a flow diagram | Select top-level objects and use the arrangement tools |
| Add a table | Paste tab-separated cells. Double-click to edit |
| Batch-create notes | Paste several short lines |
| Undo, redo, duplicate | Ctrl/⌘ Z, Ctrl/⌘ Shift Z, Ctrl/⌘ D |

## Storage and limits

Browser boards use IndexedDB on this device and origin. Wait for **Saved** before closing. Clearing site data removes local boards. File mode relies on explicit downloads. Shared rooms use Loro over WebSocket and report **Live** after synchronization. Keep backups of important work.

This alpha supports basic frame layout, button links and nested frames. Images are inline, up to 3.5 MB each. Room snapshots including their history must fit in 16 MiB. SVG and PNG approximate the editor's appearance. Text wrapping and custom components can differ. The app does not import other editors' project files.

## Develop

The editor is provided by [@pinraft/react](https://github.com/pinraft/pinraft-sdk). This repository owns the sample board, local persistence, share flow, single-file bundling and same-origin proxy. To run browser tests, start the app, run `npx playwright install chromium` and `npm test`. Set SYNC=1 to include the two-browser reconnect test against the Compose stack.

Please see [CONTRIBUTING.md](CONTRIBUTING.md). The application and generated sample illustrations are MIT licensed. Third-party notices are included in the standalone HTML.

## More canvas controls

- Start in hand mode. Click an object to inspect it, drag to move the viewport, or press V to switch to selection. Right-drag pans without opening a menu. Right-click for actions.
- Choose a color with N. Stickies come in S, M and L sizes. The Stack tool dispenses more notes. F opens the frame picker with document, screen and slide presets.
- Use Ctrl/⌘ G to group, Ctrl/⌘ Shift G to ungroup and Ctrl/⌘ Shift L to lock. Hold Alt while dragging to duplicate. Drag a corner to resize and the round handle to rotate.
- Use the view menu for a line grid, dot grid or plain paper, snapping, object dimensions and the minimap. M toggles the minimap. Ctrl/⌘ 0 resets zoom.
- Rename and add pages from the page menu. JSON and editable HTML contain every page. Static image export uses the active page. Update all collaborators to the same alpha before editing new shape types together.

## Design and persistence

Select an object and open Properties to edit coordinates, dimensions, fill, type size and opacity. Use frame properties to tune auto layout padding and spacing. Create an instance to share presentation properties, edit a field on the instance to override it, then reset overrides or detach it. Layer visibility is controlled by the eye icon. Hidden layers are included in editable files.

This version uses the SDK's pinraft.board/1 contract in editable JSON, offline HTML, the local graph cache and server records. Existing v1 documents remain importable. IndexedDB stores the graph alongside its collaboration checkpoint in one transaction. SQLite stores typed entities and relations with the same checkpoint. Close older tabs before upgrading. Keep collaborators on the same version.

### Editing tips

- Double-click a pen stroke to reshape it. Drag the small handles between points to insert a vertex and Alt-click a point to remove it. Drag the purple handles on linked objects to change either end.
- Double-click a photo to crop it. Editable files and SVG retain the source image, including hidden pixels.
- Double-click a cell to edit. Use Tab, Shift+Tab or Enter to move and Escape to cancel. Paste a spreadsheet block at the active cell. Select the table and press Enter for whole-grid editing. Tables created before alpha.6 retain whole-table collaboration semantics.

Press **Ctrl+K** or **Cmd+K** to search available tools and actions. In shared boards, other editors on the current page appear as guest cursors. Anonymous pointer positions are relayed to the room while connected and excluded from board history and exports.

### Local version history

Use Board menu → Version history to name and save a checkpoint. Open copy creates an independent local board. Duplicate board copies the current state directly. This device is the default. Local copies are removed with site data. Choose Shared room to save the committed server graph for all editors, including hidden content and comments. Opening a copy never replaces the live room. Keep exported backups. Close older Pinraft tabs during the first upgrade to allow IndexedDB to add its version stores.

### Comments

Press C and click to place a discussion, or choose Comments → Add comment. Enter posts, Shift+Enter adds a line. Open resolved threads from the Comments menu to reopen them. Comments are anonymous and pinned to page coordinates. They are visible to everyone with the editable file or room link, including after resolution. Presentation and PNG/SVG output omit discussions. Update both editor and server to alpha.9 or newer before using comments.

### Export for review

Select a frame or objects for Selection SVG or Selection PNG. Export PDF uses one flattened image per visible frame in reading order, excluding navigation links and items outside those frames. Without frames, it exports the visible page as one sheet. Each image is capped at 4096 pixels on its longest side. Text in PDF is rasterized. Download Editable HTML or Save .pinraft for editing. PDF creation runs locally using pdf-lib.

### Working with tables

Select a table and use **Focus table** to work on a larger grid. Filter all columns or just one, sort, rename columns, wrap text, edit cells and manage rows and columns. Sorting and filtering affect your view only. CSV always includes the entire table in stored order. The undo and redo buttons apply to the board history.

### Inline formatting

Select part of a label, note or text block while editing. Use the formatting buttons or Ctrl/Cmd+B, I or U. The input edits plain text and the canvas renders styles after editing. Formatting commits the current draft. For concurrent edits the editor combines separate replacements where possible. When drafts overlap, copy the local recovery text before dismissing it. Use editor and server alpha.12 or newer together.

### Diagram connectors

Press L, then click a source and a destination to draw a connector. Repeat from the same source to branch. Select a wire to change its route, label or direction, drag either endpoint, or delete it. Selecting a button as the source sets its prototype destination. Existing single links remain supported. Upgrade the editor and service together before drawing branches.

### Pages and resizing

Use Pages to rename, duplicate, reorder and remove pages. On narrow screens choose More tools → Manage pages. Duplicate pages get independent internal links and discussion threads. Select multiple unlocked siblings in a free layout, then drag a corner to scale or the round handle to rotate. Single objects also have edge handles for changing one dimension.

### Live review links

Choose Share → Get view link and copy **View link** to share a live preview. Keep the edit link private. To stop updates choose Revoke view link. Anyone with the edit link can manage the room's single review link. Viewers receive all pages, visible objects and their original images, including pixels outside a crop. Hidden layers, comments, custom component props and edit history are excluded. Viewers can retain copies. Use a flattened PNG or PDF when hidden image pixels must stay private. The app and server must support review links.

### Local save recovery

Local tabs on the same browser origin receive committed changes and merge stale saves against the latest IndexedDB checkpoint. A failed write offers Retry save and Download a copy. A disconnected room shows local save status separately from server sync. Wait for Live before assuming others have received your edits. Keep independent backups of important work.

In a shared editing room, right-click an object and choose **Link to selection**. It opens at the selected object on the correct page. This grants **editing rights to the entire room**. For viewing only, use the separate View link.

For browser compatibility checks, install Playwright's Firefox and WebKit builds and run `COMPAT=1 node --test test/compat.test.mjs` against the running app. This covers editing, local persistence, playback and opening an exported file without HTTP requests. Chromium runs the full suite.

### Auto layout

Select a frame and open Properties. Choose horizontal, vertical or grid layout. Set spacing and padding, distribute along the main axis and align or stretch on the cross axis. **Fit content** resizes the frame once. Drag a child into another layout slot to change its order. Hidden children do not take up space. Free layout restores original child coordinates.

To reproduce the dense-board check, start the app and run `node bench/canvas.mjs 10000`. It imports a generated grid of plain notes, pans the overview, returns to 100% and verifies viewport culling. The timing includes browser input scheduling. Zoom out as far as 1% for large boards. Very small notes show a simplified first line in dense overview mode.

The Shapes and lines menu also includes triangles, polygons, stars, chevrons and callouts. Hold Shift when starting a drag to constrain proportions or snap a line to 45° increments. Open Properties to change stroke color, width, pattern, polygon sides or star geometry.

Use Layers to find objects by type, content, table cells or custom name. Collapse a frame, rename a layer without changing canvas text, lock it, toggle visibility or change its position among siblings. Multi-select siblings in a free layout and choose Properties for visual alignment and equal spacing.

### Vector pen

Press J to start. Click for corners or drag for smooth Bézier anchors. Click the first point to close a path, Enter to finish an open path or Esc to cancel. Double-click an existing path to edit it. Drag a midpoint to add an anchor, Ctrl/⌘-click to toggle smoothing and Alt-click to remove. Shift-drag a control handle to mirror its opposite. Choose Properties to close or open a path or change its interior color. P remains the freehand pen.

Offline edits to a page deleted by another editor can appear under **Recovered page**. Wires and replies whose targets were concurrently removed stay out of the current board. Undo of the deletion can restore their targets and relationships. Editable JSON and HTML carry only current content.

Click **Present** on a view link to explore frame prototypes without editing. Show hotspots reveals clickable destinations. Tab and Enter follow a link, Backspace retraces visited screens, arrows move in reading order, Home and End jump to the first and last frames, and Esc exits.

### SVG input

Drop a simple SVG file on the canvas, paste SVG source or choose Image. Shapes become editable objects in a single undo step. Use solid-color paths, rectangles, circles, ellipses, polygons, polylines and lines. Keep files under 1 MB and under 2,000 objects. Composite effects, text, CSS-based styling and filled compound paths are unsupported. The importer approximates stroke and transform details. SVG export is for viewing. Use .pinraft for round trips.

### Embed the editor

For a React host, start with the [typed widget example](https://github.com/pinraft/pinraft-sdk/blob/main/examples/extension.tsx). Custom widgets can render their own UI, register drawing gestures and expose inspector controls. Editable files carry component IDs and data. Review links show fallback labels and omit custom properties. Only load trusted extension code.

### Moving artwork between boards

Copy a selection to another page with internal links intact. An object copied without its frame is placed independently. Select or drop several images to place them in a grid with one undo step. Batches allow up to 50 files totaling 12 MB. The shared editor checks a trial snapshot before accepting an import. Leave room for future edits as the room limit includes history.

In Properties choose Solid, Linear gradient or Radial gradient. Adjust direction or swap the two colors. Copy style and Paste style are available from the object menu and quick actions. Ctrl/⌘ Alt+C and Ctrl/⌘ Alt+V transfer compatible appearance settings without changing text or geometry.

Press Ctrl/⌘ F to search visible text and table cells. Choose All pages or Match case. Click a result to navigate to it. Replace all skips locked items and linked components. One undo reverses the batch.

For expanded canvas coverage, use `ENGINE=firefox SYNC=1 node --test test/canvas.test.mjs` or replace firefox with webkit. The CDP pinch gesture fixture only runs on Chromium.

### Reusable components

Select an object, open Properties and choose Add to library. Use Formats → Components on another page to insert an instance. Choose Go to main component to locate the original. An instance can override text and appearance, reset to the original or detach. This is a single-object library within a board. Frames and multi-object component sets are outside this release.

Select sibling objects or frames and choose Create frame from the context menu. Remove frame only keeps the contents and can be undone. The outermost frames define slides and PDF pages. Hide or lock a frame to apply it to its descendants. Frame layout uses axis-aligned containers.

Resizing the browser refits the initial canvas. After manual navigation the same world point stays under the viewport center. Narrow-screen creation controls use touch-sized targets.

### Follow a view

In a shared editing room choose Follow a view → Share my view. Another editor can choose Follow Guest to follow page and viewport changes. Each device fits the shared rectangle to its own display. Drag or zoom to resume independent navigation. Choose Stop sharing view to end the broadcast.

### Board library and backups

Open Pinraft → My boards to find, star or archive boards stored in this browser. Archived boards remain available under Archived. Back up all downloads a .pinraft-backup file with local boards and their named local versions, including archived boards. It excludes room caches, room links and undo history. Treat backups as private. Restore backup creates new local copies in one transaction and leaves existing boards unchanged. Keep backups under 128 MiB. For larger collections export individual .pinraft files.

Double-click a photo and choose a crop ratio. Original, square, landscape, portrait and custom proportions are supported. Pan or zoom to compose the image. Changing ratios preserves the center and area of the frame in free layouts. Reset restores the original aspect and field of view.

Select two or more unlinked, unlabeled shapes in a free layout and choose Combine shapes. Union, Subtract front, Intersect and Exclude overlap create one compound object. Curves become polygon outlines. An empty result leaves the input intact. Undo restores original shapes.

Use More tools → Timer to start a countdown of up to two hours. In a shared room any editor can pause, extend, resume or stop it. Timers are transient and clear when the last subscriber disconnects. They never enter exports. Use a matching server before enabling room timing.

### Voting

Share a board containing 2–200 notes, then open More tools → Voting. Set a choice limit, vote once per note and select a note again to remove that vote. Closing the round reveals totals. Choose Insert results table to keep an editable copy. This is informal, session-based voting. It does not verify identities. Every room editor can end the round. The final participant leaving clears unsaved results.

The Pen palette includes freehand, pressure brush, highlighter and vector pen. A tap creates a dot. The pressure brush reads stylus pressure when available and uses full pressure for a mouse. The result is an editable filled outline. Chromium tests simulate pressure and pinch input. These checks do not replace physical stylus testing.

### Mind maps

Choose Formats → Mind map and click to place a topic. Press Enter to finish its label, then Tab for a child or Enter on a branch for a sibling. Drag a parent to move its branch. Use the selection controls to tidy the layout, fold or expand. Deleting or duplicating a topic includes its descendants. Maps are page-level trees.
