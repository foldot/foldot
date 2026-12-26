# <img src="src/foldot.svg" width="40" height="40" alt=""> Foldot Canvas

**Unfold your ideas.** The open-source canvas you can build on.

Start with sticky notes, connect a flow, then turn frames into a clickable prototype. Send one **editable HTML file**. The next person can open it offline, change the design and save a new copy.

[Build main](#try-it-locally) · [Download HTML](https://github.com/foldot/foldot/releases) · [Canvas guide](docs/guide.md) · [Roadmap and licensing](docs/roadmap.md) · [Workflows and gaps](docs/workflows.md) · [React SDK](https://github.com/foldot/foldot-sdk) · [Server](https://github.com/foldot/foldot-server) · [简体中文](README.zh-CN.md) · MIT · Alpha

![Three editable frames from the Alpine Club trip planner connected on the Foldot canvas](docs/board.png)

**[Get Foldot alpha.80](https://github.com/foldot/foldot/releases/tag/v0.1.0-alpha.80)**. Open `foldot-alpha.80.html` offline. Boards and selections use **.foldot**. Backups use **.foldot-backup**. Keep the original extensions on older files when importing them. Close old tabs and [read the upgrade notes](#storage-and-limits) before switching. For earlier clones, update the remote with `git remote set-url origin https://github.com/foldot/foldot.git`.

## Find one change in a prototype

On the development branch, open [Open house](examples/open-house.foldot), select **Welcome** and press **Shift + F**. [Search for East reception](docs/guide.md#find-prototype-changes) and update the title while leaving the other seven changes for your teammate.

## Hand off a partial update

On the development branch, [apply one change now](docs/guide.md#apply-selected-prototype-changes) and leave another for the next editor. In **Editable HTML**, select the source and press **Shift + F** to review what remains offline.

## Review a change of destination

On this development branch, try [Visitor desks](examples/visitor-desks.foldot). [Switch the two routes](docs/guide.md#redirect-linked-choices) and check where each button will go before applying. The colors and positions stay with the buttons, even when a teammate finishes the review offline.

## Choose the path as you draw

On this development branch, select **Brief** in [Print review](examples/return-flow.foldot), press **Ctrl/⌘ + Shift + Enter** and choose **Elbow**. Pick **Dashed** from the line sample, then **Diamond**. Type a label and press **Ctrl/⌘ + Enter** to [continue with the same path and pattern](docs/guide.md#choose-a-connector-path-in-quick-create).

## Rejoin a flow while typing

On this development branch, open [Print review](examples/return-flow.foldot) and select **Review**. Press **Ctrl/⌘ + Shift + Enter**, then **E**. Find **Brief**, set both sides to **Bottom** and choose **Connect**. Drag either endpoint along the outline or [enter exact percentages](docs/guide.md#adjust-the-connection-points) before confirming. [Name the return line and play the loop offline](docs/guide.md#connect-to-an-existing-step).

## Replace selected matches

On this development branch, open [Print desk](examples/print-copy.foldot), press **Ctrl/⌘ + F** and search for `proof`. [Change the second occurrence and a connector label](docs/guide.md#replace-selected-matches) in one edit. The first word stays bold. Undo once to restore both changes.

## Compare linked screens

On this development branch, select a linked headline and press **Ctrl/⌘ + Alt/Option + L**. [Compare the same property across screens](docs/guide.md#compare-screen-styles), preview the result and reset just the checked fields in one undo step.

## Restore one design property

On this development branch, [reset just the headline size](docs/guide.md#reset-a-single-style) on a linked screen. Other edits stay local, including color, opacity and placement. Try it offline with [Ridge Club](examples/ridge-layout.foldot).

## Select similar layers

On this development branch, open [Weekend escapes](examples/weekend-escapes.foldot). Select **Reserve**, press **Ctrl/⌘ + Alt/Option + A**, then add **Fill** and **Size**. Uncheck **Add cruise** to edit just the two matching buttons across screens. [Try different scopes and restyle a flow](docs/guide.md#select-matching-objects).

## Layout grids

On this development branch, open [Coast walks](examples/coast-grid.foldot). Select both frames and press **Alt/Option + G**. Four columns with the same margins and gutters span 132 units each on the cover and 60 on the narrow route card. Preview both, then apply in one edit. [Try rows, squares and snapping](docs/guide.md#layout-grids).

## Rulers and guides

On this development branch, open [Carousel](examples/print-guides.foldot). Press **Shift + R** and drag from the left ruler to the left edge of the first dark bar. Drag **Daylight** to that guide. The title now shares the poster's 40-unit left margin. [Set exact margins, lock guides and hand off the file](docs/guide.md#rulers-and-guides).

## Export PDF

On the development branch, open [Coast walks](examples/coast-grid.foldot) and choose **Export → Export PDF**. Each top-level frame becomes one PDF page in reading order. Hidden layers, comments, guides and layout grid overlays stay out of the document. The PDF keeps the authored artwork and text and is ready to hand to a reviewer.

## Bulk create

On this development branch, press **Alt/Option + Shift + Z**, then choose **Try a decision**. Four lines become a pickup or delivery flow. Turn on **Preview prototype next** and press **Ctrl/⌘ + Enter**. Both routes lead to the same confirmation screen. [Try your own list or spreadsheet](docs/guide.md#bulk-create).

## Turn a sticky note into a decision

On this development branch, open [Gallery check](examples/gallery-check.foldot) and select the yellow **Level?** note. Press **Alt/Option + Shift + S**, then **D**. The note becomes a diamond. Both branches and the artist’s comment stay attached. Choose **N** in the same menu to switch back. [Try the four-screen handoff](docs/guide.md#turn-a-sticky-note-into-a-decision).

## Rename layers

Open [Harbor signals](examples/harbor-signals.foldot) on this development branch. Press **Alt/Option + O**, search for `ellipse` and choose **Rename matches (6)**. Enter `Signal {nn}` and turn on **Restart per frame**. Three pairs now match across the two screens. Apply the names and play the prototype. [Try the offline handoff](docs/guide.md#rename-layers).

## Resize a curve

Select the path in [Curve study](examples/curve-study.foldot) and press **Alt/Option + Q**. Turn on **Keep proportions** and enter `175%` to enlarge the curve and its control handles together. [Try an offline copy](docs/guide.md#resize-one-object).

## Match size

To set an exact width on this branch, select several objects and press **Alt/Option + Q**. Type `240` and press Enter. Turn on **Keep proportions** first to preserve each object’s own ratio. [Edit dimensions in Properties](docs/guide.md#edit-selected-dimensions). To preserve the differences between widths, [enter `+16` or preview a 125% resize](docs/guide.md#resize-by-an-amount-or-percentage).

On this development branch, open [Print run](examples/match-size.foldot). Select all three steps, press **Alt/Option + Shift + Q** and choose **Proof** under **Match to**. Keep both gaps and compare the result before applying. [Try width, height and proportional resizing](docs/guide.md#match-size).

## Align to a key object

On this development branch, open [Studio handoff](examples/align-key.foldot). Select all three steps, press **Alt/Option + Shift + V**, then click **Review**. Press **Alt/Option + V**. Design and Deliver move onto the same horizontal line as Review. [Try the six alignment controls](docs/guide.md#align-to-a-key-object).

## Separate overlapping labels

Open [Museum arrivals](examples/museum-arrivals.foldot) on this development branch. Two route names cover each other. Press **Alt/Option + Shift + Y**, compare **Before** and **After**, then apply. [Arrange labels](docs/guide.md#arrange-labels) moves the text along its connector and keeps each curve and arrowhead in place.

## Draw a decision with named branches

On this development branch, open [Print review](examples/named-branches.foldot) and select **Ready?**. Press **Ctrl/⌘ + Shift + Enter** to open Quick create. Press **L**, type **Yes**, press **Enter**, then **R** and type **Print**. Press **Ctrl/⌘ + Alt/Option + Enter** to add the **No** branch from the same decision. [Turn both labels into clickable buttons](docs/guide.md#named-branches)

![Preview of a No branch beside the existing Yes route in Print review](docs/named-branches.png)

## Choose the next shape as you type

On this development branch, type **Step** in a rectangle. Press **Ctrl/⌘ + Enter**, type **by**, then press **Ctrl/⌘ + Shift + Enter** and **O**. The new ellipse is connected and ready for text. [Turn a corner or keep going](docs/guide.md#choose-next-shape)

![Two blue rectangles labeled Step and by connect to an ellipse ready for typing](docs/choose-next.png)

## Repeat copies

On this development branch, try [a sheet of Alpine labels](examples/label-sheet.foldot). Select the label and press **Alt/Option + Shift + M**. Choose **Grid**, enter **5** copies and **3** columns, then check the preview. Each label stays editable. For a quick row, Alt/Option-drag once and press **Ctrl/⌘ + D** to repeat that move. [See the controls](docs/guide.md#repeat-copies)

## Trace a prototype button

On this development branch, open [the linked print review](examples/choice-links.foldot). Select the **Rush print** button on screen 02. Press **Alt/Option + Shift + K** to jump to its connector and again to return. The link travels in editable HTML and native files. [Try a handoff with parallel choices](docs/guide.md#trace-a-prototype-button)

## Edit choices

Try [a linked print prototype](examples/edit-choices.foldot) on this development branch. Select **Print run?** and press **Alt/Option + Shift + T**. Rename, move, redirect, add or remove choices in one preview. Save the connectors and review the proposed screen changes separately. [Edit the flow](docs/guide.md#edit-choices)

## Branch and rejoin

Try [The print desk](examples/print-branches.foldot) on this development branch. Select all four shapes and press **Alt/Option + Shift + I**. Pick **Columns** and **Branch and rejoin**. Name the two choices and follow both to Delivery. [Try the prototype](docs/guide.md#branch-and-rejoin)

## Connect in order

Turn a pasted list into a clickable flow on this development branch. Select the notes, press **Alt/Option + Shift + I**, choose an order and check **Preview prototype next**. One undo removes the new connectors. [Open the six-note example](examples/sequence.foldot) · [Walk through the handoff](docs/guide.md#connect-in-order)

## Workspace color

On this development branch, keep the controls dark and the drawing surface light. Press **Alt/Option + Shift + W** or open **Zoom and navigation → Workspace color**. Auto considers text and strokes on the current page. Your choice stays on this device. A saved background always wins. [Try the three-step example](docs/guide.md#workspace-color)

### View-only links

A live review uses the board’s saved background or checks the visible text and outlines on each page. With no saved paper, adjust your own view using the contrast control. [Review a diagram](docs/guide.md#workspace-color-in-review)

## Interface themes on main

Choose **Foldot → System, Light or Dark**. The browser remembers the choice for this site and updates other tabs. A downloaded HTML file starts with the recipient's system setting. Changing the interface leaves an explicit paper color, objects, undo history and exported artwork intact. [Keyboard access and touch controls](docs/guide.md#interface-themes) · [Coverage and open checks](docs/interface-audit.md)

![Foldot in dark mode with three light prototype frames](docs/interface-dark.png)

## Prototype from flow

On this development branch, open [Two ways to launch](examples/launch-routes.foldot). Select **Publish** and press **Alt/Option + Shift + P**. Pick **Draft** or **Press proof** under **Start at** to preview either route. You can also use the shortcut while typing the last label of a new flow. [Choose a starting step](docs/guide.md#choose-a-starting-step)

Open the [editorial flow](examples/editorial-flow.foldot). Select the yellow sticky note and press **Alt/Option + Shift + P**. Follow **Review → Request changes → Resubmit** in the preview. Try **Review → Approve**. Choose **Create screens** to turn the four connected steps into editable screens. [Walkthrough](docs/guide.md#prototype-from-flow)

![Test the editorial decision before creating screens](docs/flow-prototype.png)

### Two choices, one destination

Open [Print options](examples/press-options.foldot). Select **Submit the draft**, press **Alt/Option + Shift + P** and choose **Review**. Try **Standard print** and **Rush print**. Both lead to the same print screen. **Request changes** takes you back through the cover revision. [Try changing just one choice](docs/guide.md#parallel-choices)

### Across frames

In [Studio handoff](examples/studio-handoff.foldot), select **Submit proof** inside Editorial and press **Alt/Option + Shift + P**. The two outcomes are in Print room. Try each branch, create the screens and export **Flow 1**. Choosing **All visible frames** also includes the studio drawing and its working notes. [Check the export scope](docs/guide.md#prototype-across-frames)

### Find a screen in a long prototype

Try [A book from pitch to print](examples/press-run.foldot). Select **Pitch**, press **Alt/Option + Shift + P** and choose **Go to screen**. Type **13** or **Binding**, then press Enter. Create all sixteen screens in one edit. During playback press **G** to jump within the current flow. [Walkthrough](docs/guide.md#navigate-a-long-prototype)

## From notes to a prototype on main

1. Open a blank board. Paste three short lines of text, one per step. Keep the notes selected.
2. Choose **Properties → Create prototype**, then **Present**. Click through the screens. To build a branching flow, connect the notes before generating.
3. Choose how to hand it off. Both HTML files run offline. Only open HTML from trusted authors.

| Export | What travels with it |
| --- | --- |
| **Editable HTML** | The editor and full board, including other pages, hidden layers, comments and original images. The recipient can edit and choose **Save a copy**. |
| **Presentation HTML** | A player with one linked flow or every visible frame on this page. No editor. The file still contains readable playback data and cropped-out pixels. |
| **Save .foldot** | Full board data to open in another compatible editor. |

[Try the full workflow](docs/guide.md#offline-handoff) or [compare live review links](docs/guide.md#live-review-links).

![Three sticky notes and the editable linked screens they generated](docs/notes-flow.png)

## Use a frame design

On main, turn workshop notes into screens that follow your own design. Open **Templates → Prototype → [Ridge Club](examples/ridge-club.foldot)**. Select the first three notes and press **Shift H**. On a phone, select one note and open **Properties → Use frame design** to choose the rest.

Choose **Design / Summit card**, set **Step number** to **Step** and **Note color** to **Sky**, then preview each screen and choose **Create screens**. The design stays on its own page. The new layers are editable and the buttons follow the notes.

![Preview a screen using a frame on another page](docs/frame-design.png)

[Add a fourth screen and hand it off](docs/guide.md#use-a-frame-design) · [React SDK](https://github.com/foldot/foldot-sdk#use-a-frame-design)

## Link screen appearance

On main, choose **Link appearance** before creating screens. Open the [linked Ridge Club board](examples/ridge-linked.foldot) to try four screens with one local edit. Select a screen title and open **Properties → Go to design**. Change the original title’s font size. Screen 02 keeps its own size while the other screens follow the design.

![A linked screen with a local edit and controls to reset or detach it](docs/linked-screen.png)

[Reset one screen or detach it](docs/guide.md#link-screen-appearance) · [React SDK](https://github.com/foldot/foldot-sdk#link-screen-appearance)

## Follow screen layout

On main, choose **Link appearance → Follow layout** to keep existing layers aligned with the design. Open the [layout example](examples/ridge-layout.foldot) and select **Choose a date** on Screen 02. Open **Properties** and reset **X**. The headline moves back to the design’s left margin while its vertical position and width stay local.

![Reset one coordinate of the second headline](docs/layout-fields.png)

[Freeze or reset one screen](docs/guide.md#follow-screen-layout) · [SDK example](https://github.com/foldot/foldot-sdk#follow-screen-layout) · [Server storage](https://github.com/foldot/foldot-server#follow-screen-layout)

Use matching main builds for collaboration. Older builds cannot read the optional layout field.

## Review design layers

On main, compare a design change across linked screens before applying it. Open the [review example](examples/ridge-review.foldot), select **Screen 02** and press **Alt/Option Shift L**. Choose **Include all 4 screens**. The new meeting time overlaps a local headline on the second screen, so only the other three screens get it by default. Check the previews, keep or remove the old artwork, then undo the batch in one step.

![Compare a new meeting time with a locally positioned headline](docs/layer-review.png)

[Resolve the overlap offline](docs/guide.md#review-design-layers) · [SDK example](https://github.com/foldot/foldot-sdk#review-design-layers) · [Server fields](https://github.com/foldot/foldot-server#review-design-layers)

## Find space for a layer

Keep a custom headline where you put it. On main, open the [review example](examples/ridge-review.foldot), select **Screen 02**, press **Alt/Option Shift L** and choose **Find space** beside the meeting time. Check the proposed position above the headline. Apply the change to this screen or include all four screens.

![A proposed position above the custom headline](docs/find-space.png)

[Orbits poster](examples/orbits.foldot) · [Compare positions and undo](docs/guide.md#find-space-for-a-layer) · [SDK example](https://github.com/foldot/foldot-sdk#find-space-for-a-layer)

## Update from notes

On the development branch, open [Island pass](examples/island-pass.foldot) and choose **Export → Review Island pass**. Compare the original three screens with the updated four-screen route before sharing. [Review before export](docs/guide.md#review-before-export)

On main, keep the screens you designed when the workshop changes. Open **Templates → Prototype → [Island pass](examples/island-pass.foldot)**, select the yellow note and press **Shift F**. Review the new title, color and buttons. The manually edited boarding pass stays as it is. Expand **Include more notes**, choose **View tide times** and apply. Play the four screens or undo the update in one step.

![Island pass after the fourth note becomes a linked screen](docs/island-pass.png)

[Review changes](docs/guide.md#update-from-notes) · [SDK example](https://github.com/foldot/foldot-sdk#update-from-notes) · [Storage](https://github.com/foldot/foldot-server#update-from-notes)

New prototypes keep authoring links in the editable board. Use matching main builds for collaboration. Alpha.80 predates these links. Older screens remain editable without a source association.

## Draw connected flows

Open **Templates → Decision flow** or press **L** and choose two objects. The default connector is a cubic Bézier curve. Its open arrowhead follows the tangent at the endpoint. Two-way links have separate paths. Straight and elbow routes remain available.

Try **Templates → Diagram → [Print desk](examples/print-desk.foldot)**. Select the Approved link, then drag the blue dot or type a **Bend** value. Double-click a label to rename it. Move a card and watch the arrow follow its outline. [How to edit curves](docs/guide.md#diagram-connectors)

![Print desk with two-way review links and an editable approval curve](docs/print-desk.png)

**Line style** controls the pattern, weight, color and arrowheads independently of the route. Try a short dash on a straight link, then drag the midpoint to turn it into a curve. Undo returns to the straight path. On main, the [live preview](docs/guide.md#style-a-line) stays visible as you scroll through the options.

The lower-right **Help** button opens the offline [Help Center](docs/guide.md#help-center) on main. Search for **bezier** to see a guide and matching shortcuts together. Press **F1** to search shortcuts, **F2** for letter hints on visible controls or **Ctrl/⌘ K** to run a command. [Keyboard guide](docs/guide.md#keyboard-menus)

### Select matching connectors

On main, select a line, then open **Line style → Select same**. Choose color, weight, pattern, tips, path type or the full appearance. Press **Shift J** to match the appearance directly. Enter a precise weight such as **3.25 px** and press Enter to change every selected line in one step. [Try the workflow](docs/guide.md#select-matching-connectors) · [SDK example](https://github.com/foldot/foldot-sdk#select-matching-connectors)

### Edit multiple connectors

On main, Shift-click lines or their labels to add or remove a connector. On touch screens, tap a line, turn on **Select multiple connectors** in its toolbar and tap the other lines. **Shift K** selects all visible, unlocked diagram connectors on the current page.

![Three selected rail services with different colors and stroke patterns](docs/connector-selection.png)

Choose **Line style** to see mixed values, paste an appearance or enter a hex color. Each change applies to the whole selection in one undo step. [Try it with Rail services](docs/guide.md#edit-multiple-connectors) · [React SDK](https://github.com/foldot/foldot-sdk#edit-multiple-connectors)

### Style each end of a connector

Open **Templates → Diagram → [Rail services](examples/rail-services.foldot)** on main. Select the Express line and open **Line style**. Try a circle at the start and a solid arrow at the end. **Shift Y** swaps just the tips. **Shift R** reverses the underlying connection.

![Four rail services with independent tips and stroke patterns](docs/rail-services.png)

Mix seven choices at each end. Use **Shift I** and **Shift O** to cycle them. [Controls and shortcuts](docs/guide.md#style-each-end-of-a-connector) · [SDK example](https://github.com/foldot/foldot-sdk#style-each-end-of-a-connector)

Use matching main builds of the app, SDK and server when collaborating with these markers. Alpha.80 predates them. Editable HTML includes a matching editor.

### Adjust grid gaps

On this development branch, select the six cards in [Open studio](examples/grid-order.foldot). Drag the horizontal or vertical number to change one axis at a time. For decimals and mixed gaps, use **Properties → Grid gaps**. [Try the keyboard controls](docs/guide.md#adjust-grid-gaps)

### Swap cards in a grid

On this development branch, open [Open studio](examples/grid-order.foldot). Select **Sketch** and press **Alt/Option + Shift + C**. Drag **Bind** onto **Ink** to untangle the five links. The comment stays with Bind. [Try the keyboard and touch controls](docs/guide.md#swap-cards-in-a-grid)

### Reorder a selection

Open [Small edition](examples/reorder.foldot) on this development branch. Select **Draft**, press **Alt/Option + Shift + C**, then drag the grip on **Print** past **Review**. The different gaps stay in place. The comment follows Print, and the same three connectors now read left to right. [Try touch or keyboard controls](docs/guide.md#reorder-a-selection)

### Adjust spacing on the canvas

Open [Three steps](examples/spacing.foldot) on this development branch. Select **Draft**, press **Alt/Option + Shift + C**, then drag the **72** beneath the first gap. The other gap follows. To adjust it with the keyboard, press **Alt/Option + Shift + G** and use the arrow keys. [Try a column or set a precise value](docs/guide.md#adjust-spacing-on-the-canvas)

### Arrange a flow

On this development branch, open [Print room](examples/press-layout.foldot) and select **Draft**. Press **Alt/Option + Shift + A** to preview four directions, set the gaps and check for overlaps. Apply once to move all six steps together. [Walk through the two branches](docs/guide.md#arrange-a-flow)

### Select connected steps

Open [Wayfinding](examples/parcel-paths.foldot), select **Dispatch** and press **Alt/Option + Shift + R**. Compare upstream, downstream and immediate neighbors. Choose steps to move the group or connectors to restyle lines. [Follow both shortest paths](docs/guide.md#select-connected-steps)

![Preview both equally short paths from Order to Reader](docs/connected-selection.png)

### Join a delivery flow

Open [Folio dispatch](examples/dispatch-review.foldot), select the green connector and press **Alt/Option + Shift + J**. Check the preview and send both delivery options to **Track order**. Or select the three connected steps and drag them onto the line. One undo restores the original diagram. [Try one return or keep the layout](docs/guide.md#insert-a-connected-flow)

![Both delivery branches join the order route in an editable preview](docs/insert-flow.png)

### Drag a note into a flow

Open [Folio proofs](examples/print-check.foldot). Press **V**, then drag the yellow **Proofread** note onto the connector. Release when the two new links appear. Open its comment, undo once, then try **Alt/Option + Shift + E** with the connector selected. [Reuse an existing step](docs/guide.md#drag-a-note-into-a-flow)

![A note with a pinned comment joins the route from Layout to Print](docs/move-step.png)

### Insert a step on a connector

Open [Kiln notes](examples/kiln-route.foldot). Click or tap the line a little past the middle. Use the **+** beside the line to add a chevron named **First firing**. The two new legs keep the original style. Undo once to restore the old route. [Try the keyboard and offline handoff](docs/guide.md#insert-a-step-on-a-connector)

![Insert a firing step along the curve from clay to glaze](docs/insert-step.png)

### Insert into auto layout

Open [Studio release grid](examples/studio-lane.foldot) on main. Select the connection and choose **Insert step**. Type **Review**. The preview shows Publish wrapping onto a new row. Check **Expand frame** and insert. A single undo restores the old frame size and connection. [Try other layouts](docs/guide.md#insert-into-auto-layout)

![Previewing a new row and the proposed frame size before inserting a review](docs/layout-step.png)

### Review nested frame sizes

Open [Editorial studio](examples/release-stack.foldot) on main. Select the connection and choose **Insert step**. Type **Review**. Check how the new row changes the three frames, approve the fixed sizes and insert. Undo once to restore the full stack. [Walkthrough](docs/guide.md#review-nested-frame-sizes)

![Three proposed sizes for the review lane, production section and studio](docs/nested-step.png)

Try the [version with a calendar](examples/release-calendar.foldot). Adding a row would cover the calendar. Choose **Move frame up 172 px** to leave the calendar in place, or **Keep overlap** if you want the layers to overlap. [Check the placement](docs/guide.md#keep-the-calendar-clear)

### Fit text to shape

Open [Review desk](examples/shape-labels.foldot), select the diamond and press **Alt/Option + Shift + F**. Switch between the original text layout and one that follows the outline. Resize the diamond or change it to a star. The original font size remains the maximum. [Guide](docs/guide.md#fit-text-to-shape)

### Change shape

Open the [review flow](examples/review.foldot). Select **Review** and press **Alt/Option + Shift + S**. Hover over **Diamond** to see how the connections move. Press Enter to apply or Esc to cancel. You can also change several shapes at once. [See the steps](docs/guide.md#change-a-shape-in-place)

### Preview a connected shape

On this development branch, open [From draft to release](examples/quick-drop.foldot). Drag the right connection point on Draft to empty space. Preview a shape with the arrow keys and press Enter to start typing. On a phone, tap the point and then the destination. [Try the handoff](docs/guide.md#preview-a-connected-shape)

### Quick create on four sides

On this development branch, [Continue a three-step flow](examples/quick-chain.foldot). Double-click the circle and press **Ctrl/⌘ + Shift + Enter**, then **Shift + Down** and **D** to turn the corner with a diamond.

On main, hover over a selected shape's edge point, click the plus and choose the next shape. Type immediately. Use the plus on the original shape again to add a parallel branch. Click a sticky note's plus for another independent note. **Alt/Option + Shift + an arrow key** chooses a side. Hover over a shape, use **Shift + an arrow key** to change direction and press **Enter** to insert the preview. [Try quick create](docs/guide.md#quick-create-on-four-sides)

On this development branch, click an edge point while typing to save the label and continue the flow. Press **Alt/Option + B** to search the shape library. Try **circle**, **decision** or **elbow**. Use ↑ and ↓ to browse, then press Enter to choose a tool.

![A new branch preview beside its source, with the shape picker open](docs/quick-create.png)

### Keep typing

On main, press **⌘ Enter** on Mac or **Ctrl Enter** on Windows and Linux while typing. The cursor moves into a fresh object on the right. Sticky notes stay separate for brainstorming. A flowchart shape gets a connector to the next shape. Press Enter to finish. [Keyboard guide](docs/guide.md#keep-typing)

### Connect to a new shape

On main, drag a connection port from a selected note to empty space. Choose a sticky note, rectangle, ellipse or diamond and type its text. Press Escape before choosing to cancel. One undo removes the new object and its connector together.

![Two notes linked on the canvas with the menu for the next step open](docs/quick-connect.png)

Prefer the keyboard? Select a note and press **Alt / Option + Shift + N**, then **Enter** to repeat the note. Type a title, press Enter and repeat. [Turn the flow into a prototype](docs/guide.md#connect-to-a-new-shape) · [SDK example](https://github.com/foldot/foldot-sdk#connect-to-a-new-shape)

### Connect anywhere on a shape

On main, open **Templates → Diagram → [Signal flow](examples/signal-flow.foldot)** and press **L**. Drag from the edge of Synth to a point on the left of Mix bus. Each input can have its own attachment. The ends follow their shapes as you move, resize and rotate them.

![A fourth connection snapping to a custom position on a mixing bus](docs/signal-flow.png)

Hold **Alt / Option** to skip midpoint snapping. Use **Line style → Custom** to enter coordinates. [Position controls](docs/guide.md#connect-anywhere-on-a-shape) · [SDK example](https://github.com/foldot/foldot-sdk#connect-anywhere-on-a-shape)

This feature needs matching main builds of all three components. For an older installation, send editable HTML exported from main. Alpha.80 predates custom attachments.

### Connect from a side

On main, open **Templates → Diagram → [Review loop](examples/review-loop.foldot)** and select Brief. Drag a connection port to the left edge of Revise. The connector previews its route before you release. On a phone, tap the dot and then the destination.

![The selected Brief card and a new connection snapping to the rotated Revise card](docs/review-loop.png)

Move or rotate either card to see the connection follow its edge. Drag the endpoint to another side of the same card or another object. **Line style → Start side / End side** also lets you choose where the link meets each shape. Press **Shift U** to let both attachments move automatically. [Editing guide](docs/guide.md#connect-from-a-side) · [SDK example](https://github.com/foldot/foldot-sdk#connect-from-a-side)

Use matching main builds of Canvas, SDK and Server. Alpha.80 predates pinned sides. Export editable HTML from main when the recipient needs a compatible editor.

### Automatic connector routing

On main, open **Templates → Diagram → [Dispatch](examples/dispatch.foldot)**. Move the Warehouse card down and watch the express route shift above the other card. Select a link and press **Shift Q** or click **Auto** to compare paths.

![Dispatch diagram showing the Auto switch, a smooth curve and a dashed elbow avoiding four cards](docs/dispatch.png)

New curves and elbows from the editor default to automatic routing. Older files keep their original paths. Manual bends and waypoints take control when edited. [How routing works](docs/guide.md#automatic-connector-routing) · [SDK example](https://github.com/foldot/foldot-sdk#automatic-connector-routing)

Use matching main builds of all three components for automatic paths. For offline handoff, export editable HTML from main. The alpha.80 release predates this feature.

### Route around an object on main

Open **Templates → Diagram → [Release routes](examples/route-map.foldot)**. Drag a blue point on the purple path. Drag a hollow point to insert another one. Slide the Web edition label along the curve. Use **Shift 0** to reset the path. [Waypoint controls](docs/guide.md#waypoints-and-labels) · [SDK example](https://github.com/foldot/foldot-sdk#waypoints-and-labels)

![Release routes with the selected curve, draggable points and the dashed print route](docs/route-map.png)

Waypoints and movable labels require matching main builds of Canvas, SDK and Server. Alpha.80 supports the original single bend. For a recipient on an older build, send the editable HTML exported from main.

## Test a prototype with multiple actions

Try [Side A records](examples/side-a.foldot). Select **Shop as member** and add a record. The quantity and subtotal change together. Check shipping, then repeat as a guest. The shipping rule checks both the account type and quantity. Use **Present → Test variables** to try values without editing the board. [Build the rule](docs/guide.md#ordered-actions-and-compound-conditions) · [SDK example](https://github.com/foldot/foldot-sdk#ordered-actions-and-compound-conditions)

![Side A prototype with one cart and two shipping outcomes](docs/side-a.png)

## Remember a choice across screens

Try **Templates → Pulp juice bar** on main. Pick Berry, add a bottle, toggle Cold and find your counter. Restart with Citrus. The same order form now takes you to a different counter. Use [prototype variables](docs/guide.md#prototype-variables) to edit the rules or open the [example file](examples/pulp.foldot).

Drag the dashed endpoint to change the alternative destination. Both paths appear in live review and static exports and work in offline presentations. Back keeps the current choices. Restart restores defaults. Each visitor has an independent session. Share sample values only, since the playback file contains the rules and defaults.

![Pulp juice bar with a shared order screen and two pickup counters](docs/pulp.png)

## Recolor a selection

Open **Templates → Design → Seed swap** on main. Select the left frame, open **Properties → Selection colors** and replace `#EB5732` with `#B11F5B`. Compare the ten petals with the original, apply the new colors and undo in one step. The poster on the right keeps its own palette.

![Previewing a new palette on the left poster while keeping the other poster unchanged](docs/selection-colors.png)

[Editable posters](examples/seed-swap.foldot) · [Link a color style](docs/guide.md#selection-colors) · [React SDK](https://github.com/foldot/foldot-sdk#selection-colors)

## Bring in a spreadsheet

On main, drop [field-day.csv](examples/field-day.csv) onto the canvas or use **Foldot → Insert CSV or TSV**. The first row supplies column names. Edit cells directly, double-click the header for the table view and use **Download CSV** to get all the rows in their original order. Undo removes a fresh import in one step.

![Workshop schedule imported from CSV as a native Foldot table](docs/field-day.png)

[File limits and quoting](docs/guide.md#working-with-tables) · [Register your own reader in React](https://github.com/foldot/foldot-sdk#custom-file-importers)

## Animate objects between frames

Open **Templates → Design → Solstice**, press **Present** and click **View midnight edition**. Watch the planet move and shrink, the telescope turn and the sky change color. All of these are editable canvas objects.

![The observatory before, halfway through and after a smart transition](docs/solstice-motion.png)

To build your own, select an unlinked button inside a frame. Choose **Properties → Prototype → Create linked screen**. Edit the new screen and play the link in either direction. [Layer matching and limits](docs/guide.md#smart-animate) · [SDK example](https://github.com/foldot/foldot-sdk#smart-animate)

## Hand off one flow on main

Open **Templates → Prototype → Night ferry** or [download the board](examples/night-ferry.foldot). In **Present**, switch between Passenger and Crew. In **Export**, choose Passenger, expand the list of included frames and preview it. The resulting **Presentation HTML** includes the boarding pass and gate overlay. The crew screens stay out of the file.

[How to make a named flow](docs/guide.md#prototype-flows) · [Edit prototype transitions](docs/guide.md#prototype-transitions) · [Build the Night ferry sample](https://github.com/foldot/foldot-sdk/blob/main/examples/night-ferry.mjs)

![Passenger and crew journeys on the Night ferry board](docs/ferry.png)

## Open a board without installing anything

[Download the standalone HTML from GitHub Releases](https://github.com/foldot/foldot/releases). Open the HTML attachment in a modern desktop browser. It works offline. Use Ctrl/⌘ S to keep your edits in a new file. For automatic local saves or collaboration, use the options below.

Open the **Foldot** menu for a blank board or choose **Templates**. On main, search twenty-three templates or use the eye button to preview a board and play its prototype. Try **Little Kiln** for component variants, **Studio schedule** for nested layouts, **Jetty print shop** for overlays or **Launch mind map** to organize ideas. Choose **Insert on this page** to add a template to your current board in one undoable step.

1. Choose **Present** and follow the Alpine Club trip from discovery to a trail pass.
2. Return to the canvas. Double-click a title to change it. Select a button and change its color to restyle all three buttons.
3. Choose **Link to object** and select a different frame. Play the flow again.
4. Choose **Export → Editable HTML**. Open the downloaded file with the network disconnected and keep editing. Save another copy with Ctrl/⌘ S.

Only open executable HTML from trusted authors. Exchange plain **.foldot** data with others when you want to open a document inside your own installation. Editable HTML includes the entire current board and its embedded images. It omits room credentials, undo history and the collaboration log.

Open [Jetty print shop](examples/print-shop.foldot) to explore a bottom sheet, a nested details panel and two checkout paths. Choose **Present → Choose a size → About the paper**. The illustration is built from editable shapes. [Build the example with the SDK](https://github.com/foldot/foldot-sdk/blob/main/examples/print-shop.mjs).

![Print shop, size sheet and paper details in the prototype player](docs/print-shop.png)

In **Studio schedule**, select the outer frame, open Properties and change its width. Each row fills the available space. Session names stretch and room labels stay fixed. Use **Shift+A** on your own selection to create an auto-layout frame.

Open [Northline](examples/weekend-guide.foldot) and press **Present → See all stops**. This [scrolling prototype](docs/guide.md#scrolling-a-prototype) has fixed navigation, section links and three overlays. Generate the board with the [SDK example](https://github.com/foldot/foldot-sdk/blob/main/examples/weekend-guide.mjs).

![Northline route guide and detail sheet](docs/weekend-guide.png)

Download [Tide Cinema](examples/tide.foldot) with the raw file button and open it from the Foldot menu. Press **Present** to follow three linked screens. The sunset, ticket and barcode illustration are editable shapes. This is a prototype with no real bookings.

Open [Little Kiln](examples/ceramics.foldot), select the **10:00** button and change State and Glaze in Properties. The instance follows the selected original while keeping its own label. See [component variants](docs/guide.md#component-variants) and [the SDK generator](https://github.com/foldot/foldot-sdk/blob/main/examples/ceramics.mjs).

![Little Kiln component set and linked booking buttons](docs/ceramics.png)

**On main** · Try [Solstice](examples/observatory.foldot) with [frame color modes](docs/guide.md#frame-color-modes). Edit Midnight while keeping the daytime design beside it. For collaboration use alpha.80 or matching builds from main.

## Choose a workflow

| Goal | Starting point |
| --- | --- |
| Run a workshop | [Sticky notes, timer, voting and shared views](docs/guide.md#workshops) |
| Plan a process | [Mind maps and diagram connectors](docs/guide.md#mind-maps) |
| Design a flow | [Frames, components and auto layout](docs/guide.md#design-and-layout) |
| Review work | [Read-only links and prototype playback](docs/guide.md#live-review-links) |
| Build a custom tool | [Offline SDK demo](https://github.com/foldot/foldot-sdk/releases/tag/v0.1.0-alpha.80) and [source](https://github.com/foldot/foldot-sdk/blob/main/examples/workspace.tsx) |
| Move between devices | [Local backups and recovery](docs/guide.md#board-library-and-backups) |

![Template gallery with Seed swap, Pulp and Night ferry](docs/templates.png)

## Try it locally

With Node.js 22.18+ or 24, run the following in this checkout.

~~~sh
npm ci
npm run dev
~~~

Open [localhost:4100](http://127.0.0.1:4100). The app works without an account or a backend. The build also produces **dist/index.html**, which you can open directly in a modern browser.

## Self-host with collaboration

~~~sh
git clone https://github.com/foldot/foldot.git
cd foldot
docker compose up -d --build --wait
~~~

Open [localhost:4100](http://127.0.0.1:4100) and choose **Share → Open shared copy**. Open the same link in another browser. The original local board stays separate. Anyone with the link can edit the copy. Save the link to revisit that room.

The SDK and sync service are pinned to public Git commits. The initial build needs network access. Compose exposes only the web service on loopback. SQLite lives in the boards volume. Run `docker compose down` to stop without deleting it. For shared deployments read the [server security notes](https://github.com/foldot/foldot-server#deployment-boundary) first. Use TLS and access control. This alpha is intended for trusted collaborators.

## Storage and limits

Main uses `.foldot`, `.foldot-backup`, `foldot.board/1` and the `@foldot/react` package. Upgrade the SDK, server and editor together. Existing Compose users should retain the same project name and volume after changing the checkout directory. Back up data before upgrading.

Keep earlier version-one files and backups under their original extensions when importing. Choose All files in the system picker if necessary. To import an earlier board, use **Open .foldot**, then **Save .foldot**. When the current workspace is empty, browsers supporting IndexedDB database enumeration can copy a compatible v3 or v4 workspace on the same origin. The previous database remains untouched. Restore a backup manually if you changed device, hostname or port.

Browser boards use IndexedDB on this device and origin. Wait for **Saved** before closing. Clearing site data removes local boards. File mode relies on explicit downloads. Shared rooms use Loro over WebSocket and report **Live** after synchronization. Keep backups of important work.

For shared rooms, update clients and server together. Older builds can reject new layout, discussion or prototype settings. Images are inline, up to 3.5 MB each. Room snapshots including their history must fit in 16 MiB. SVG and PNG approximate the editor's appearance. Text wrapping and custom components can differ. The app does not import other editors' project files.

This version uses the SDK's foldot.board/1 contract in editable JSON, offline HTML, the local graph cache and server records. Existing v1 documents remain importable. IndexedDB stores the graph alongside its collaboration checkpoint in one transaction. SQLite stores typed entities and relations with the same checkpoint. Close older tabs before upgrading. Keep collaborators on the same version.

## Develop

The editor is provided by [@foldot/react](https://github.com/foldot/foldot-sdk). This repository owns the sample board, local persistence, share flow, single-file bundling and same-origin proxy. To run browser tests, start the app, run `npx playwright install chromium` and `npm test`. Set `SYNC=1` to include room and reconnection tests against the Compose stack.

To reproduce CI with the matching Compose stack running, install all three engines with `npx playwright install --with-deps chromium firefox webkit` and run `SYNC=1 COMPAT=1 npm test`. This includes the Chromium suite, collaboration and the Firefox and WebKit cases for import, persistence, prototypes, spreadsheets and offline handoffs. To check the short compatibility suite alone, run `COMPAT=1 node --test test/compat.test.mjs`.

CI uses two independent Compose stacks. One runs tests whose names start with `webkit `, and the other runs the rest. The required `test` check passes only when both jobs succeed. To reproduce a single job, keep the trailing space in the filter.

```sh
SYNC=1 COMPAT=1 node --test --test-concurrency=1 --test-name-pattern='^webkit ' test/*.test.mjs
SYNC=1 COMPAT=1 node --test --test-concurrency=1 --test-skip-pattern='^webkit ' test/*.test.mjs
```

For expanded canvas coverage, use `ENGINE=firefox SYNC=1 node --test test/canvas.test.mjs` or replace firefox with webkit. The CDP pinch gesture fixture only runs on Chromium.

To reproduce the dense-board check, start the app and run `node bench/canvas.mjs 10000`. It imports a generated grid of plain notes, pans the overview, returns to 100% and verifies viewport culling. The timing includes browser input scheduling. Zoom out as far as 1% for large boards. Very small notes show a simplified first line in dense overview mode.

Please see [CONTRIBUTING.md](CONTRIBUTING.md). The application and generated sample illustrations are MIT licensed. Third-party notices are included in the standalone HTML.

### Recover an object

Open **Board menu → Version history → Preview**. In Saved version, choose a changed or removed object to preview its visible contents, then insert a copy on the active page. Visible children and internal connections travel together. Hidden layers, comments and connections to outside objects stay behind. In a shared room the copy is visible to collaborators. Undo removes the insertion. Use Open copy for a private copy of the entire snapshot.

In Properties, select text, a sticky note, a button, a rectangle or an ellipse to adjust line height and letter spacing as percentages of font size. For example, 150% line height on 20 px text puts successive lines 30 px apart. Upgrade room clients and server together before saving custom typography.
