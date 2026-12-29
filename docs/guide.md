# Foldot Canvas guide

[Home](../README.md) · [Design](#design-and-layout) · [Workshops](#workshops) · [Sharing](#live-review-links) · [Files](#board-library-and-backups)

## Offline handoff

In a new board on main, paste the following lines as plain text.

~~~text
Explore trails
Choose a guide
Get a ticket
~~~

Select the notes and choose **Properties → Create prototype** or right-click and choose **Create prototype**. Use at least two unlocked, ungrouped notes on the same page. Make an optional flow first by drawing connectors between them. The generator follows directed links inside the selection, uses connector labels for choices, and adds a Restart button at the end of a path. With no internal links it follows reading order. Keep notes short. Screen headings summarize the first 63 characters of long notes, and long button labels fall back to screen numbers unless several choices lead to the same step. Full notes stay on the canvas.

Click **Present** and follow a button. Press Escape, double-click a title to edit it, then use **Export**. Creating a prototype leaves the notes intact. One undo removes the generated objects together. The screens remain editable. Edits do not rewrite the notes. Use [Update from notes](#update-from-notes) to review later changes.

![Handoff choices in the editable offline file](notes-options.png)

- **Editable HTML** downloads Foldot-editable.html. It includes a complete editor, every page, hidden content, comments, custom data and source images. It excludes the room key and undo history. Open the file offline, change a heading and use **Save a copy** or Ctrl/⌘ S. Check that the download finished before closing. Reopen the new copy to continue. Changes in a file do not sync back to the source room.
- **Presentation HTML** downloads Foldot-presentation.html. It opens directly in playback. Use **Include** to choose a [linked flow](#prototype-flows) or all visible frames on the page. Select a frame before exporting the full page to start there. Exit leads to **Play again**. Other pages, comments, hidden layers, unframed notes and widget properties stay out. The viewer can still extract playback data and original images, including cropped pixels. This file provides no copy protection.
- **Save .foldot** exports plain data. Use it when the next editor already has a compatible installation. Open executable HTML only from trusted sources.

Use a [live view link](#live-review-links) for ongoing review and revocation. A downloaded file cannot be recalled.

### Review before export

On the development branch, **Export → Linked prototypes** lists differences for the linked prototypes represented in **Include**. Each check covers the entire prototype. A flow can use only some of its screens. Changes stay private until you apply them.

1. Open [Island pass](../examples/island-pass.foldot) and choose **Export**. **Review Island pass** shows four proposed changes, one connected step without a screen and one protected edit. **Presentation HTML** still exports the existing three screens.
2. Choose **Review Island pass**. Compare **Pick a time** with **Choose a sailing**. The manually edited title **Your boarding pass** is marked **Keep**. Choose **Include connected steps** to add **View tide times**, then **Apply changes**. Cancel or Esc returns without writing to the board.
3. Check the updated count of four included frames. Use **Preview presentation** to try **Check departures → Show ticket → Plan return**. Save **Presentation HTML** for playback or **Editable HTML** to let someone else revise the sources offline.

A single Undo reverts the applied review. If someone edits the board, refresh the preview before applying. If a source is locked or unavailable, open the review to see why. You can still export the current screens. A protected difference can remain in the list after all applicable changes are complete.

![Island pass showing the pending changes beside the presentation controls](export-review.png)

## Trace a prototype button

Open [the linked print review](../examples/choice-links.foldot) on this development branch. Two choices lead to the same print screen.

1. Select **Rush print** on screen 02. Press **Alt/Option + Shift + K**, choose **Go to source connector** in the selection toolbar or use Quick actions. The editor selects the matching path in the diagram. Press the shortcut again or choose **Go to linked buttons**. If multiple screen sets use the same wire, the editor selects all their available buttons.
2. Select the **Approved?** diamond. Open **Edit choices**, rename the existing Rush print route to **Same day**, add a new route to **Send to print** called **Rush print** and move it to the top. Clear **Review screens next** and save the choices.
3. Save **Editable HTML**, open it offline, select **Approved?** and press **Shift F**. Check the changes and apply. The original button is now **Same day** and still points back to its original connector. The new Rush print choice has a different button.
4. Jump from either button to verify its source. Save a copy for the next editor. A [presentation](#offline-handoff) omits this authoring relationship.

![The Rush print button selects its own curved connector in the source flow](choice-links.png)

**Existing prototypes.** Before changing parallel captions on an older board, select a generated frame and press **Shift F**. If the review can match unchanged buttons, check **Link buttons to source connectors** and apply. This step is optional and can be undone. Check ambiguous or customized actions individually. An implicit reading-order transition, a direct link or a generated Restart button has no source wire.

**Compatibility.** The optional `sourceWire` relation belongs to `foldot.board/1`. Deploy the matching SDK, Canvas and Server together. Older readers may reject this relation. Use **Export → Save without choice links** for a native copy that omits only these bindings. It retains the visible connectors, the buttons and the destinations. It cannot recover connector identity after a later ambiguous edit. Keep the full editable original.

## Find prototype changes

Open [Open house](../examples/open-house.foldot) on this development branch. The reception team has changed three titles, three colors and two button labels. Update one title today and let a teammate review the other seven changes.

1. Select **Welcome**, then press **Shift + F**. In the review, press **Ctrl/⌘ + F**. Search for `East reception`. Words can appear in the screen title, field, previous value or proposed value.
2. Choose **Screen 02 · East desk** and **Title**. The screen menu uses the current title. Choose **Apply shown** or press **Ctrl/⌘ + Enter**. Only the checked results and their displayed linked rows are applied.
3. Export **Editable HTML**. Reopen it offline and select **Welcome**. Press **Shift + F** to see the seven remaining changes. Complete the review, save a copy and try **Visitor pass** and **Member pass** in **Presentation HTML**.

![Only the East desk title matches the filters](find-prototype-changes.png)

The top checkbox affects the current results. **Show all** or **Esc** clears the filters and restores the full list with its previous selections. A second **Esc** closes the review. A row marked **Linked** belongs to the same update as a match, even if it is on another screen. **Keep** rows stay protected. Linking legacy buttons is available in the unfiltered review.

## Apply selected prototype changes

Try [Visitor desks](../examples/visitor-desks.foldot) on this development branch. The west desk can start accepting guests today. The east desk will start accepting members tomorrow.

1. Select **Check in**, press **Alt/Option + Shift + T**, and change **Guest** to **West desk**. Select **Member**, choose **East desk** and save both choices with **Review screens next** checked.
2. In **Update from flow**, uncheck **Member**. It now says **Later**. The count should read **1 of 2 selected**. Choose **Apply changes** or press **Ctrl/⌘ + Enter**. Both buttons now lead to the west desk. One undo restores the previous prototype destinations while keeping your edits to the flow.
3. Export **Editable HTML**. Open it offline, select **Check in** and press **Shift + F**. Only the Member redirect remains. Apply it and save another copy. Export **Presentation HTML** to play the two routes without the source.

![Only the Guest redirect is checked. The Member change is marked Later.](select-changes.png)

The top checkbox selects or clears all eligible changes. Press Space on a focused checkbox to toggle it. A mixed selection shows a dash. After you narrow the selection, refresh a stale review to see newly proposed groups unchecked. Your selection is local. Pending changes are recomputed from the sources when the next editor opens the review.

Rows marked **Keep** are protected. Rows marked **apply together** are one choice. This keeps a new screen with its incoming navigation, a button stack with its layout changes, and exchanged labels with each other. Review the remaining differences before exporting the presentation.

## Redirect linked choices

On this development branch, open [Visitor desks](../examples/visitor-desks.foldot). Guests currently go to the east desk and members go west. Switch the desks without repainting either button.

1. Select **Check in**. Press **Alt/Option + Shift + T**. Set the **Guest** destination to **West desk**. Select the **Member** row and choose **East desk**.
2. Keep **Review screens next** checked and choose **Save choices**. The connectors now point to the new desks. The prototype still uses the old destinations.
3. Check **From** and **To** for each button. Choose **Apply changes** to update both destinations together. To hand the decision to someone else, cancel the review and export **Editable HTML**. In that file, select **Check in** and press **Shift + F** to resume the review.
4. In **Presentation HTML**, click **Guest**, then **Restart**, then **Member**. The first route opens **West desk** and the second opens **East desk**. The original colors, button identities and positions stay with the two choices.

![Review shows the old and proposed desk for each button](review-destinations.png)

Undo once to restore the prototype links. Undo again in the same editing session to undo the choice edits. When a new destination has no screen, choose **Include connected steps** to review it with the pending navigation. That screen's existing buttons stay in place until the new destination is included. Review any **Keep** rows for manual changes, protected buttons or comments. Older copies without source links still match by caption and destination.

## Edit choices

Open [The print desk with linked screens](../examples/edit-choices.foldot) on this development branch. The four cards and their prototype are both editable.

1. Select **Print run?** and choose **Edit choices** or press **Alt/Option + Shift + T**. You can also right-click a step or search Quick actions. On a step with no outgoing wire use the shortcut or Quick actions to add a first choice.
2. Rename **This week** to **In three days**. Press Enter to move to **Today**, enter **Same day** and move it up. When the list has focus, use Up or Down to select a row and hold Shift to move it. The original cards stay put.
3. Leave **Review screens next** checked. Click **Save choices** or press **Ctrl/⌘ Enter**. Review the navigation order and button text. **Apply changes** updates the generated screens. Cancelling the review keeps the edited connectors. Press **Shift F** on the source or a generated frame to return to the review.
4. To skip the press, open **Edit choices** again. Choose **Add**, set **Destination** to **Delivery** and type **Collect**. Save and review. Try all three routes in Present. Export **Editable HTML** for the next editor and **Presentation HTML** for playback.

![Editing two outgoing labels and moving Same day above In three days](edit-choices.png)

**Remove** drops a connector from the preview. Saving removes that wire and leaves the cards in place. Choose a destination to redirect an existing wire. This releases its old destination port. Incoming wires, direct links and protected branches stay unchanged. Use distinct labels for parallel choices. New labels can contain up to 25 Unicode code points. A blank label uses the destination name in the prototype.

If another editor makes a change, **Reload choices** discards your local draft and reads the latest links. Escape cancels a draft. Saving the wires takes one undo step and applying the screen review takes another. Check custom buttons marked **Keep**. When more than one prototype uses the source, select the relevant generated frame and press **Shift F**. Use **Include connected steps** to add missing screens explicitly.

Newly generated choices keep their [source connectors](#trace-a-prototype-button) across handoffs. For older unlinked buttons, review a simultaneous rename and insertion immediately. After a reload, check the matches by caption and destination.

## Branch and rejoin

[The print desk](../examples/print-branches.foldot) starts with four unconnected cards. Both print options lead to the same delivery screen.

1. Open the example on this development branch. Select all four shapes with **Ctrl/⌘ A**. Choose **Connect in order** or press **Alt/Option + Shift + I**.
2. Set **Step order** to **Columns** and **Connection pattern** to **Branch and rejoin**. Check that Print run? comes first and Delivery last. Change the order with the up and down controls. Choosing a name moves it to the start.
3. Type **This week** under Standard print. Press Enter to move to the next label and type **Today** under Rush print. A short label becomes the button text. Leave the field blank to use the destination title in the prototype.
4. Check **Preview prototype next** and choose **Connect**. Try **This week → Delivery → Restart**, then **Today → Delivery**. Choose **Create screens**. [Export a presentation or hand over the editable source](#offline-handoff).

![A decision with two named choices converging on one delivery step](print-branches.png)

| Pattern | What gets connected |
| --- | --- |
| Sequence | Each step to the next one |
| Branch from first | First step to all others |
| Merge into last | Each earlier step to the last one |
| Branch and rejoin | First step to every middle step, then each middle step to the last one |

Branch and merge use at least three steps. A shared end with two alternatives needs four. A merge alone has multiple starting points. Its prototype preview follows the first step and its reachable links. To try a different start, select it and press **Alt/Option + Shift + P**.

Labels allow up to 25 characters. They follow their card when it moves in the list. Existing links keep their text, style and order. Other branches and loops stay connected. A collaborator’s edit pauses the preview until you refresh. One undo removes the new connectors. Creating screens takes a separate undo step.

## Connect in order

1. On this development branch open [From draft to print](../examples/sequence.foldot) and press **Ctrl/⌘ A**. You can also paste one step per line on a new board. Pasting creates independent notes and leaves them selected.
2. Choose **Connect in order** in the selection toolbar, context menu or Quick actions. The shortcut is **Alt/Option + Shift + I**. Try **Rows**, **Columns** or **Snake**. Snake runs left to right on the first row and right to left on the next. In the example it goes from Draft through Review, Proof, Print and Bind to Publish.
3. Choose **Selection order** to use the sequence supplied by the selection. Shift-click steps one by one to specify it yourself. Click a name to start there, reverse the list, or move individual steps with the up and down buttons. When a name has focus, use the arrows to travel and Shift with an arrow to move that step. The cards stay in place.
4. Choose **Curve**, **Straight** or **Elbow**. Check **Preview prototype next** and click **Connect**, or press **Ctrl/⌘ Enter**. Connecting commits the new arrows in one undo step. The next preview starts at the first step. Choose **Create screens** separately, then [hand off the editable file or the presentation](#offline-handoff).

![Six notes in snake order with the next prototype preview enabled](connect-in-order.png)

Before connecting, **Esc** drops the local preview. A board change pauses it until you refresh. Only the new links use the chosen style. Existing links in the same direction count toward the sequence. A hidden link between two consecutive steps must be shown first. Other branches and loops stay connected and may lead to more screens. Check the preview before creating screens. Already linked steps can open the prototype preview without creating duplicate arrows.

Use visible, unlocked notes and diagram shapes on one page. Groups, locked ancestors and generated screen elements are excluded. For more than 300 steps, use the ordered list without a picture. To change the card positions after connecting, try [Arrange flow](#arrange-a-flow).

## Prototype from flow

1. Open [Editorial flow](../examples/editorial-flow.foldot). Select **Submit the draft**, then click **Prototype from flow** in the selection toolbar, Properties, context menu or quick actions. The shortcut is **Alt/Option + Shift + P**.
2. Follow **Review → Request changes → Resubmit**. The first screen comes back. Try **Review → Approve → Restart**. Click the preview buttons or use the keyboard controls below the picture. The screen list lets you jump to a step. Only your editor shows the preview.
3. Choose **Create screens**, then **Present**. One undo removes the generated screens together. The original drawing stays editable. Export [editable HTML or playback](#offline-handoff).
4. Edit the diamond label. With the diamond selected, press **Shift F** or choose **Update from flow** in Properties. Check the proposed title and apply. A customized title is protected. **Select source steps** returns to the drawing. If someone edits the board during a preview, refresh before continuing.

![A preview of two review decisions and a return path](flow-prototype.png)

The starting step stays first. The editor follows the stored direction of visible connectors and direct links. Arrowhead decorations do not change direction. Joins, cycles and parallel links produce one screen per reachable object. Distinct captions between the same two steps become [separate choices](#parallel-choices). A terminal step offers Restart. Items reachable only through a skipped step stay out.

Sources can be sticky notes or any of the eight diagram shapes. Choose at least two visible, unlocked, ungrouped steps on the same page. For an explicit subset, select the steps and use **Create prototype**. With no internal links, a selection follows reading order. To map an existing design, use the **Screen design** selector when an eligible frame exists. [Design requirements](#use-a-frame-design)

The original drawing and tracking links travel with editable HTML. Playback excludes the authoring links and unframed sources. A live board review can still show the drawing. Update Canvas, SDK and Server together before sharing prototypes that use diagram sources. Older versions can reject these references.

### Choose a starting step

On this development branch, press **Alt/Option + Shift + P** while typing the last label. The editor saves the label first. Finish composing text before using the shortcut. A conflicting draft stays available for recovery. Canceling the preview keeps the label.

1. Open [Two ways to launch](../examples/launch-routes.foldot). Select **Publish** and choose **Prototype from flow**. This last step has two possible entries. Choose **Press proof** in **Start at** and try **Review → Publish → Restart**.
2. Change **Start at** to **Review**. The preview returns to screen 01 with two screens instead of three. Choose **Create screens**, then use Undo once to remove both screens and keep the drawing.
3. Open the preview again. Starting from a middle step keeps that step selected by default. Starting from an end with one entry suggests that entry. Where several entries converge or a loop has no entry, choose where to begin. The preview includes every reachable branch from that point.
4. If a peer edits the board, refresh the preview. When the chosen start can no longer reach the selected step, choose another before creating screens.

![Selecting Press proof as the starting step from Publish](flow-start.png)

## Parallel choices

1. Open [Print options](../examples/press-options.foldot). Select **Submit the draft** and press **Alt/Option + Shift + P**. Choose **Review**, then **Rush print**. Restart and try **Standard print**. The decisions share screen 03. **Request changes** leads to screen 04.
2. Choose **Create screens**. Double-click the **Rush print** connector label in the original diagram. Type **Same day** and press Enter. Select the diamond and press **Shift F**. Review the single button change before applying it.
3. Save an editable HTML copy. Open it offline, play both routes and try another edit. To send a copy for playback only, export **Presentation HTML**.

![Three choices on the review screen, including two print options](print-options.png)

Between two steps, Foldot combines duplicate captions after trimming and collapsing spaces. A direct link or blank connector supplies a default button only when there are no named routes. For parallel captions over 25 characters, the button shows a number and the beginning and end of the label. The source retains the full text.

Older prototypes stay unchanged until you apply a review. When there is room, review can add missing choices to a generated stack. If **Not enough clear space** appears, move surrounding artwork clear of the screen and review again. Custom layouts and edited buttons can prevent automatic changes. These choices navigate to a shared destination. To remember a choice in playback, configure [prototype variables](#prototype-variables).

## Prototype across frames

1. Open [Studio handoff](../examples/studio-handoff.foldot). Select **Submit proof** inside the Editorial frame. Press **Alt/Option + Shift + P**, or choose **Prototype from flow** in the floating toolbar. Try **Review → Approve** and **Review → Revise**. The preview names the outer source frame.
2. Choose **Create screens**. The four editable screens appear below the studio. The source steps stay inside the horizontal and vertical layouts. A hidden, locked or grouped ancestor blocks a step. Steps inside existing generated screens are excluded.
3. In Export, choose **Flow 1** for playback with the four linked screens. Choose **All visible frames** to include the studio drawing as well. A warning names included source frames. Always review the list before sharing. A flow with a custom link back to a source frame can include that frame. Editable HTML keeps the whole board.
4. To choose only part of the drawing on touch, select one step, open **Properties → Use frame design**, then use **Filter by frame**. Checked items stay selected while you switch frames. The default screen design is available when the board has no design template.
5. For a two-screen start, select just **Submit proof** and **Ready?** and use **Create prototype**. Select a generated screen, press **Shift F** and choose **Include connected steps** to preview both missing outcomes. Apply and undo once. You can also add individual steps and check proposed navigation edits before applying.

![Preview a branch across two nested auto-layout frames](nested-flow.png)

The board’s remaining object capacity determines how many screens can be added. Additional steps require an explicit review. Moving a source into a locked or hidden frame prevents updating from it until its ancestors are available again. Keep the drawing and presentation scope separate when sharing working notes.

## Navigate a long prototype

1. Open [A book from pitch to print](../examples/press-run.foldot). Select **Pitch** and press **Alt/Option + Shift + P**. All sixteen steps appear in one preview. The sidebar displays eight steps at a time.
2. Choose **Go to screen**. Search by visible heading or frame name. Enter **13** or **#13** to jump by position. Try **Binding**, then **Inspect**. Page Up and Page Down move between result pages. Use the arrow keys to focus a result and Enter to open it. Esc closes the finder and leaves the preview open.
3. Choose **Create screens**. Undo once to restore the drawing or choose **Present**. Press **G** to find a screen in the active flow. **Back** returns to the previous screen. In flows of more than eight screens the playback counter opens the finder. On a narrow phone, tap the search icon. Restart is also inside the finder on these small screens.
4. Save **Editable HTML** or **Presentation HTML** and try the same jump offline. The finder stays within the current playback scope. Only the editable copy can change the source steps. Edit **Binding**, then press **Shift F** to review and update the title.

![Select screen thirteen in a sixteen-step prototype](long-flow.png)

When you choose steps manually, **Find steps** searches the title or layer name across the current source filter. Checked steps remain selected across pages. Use **Include connected steps** to extend an existing sequence. New screens wrap to the next row after four columns. The board supports 50,000 objects, including source steps, wires, frames and copied layers. A detailed template can fill it sooner than the default design. Choose a smaller subset or a simpler design if the proposed screens do not fit. Upgrade Canvas, SDK and Server together before sharing three-digit step numbers.

## Use a frame design

To try it on main, open **Templates → Prototype → [Ridge Club](../examples/ridge-club.foldot)**. The Workshop page contains notes. The Design page holds the original Summit card, so it stays out of the Workshop presentation.

1. Select the first three notes and press **Shift H**. On touch screens, tap one note, open **Properties → Use frame design**, then check the other two notes. Choose at least two visible, unlocked, ungrouped notes on the same page.
2. Select **Design / Summit card**. Keep **Headline** and **Primary action**. Set **Step number** to **Step** and **Note color** to **Sky**. Check the numbered previews. Choose **Create screens**.
3. Select a source note and press **Shift F**. Expand **Include more notes**, check **View packing list** and choose the Summit card under **Design for new screens**. Set the step and color again. Review the change from **Restart** to **Prepare** on screen 03, then apply.
4. Choose **Present** and follow **Explore dates → Check spots → Prepare → Restart**. Use **Editable HTML** to send the full board or **Presentation HTML** to share playback. See [offline handoff](#offline-handoff) for what each file includes.

![Ridge Club with four notes and four linked screens](ridge-club.png)

To use your own design, add a visible top-level frame anywhere on the board. Place at least one visible text layer and one button directly inside the frame. A second text layer can show the step number. A rectangle can take the note color. Leave space above the button for branches.

By default, Foldot copies visible artwork and other text into independent layers. Check every screen for text fit and private details. Layout positions are fixed at creation unless you enable [Follow layout](#follow-screen-layout). Enable [Link appearance](#link-screen-appearance) to follow style edits on original layers. Extra buttons, hidden layers, comments, widgets, source interactions and component bindings stay behind. Internal diagram lines follow copied endpoints. If a collaborator edits the board during preview, refresh and check the new result before creating screens.

## Link screen appearance

Use **Link appearance** in **Use frame design** if several screens should share typography, colors and corner radii. Without it, each screen is independent. A linked screen can still override one field, such as a headline size, and receive other changes to the same layer.

1. Open [Ridge Club with linked screens](../examples/ridge-linked.foldot) on main. Select the title **Screen 02** above its frame and open **Properties**. The design has eleven linked layers and one local change.
2. Choose **Go to design**. Select the **Choose a trail** text layer inside the original frame and set **Font size** to **28**. Use **Go to linked screen** to return to Screen 02. Three screens now use 28. Screen 02 still uses 26.
3. Choose **Reset appearance** on Screen 02 to follow the design again. Undo restores 26. Choose **Detach design** instead to keep the current appearance and stop receiving changes. Both operations affect just that screen. Unlock and show the linked layers first.
4. To add a screen, press **Shift F** on a linked screen and include another eligible note. The picker reuses the source design and bindings when available. Check the preview and navigation before applying.

![Screen 02 and its linked appearance controls](linked-screen.png)

On phones, the selected screen sits above Properties. You can move between the screen and its original without closing the panel. On a keyboard, use **Ctrl/⌘ K** and search for **Go to design**, **Reset appearance** or **Detach design** with a linked screen selected.

Links follow existing original layers. Text content, images, internal diagram paths and navigation stay local. Position and dimensions can also follow the design when you opt in. The chosen note color and step ink still come from the notes. For a linked design, choose original layers for all mapped fields. Other component instances become independent copies. Changes to the layer structure do not propagate. Deleting a source layer leaves its copies in place. Editable HTML keeps the links. Presentation HTML contains the resolved artwork without the design references.

### Reset a single style

On this development branch, open [Ridge Club with layout links](../examples/ridge-layout.foldot). Click **Choose a date** inside Screen 02, open **Properties**, then set **Opacity %** to 85. In **Linked appearance**, each row shows the local value and the value that will follow the design.

1. Choose **Font size 26 → 32**. The title returns to 32. Opacity stays at 85% and the local X, Y and width stay in place. Undo once to recover the local size.
2. Select the title again and press **Ctrl/⌘ + K**. Search for **Reset font size to design** and press Enter. Change the original title size to 30. The screen now follows 30.
3. Export **Editable HTML** and open it offline. Select the same title and reset its opacity. Save a copy. **Presentation HTML** preserves the resulting appearance and omits the design links.

![The headline’s local font size, ink and opacity alongside the design values](reset-one-style.png)

Resetting one field checks that layer and its parents. A locked sibling can stay locked. A whole-screen reset still requires all linked layers to be visible and unlocked. Text content, note bindings and navigation stay local. A field stops appearing in the list once it follows the design again.

### Compare screen styles

On this development branch, open [Ridge Club with layout links](../examples/ridge-layout.foldot). Select **Find a trail** in Screen 01 and set its font size to 23 in **Properties**. Screen 02 already has a local size of 26. Both headlines come from the same design.

1. Select either headline or the original design frame. Open **Compare screen styles** from Properties, the right-click menu or Quick actions. The shortcut is **Ctrl + Alt + L** on Windows and Linux or **⌘ + Option + L** on macOS.
2. Choose **Font size** and click **Select matches**. Click a screen name to compare its current artwork and the proposed result. Locked rows stay unchecked. Filter by screen to narrow the list. Changing filters keeps earlier picks. **Selected only** shows everything that will change, including picks outside the filters. **Clear all** empties the selection.
3. Choose **Reset styles** or press **Ctrl/⌘ + Enter**. Both sizes return to 32 and follow future edits to the design. Local text, positions and other styles stay intact. Undo once to restore both sizes.

![Reviewing two selected headline sizes and one locked layer in a four-screen prototype](compare-screen-styles.png)

The preview stays local until you apply. It covers visible top-level screens from one design, even across pages. Hidden layers and note-controlled colors are omitted. **Show more** reveals the next 40 entries. Select matches includes all available matches, even those beyond the visible list. If a collaborator edits the board, refresh and choose again. **Esc** closes the review without applying changes. Editable HTML keeps the links for offline editing.

## Follow screen layout

On main, select **Link appearance**, then **Follow layout** in the frame design picker. Open [Ridge Club with layout links](../examples/ridge-layout.foldot) to try it without setup.

1. Click **Choose a date** inside Screen 02 and open **Properties**. Local values are X 44, Y 330 and width 270. Select **X** in the layout reset controls. The left edge returns to 24. Y and width stay at 330 and 270. Undo to bring back 44.
2. Click **Go to design**. On the original headline, change Y to 300 and width to 280. Use **Go to linked screen** to return. Three screens now follow those values. Screen 02 keeps the fields you edited.
3. Click the **Screen 02** frame title. Open **Properties → Reset layout** to restore its geometry. Its local font size stays at 26. **Reset appearance** handles the separate style overrides.
4. Turn off **Follow layout** to freeze positions and sizes while continuing to receive style updates. Turn it back on to follow future changes. Existing differences become local overrides. With a linked screen selected, **Ctrl/⌘ K** also offers **Follow layout**, **Freeze layout** or **Reset layout**.

![Local X and Y overrides in Properties](layout-fields.png)

Outer frames keep their positions and follow the design’s dimensions. Existing layers follow the original’s resolved position, size and rotation, including placement from auto layout. Path vertices and path dimensions, text, navigation and note colors remain independent. Extra buttons stack above the original. Leave room for branches and for larger frames. Check for overlaps after major layout changes.

Use [Review design layers](#review-design-layers) to apply structural changes explicitly. A deleted source leaves the last displayed geometry in place. Editable HTML keeps the links. Presentation HTML contains the resulting geometry without the editing metadata. Use matching main builds of Canvas, SDK and Server before sharing a board that uses this feature.

## Review design layers

When a design gains new artwork or an existing layer moves into a different frame, review the structure before changing linked screens. Choose a screen or its original, then **Properties → Review design layers**. You can also press **Alt/Option Shift L**, right-click or use **Ctrl/⌘ K**. Pick a screen in the menu to compare **Before** with **After**.

1. Open [Ridge Club with pending changes](../examples/ridge-review.foldot). Select the **Screen 02** frame title. Open the review and choose **Include all 4 screens**. Without this option, only the displayed screen is updated.
2. **Add Trail tag** adds a frame. **Move Trail label** moves the existing label inside it. Uncheck the parent and the dependent move is disabled. Choose both again.
3. **Add Meeting time** is off on Screen 02 because the headline was moved down. The other screens have space. Choose **Keep as local** for the old sun on Screen 02. Switch to Screen 01 and select **Remove Afternoon sun**. The batch now contains 13 decisions, including one removal.
4. Choose **Apply changes**. Only three screens receive the new time. Undo or redo the whole batch. Export **Editable HTML** and open the file offline.
5. On Screen 02, select **Choose a date**. Open **Properties** and reset **Y**. Review the screen again. The new meeting time now fits and is selected. Apply, save a copy and reopen the new file to see all four times.

![Before and after previews with a selected removal](layer-batch.png)

The review matches original layers by ID. It copies visible artwork and text, omitting source behavior, extra buttons, diagram connectors, embeds and existing instances. Missing copies may also represent a local deletion. Uncheck additions you do not want to restore. Changes to ordinary artwork with a new parent are offered separately. Local placement overrides, protected controls and locked or hidden layers are preserved.

Removals are off by default. An explicit removal deletes that copy and its local changes. **Keep as local** preserves it and dismisses the notice. Copies with children, comments, actions or references are protected from removal. Unchecked changes remain available for later review. The board may change while you are reviewing. Refresh the preview to see the latest decisions before applying.

Overlap warnings compare incoming shapes with local artwork, edited layers and prototype controls. You can [find space for a layer](#find-space-for-a-layer) without moving an existing title. They do not detect every visual collision. Check each preview, especially when artwork intentionally overlaps. Editable HTML keeps pending decisions. Presentation HTML omits the editing metadata. Use matching main builds of all three repositories before sharing boards with pending changes.

## Find space for a layer

To keep a custom headline in place, try an alternate position for the incoming layer before applying the review.

1. Open [Ridge Club with pending changes](../examples/ridge-review.foldot). Select the **Screen 02** title and press **Alt/Option Shift L**. Check **Include all 4 screens**.
2. In **After**, an orange dashed line shows where the unchecked meeting time would go. The tinted area marks the overlap with the headline. Focus a different warning to inspect it.
3. Choose **Find space**. The meeting time is now selected, with a green outline at X 24, Y 286. The headline stays at Y 330. **Use original position** puts the incoming layer back at Y 376 and leaves it selected. Uncheck the row to skip it.
4. Choose **Find space** again and **Apply changes**. The other three screens still use the original position. Undo reverses the batch. **Editable HTML** preserves the local placement, while **Presentation HTML** includes the resulting artwork without review marks.

Try [Orbits](../examples/orbits.foldot) for an example with curves. Select **Poster** and open the layer review. One amber disc sits clear of the planet’s curved edge. The second fits inside the ring. Only the coral disc intersects the planet. Choose **Find space** to move it to the right.

![The coral disc crosses the planet while both amber discs fit](orbits-review.png)

![Find space suggests a new position above the headline](find-space.png)

Foldot tries nearby positions inside the parent frame without moving siblings or changing layer dimensions. It reserves room for other proposed changes. A suggestion may be unavailable even if a human could fit the layer by resizing or rearranging the design. In that case, leave it unchecked or revise the source.

Overlap tests account for rotation, polygon corners, rounded rectangles, ellipses, filled closed paths and holes in compound artwork. Curves are sampled. Text uses its layout box, images reserve their frame and open or complex paths may use bounds. Small strokes and decorative effects can extend beyond the tested area. Review the preview before applying.

## Update from notes

In a board built from main, change a source note or the label on a connector. Select a linked note, a generated screen or one of its direct children. Press **Shift F** or choose **Properties → Update from notes**. When the same notes feed several prototypes, choose a screen from the one you want. **Select source notes** takes you back to its notes.

![Preview of a color, two labels, a heading and one preserved edit](update-notes.png)

The preview compares each layer with its last generated value. **Update** shows the old and new values. **Keep** marks custom or protected content. For example, changing a note can update a button that points to its screen while leaving a hand-written screen heading alone. **Add** and **Remove** show changes to generated navigation. **Apply changes** commits once. Cancel leaves the board untouched. If another editor changes the board, refresh the preview before applying.

### Try a fourth screen

1. Open **Templates → Prototype → Island pass**. Select the yellow note and press Shift F. Four changes are ready. The title **Your boarding pass** was edited by hand and will stay.
2. Expand **Include more notes**. Choose **View tide times**. A new screen, a new destination and removal of the old Restart button bring the total to seven. Apply.
3. Choose **Present**, then **Check departures**, **Show ticket**, **Plan return** and **Restart**. Choose **Export → Editable HTML** to send an editable copy. A recipient can change a note, review it and save another copy without a server.

Only an explicit update changes the generated screens. Creating a prototype again makes a separate set. The original starting note stays first. Additional notes must be on the same page. Each prototype can link two or more visible, unlocked, ungrouped notes or diagram shapes, including [steps inside frames](#prototype-across-frames). Connections outside this set do not become buttons. Deleting a source note does not delete a screen. Undo the deletion to recover the link.

A generated button stack can be rearranged when unchanged and clear of other content. Custom interactions, protected layers, missing buttons and crowded frames may require manual navigation edits. A new screen uses the default layout unless you [choose a design](#use-a-frame-design). Existing screens retain their positions. The editor does not infer links for earlier boards. Editing the screens never writes back to notes.

The full board and editable HTML contain authoring links and the last generated text or color, even if a layer was later customized. Presentation HTML omits these fields and unframed notes. A live board review still shows visible notes. Only open editable HTML from a trusted source.

## Prototype flows

Try [Night ferry](../examples/night-ferry.foldot) from **Templates → Prototype**. Both journeys use regular frames and buttons. Select the outer frame and edit **Properties → Prototype → Flow starting point**. Enter commits a name, Escape cancels the draft and **Remove flow start** clears the name without changing the links. A nested starting frame becomes active again when it returns to the top level. Newly generated note prototypes start with a name like Flow 1.

**Present** opens the selected frame or the first named flow in reading order. Switch flows at the top of the player. A switch resets scroll positions, overlays and navigation history. The arrow keys step through reachable screens and skip frames reached only as overlays. **All frames** includes every visible top-level frame in reading order. The Frames panel also searches flow names.

![The Night ferry passenger flow](passenger.png)

**Export → Include** lets you choose a named flow, follow links from an unnamed frame or include every visible frame. A selected named start takes priority. With no frame selected the first named flow is the default. Expand the frame count to inspect the contents. Preview the export with the play button before downloading. If the board changes during preview, the export menu warns you. Check the latest contents again.

![The export menu lists the three passenger frames](scope.png)

For a single flow, Foldot follows directed prototype links from visible child objects, including both [conditional paths](#prototype-variables). A link to a nested layer includes its outer frame. Sheets and their destinations travel with the flow. Cycles are allowed. Diagram wires do not pull in more screens. Check the list carefully if another flow shares a destination. All visible children of included frames and original images are in the file. The file does not enforce copy protection. Editable HTML still contains the entire document.

**Share → Get view link → Open view at** starts a live review at a named flow. This is a shortcut. Viewers can switch flows and exit playback to see all visible pages. Revoking the view link disables every shortcut for that link. It cannot revoke downloaded files.

Use compatible main builds of the editor and server for documents with flow names. Older clients may reject those boards.

## Prototype transitions

In [Night ferry](../examples/night-ferry.foldot), select the **Show boarding pass** button and open **Properties → Prototype → Transition**. Try **Move left** for a forward step, **Move right** for returning, **Fade** for a scene change or **Zoom** for gate details. Move up and Move down work for vertical layouts. Set the duration in milliseconds (50–2,000) and choose Ease out, Ease in out or Linear. Use **Instant** to remove the effect without removing the link.

![The selected boarding pass button has a 350 ms fade and linear easing](motion-settings.png)

Effects belong to the triggering object. They run when a pointer activates a link to another screen or opens or swaps an overlay. A tap follows the same route. Keyboard navigation, restart, Back and scroll-to-layer jumps are immediate. Reduced motion skips the effect and stops an active transition. Previous screens cannot receive input while leaving. The latest destination stays active if you navigate again.

These settings travel with editable documents, presentations and live views. Use compatible main builds on both ends. Older apps may reject saved documents containing transitions.

## Smart animate

Select **Templates → Design → Solstice**. In **Present**, click **View midnight edition**. The planet changes its center and size, the telescope rotates and the named paints change. Click again before it finishes to reverse from the current position. Keyboard activation, Back, and reduced motion skip the effect.

### Build a second state

1. Place an object and a button inside a frame. Select a button with no action. In **Properties → Prototype** choose **Create linked screen**.
2. Foldot finds space on the right, copies the visible layers and internal connectors, assigns names to editable unnamed layers, and links the two buttons. Undo reverses this as a single edit. Comments, hidden subtrees and the original flow name stay on the original.
3. Move, resize, rotate or recolor an object in the new frame. Press **Present** and click the button. A second click returns to the other state.

For an existing pair of screens, give the corresponding objects matching **Layer name** values in Properties. Select the trigger, set **On click → Navigate to**, choose its destination and select **Transition → Smart animate**. Expand **matched layers** and click a row to edit that destination layer.

![Smart animate settings and the destination layer list](smart-settings.png)

### How matching works

Names are case-sensitive and must be unique among siblings. Types must match. Nested layers match inside corresponding frames, including a single unnamed subframe on each side. The two outer screens can have different names. Shared colors, constraints and auto layout are resolved before motion. Rotation takes the shorter path. Button labels switch to the new text when activated.

Overlays and swaps support the other transition options. A navigation with no matching layers or a gradient destination background uses a fade. Unmatched layers, different text, gradient layers, changed images, custom widgets and tables fade. Paths change their placement and paint. The individual path points do not interpolate.

Editable HTML keeps layer names. Presentation HTML replaces matching names with local numbers. As with other exports, the playback data and full source images can be read. Use matching main builds of the app, SDK and server.

## Try a template

From the Foldot menu, choose Templates and search by title or description. Use the eye icon to preview the template. Boards with frames also support Present from the preview. Escape closes one overlay at a time, then returns to preview and finally the gallery. Choose **New board** to work on a copy or **Insert on this page** to add the objects in one undoable edit. In a room, inserted objects are shared with all editors. Save your work before replacing a board in standalone file mode.

## Draw and organize

| Action | How |
| --- | --- |
| New board, reopen a local board or import a file | Foldot menu |
| Add a template to the current page | Foldot → Templates → Insert on this page, then choose a template. Press 1 to see everything. |
| Move around | Space + drag, hand tool or trackpad |
| Zoom to fit | Shift + 1 for the whole page, Shift + 2 for the selection |
| Add a sticky, text, frame or button | N, T, F or B, then click or drag |
| Rectangle, ellipse or pen | R, O or P |
| Connect objects | L, click a source and a destination |
| Check spacing | Select objects, then hold Alt/Option and hover over another object. Distances use board units, including margins for nested bounds. Drag between two siblings with Snap to objects enabled to see matching distances. |
| Multi-select | Shift + click or drag a selection box |
| Make a grid or a flow diagram | Select top-level objects and use the arrangement tools |
| Add a table | Paste tab-separated cells. Double-click to edit |
| Batch-create notes | Paste several short lines |
| Undo, redo, duplicate | Ctrl/⌘ Z, Ctrl/⌘ Shift Z, Ctrl/⌘ D |

## More canvas controls

- Start in hand mode. Click an object to inspect it, drag to move the viewport, or press V to switch to selection. Right-drag pans without opening a menu. Right-click for actions.
- Choose a color with N. Stickies come in S, M and L sizes. The Stack tool dispenses more notes. F opens the frame picker with document, screen and slide presets.
- Use Ctrl/⌘ G to group, Ctrl/⌘ Shift G to ungroup and Ctrl/⌘ Shift L to lock. Hold Alt while dragging to duplicate. Drag a corner to resize and the round handle to rotate.
- Use the view menu for a line grid, dot grid or plain paper, snapping, object dimensions and the minimap. M toggles the minimap. Ctrl/⌘ 0 resets zoom. Open Zoom and navigation to type a percentage from 1 to 3000, including decimals, or choose Zoom to selection. Enter applies the percentage while keeping the viewport center fixed.
- Rename and add pages from the page menu. JSON and editable HTML contain every page. Static image export uses the active page. Update all collaborators to the same alpha before editing new shape types together.

Resizing the browser refits the initial canvas. After manual navigation the same world point stays under the viewport center. Narrow-screen creation controls use touch-sized targets.

Press **Ctrl+K** or **Cmd+K** to search available tools and actions. In shared boards, other editors on the current page appear as guest cursors. Anonymous pointer positions are relayed to the room while connected and excluded from board history and exports.

### Replace selected matches

On this development branch, open [Print desk](../examples/print-copy.foldot) to update just one word in a sentence and one connector.

1. Press **Ctrl/⌘ + F**, type `proof` and turn on **Whole words**. The list goes from six matches to five because it drops “proofreader”. The same sentence appears twice, once per occurrence.
2. Enter `sample` in **Replace with**. Check the second, italic “proof” and the connector “Proof approved”. Click a result to locate its object. With the search field focused, **Enter** goes forward and **Shift + Enter** goes back. On narrow screens the results collapse to a bar. Tap the count to return.
3. Choose **Replace checked (2)** or press **Ctrl/⌘ + Enter**. The first “proof” stays bold. The second becomes italic “sample”. The connector reads “sample approved” and keeps its endpoints. Close Find with **Esc**. Undo once to restore both changes.
4. To pass the edit on, redo it and export **Editable HTML**. The recipient can open the file offline, search for `sample`, make a change and save another copy with **Ctrl/⌘ + S**. Use **Presentation HTML** for playback only.

![Print desk with the second occurrence and connector checked for replacement](replace-selected.png)

**Scope.** Find starts on the current page. Choose **All pages** or select objects before opening Find and choose **Selection**. Selection includes descendants, explicitly selected connectors and connectors between included objects. Visiting results keeps the original scope. The list shows 60 occurrences at a time and keeps checks across result pages. The confirmation counts changed objects, so two replacements in one text box count as one updated object.

**Matching.** Search visible text, table cells and connector captions. Search and replacement are literal. Use **Match case** for capitalization. Whole words uses Unicode letters, numbers, combining marks and underscores as word characters. It does not segment Chinese sentences. New text takes the inline formatting of the first matched character. An empty replacement removes the matched text.

**Protection.** Hidden layers and collapsed descendants are omitted. Locked layers, connectors with locked endpoints and linked components can appear for navigation but cannot be checked. With no checks, **Replace all** applies to every editable match in scope. The shortcut only applies checked matches. If the board changes during a selection, choose **Review latest** and check the new results. Connector captions must fit within 120 characters. Parallel labels must stay distinct. An invalid edit cancels the whole batch.

### Pages and resizing

Use Pages to rename, duplicate, reorder and remove pages. On narrow screens choose More tools → Manage pages. Duplicate pages get independent internal links and discussion threads. Select multiple unlocked siblings in a free layout, then drag a corner to scale or the round handle to rotate. Single objects also have edge handles for changing one dimension.

### Inline formatting

Select part of a label, note or text block while editing. Use the formatting buttons or Ctrl/Cmd+B, I or U. The input edits plain text and the canvas renders styles after editing. Formatting commits the current draft. For concurrent edits the editor combines separate replacements where possible. When drafts overlap, copy the local recovery text before dismissing it. Use editor and server alpha.12 or newer together.

### Working with tables

Use **Foldot → Insert CSV or TSV** on main, or drop one UTF-8 file onto the canvas. Try [Field day](../examples/field-day.csv). Row one supplies the column names. The remaining records become editable cells. To keep every line as data, paste tab-separated text instead. A header appears above the data when any column has a name. Double-click the header to open the full table view.

CSV uses commas and TSV uses tabs. Quote fields that contain delimiters or newlines. Write two consecutive double quotes for a literal double quote inside a quoted field. A UTF-8 byte order mark is accepted. Missing cells are left blank. Each file may contain up to 2 MiB, 100 columns and 1 to 1,000 data rows. Limit single-line column names to 100 UTF-16 code units and cells to 10,000. Oversized files and unclosed quotes are rejected before insertion.

**Download CSV** includes column names. It prefixes values beginning with =, +, - or @ after optional whitespace with a single quote to reduce the chance of spreadsheet formula evaluation. A subsequent import retains that quote. Editable HTML preserves original values.

Select a table and use **Focus table** to work on a larger grid. Filter all columns or just one, sort, rename columns, wrap text, edit cells and manage rows and columns. Sorting and filtering affect your view only. Tab and Shift+Tab move horizontally, including across pages. Enter moves down in display order. Shift+Enter inserts a line break. Paste a block of spreadsheet cells to update the visible rows in one step. If the block does not fit a sorted or filtered view, clear the view or use a smaller block. Copy any unsaved cell text shown in the recovery banner before closing. CSV always includes the entire table in stored order. The undo and redo buttons apply to the board history.

### Mind maps

![A launch mind map with nested product and marketing branches](map.png)

Choose Formats → Mind map and click to place a topic. Press Enter to finish its label, then Tab for a child or Enter on a branch for a sibling. Drag a parent to move its branch. Use the selection controls to tidy the layout, fold or expand. Deleting or duplicating a topic includes its descendants. Maps are page-level trees.

### Style a line

On main, the preview stays at the top as you scroll. Try **Dash dot**, **Start → Diamond** and **End → Open arrow**. The sample updates with each choice. Its background contrasts with the selected color, and the pattern buttons stay legible in either theme. Strokes over 4 px are shown at 4 px in the sample only. When the selection has mixed styles, each section shows its own values instead. Click the close button or press Esc outside a field to return to the toolbar.

![A dash-dot connector with a diamond start and an open arrow, previewed in the dark inspector](connector-preview.png)

Select a connector and choose **Line style** in the floating toolbar. Pick a solid line, dots, short dashes, standard dashes, long dashes or a dash-dot pattern. Choose the weight, a color and whether to show an arrow at the end, both ends or neither. Changing the route keeps these settings.

With a wire selected, press **1** for straight, **2** for curve or **3** for elbow. Drag the blue dot on a straight wire to bend it. Press **[** or **]** to adjust the bend by ten board units, **Shift 0** to reset it, **Shift D** to cycle patterns, **Shift E** for arrowheads and **Shift R** to reverse. Press **Enter** to edit the label when the board has focus. Press **Esc** to close the style menu before clearing the selection.

![Six preview strokes, weight, arrowheads and color choices on a Print desk connector](line-style.png)

### Select matching connectors

1. Open **Templates → Diagram → Rail services** on main. Select **Express**, then open **Line style → Select same**. Choose **Path type**. Express and Shuttle both use straight connectors.
2. Open **Line style** again and enter **3.25** in **Weight**. Press Enter to apply or Escape to cancel. The field accepts values from 1 to 40 px, including decimals. Use Up or Down to adjust the draft by 0.25 px, or Shift with either key for 1 px. Undo restores both previous widths.
3. For a keyboard-only search after selecting a line, open Quick actions and enter **Select same line color** or **Select same line pattern**. Press **Shift J** to match the full appearance.

![Select same controls inside Line style on a single connector](match-line.png)

**Line style** matches the displayed color, weight, pattern and both tips. It ignores routing, text, pinned positions, bends and waypoints. **Path type** matches straight, curve or elbow. A line with default arrowheads and another with the same explicit tips match. The editor only selects visible, unlocked diagram connectors on the current page. The matching set is a one-time selection. Later edits do not add similar lines automatically.

![A precise 3.25 px weight shared by three selected lines with mixed patterns](line-weight.png)

The weight field shows the chosen value even when an extremely short connector draws thinner to make room for its tips. [Compare connector styles in the SDK](https://github.com/foldot/foldot-sdk#select-matching-connectors)

### Edit multiple connectors

1. Open **Templates → Diagram → Rail services** on main. Select **Local**. Hold Shift and click **Shuttle** and **Night train**. Shift-click again to remove a line. You can click the label or the stroke. On touch screens, tap one line and turn on **Select multiple connectors** in the floating toolbar. Tap other lines to toggle them. Turn the button off to return to single selection.
2. Open **Line style**. The weight is 4. Pattern, tips and color show **Mixed**. Enter `#285fb8` or `285fb8` in the hex field and press Enter. Three-digit shorthand works too. Escape discards the draft. Changing only color keeps each line’s weight, route, tips and text. The Express service stays untouched.
3. Press Escape to close the panel. **Shift Y** swaps each line’s own tips. One undo restores every pair. **Shift 2** fits the selected routes and their objects. **Shift K** selects all editable diagram connectors on this page. Escape clears the selection.

![Mixed line patterns and colors, a shared weight and separate start and end choices](mixed-connectors.png)

To reuse a style, select one line and choose **Copy style** in Line style. Select the destination lines and choose **Paste style**. You can also use **Ctrl / ⌘ + Alt / Option + C** and **Ctrl / ⌘ + Alt / Option + V**. The editor keeps this style locally. Pasting changes the color, weight, pattern and tips. It preserves text, routes, bends, pinned positions, waypoints and relationships.

Use **1**, **2** or **3** to switch every selected route to straight, curve or elbow. Auto route is available when the selection has no straight lines. Edit a single connector to change its label, waypoints, attachment, bend or direction. Delete removes only the selected lines. Undo restores them together. Hidden and locked wires and links to hidden objects are excluded. The selection stays local, including during live review, and is omitted from exported files.

[SDK API and host example](https://github.com/foldot/foldot-sdk#edit-multiple-connectors)

### Style each end of a connector

Open **Templates → Diagram → Rail services** on main. Click the **Express** label, open **Line style**, then choose one icon in each of the **Start** and **End** rows. The small preview above the panel shows both choices. On a short screen, scroll the style panel to reach the lower rows.

![The start circle and solid end arrow selected in Line style](wire-tips.png)

| With a connector selected | Result |
| --- | --- |
| Shift I | Cycle the start tip |
| Shift O | Cycle the end tip |
| Shift Y or the swap button | Exchange the two tips without moving the label, changing the route or reversing the relationship |
| Shift R | Reverse the actual connection. The start style follows the new source and the end style follows the new destination |
| Shift E | Apply the next None, End or Both preset, clearing individual choices |

Each row offers no tip, an open arrow, a solid arrow, an inward triangle, a diamond, a circle and a bar. For a start-only arrow, pick an arrow in Start and None in End. Search **Start tip** or **End tip** in Quick actions to choose by name. Press F1 and search **tip** for shortcuts.

Short connectors reduce their displayed stroke when there is too little space for the markers. The chosen weight stays in the document. Two editors can style opposite ends of the same wire independently. Choosing a preset replaces both. Prototype interactions and standalone arrow shapes keep their own controls.

[SDK example](https://github.com/foldot/foldot-sdk#style-each-end-of-a-connector) · [Server compatibility](https://github.com/foldot/foldot-server#style-each-end-of-a-connector)

### Arrange a flow

1. On this development branch, open [Print room](../examples/press-layout.foldot). Select **Draft** and press **Alt/Option + Shift + A** for the connected flow. To arrange a smaller section, Shift-click two or more steps and choose **Arrange flow** from the selection toolbar, context menu or Quick actions. **Shift + A** still creates an auto layout.
2. Choose **Top to bottom**. This would cover part of the heading. **Find space** tries to move the entire flow horizontally or vertically. **Original position** returns to the centered proposal. Use **Keep overlap** only when stacking objects is intentional. **Esc** cancels the preview.
3. Reset the options, choose **Left to right**, then set **Step gap** to 88 and **Branch gap** to 72. Use the up and down arrows for one pixel or hold Shift for ten. Both fields accept decimals from 0 to 2,000. Select **Apply layout**. Check the comment on **Print**. Undo restores all six positions together.
4. Select **Draft** and press **Alt/Option + Shift + P**. Test both branches, then create the six screens. Save **Editable HTML** for a teammate who needs the source or **Presentation HTML** for playback.

![Preview a six-step print flow with separate step and branch spacing](arrange-flow.png)

The preview is local. A board change requires a fresh preview. Choose unlocked, ungrouped layers on the same page in the same free layout. Automatic frame layouts and generated screen layers manage their own positions. Rotation counts toward object bounds. The overlap check covers visible sibling boxes. Text overflow and connector crossings may still need manual adjustment. Above 600 selected layers the dialog shows dimensions without the picture.

### Select connected steps

1. Open [Wayfinding](../examples/parcel-paths.foldot). Select **Dispatch**. Click **Select connected** on the selection toolbar or context menu. The shortcut is **Alt/Option + Shift + R**. Selecting a connector starts from both ends.
2. Compare **Upstream** and **Downstream**. Use **One hop** for immediate neighbors or **Entire flow** for all connected steps. The preview stays local. Use the arrow keys to switch scopes. Esc returns to the drawing with the original selection.
3. Choose **Select steps** to move or duplicate cards. Choose **Select connectors** to style only the highlighted links. **Zoom to selection** fits the result. A peer edit pauses the preview until you refresh.
4. To follow the two shortest paths, select **Order**, choose **Shortest paths** and set **Connect to** to **Reader**. Or Shift-click both endpoints and press **Alt/Option + Shift + B**. The six selected steps have six connecting lines. Both paths use four links and omit Invoice. Choose **Select connectors**, then **Line style**, and change the color. Undo restores those six lines together.

![Two equally short paths without the invoice branch](connected-selection.png)

| Hold Alt/Option + Shift | Result |
| --- | --- |
| R | Preview scopes and choose steps or connectors |
| C | Select the entire connected component |
| U | Include earlier steps by following incoming arrows |
| D | Include later steps by following outgoing arrows |
| H | Include neighbors one connector away |
| B | Include all equally short paths between two steps, or choose the second step |

All scopes start with the selected steps. Upstream and downstream follow stored wire direction. One hop, Entire flow and Shortest paths ignore direction. Parallel connectors count separately. Traversal stops at hidden, locked or grouped steps and locked or hidden wires. Only notes and diagram shapes on the same page participate. Prototype actions are separate. Selecting steps changes no board data or undo history. Duplicating them copies the internal wires among those steps. To edit only the exact path edges, choose **Select connectors**. Previews above 600 steps and connectors combined show counts only. You can still select the full result.

### Insert a connected flow

1. Open [Folio dispatch](../examples/dispatch-review.foldot). Select the green line between **Order** and **Track order**. Press **Alt/Option + Shift + J**, or search Quick actions for **Insert flow**. On a phone choose **Insert step → Insert flow**. When loose cards are available, choose **Use existing → Insert a connected flow** instead.
2. Check both delivery routes. **Continue from** defaults to every terminal step. Choose **By post** to send just that branch back to **Track order**. The other end remains unchanged. A closed loop needs an explicit exit. When more than one start can reach every step, choose **Start at**.
3. **Keep positions** rewires the drawing without moving it. Otherwise the steps move together around the selected point. Adjust the slider to move the group. If the area is crowded, the preview can move the group to a nearby opening. Check the proposed layout and choose **Insert flow**.
4. Undo once to restore the diagram. Press **V**, Shift-click to select all three delivery steps, then drag the selection onto the green line. Check the highlighted paths and release to review. Esc cancels the draft. Hold Shift during a drag to move without joining.
5. After inserting both branches, select **Order** and press **Alt/Option + Shift + P**. Create five screens and export [editable HTML or playback](#offline-handoff). Try **Pack → Standard → Track order** and **Pack → Express → Track order**. The editable file keeps the pinned discussion. The presentation excludes it.

![Review the two returns before inserting a delivery flow](insert-flow.png)

The candidate must be a complete, separate set of visible, unlocked notes and diagram shapes joined by wires. One start must reach all its cards. Locked or hidden links, direct navigation, groups, instances, component masters and generated layers are excluded. Frame layouts can require keeping all positions. The original source-side connector retains its ID, caption and starting attachment. The new returns inherit its line style and destination attachment. Internal links and pinned comments keep their IDs. If a collaborator edits the board, refresh the preview before applying.

### Drag a note into a flow

1. Open [Folio proofs](../examples/print-check.foldot). Press **V** to select. Drag the yellow **Proofread** note onto the line between Layout and Print. Point at the actual line, away from the endpoints. Release when both proposed links appear. The preview stays in your editor. Hold **Shift** during the drag to move the note without inserting it, or press **Esc** to cancel.
2. Click the comment on the note to read the original question. Undo once to restore the position and the original connector. The note keeps its identity, styling, text and comments throughout the move.
3. For a precise position, click a segment and press **Alt/Option + Shift + E**, or search Quick actions for **Insert existing step**. On touch screens select the line, open **Insert step → Use existing**, choose a card and adjust the slider. The toolbar starts in the middle. If more than eight cards are available, **Find a step** filters by name, shape or frame. Duplicate labels include a number and local coordinates.
4. Select **Layout** and press **Alt/Option + Shift + P**. Try **Send proof → Print**. Create the screens and export [editable HTML](#offline-handoff) to keep the notes and discussion. Export **Presentation HTML** to send the three screens without the pinned discussion.

![The selected note previews two links before release](move-step.png)

Automatic layout or a nearby obstacle can require a placement review. Check reflow, resize and overlap before confirming. Moving a card that already causes a detour still adjusts the route. Use **Insert existing step** to choose that obstacle explicitly. A change from a peer can cancel a pending drop or require refreshing a dialog.

The card must be a visible, unlocked, ungrouped note or diagram shape on the same page. Cards already used by another connector or direct link cannot join by dragging. Hidden wires also count. Linked instances, component sources and generated screen layers are excluded. Dragging inside auto layout keeps its reorder behavior. To reuse a sibling, select the connector and use the dialog. Cards in other auto-layout frames need to be moved out first.

### Choose an overlapping connector

When two connectors share a crossing or the same path, click the line. Foldot opens **Choose a connector** with each caption and its source and destination. Select the intended line before editing its label, route or inserting a step. A single visible line keeps the direct click behavior.

### Keep manual points

On the development branch, open [Print routes](../examples/print-routes.foldot). The upper row uses a dragged bend and a waypoint. The lower line has two waypoints.

1. Drag **Review** onto the middle of the blue **Priority** curve. Alternatively select Review, press **Alt/Option + Shift + E** and choose **Approve → Print**.
2. Leave **Keep manual points** checked to preview all four points. Uncheck it to compare a fresh route. With keyboard focus on the checkbox, **Space** toggles the preview. **Esc** cancels.
3. Keep the points and choose **Move step**. Draft connects directly to Send. The original Review card sits on the blue curve with one point on each side. Undo once to restore the original drawing.
4. For a shorter flow, select Review in the original top row and press **Shift + Delete**. Review the joined curve and choose **Remove step**.

![Preview of four manual points on the two print routes](route-points.png)

A bend becomes an editable waypoint. The curve between points can change. Points covered by the moved card or a new endpoint are omitted and counted in the preview. Check the count before confirming. A line supports up to 32 points. If a route exceeds this limit or has hidden controls, simplify it, turn off automatic routing to inspect it, or explicitly reset the affected lines. A peer edit resets the choice to keep when you refresh.

### Move a connected step

On the development branch, [open Order review](../examples/order-prototype.foldot). To inspect a parcel after packing it, drag **Inspect** onto the arrow between **Pack** and **Dispatch**. Release when the line lights up. Hold **Shift** during the drag to change only the card position.

1. On a phone, select **Inspect** and tap **Move step** in the selection toolbar. With the keyboard press **Alt/Option + Shift + E**. The context menu and Quick actions also offer **Move step**.
2. Choose **Pack → Dispatch**. Check both the new order and the connection left behind. In free layouts adjust the position along the line. In automatic layouts with several gaps, select one from the start of the line.
3. Press **Ctrl/⌘ + Enter** or choose **Move step**. **Esc** cancels. If a collaborator changes the board, refresh and review the route again. Undo once to restore the card, connectors and buttons.

![Moving Inspect after Pack with three linked buttons](relocate-step.png)

Export **Presentation HTML** and play **Ready? → Pack → Inspect → Dispatch → Restart**. The screen positions and numbers stay as designed. Open **Editable HTML** offline, select Inspect and move it back onto Ready? → Pack.

Only one incoming and one outgoing line are supported. Each label stays with its source, and the end marker travels with its destination. Hidden branches, duplicate routes, locked reflow and customized buttons can prevent a move. A child of an automatic layout stays in that frame.

### Remove and reconnect

On the development branch, [open Shipping](../examples/shipping.foldot) and select **Pack**.

1. Press **Shift + Delete** or **Shift + Backspace**. You can also choose **Remove and reconnect** in the selection toolbar, context menu or Quick actions.
2. Check the preview of Inspect → Ship. **Esc** cancels. If someone edits the board, refresh the preview and check again.
3. Choose **Remove step**. The frame shrinks to fit. Undo once to restore Pack and both connectors. **Delete** alone still removes both lines.

![Preview of Inspect connecting directly to Ship](remove-step.png)

Use a step with exactly one incoming and one outgoing line. The first line keeps its style and the last line supplies the destination port and arrowhead. A single label survives. Resolve different labels and duplicate routes first. A hidden branch still counts. Comments on the removed step stay where they were on the page.

For an offline handoff, [open Order review](../examples/order-prototype.foldot). Remove **Inspect** from the top row and export **Editable HTML**. Open that file offline and remove **Pack** the same way. Export **Presentation HTML** and follow **Ready? → Dispatch → Restart**. The skipped screens remain editable in the source copy with their artwork and numbering intact. A generated start screen, a step shared by several prototypes or customized button navigation can prevent automatic reconnection.

### Insert between steps

On the development branch, open [Editorial flow](../examples/choice-links.foldot). Standard and rush orders go to the same print screen. Add a stock check for rush orders only.

1. Select **Approved?** and press **Alt/Option + Shift + Enter**. On touch screens, tap **Insert between steps** in the selection toolbar. The command is also available from the context menu and Quick actions.
2. Under **Connection**, choose **Rush print · To Send to print**. Outgoing links appear first, followed by incoming links. Each named route has its own entry, even when two routes share a destination. Select a shape and enter **Check stock**.
3. Turn on **Review screens next** and choose **Insert step**. Compare the new screen and the change to the Rush print button. **Apply changes** updates the linked prototype. Cancel keeps the inserted step in the diagram for later review. Insertion and the screen update each take one undo.
4. Save **Editable HTML** and open the file offline. Export **Presentation HTML**. Follow **Review → Rush print → Send to print → Restart**, then **Review → Standard print**. Only the rush route visits Check stock.

![Selecting the rush connection while keeping the original label](insert-between.png)

![The same connection and review option on a narrow touch screen](insert-between-phone.png)

Leave the name blank to type on the new card after insertion. Reviewing screens immediately requires a name and a single editable prototype linked to the selected wire. The option is off by default. Existing steps and whole flows retain their separate placement controls. If another editor changes the board, refresh the preview. When the selected line disappears you must choose another connection before applying the draft.

Use [Insert step here](#insert-a-step-on-a-connector) on the line itself to start from a particular point.

### Insert a step on a connector

1. Open [Kiln notes](../examples/kiln-route.foldot). Click or tap the curve just to the right of the middle, away from the label. Choose the **+** next to the line or press **Alt/Option + Shift + Enter**. **Insert step here** is also available in Quick actions. The toolbar’s **Insert step** and **Alt/Option + Shift + N** start at 50%.
2. Choose **Chevron** and name the step **First firing**. All nine quick-create choices are available. When a shape button has focus, use Left, Right, Home or End to change it. Adjust **Position along path** from 5% to 95%. Arrow keys move by one percentage point and Shift with an arrow moves by a tenth. Auto-layout frames use [gaps between items](#insert-into-auto-layout).
3. Press Enter in the name field or choose **Insert step**. Leave it blank to type directly on the new card. Esc cancels the private preview. One undo removes the card and restores the original line. A later text edit has its own undo step.
4. Select **Shape the clay** and press **Alt/Option + Shift + P**. Follow **Air dry → Apply glaze** in the preview and create three screens. Export [editable HTML or playback](#offline-handoff).

![Use the plus beside a selected segment of the kiln route](insert-here.png)

![Preview both connectors and choose from nine shapes](insert-step.png)

Pick the line itself. Dragging its label or handles still edits the route. The plus appears between 5% and 95% of the path when there is space. If the plus cannot fit, use the shortcut or Quick actions. At an exact crossing, the first equally close leg wins. Pick a point to either side of the crossing and fine-tune the position. The planner preserves the order of manual waypoints even when a route passes through the same coordinates twice.

Both legs inherit the line style, tips and route type. The original label stays on the first leg. Existing pins stay at the outer ends. Curves are recalculated and waypoints inside the new card are removed. A message tells you if the planner found a nearby opening. The preview routes against visible obstacles and draws just the local objects. Endpoints must be visible and unlocked. A free-layout frame needs enough room for the new step. If a collaborator edits the board, choose **Refresh preview** and review the new position before committing.

### Insert into auto layout

1. Open [Studio release grid](../examples/studio-lane.foldot). Select the line between Draft and Publish. Press **Alt/Option + Shift + N** or choose **Insert step**. Name the new rectangle **Review**.
2. With two connected neighbors there is one position. In this fixed grid, the final card wraps onto a new row. The proposed frame grows from 596 × 184 to 596 × 364. Choose **Expand frame** to allow the resize. Cancel leaves the board unchanged.
3. Insert, undo once and redo. Save an editable HTML copy or present the frame. The links, order and expanded frame travel with the file.

In a horizontal or vertical frame, steps follow the layout direction and keep the configured spacing. When other items lie between the endpoints, use **Position from start** to choose a gap. The first gap is next to the source, including on a reversed connector. Hidden layers do not take a slot. The preview shows the local frame and up to twelve neighboring objects.

Hug contents follows the new content size. Fill children redistribute the available room. A fixed frame needs explicit approval to expand. A locked item that would move blocks insertion. See below for changes to enclosing frames. Refreshing a changed board clears any prior expansion approval and keeps your draft name.

![A fixed grid can wrap the last card into a second row](layout-step.png)

### Review nested frame sizes

1. Open [Editorial studio](../examples/release-stack.foldot). Select the line between Draft and Publish. Press **Alt/Option + Shift + N** or choose **Insert step**. Type **Review**.
2. Check the proposed sizes, listed from the inner grid to the outer studio. **Resize** marks a stored dimension that requires consent. **Auto** marks a size that follows the layout. No other editor sees this draft.
3. Choose **Expand 3 fixed frames** and insert. The grid wraps onto a new row. One undo restores the old line and the three original sizes. Redo, save editable HTML, then open it offline to keep working.

Changing the shape or gap clears approval. If another editor changes the board, refresh the preview and check the new sizes before submitting. A locked layer, a child that would still overflow, or a Fill dimension controlled by a wrapping grid can require a manual layout adjustment first. The operation only expands frames on the enclosing chain. Check the proposed placement when the outer frame grows.

![Sizing the grid, section and studio together](nested-step.png)

### Keep the calendar clear

1. Open [Editorial studio with a calendar](../examples/release-calendar.foldot). Select the line and choose **Insert step**. Type **Review**.
2. **New overlap** names the calendar below the studio. The solid outline shows the proposed frame. Dashed outlines show nearby objects. Choose **Move frame up 172 px** to preserve the original gap. **Keep overlap** deliberately keeps the frame at its original position.
3. Choose **Expand 3 fixed frames** and insert. Undo once to restore the position, sizes and original line. Refreshing after another edit clears both choices and keeps the step name.

The check compares the outer frame with visible top-level objects on the same page. It uses rectangular bounds including rotation, so empty corners can count. Existing overlaps, touching edges, comments and connectors do not trigger it. The diagram shows up to twelve new overlaps. The editor offers a move only when reversing growth on one or both axes clears the frame. Otherwise you can cancel to make room. Check protruding children and the inside of free-layout frames manually.

![Preview of a new overlap with the publication calendar](step-clearance.png)

### Fit text to shape

1. Open [Review desk](../examples/shape-labels.foldot). Select the diamond and press **Alt/Option + Shift + F** twice to compare the two layouts. On a phone, use **Fit text to shape** on the selection toolbar. You can also use the context menu, quick actions or the checkbox in **Properties**.
2. With fitting on, drag a corner or choose **Change shape**. The editor wraps the label inside the new outline. **Properties** shows the displayed size and the authored maximum. The shared text style stays linked. A mixed selection can turn fitting on together, then undo in one step.
3. Double-click to edit the complete text. If it ends in an ellipsis, enlarge the shape or shorten the label. Very small outlines may have no space for a readable glyph. Save editable HTML to keep editing offline. The playback file also uses the fitted labels.

![The outline of the decision sets the available space for its label](shape-labels.png)

Fitting is optional for eight diagram shapes. Existing labels keep their original layout. Quick create and Paste style carry the setting between diagram shapes. Text uses the fonts available on the viewing device, so line breaks can vary. In each browser, SVG, PNG, playback and the editor use the same fitting algorithm. Upgrade Canvas, SDK and Server together before sharing files with this setting.

### Export PDF

Choose **Export → Export PDF** from the editor. Foldot creates one page for each top-level frame, in the same reading order used by the Pages and presentation views. A board with no top-level frame exports the visible artwork to one page.

PDF export uses the authored artwork. Comments, hidden layers, page guides and frame layout grids are editor data and are omitted. The exported page uses the frame dimensions and keeps the artwork at a readable scale. Use **Editable HTML** when the recipient needs to continue editing. Use **Presentation HTML** when they only need playback.

For a multi-frame handoff, open [Coast walks](../examples/coast-grid.foldot), export PDF and compare the two pages with the frame thumbnails. Add or hide a layout grid and export again. The PDF pages stay unchanged because grid overlays are excluded.

### Extend flow

On the development branch you can paste the next steps directly onto an existing flow. The starting card stays in place.

1. Open [Print review](../examples/named-branches.foldot) and select **Ready?**. Choose **Extend flow** on the selection toolbar, in the context menu or in Quick actions. The shortcut is **Alt/Option + Shift + J**. With a connector selected the same shortcut opens **Insert flow**.
2. Choose **Try branches**. The first two lines give the outgoing connectors their labels and the new steps their titles. The last line is the shared destination. Leave the starting question out of the list.

   ```text
   Yes | Print proof
   No | Revise draft
   Final review
   ```

3. Try each direction. Choose a Bézier curve, straight line or elbow. Pick a card type and keep **Match source colors** on, or turn it off to select another color. Expand the preview to inspect the starting card and the proposed additions.
4. Select **Preview prototype next** and choose **Add steps** or press **Ctrl/⌘ + Enter**. Review the four screens, then choose **Create screens**. On a larger board, this second preview also follows existing routes from the starting card.
5. Save **Editable HTML** for handoff. Open it offline, rename **Print proof** on the board, press **Shift + F**, apply the update and save a copy. Export **Presentation HTML** for playback only. Try both choices and check that each path reaches **Final review**.

![The selected decision and three proposed steps in Extend flow](extend-flow.png)

![Two named Bézier paths from Ready lead to a shared final review](extended-branches.png)

For a simple list, choose **Sequence**. **Wrap after** turns the path back after the specified number of new steps. **Branch from selection** creates independent destinations. **Branch and rejoin** uses the final item as the common end. Turn on **Use label | title** to name paths. The [Bulk create](#bulk-create) text formats and limits apply, including a maximum of 500 new cards and a diagram preview for up to 250.

Start with one unlocked, ungrouped note or diagram shape. New steps use the displayed dimensions and sit at the top level of the same page, even when the starting card is inside a frame. The batch shifts farther along the chosen direction to clear existing objects. A crowded board may still require [label adjustments](#arrange-labels). A peer edit pauses the preview. Refresh and check placement before confirming. Adding the steps takes one undo. Creating screens takes a separate undo.

### Style new connectors

On the development branch, use the same line controls in **Extend flow**, connected layouts in **Bulk create**, and **Connect in order**. The preview updates as you work. Only new wires take the chosen style.

1. Open [the line style example](../examples/line-style.foldot). Select the circle at the end of the green line and press **Alt/Option + Shift + J**. Enter `Review` and `Publish` on separate lines. Choose the down arrow.
2. The new lines use the green elbow, dash-dot pattern, 4 px weight, circle and inward triangle from the incoming line. Choose the pattern sample for solid, dotted, short dash, dashed, long dash or dash dot. **Alt/Option + 4** cycles them. **Alt/Option + 1**, **2** and **3** switch to straight, Bézier and elbow paths.
3. Open **Line style** to set the start and end tips, swap them, choose a weight or pick a color. **Reset line style** returns to the default solid Bézier with an open arrow. **Match incoming line** restores the incoming style. The line direction in the diagram stays the same when you swap the tips.
4. Choose **Add steps**. Undo once to remove both new steps and their lines. Save an editable HTML copy to continue styling offline.

![Extend flow with a green dash-dot line, a circle at the start and an inward triangle at the end](flow-line-style.png)

**Extend flow** uses an incoming style only when all visible lines into the selected step agree. Missing or mixed styles start with the default. Labels, bends, waypoints and pinned attachment points stay on their original wires. After a peer edit, **Refresh preview** picks up changes to inherited fields and keeps your manual choices. With the weight menu you can choose a preset or keep an inherited decimal value. For a different exact weight, use [Line style](#style-a-line) on a committed connector.

### Bulk create

On the development branch, choose **Sticky note → Bulk create** or press **Alt/Option + Shift + Z**. You can also use Quick actions or right-click an empty spot on the canvas. Your text stays in the dialog until you create the cards. Ordinary canvas paste still creates notes or a table directly.

#### Make a decision from four lines

1. Choose **Try a decision** in the empty dialog. To enter the same example yourself, paste [these four lines](../examples/bulk-create.txt), choose **Branch and rejoin**, and enable **First card as diamond** and **Use label | title**.

   ```text
   Pickup method?
   Pickup | Choose a store
   Delivery | Enter address
   Confirm order
   ```

2. The first and last lines become the start and finish. The optional prefix before the first vertical bar names the branch connector. Without this option the bar stays in the card text. Select a Bézier curve, a straight line or an elbow. Select the preview to enlarge it. **100%** lets you scroll across a large drawing. **Esc** returns to the settings.
3. Check **Preview prototype next**, then choose **Create flow** or press **Ctrl/⌘ + Enter**. You now have four cards and four connected lines. Cancel the prototype preview to keep just the flow, or choose **Create screens** to add the four linked screens. Creating the flow and generating the screens each take one undo step.
4. Export **Editable HTML** and reopen it offline. Change **Choose a store** to **Choose a store and time** on the original card. Press **Shift + F** to review and apply the update. Save a new editable copy, then export **Presentation HTML** to play both routes.

![Bulk create previews four cards with Pickup and Delivery paths to one confirmation](bulk-create.png)

#### Start with your own text

- **One per line** works for lists. **Blank lines** keeps line breaks inside each paragraph. **Spreadsheet cells** uses tabs and line breaks to separate plain text cells. Turn on **Remove bullets and numbering** to strip one leading list marker. Repeated entries stay separate.
- **Grid**, **Row** and **Column** create independent cards. **Sequence** connects items in input order and reverses the direction of alternate rows to keep the path continuous. Leave Columns on Auto or enter a number. Pick a card type and color. The batch starts at the view center or the right-click position. It shifts right as a unit if visible objects occupy that space.
- **Branch from first** gives one step several destinations. **Merge into last** gives several entries one destination. Choose **Preview all entries next** to include all of them when creating screens. With **Branch and rejoin**, enter at least four items. The first card can be a diamond while the remaining cards keep your chosen type.
- Create up to 500 nonempty items of up to 256 characters each. Branch labels allow 25 characters. The diagram preview is available for up to 250 cards. Larger batches still show counts and keep the draft editable. Plain text cell splitting does not parse quoted spreadsheet fields.
- Another edit pauses the preview. Refresh to review the placement again. A rejected connection rule cancels the batch. The operation adds top-level cards on one page. It does not reorder existing objects or place cards inside frames.

### Turn a sticky note into a decision

[Gallery check](../examples/gallery-check.foldot) starts with four sticky notes, a comment and two ways out of the yellow note. Try this on the development branch.

1. Select **Level?** and open **Change shape** on the selection toolbar. On a keyboard, press **Alt/Option + Shift + S**. Hover over **Diamond** to preview the result. The check mark stays on **Sticky note** until you commit. Press **Esc** to leave the original untouched.
2. Open the menu again and press **D**, click or tap **Diamond**. Both branches, the incoming connector and the comment stay on the same object. A narrow screen temporarily makes space for the picker. Closing it restores the original view.
3. Select **Hang work**, press **Alt/Option + Shift + P** and create four screens. Export **Editable HTML**. Open the file offline, select the yellow diamond, open **Change shape** and press **N** for **Sticky note**.
4. Edit the note to say **Lights ready?**. Press **Shift + F** and review the changes. Apply them, then save a new editable copy. Export **Presentation HTML** for viewers. Play **Check → Yes** and **Check → No** to verify both routes.

![Change shape previews a yellow note as a diamond between two branches](note-conversion.png)

Select several notes and shapes to change them in one undo step. Converting a note turns on [Fit text to shape](#fit-text-to-shape) and keeps the original font size as the maximum. Converting to a sticky note uses the underlying fill and clears the diagram stroke, corner count, star radius and fit setting. Undo restores the previous styling. An object displaying a variable can switch between a note, rectangle and ellipse.

Preview stays local. A peer edit closes the picker. Update Canvas, SDK and Server together before using this feature in a shared room. Older servers may reject simultaneous changes to the kind and shape-specific settings.

### Change a shape in place

1. Open [Review flow](../examples/review.foldot). Select **Review**. Choose **Change shape** in the floating toolbar, right-click menu or quick actions, or press **Alt/Option + Shift + S**.
2. Hover over **Triangle** or use the arrow keys. The selected shape and both connections preview the new outline. The check marks the original shape. Press Esc to discard the preview. Only your editor shows it.
3. Choose **Diamond** with a click, a tap or **D**. Enter applies the focused shape. Shift-click **Release** to add it to the selection, then change both shapes in one operation. Undo once to restore their different outlines.
4. Save an editable HTML copy. Open it offline, switch the diamond to an ellipse and save a second copy.

![Preview a diamond between two connected steps](change-shape.png)

The picker includes sticky notes and all eight diagram shapes. Text, template slots, components and linked copies keep their own editing behavior. A hidden or locked parent prevents the change. The editor keeps identity, local geometry, layer order, fill, labels, comments and relationships. Polygon sides carry between polygons and stars. Only stars use an inner radius. For long labels, try [Fit text to shape](#fit-text-to-shape).

A peer edit closes the picker. Inspect the latest board before retrying. Upgrade the editor, SDK and sync service together for linked typography on polygon shapes. Older builds can reject those links. [SDK example](https://github.com/foldot/foldot-sdk#change-diagram-shapes)

### Preview a connected shape

Try [From draft to release](../examples/quick-drop.foldot) on this development branch.

1. Select **Draft**, then drag its right connection point to empty space. On touch screens, tap the point and then the destination. The selection toolbar steps aside.
2. Move over **Ellipse** or use the arrow keys. The preview shows the size, position and connection before you add anything. The menu stays still as you explore the choices. Press Esc to cancel.
3. Press Enter or choose the tile, then type **Review**. Press Enter to finish. Drag from Review to add **Release**. On a free canvas, dragging from a port between ordinary diagram shapes keeps the starting dimensions and paint. Switching between a sticky note and a diagram shape uses the target tool’s defaults.
4. Select Draft and press **Alt/Option + Shift + P** to preview all three steps. Export editable HTML to hand off the sources, or presentation HTML for playback.

The preview is local. Only confirmation submits the object and connector together. A peer lock can prevent the edit. A layout frame can reposition a newly added child.

![Previewing a connected ellipse before adding Review](quick-drop.png)

### Repeat copies

On this development branch, [open the Alpine label](../examples/label-sheet.foldot) and click the artwork once. The eight layers form one group.

1. Choose **Repeat copies** from the selection toolbar or Quick actions, or press **Alt/Option + Shift + M**. On a phone, swipe along the selection toolbar to reveal more actions.
2. Choose **Grid**. Enter **5** in Copies and **3** in Columns. Keep both gaps at **24 px**. The original occupies the first cell. A partial last row is fine. The preview shows the dimensions of the entire sheet.
3. Choose **Create copies**. The six labels stay selected. Undo once to return to one label. Redo restores the full sheet. Export **Editable HTML**, open the downloaded file offline and double-click the last title to personalize it. Press **Ctrl/⌘ + S** to save another copy. Presentation HTML is for playback only.

![Preview of six Alpine labels arranged in three columns with equal gaps](repeat-copies.png)

**Repeat a move.** Hold Alt/Option while dragging an object or group. Press **Ctrl/⌘ + D** to repeat the last displacement. You can also duplicate first, nudge or drag the copy, then duplicate again. A turn of one supported object repeats too. Selecting something else, undoing, or receiving a board change ends the sequence.

**Enter an exact step.** In **Offset**, enter the extra count and horizontal and vertical distances. Each step begins at the previous copy. Negative numbers go left or up. Try a single rectangle with X set to 150, Y to 0 and Rotation to 10°. Use the up and down arrows in a field to adjust by one, or hold Shift for ten. Press Enter to apply or Escape to cancel. Only the last set stays selected.

Choose unlocked objects in the same free layout. Rotation is unavailable for groups, frames and mind map topics. The grid uses rotated bounds and does not avoid other content. Watch for a warning if copies cross the parent frame. Internal connectors stay inside each new set. A peer edit pauses the private preview until you refresh it.

### Quick create on four sides

Try a three-step flow on this development branch. Draw a rectangle and press Enter to edit its label. Type **Draft**, then press **Ctrl/⌘ Enter**. Type **Review** and move the pointer to the right edge point while the cursor is still in the label. Click the plus and choose **Ellipse**. Start typing **Publish** immediately. The two arrows stay attached when you move a step.

![An empty ellipse is ready for typing after two connected rectangles](quick-label.png)

**Add text** appears only in the active field when there is room. You can leave the label empty. The hint never becomes a label, even after an offline handoff. Typing those words yourself saves them normally.

When the canvas is zoomed out and the label would be smaller than 12 px on screen, Foldot enlarges the active field. Press Enter to return to the original appearance. At very small scales the points disappear to avoid overlapping targets. Use **Ctrl/⌘ + Shift + Enter** for the next shape or **Ctrl/⌘ + Alt/Option + Enter** for a sibling branch.

1. Select one unlocked rectangle, ellipse, built-in polygon or sticky note. Hover over a connection point on the top, right, bottom or left. The plus and translucent preview are private. Move away to dismiss them.
2. Click the plus. On a shape, choose the next shape and type. Hover over a tile or move through the choices with the arrow keys. Press Enter to insert the previewed shape. Shift + an arrow key changes direction and keeps that shape. Esc cancels the choice. The original size and appearance carry over. The new shape and its connector share an undo step. Bézier is the default.
3. When space allows, click the small plus at the original end of the new line for another branch. You can also select the new step and choose **Add sibling branch**. Additional branches use the nearest open slots on that side. To continue in a row instead, press **Ctrl/⌘ Enter** while typing.
4. Clicking the plus on a note creates another independent note immediately. For [a named link](#named-branches), open Quick create on the toolbar and enter a label. You can also drag a port to empty space and choose **Sticky note**. Drag onto an existing object to connect it directly. Shift-click a port to pick an existing destination with the next click.

Use **Alt/Option + Shift + an arrow key** to start from a particular side. On touch screens, tap **Quick create** in the selection toolbar, choose a direction and tap a shape. Tapping the port itself still starts a two-tap connection. Locked objects cannot start a branch.

![The shape picker leaves Draft, Review and the preview visible](quick-picker.png)

When you click or drag a point while writing, the editor saves your label first. Canceling the shape picker keeps that label. If a collaborator has changed the same text, copy your draft from the recovery prompt before trying again. Finish composing a character before using a point.

For repeated drawing, open **Shapes and lines → More shapes** or press **Alt/Option + B** to focus search. Try **circle**, **判断**, or **straight connector**. Use ↑ and ↓ to browse, then press Enter to activate a tool. Click or drag on the canvas to draw. Esc in search clears the query, then closes the library. Large canvases keep the library open while drawing. At widths up to 680 px or heights up to 480 px it closes after picking a tool. Recent shapes, search and hover previews stay out of saved and shared board data.

### Continue from a label

On the development branch, open [Quick create](../examples/quick-chain.foldot) and double-click the last circle. You can keep drawing directly from the formatting bar while the text cursor is in the shape.

| Button | Keyboard | What happens |
| --- | --- | --- |
| Arrow | Ctrl/⌘ + Enter | Continue with the same shape. A sticky note creates a separate sticky note. |
| Choose next shape | Ctrl/⌘ + Shift + Enter | Preview a different shape, direction and connector. Cancel keeps the label you just typed. |
| Add sibling branch | Ctrl/⌘ + Alt/Option + Enter | Start another path from the previous step. This needs one eligible incoming connector. |

![Two rectangles and a circle with the three continuation controls at the start of the formatting bar](quick-turn.png)

1. Type **Check** and open **Choose next shape**. Point down and select **Diamond**. Type **Ready?**.
2. Use the arrow to continue down. Type **Print**, then choose **Add sibling branch**. Enter **No** in the connector label and choose **Ellipse**. Type **Revise**. Both paths start at the diamond.
3. Press Enter and export **Editable HTML**. Reopen the file offline, double-click Revise and continue the diagram. Save a copy to pass it on.

On a short phone the formatting bar moves to the bottom during entry. Swipe across it for the other tools. When a connection point cannot fit, use **Choose next shape** to select its direction. Finish composing a character before continuing. If someone else changed the same words, recover your draft before adding a step.

![The label stays visible above the bottom toolbar while typing on a narrow phone](quick-turn-phone.png)

### Keep typing at the end of a layout

On this development branch, open [Shipping](../examples/shipping.foldot). Select **Ship** and press **Ctrl/⌘ + Enter**. Type **Deliver**, press **Ctrl/⌘ + Enter** again and type **Sign**. On a touch screen, double-tap **Ship** and use the arrow on the formatting bar while typing. In a vertical layout the arrow points down.

![The next label is ready for typing, with the new connector already attached](append.png)

The new step keeps the shape and incoming line style. Repeating a sticky note creates a separate note. The row grows with its contents. A fixed frame with enough space works too. Undo the text and then the insertion to remove the new shape and its line together.

![The same action at the bottom of a narrow screen](append-phone.png)

For a different shape or placement, use **Ctrl/⌘ + Shift + Enter** to open the full picker. Repeating in the middle, moving other layers, changing a fixed size or covering visible artwork opens the placement preview. Check the proposed position before adding the step. A wrapping grid can continue on the next row.

Save **Editable HTML** and reopen the file offline. Repeat from **Sign** and type **Archive**. Press Enter and save another copy. The six shapes stay in the same frame.

### Preview a step in its layout

Open [Order review](../examples/order-review.foldot) on the development branch. Select **Ready?** and press **Ctrl/⌘ + Shift + Enter** or tap **Quick create**. Hover over Rectangle, or use the arrow keys to focus it. The translucent step appears between Ready? and Dispatch. Dispatch moves to the right and the frame widens in your preview. **After · Step 3 of 4** describes the new position.

![The picker previews a rectangle inside the row and makes room before Dispatch](layout-picker.png)

Press **Shift + ←** to put the new step before Ready?, or choose the left arrow. Try a connector label or change the path. **Use existing** returns to the saved layout while you choose a destination. Escape returns to the shapes. Escape again cancels the draft and restores the original view.

Select a shape to [review and confirm the placement](#continue-in-auto-layout). If an adjacent layer is locked, the picker hides the unavailable preview. Choose the shape, then try **At end** or **Place on page**. A collaborator sees the new layout only after you confirm.

![All shape choices and directions remain available on a short touch screen](layout-picker-phone.png)

### Continue in auto layout

On the development branch, open [Order review](../examples/order-review.foldot). The frame holds three shapes with room for two gaps. Add an inspection between the decision and dispatch.

1. Select **Ready?** and press **Ctrl/⌘ + Shift + Enter** or tap **Quick create** on the selection toolbar. Choose **Rectangle**.
2. Under **Auto layout**, try **Before selected step** and **At end** in **Position**. Switch back to **After selected step**. The preview outlines step 3 of 4. Dispatch moves right and the frame grows from 672 × 168 to 896 × 168. Escape cancels the preview.
3. Choose **Expand and add** or press **Ctrl/⌘ + Enter**. Type **Inspect** and press Enter. The new connector runs from Ready? to Inspect. Other shapes keep their connections. Undo once for the text and again for the insertion, wire and frame change.
4. With Inspect in place, save **Editable HTML** and open it offline. Select Inspect, press **Ctrl/⌘ + Enter**, confirm and type **Pack**. Press Enter and save another editable copy. The frame now measures 1120 × 168. Export **Presentation HTML** to show all five shapes together.

**Make the flow clickable.** [Open the finished example](../examples/order-prototype.foldot) or follow these steps in your editable copy. First, [connect to existing steps](#connect-to-an-existing-step) to finish the two remaining links. Connect Order to Ready?, then Pack to Dispatch. Select Order, press **Alt/Option + Shift + P** and choose **Create screens**. Export **Flow 1** as **Presentation HTML** and follow Ready? → Inspect → Pack → Dispatch → Restart. Save **Editable HTML** to hand over the diagram and the five screens together.

![Preview the inspection between the decision and dispatch](auto-step.png)

![Review the same position on a narrow touch screen](auto-step-phone.png)

Rows, columns and wrapping grids follow the frame’s layout. Left and up start before the selection. Right and down start after it. If a locked layer would have to move, try **At end**. If a collaborator changes the board, choose **Review again** to start from the latest version. Review any new overlaps before confirming.

**Place on page** adds an independent layer. It stays out of this frame’s presentation even if the shapes appear close together on the canvas. Dragging to a specific point still uses the drop location.

### Continue past a frame edge

On the development branch, open [Checkout flow](../examples/checkout-flow.foldot). Select **Done?** and press **Ctrl/⌘ + Shift + Enter**. On touch screens, tap **Quick create** on the selection toolbar. Choose **Rectangle**.

1. The rectangle would extend beyond the right edge. Compare **Expand frame** and **Place on page**. The first preview grows the frame from 1180 × 420 to 1400 × 420. The second keeps its original dimensions and leaves the new step out of the presentation.
2. Choose **Expand and add** or press **Ctrl/⌘ + Enter**. Type **Dispatch** and press Enter. Undo the label, then undo once more to remove the rectangle and its connector and restore the original frame. Escape in the preview cancels placement.
3. Save **Editable HTML**, open it offline and select Dispatch. Press **Ctrl/⌘ + Enter** to repeat, confirm expansion and type **Received**. Export **Presentation HTML** to play the six steps together.

![Review the proposed fifth step and the new size before expanding Checkout flow](expand-frame.png)

![The same expansion controls with a narrow touch viewport](expand-frame-phone.png)

Expansion is available for automatic Quick create placement in a free layout. When the usual position would cross the edge, Foldot first looks for a nearby gap in the chosen direction. A step that fits stays in its source frame without a prompt. Dragging to a chosen position still uses the drop location. The preview lists changes to enclosing frames and leaves 24 units on each expanded side. Original artwork keeps its canvas position. If expansion would newly intersect a visible sibling, review the overlap before allowing it. A peer edit invalidates the preview. **Review again** reopens the shape picker when the source is still available.

Grouped, rotated, linked or automatically arranged frames and locked layers that need repositioning can prevent expansion. The check uses object bounds and ignores wires and comments. Check line crossings and long labels visually. Pages with over 1,000 objects show the dimensions without a thumbnail.

### Choose a connector path in Quick create

On this development branch, open [Print review](../examples/return-flow.foldot). Start a second branch beside the existing proof.

1. Select **Brief**, press **Ctrl/⌘ + Shift + Enter** and type `Review` in **Label**. Press Enter to return to the shapes. On touch screens use **Quick create** on the selection toolbar.
2. Choose **Elbow** beside the label and hover over **Diamond**. The first row is occupied, so the preview bends into the free space below it. Try **Alt/Option + 1** for straight, **2** for Bézier or **3** for elbow while holding the same modifier. You can also choose the path after dragging an edge point to empty space. Straight lines may cross other shapes.
3. Use the line sample beside the path to choose **Dashed**. **Alt/Option + 4** cycles through Solid, Dotted, Short dash, Dashed, Long dash and Dash dot. You can change the path without losing the pattern. The same control works in **Use existing**.
4. Choose **Diamond**, type `Inspect` and press **Ctrl/⌘ + Enter**. The next connector uses the same path and pattern. With **Ctrl/⌘ + Shift + Enter** you can change direction, shape or path. A sibling starts with the style of its own branch. Selecting another step follows its visible incoming lines when they agree.
5. Press **Esc** to discard a preview. When you confirm a choice, the card and connector share an undo step. Two sticky notes stay independent if you leave the connector label empty in the directional picker.

![A second branch from Brief previews a dashed elbow connector and a diamond](quick-path.png)

### Continue a styled connector

Open [the line style example](../examples/line-style.foldot) on the development branch. The last circle has a green dash-dot elbow with a circle at one end and an inward triangle at the other.

1. Select that circle. Press **Ctrl/⌘ + Shift + Enter**, then **Shift + ↓**. On a phone, tap **Quick create**, then the down arrow. Preview **Rectangle**. The line shows the weight, color, pattern and tips before you commit.
2. Use the line sample to choose **Swap tips** (**Alt/Option + 9**), **Reset line style** (**Alt/Option + 0**) or **Match incoming line** (**Alt/Option + 8**). Reset starts a solid Bézier curve with an open arrow. Match is available when the visible incoming lines agree. Changing the line style keeps your caption and your selected connection points in **Use existing**.
3. Choose **Match incoming line**, add the rectangle and type `Review`. Press **Ctrl/⌘ + Enter** and type `Ship`. Finish the label, export **Editable HTML** and open it offline.
4. Select Ship and choose **Add sibling branch**. Swap tips and choose **Diamond**. Type `Revise`. Review now has two outgoing connectors. The new branch looks for space beside the first marker on the same side. The original connector keeps its position.

![Quick create previews the green dash-dot connector before placing a rectangle](quick-style.png)

![The two branches from Review keep separate circle and triangle markers after offline editing](quick-style-branch.png)

Multiple incoming styles or no incoming line start a fresh solid Bézier. The active preview is local. When changing style, only the new wire is affected. Positions chosen for an existing destination stay with that destination. A new shape uses the direction in the picker. Existing labels, bends and waypoints are never copied. The **Connect** tool uses its own path setting. Very small or crowded edges may still share a port. Use [custom positions](#adjust-the-connection-points) for manual placement.

### Connect to an existing step

On this development branch, [open Print review](../examples/return-flow.foldot). The flow ends at **Review**. Give the reviewer a way to send the job back to **Brief** without making another copy of the brief.

1. Double-click **Review**. While typing or with the circle selected, press **Ctrl/⌘ + Shift + Enter** to open Quick create. Use **Shift + Down** to start the return line at the bottom. On a phone, select the circle, tap **Quick create** and choose the down arrow.
2. Press **L**, type `Revise` and press **Enter**. Choose **Use existing** or press **E**. Search for `Brief`. Use ↑ and ↓ in the search field or tap a result to preview the line. The list shows the frame, layer name when different, shape type and local coordinates. **Esc** returns to the shapes with the caption intact. A second **Esc** cancels the preview.
3. Set **Start** and **End** to **Bottom**. Both endpoints now face down, leaving the first two arrows clear. Try **Bézier**, **Straight** and **Elbow** in **Path**. To follow a moving shape automatically, set either side to **Auto**. A fixed side rotates with its shape. Straight lines take the direct path and may run through other objects.
4. Press **Enter** in the search field or choose **Connect**. From a side or path control, use **Ctrl/⌘ + Enter**. Foldot adds one connector and selects the destination. The three original steps stay in place. One undo removes the line. A label you finished before opening the picker keeps its own undo step.
5. With **Brief** selected, press **Alt/Option + Shift + P** and choose **Create screens**. Export **Presentation HTML**. Click **Proof → Review → Revise** to return to the first screen. For a teammate who needs to keep editing, export **Editable HTML**. They can reopen it offline and save a new copy.

![A return line from Review to Brief with Revise as its caption](quick-link.png)

With focus in the step search field, **Alt/Option + 1** previews a straight line, **Alt/Option + 2** a Bézier curve and **Alt/Option + 3** an elbow. You can change the destination while keeping the sides, path and caption. Nothing is added until you connect.

Search includes eligible notes and diagram shapes on this page. Use the layer or frame name to distinguish repeated titles. The list pages through 40 results at a time. Hidden, locked, grouped and component layers are excluded. A second connection to the same destination needs distinct nonempty captions on both lines. Show hidden connectors before adding another one. A collaborator's edit invalidates the preview. Choose **Refresh** and check the destination before connecting again. An embedded editor may have additional connection rules.

### Adjust the connection points

With **Use existing** open, drag either small circle along its shape. A rectangle, diamond or ellipse keeps the point on its outline. The view stays still during a drag. Press **Esc** before releasing to restore the previous point. Clicking or tapping a circle opens its percentage fields.

In [Print review](../examples/return-flow.foldot), preview the return from **Review** to **Brief**. Press **Alt/Option + 5**, set the start to X 80%, Y 90% and choose **Set point**. Press **Alt/Option + 6** and set the end to X 32%, Y 100%. The position is measured from the upper left before rotation. An interior value snaps to the nearest edge. **Enter** accepts the fields and **Esc** cancels the adjustment.

![A return path from a circle to a precise position on the bottom edge of Brief](quick-edge.png)

You can also choose **Custom** or **Edit point** under **Start** and **End**. This works even when the handles are too close together to drag. Choose **Auto** to release a point. Nothing reaches your collaborators until you choose **Connect**. If someone changes the board while you are typing, refresh and review the endpoints again.

### Named branches

On this development branch, open [Print review](../examples/named-branches.foldot). The example starts with one decision. Give each route a short name so readers know where to go.

1. Select **Ready?** and press **Ctrl/⌘ + Shift + Enter**. Press **L** in Quick create, type **Yes** and press **Enter** to return to the shapes. Press **R** and type **Print**.
2. While typing, press **Ctrl/⌘ + Alt/Option + Enter**. The editor finishes **Print** and starts another branch from **Ready?**. Type **No** in the connector label field. Press **Enter**, then **O** to insert an ellipse. Type **Revise** and press **Enter**.
3. Select **Ready?** and press **Alt/Option + Shift + P**. Review the three screens and choose **Create screens**. Export **Presentation HTML** to try the Yes and No buttons offline.
4. Export **Editable HTML** for the next editor. In that file, select **Ready?** and press **Alt/Option + Shift + T** to [edit the choices](#edit-choices). Rename a choice, save and review the proposed button change. Save a new copy.

![Preview of a No branch beside the existing Yes route in Print review](named-branches.png)

**On touch screens** tap **Quick create**, enter the connector label and tap a shape. Select the new step and choose **Add sibling branch**. Swipe along the selection toolbar if needed. The same action is in Quick actions.

**While the picker is open** a preview stays local. A label can contain up to 25 characters. Use Shift with an arrow key to change direction without losing the label. Escape cancels the preview. Each new shape and named connector share one undo step. A subsequent edit to the shape text has its own undo step. Two consecutive sticky notes stay independent unless you enter a label to connect them.

The sibling shortcut needs one visible, unlocked incoming connector between eligible steps. At a merge, select the intended source directly and use Quick create. If a collaborator removes the incoming connection before you confirm, pick the source again.

### Choose next shape

On this development branch, you can switch shapes and turn a corner without reaching for the mouse. Start with an empty board or [open the three connected shapes](../examples/quick-chain.foldot), double-click the circle and continue at step 3.

1. Draw a rectangle, type **Step** and press **Ctrl/⌘ + Enter**. Type **by** in the second rectangle.
2. Press **Ctrl/⌘ + Shift + Enter**. This saves the current label and opens Quick create. Press the right arrow to preview an ellipse, then Enter to accept. You can also press **O** directly. The connector and new object share one undo step.
3. Type **step** and press **Ctrl/⌘ + Shift + Enter** again. Press **Shift + Down**, then **D** for a diamond. Type a decision. **Ctrl/⌘ + Enter** continues down with the same shape. Selecting a different object resets the direction.
4. Press **Esc** in the picker to return to the previous view. No object or link is added. The label you finished stays on the board. **Shift + Enter** still inserts a line break while typing.

![Quick create shows an ellipse to the right of the second rectangle](choose-next-preview.png)

![After choosing the circle you can type immediately, including in editable HTML](quick-chain.png)

You can also select **Choose next shape** in Quick actions. On touch screens, tap **Quick create** on the selection toolbar, then choose a direction and a shape. When you turn a corner, the picker looks for a free spot beside the flow. If the opposite edge is just too narrow, the preview temporarily shifts to make room. On small screens the active step and preview take priority. The next label opens at your original zoom. Consecutive notes stay independent when the connector label is empty.

To recolor a [quickly created flow](#quick-create-on-four-sides), start with a filled square and make a second square followed by a circle. Finish typing, select the first square and open [Select similar](#select-matching-objects). Check **Fill** and uncheck **Type** to include the circle. Choose **Select**, then **Color**. The three shapes change together and keep both connectors.

![Two squares and a circle recolored together after Quick create](quick-create-recolored.png)

### Edit a flow in landscape

On the development branch, open [the three-step flow](../examples/quick-chain.foldot) in a landscape window and edit the circle. With room beside the document or zoom controls, the formatting bar moves there while you type. Swipe the bar horizontally to reach the other tools. Press **Ctrl/⌘ + Enter** to add another step. The canvas keeps your zoom.

![The two preceding steps remain visible while editing the last circle on a landscape phone](landscape-chain.png)

### Keep typing

Use **⌘ Enter** on Mac or **Ctrl Enter** on Windows and Linux while editing or selecting an unlocked object. This works with a single ordinary sticky note, rectangle, ellipse or built-in polygon.

- On a sticky note, type one idea, use the shortcut and start typing the next. The new note has the same size and appearance. It has no connector.
- On a diagram shape, the shortcut starts a blank shape of the same kind with a connector. Undo removes the new shape and the wire together. The text you just committed to the original stays there.
- Press **Enter** to finish or **Shift Enter** for a line break while editing. For connected sticky notes or a different destination, use [Connect to new shape](#connect-to-a-new-shape).

The editor starts on the right. On this development branch, an explicit [Quick create direction](#choose-next-shape) carries forward while you work on the latest step. The editor pans to keep the next connection point within reach when there is room. After several keyboard repeats you can switch to the mouse, click the right point and choose a different shape without panning first. Rotation, content, links and component bindings are not copied. The shortcut leaves components and prototype actions alone.

![Standalone ideas and a connected flow created with the same keyboard shortcut](quick-repeat.png)

### Connect to a new shape

Try this on a blank board built from main.

1. Make a sticky note called **Find a studio**. Drag its right connection port to open space. On a phone, tap the dot and then an empty spot. The line preview and menu stay private until you choose.
2. Press **N** for a note, type **Choose a time**, then press Enter. For a flowchart, **R** inserts a rectangle, **O** an ellipse and **D** a diamond. Arrow keys move through the menu. Escape cancels the draft.
3. With the new note selected, press **Alt / Option + Shift + N** or choose **Connect to new shape** from the context menu. This finds room on the right. On the development branch the editor temporarily fits the source and proposed card in view. Esc restores your previous view. Enter accepts the focused choice, which matches the source when available. Name the note **Confirm booking**.
4. Select the three notes. Choose **Properties → Create prototype**, then **Present**. Follow both actions and restart. Choose [an editable or playback handoff](#offline-handoff).

![The booking notes and the three linked screens they generate](connected-notes.png)

Only a new connection opens the picker. Dragging an existing connector end to empty space leaves it in place. If you drop inside a frame, its new child uses frame coordinates. Notes inherit the source note’s appearance. Flowchart shapes carry visual styling across shape types. The editor leaves the original text, links and component bindings on the source.

Creating the destination and its wire is one undo step. Editing the label afterwards is a separate step. Locked or deleted sources and rejected SDK rules cannot leave a stray destination. [SDK example](https://github.com/foldot/foldot-sdk#connect-to-a-new-shape)

### Connect anywhere on a shape

With the canvas focused, press **L**. Move along a card, ellipse or built-in polygon until a dot shows where the connector will attach. Drag to another shape’s edge. On a touch screen, tap the first edge, then the second. Dropping on the body away from its edge leaves that end automatic. Press Escape to cancel.

Try **Templates → Diagram → Signal flow**. The inputs share the Mix bus but land at different heights. Drag an endpoint to slide it along the edge. Hold **Alt** on Windows or **Option** on macOS to bypass the four midpoint magnets. If two links meet at one point, select the link by its label before moving the endpoint.

![Independent start and end coordinates in Line style](edge-position.png)

For keyboard or numeric placement, select the wire, choose **Line style**, then choose **Custom** under Start side or End side. X and Y range from 0 to 100 percent in the shape’s unrotated bounds. For example, X 0 and Y 18 targets the left side, 18% from the top. The editor uses the closest outline point. A rounded corner follows the actual arc. Enter commits a value and Escape discards a draft. Press **Shift U** on the canvas to free both ends.

A connection keeps its relative position through rotation, resizing, duplication and reversal. The closest point can change when a corner radius or polygon changes. Freehand paths, compound paths and standalone arrows or lines have no custom snap targets on their drawn strokes. Controls for unsupported outlines use their bounding boxes. Use matching main builds or hand off editable HTML.

### Connect from a side

Select an unlocked card, sticky note, text block, image or shape with enough space to show its handles. Drag from a connection port to another object. The target shows its available sides. Release close to a dot to fix the attachment there. Release in the middle to let that end choose its side automatically. Tap a dot and then a destination for the same interaction without holding the pointer down. Escape cancels. Dropping a new connector on empty space lets you [add the next step](#connect-to-a-new-shape).

Open **Templates → Diagram → Review loop** on main. Drag from the bottom of Brief to the left of the rotated Revise card. Select the new link, drag the arrowhead to the bottom of Revise and undo. To change the other end, drag the small white circle. Reversing the connector swaps the fixed sides, waypoints and label direction.

![Start side and End side controls in the connector style menu](connection-sides.png)

- **Line style → Start side / End side** lets you choose Top, Right, Bottom, Left or Auto independently. You can also search Quick actions for a command such as **End side · top**.
- Press **Shift U** with a connector selected to return both ends to automatic placement. This preserves manual bends, waypoints, color and stroke.
- A fixed side is local to the shape. Its location rotates with that shape. Curves use the local outward direction. Elbows follow the nearest horizontal or vertical axis. Straight lines directly join the chosen points, even when a card is in the way.
- Endpoint placement and **Auto route** are separate. A fixed side can still use obstacle routing. Tight layouts may need a manual waypoint or a different side.
- The blue start dots are hidden while editing, for locked objects and when a shape is very small on screen. Zoom in to reveal them. Prototype buttons and mind maps retain their own connection gestures. Press L to use the original two-click tool.

Use main builds of all three components. Existing files without fixed sides retain their automatic attachments.

### Automatic connector routing

Open **Templates → Diagram → Dispatch** on main. Move the Warehouse card down, then undo. The purple curve changes sides as the available space changes. The green elbow avoids the rotated Inspection card. Straight links keep their straight segments.

For a new link, choose a curve or elbow in **Shapes and lines**, then click the source and destination. The editor enables **Auto** on new connections. For an older connector, select it and press **Shift Q** or click **Auto**. You can also search Quick actions for Auto route.

- Turning Auto on keeps the earlier bend and waypoint list. Turning it off restores them. Editing a bend or inserting a waypoint while Auto is on starts a new manual route. Undo restores the previous settings.
- Dragging a label keeps Auto enabled. Reversing the wire mirrors its label position. Moving an obstacle changes the displayed route without adding points or extra history entries to the document.
- The router checks visible object bounds, including rotated cards. It ignores other wires, comments, freehand paths, lines, arrows and very thin rules. A shared frame limits the search to that frame. If labels overlap, try [Arrange labels](#arrange-labels) on the development branch.
- The search travels forward along the main axis. It looks up to 320 board units beyond the endpoint span and considers at most 64 obstacles in a blocked corridor. If it cannot find a passage, the ordinary path remains visible. Select the connector for a warning. Move a card or add a waypoint to resolve it.

Use matching main builds of Canvas, SDK and Server. Older versions can reject files containing the new property. Editable HTML contains its own compatible editor.

![Automatic paths between orders, fulfillment and delivery](dispatch.png)

### Arrange labels

On this development branch, open [Museum arrivals](../examples/museum-arrivals.foldot). The blue and orange routes cross in the middle. One label hides the other.

1. Press **Alt/Option + Shift + Y** with the canvas focused. You can also search Quick actions for **Arrange labels**. If a connector is selected, use the tags icon on the connector toolbar.
2. Use **This page** for both routes. If you selected labelled connectors, the dialog starts with **Selection**. Other visible labels and lines still count as obstacles.
3. Compare **Before** and **After** in the same view. Click a row to inspect that label. The magnifier switches between the close-up and the full route.
4. Choose **Apply positions**. Undo once to restore both labels. Press **Esc** to cancel a preview. If a collaborator edits the board before confirmation, refresh the preview first.

![Close-up of two separated labels with the original curves still crossing](arrange-labels.png)

**Auto** only moves labels that overlap. **Start**, **Center** and **End** aim for 25%, 50% and 75% along the path, then look for nearby space. The search considers visible cards, other diagram wires, arrowheads and labels. It runs once when you apply the preview. Rerun it after rearranging the flow.

Locked connectors stay put. A label already placed by dragging, keyboard or an earlier arrangement is protected unless you check **Include positioned labels**. A label with no clear position remains unchanged. Drag it by hand, add space between cards or [reroute the line](#waypoints-and-labels). Very large pages show the change list without a diagram preview.

The label positions travel in native files and editable HTML. Automatic SVG and PNG bounds allow for long captions. Explicit frame crops keep their chosen dimensions.

### Waypoints and labels

Build main to use these controls. The alpha.80 release predates multi-point routes. With **Shapes and lines** open, the first row starts a curved, straight or elbow connector. Click the source and destination. Press L to start with a curve.

1. Open **Templates → Diagram → Release routes**. Click the purple path and drag a blue point to reroute it. Drag a hollow plus between two points to insert one. Double-click a solid point to remove it. On a short span, select the preceding point and use **Add waypoint** in the toolbar.
2. Drag the Web edition label along the path. It stays between 5% and 95% of the path length. Double-click to edit the text. Reversing the connector keeps the label in place.
3. Switch between Curve, Straight and Elbow. Each passes through the same points. Moving both ends together carries the route. Moving just one end shifts the intermediate points by half of the change in attachment positions.
4. Esc cancels an active drag. Each completed drag is one undo step. Removing the last point brings back the earlier bend. **Reset connector path** clears all points, bend and label position but keeps the text, stroke, routing mode and endpoints.

| With a connector selected | Keys |
| --- | --- |
| Insert a waypoint after the current point | Shift W |
| Select the next point | W |
| Move the selected point by 1 or 10 units | Arrow keys or Shift + arrow keys |
| Remove the selected point | Shift X |
| Move a label toward the source or destination by 5% | Shift + comma or Shift + period |
| Reset the route | Shift 0 |

The limit is 32 waypoints and one text label per wire. Manual routing follows your chosen points. When working together, simultaneous changes to the same point list resolve as a single property. A later drop based on a route that already changed during the drag is discarded. Coordinate changes to the same wire when working offline.

### Diagram connectors

Open **Templates → Diagram → Print desk** and select **Approved**. Drag the blue dot above the label to bend the link. Drag up or down for a horizontal link, left or right for a vertical one. Press Escape before releasing to cancel. A completed drag is one undo step. Double-click a label to rename it in the toolbar.

**Bend** accepts an offset in board units. A positive value moves the midpoint down or right. Use **Reset connector bend** to restore automatic routing. Zero keeps the midpoint centered even if another link runs in the opposite direction. Switching to Straight or Elbow keeps the bend for the next time you choose Curve.

Arrow tips follow rotated rectangles, ellipses and built-in polygons. Links share space along an edge. Try [Decision flow](decision.png) to see how outgoing branches work. A bend can steer a link around another object. Foldot does not automatically avoid every obstacle. Frame exports and presentations clip at the frame edge. Use matching main builds of the editor and server to share a manually bent link.

![Print desk with the Approved curve selected, its blue handle and Bend field visible](print-desk.png)


Press L, then click a source and a destination to draw a connector. Repeat from the same source to branch. Curves use cubic Bézier segments and open arrow tips. A dashed alternative shares its color and stroke weight with the arrow. Multiple incoming links can spread along a target edge. Select a wire to change its route, label or direction, drag either endpoint, or delete it. Selecting a button as the source sets its prototype destination. Existing single links remain supported. Upgrade the editor and service together before drawing branches.

## Design and layout

Select an object and open Properties to edit coordinates, dimensions, fill, type size and opacity. Use frame properties to tune auto layout padding and spacing. Create an instance to share presentation properties, edit a field on the instance to override it, then reset overrides or detach it. Layer visibility is controlled by the eye icon. Hidden layers are included in editable files.

### Selection colors

Open **Templates → Design → Seed swap** on main. Select the left poster by clicking the frame margin. Open **Properties → Selection colors**. Each row represents one displayed color. The number on the right selects all matching editable layers within the selection. A layer counts once per color even if both its fill and stroke match.

1. Replace `#EB5732` with `#B11F5B` to recolor the ten petals. Try `#FFA78B` for the yellow background and centers, and `#19726D` for the green leaves. The right poster keeps its own palette.
2. While previewing, the small square shows the original color. Use the eye to compare, the arrow to restore one swatch, or **Cancel** to discard all changes. The preview stays on your device. Closing Properties also cancels it. Only committed changes reach exports, saved files, collaborators and reviews.
3. Choose **Apply colors** or press Enter in a valid color field. All replacements use the original colors. You can swap two colors in one action. One undo restores every affected layer. If a collaborator changes the palette while you are editing, cancel the stale preview before trying again.

On a portrait phone the palette opens below the artwork. Closing it restores the prior viewport unless you moved the canvas yourself.

<img src="selection-phone.png" alt="The artwork and color preview controls on a narrow phone screen" width="285">

To link matching fills, choose **+** beside the original swatch and name the style. Only unstyled primary fills and standalone text colors that support named styles are linked. The style picker on an individual layer lets you edit that shared color later. A local color replacement detaches only the affected named paints. The shared definitions and other frames keep their colors.

The list covers standard fills, text, painted outlines, both gradient stops, line and arrow colors, and closed path interiors. Selecting a frame includes its editable contents. Locked or hidden layers, collapsed topic descendants, images, tables, comments, diagram wires and custom widgets are excluded. Originals that already have instances stay protected here. Edit the original directly for a global update. Recoloring an instance keeps its connection and overrides the changed paint.

### Adjust grid gaps

1. Start with [Open studio](../examples/grid-order.foldot) on this development branch. Select **Sketch**, press **Alt/Option + Shift + C** and [swap Bind with Ink](#swap-cards-in-a-grid). All six cards stay selected.
2. Drag **↔ 104** to the left. Each row starts in the same place and gets narrower. Drag **↕ 94** up to bring the rows closer. The top row stays in place. Each new row starts below the tallest card in the previous row. On small screens both controls may sit below the grid.
3. To set precise values, use **Properties → Grid gaps**. Enter **72** for Horizontal gap and **48** for Vertical gap. An uneven axis displays **Mixed** until you set a value. Changing one axis preserves every gap on the other. **Apply grid** is a separate action that repacks the selection with a shared gap.
4. Press **Alt/Option + Shift + G** to focus the first available control. Use **Tab** to reach the second. Right or Up adds one unit, Left or Down subtracts one. Hold Shift for ten. Enter or Escape returns focus to the canvas. Escape during a drag discards the preview. Each completed drag or field edit takes one undo.

![Two independent gap controls on the six connected studio cards](grid-spacing.png)

Use unlocked siblings arranged in left-aligned rows in a free layout. Cards in each row share a top edge and cannot overlap. The last row can be shorter. Each axis with a uniform gap from 0 to 2,000 gets a drag control. Use the fields for larger values. Review nearby content and frame edges after widening gaps. Changes by a collaborator cancel an active drag.

### Swap cards in a grid

1. Open [Open studio](../examples/grid-order.foldot) on this development branch. Select **Sketch** and press **Alt/Option + Shift + C**. The five connectors already lead through all six steps. Two cards sit in the wrong row.
2. With the Select tool, drag the grip on **Bind** onto **Ink**. The preview reads **R2 · C2** for row two, column two. Release to exchange the cards. The comment follows Bind. Escape during a drag cancels it. Undo restores the whole grid in one step.
3. On a phone, tap **Reorder selection**, choose **Bind** in **Item to move** and tap **Swap down**. You can also drag the card directly in this mode. A disabled arrow means there is no card in that direction.
4. With the keyboard, press **Alt/Option + Shift + O**. Arrows choose a neighbor. Shift with an arrow swaps the two cards. Home and End choose the first and last cards. Add Shift to exchange with that card. Enter or Escape exits.
5. Select Sketch and press **Alt/Option + Shift + P**. Preview the six screens. The reading order follows the existing links.

![Swapping Bind and Ink straightens five connectors and keeps the comment on Bind](grid-order.png)

Select unlocked siblings in one free layout. Choose **Properties → Apply grid** to align uneven rows first. Each row needs a common top edge, the same starting edge and no overlap. Only the last row may have fewer cards. Rotated bounds count. Slots keep their gaps. Wider cards can shift later cards in a row and taller ones may move entire rows. Check nearby objects and frame boundaries before releasing. A peer edit cancels a drag. For a single row or column, use [linear reordering](#reorder-a-selection).

### Reorder a selection

1. Open [Small edition](../examples/reorder.foldot). Select **Draft** and press **Alt/Option + Shift + C**. The arrows already lead from Draft to Review, Print and Send. The two middle cards are out of sequence on the canvas.
2. With the Select tool, hover over **Print** and drag its grip toward **Review**. The position indicator changes to **3 / 4**. Release to place Print third. Check its comment. One undo restores both cards. Hold the pointer down and press Escape to cancel a preview.
3. On touch, choose **Reorder selection** in the selection toolbar. Tap or drag a selected card, or pick its name from **Item to move**. Use **Move earlier** and **Move later** for a single step. Choose **Finish reordering** when done.
4. For keyboard access, press **Alt/Option + Shift + O**. Use the arrow keys to choose a card. Hold Shift with an arrow to move it. Home and End choose the first and last cards. Shift with Home or End moves the active card there. Enter or Escape leaves this mode. Quick actions and the context menu also offer **Reorder selection**.

![Moving Print to the third position keeps its comment and straightens the flow](reorder-selection.png)

Choose two or more editable siblings in one free layout. Their rotated bounds must form one row or column with a common band and no overlap. The gaps can differ. The first and last outer edges and each gap stay in place even when widths differ. Only the positions change. Layer order, links and prototype actions stay attached to their original objects. Check nearby objects and line crossings by eye. A board change cancels a drag in progress. For spacing without changing order, see [Adjust spacing](#adjust-spacing-on-the-canvas).

### Adjust spacing on the canvas

1. Open [Three steps](../examples/spacing.foldot) on this development branch. Select **Draft** and press **Alt/Option + Shift + C** to select the connected steps. Or Shift-click a row or column of two or more evenly spaced objects with the Select tool.
2. Drag the **72** under the first gap to adjust every gap. The leftmost step stays in place. In a column the top object stays in place and the control appears beside the column. Hold Shift to snap to multiples of 10. Esc cancels an active drag. Release to commit. Undo returns the entire row to its previous positions.
3. For keyboard access press **Alt/Option + Shift + G** or find **Adjust spacing** in Quick actions. Right and Up add 1. Left and Down subtract 1. Hold Shift for steps of 10. Enter or Escape leaves the control. For decimals, enter a value in **Properties → Exact spacing**.

![Select the three connected steps to adjust their two equal gaps](adjust-spacing.png)

Use editable siblings in a free layout. The control appears when their rotated boxes share a horizontal or vertical band with equal gaps from 0 to 2,000. For mixed gaps or overlapping layers, start in **Properties**. A peer change cancels a pending drag. Check nearby objects before moving the row. Spacing does not search for an empty area.

### Layout grids

Use a grid to line up a title and artwork within a frame. It is an editor overlay. Existing layers keep their size and position. [Auto layout](#auto-layout) arranges children, while [ruler guides](#rulers-and-guides) mark positions across the page.

1. On the development branch open [Coast walks](../examples/coast-grid.foldot). Click a blank part of **01 · Cover**. Shift-click a blank part of **02 · Trail**. Choose **Layout grids** from the selection toolbar or press **Alt/Option + G**. It is also in Properties, Quick actions and the context menu.
2. Set **Columns**, **Count** 4, **Stretch**, **Gutter** 16 and **Margin** 24. Switch **Preview frame** to see how a 624-unit cover and a 336-unit route card divide into columns of 132 and 60. Choose **Add grid** for four rows with a height of 88. Pick another color to distinguish the rows.
3. Choose **Apply grids** or press **Ctrl/⌘ + Enter**. The whole selection takes one undo step. If the selected frames have different grids, **Replace grids** replaces them all. Esc cancels the preview.
4. Drag the cover title toward the first column and the second row. Its left and top edges snap at 24 and 128. Resize the cover from the right edge. The route card keeps its own column widths. Press **Shift + apostrophe** to hide every grid and suspend its snapping in this editor. The same switch is in **Zoom and navigation**.
5. Export **Editable HTML**. Reopen it offline and add a 16-unit **Square** grid to the cover. Save a new copy and export **Presentation HTML**. The overlays are absent from playback, view-only links and PNG or SVG exports.

![Columns and rows on the wide cover and narrow trail card](layout-grids.png)

**Sizing.** Stretch divides the available space evenly after subtracting both margins and the gutters. For fixed tracks choose Left, Center or Right for columns, or Top, Center or Bottom for rows. Use Offset for the outer edge. Tracks that extend past an edge are clipped. A stretch grid with no room for a track is unavailable until the frame grows or the spacing is reduced. Select a number and use the arrow keys for one-unit steps. Hold Shift for ten.

**Scope.** A frame can hold up to eight overlays, each with its own visibility, color and opacity. Use the eye to hide one layer for everyone, or the global switch for a temporary local change. For independent layers, the immediate parent frame provides snap targets within five screen pixels. Page guides take precedence. A square grid uses major lines at distant zooms. Rotated frames display grids without snapping. A peer change pauses the preview. If the grids themselves changed, reload them before editing again.

Update Canvas, SDK and Server together before sharing boards with layout grids. An older reader may reject the optional frame property.

### Rulers and guides

Open [Carousel](../examples/print-guides.foldot) on this development branch. The two posters use the same layout except for the **Daylight** title, which starts 24 units too far to the right.

1. Press **Shift + R** with no connector selected. When a connector is selected, the same shortcut still reverses it. On touch screens use **Zoom and navigation → Rulers**.
2. Drag from the left ruler to the left edge of the first dark bar. The new vertical guide is at X = 40. The top ruler creates horizontal guides. Hold Shift for increments of ten, or Ctrl/⌘ to bypass object snapping and place a guide at a fractional coordinate. Esc cancels the drag.
3. Drag the Daylight title toward the line. Its left edge snaps into place. Moving a selection snaps its outer edges or center within five screen pixels. Straight, unrotated resize handles can also snap during free resizing. Locked guides still attract objects. **Snap to guides** can be disabled independently of grid and object snapping.
4. Click the ruler corner or press **Shift + ;** for **Manage guides**. Choose a direction, enter an exact position and select **Add**. With a selection, use **Edges** or **Centers** to add several guides at once. Undo restores the entire batch. Choose a guide to move it numerically. The lock protects it from moves, removal and **Clear unlocked**.
5. Export **Editable HTML**, open it offline, then press **Shift + R** to see the saved guides. Export **Presentation HTML** to share playback. The guides also stay out of view-only links and PNG or SVG artwork.

![Two Carousel posters with Daylight aligned at the 40-unit margin](rulers.png)

**Moving guides.** Drag a triangular marker along the ruler. In Select mode you can also drag the line on blank canvas. Alt/Option-drag copies it. Return it to its edge to delete it. With a marker focused, press the corresponding arrow keys to nudge, add Shift for steps of ten, or press Delete. Closely spaced lines can share limited marker space. The full list remains available in Manage guides.

**Storage.** Each page can have 512 guides. Edits are shared, while ruler visibility and snapping are local to each editor. A board change during a drag cancels that draft. Duplicating a page copies its guides with fresh IDs. Older readers may discard guides when saving. Upgrade the editor, SDK and server together for shared boards.

### Rename layers

On this development branch, [Harbor signals](../examples/harbor-signals.foldot) has two frames connected with Smart animate. Each contains three unnamed dots. Make the left dot in each frame share a name, then do the same for the middle and right dots.

1. Press **Alt/Option + O** to open Layers. Search for `ellipse` and choose **Rename matches (6)**. The two frame rows show where the dots live. Only the six dots will change.
2. Enter `Signal {nn}` in **Name pattern**. With **By row**, the six names run from Signal 01 to Signal 06. Turn on **Restart per frame**. Both frames now have Signal 01 through Signal 03. Check **0 → 3 matches** before choosing **Apply names**.
3. Close Layers, present the morning frame and click **See evening**. The circles change size and color. Click **Back to morning** to reverse the trip. A reduced motion preference skips the transition.
4. Export **Editable HTML**, open it offline and repeat the search. Choose **Replace**, find `Signal` and replace it with `Beacon`. The preview keeps all three pairs. Save another editable file for the next person. **Presentation HTML** keeps anonymous animation keys and omits the authoring names.

![Six dot names restart in each frame and create three Smart animate matches](rename-layers.png)

For a selection, use **Alt/Option + Shift + X**, Quick actions or the context menu. In Layers, choose **Select layers** to pick individual rows on touch. Ctrl/⌘-click toggles a row. Hold Shift to extend a range. With a row focused, Shift and the arrow keys adjust the range and Ctrl/⌘ + A selects all editable matches. In the search field, Ctrl/⌘ + A selects the query. **Esc** cancels a preview. Undo rolls back the whole batch. If a collaborator edits the board, refresh the preview and check the new names before applying.

**Pattern** accepts `{name}` for the current label, `{text}` for visible text, `{type}` for the shape kind and `{parent}` for the enclosing frame. Use `{n}` through `{nnnnnn}` for one to six digits of minimum padding. Choose a starting number, order by rows, columns, selection or front to back, and optionally reverse. Numbering restarts in each immediate parent when enabled. **Replace** matches literal, case-sensitive text. A layer without an explicit name uses its text or kind as the starting label. Both methods leave the visible text intact.

Check duplicate names and lost pairs even if the total stays the same. A different dot may inherit a match. Matching follows the player’s hierarchy and type rules. The preview lists up to four linked screen pairs and includes losses across all pairs in its warning. Locked and hidden layers are excluded from the search action.

### Resize one object

Open [Curve study](../examples/curve-study.foldot) on this development branch. Select the blue curve and press **Alt/Option + Q**. On touch, open **Properties** from the selection toolbar.

1. Enter `420` in **Width**. The right endpoint moves to 420 and both control handles scale horizontally. Height stays at 120. Press **Ctrl/⌘ + Z** once.
2. Turn on **Keep proportions** and enter `175%` in Width. Check the **420 × 210 px** estimate beneath the fields. Press Esc to discard the draft or Enter to scale the curve from 240 × 120 to 420 × 210. Its X and Y coordinates, angle and stroke weight stay unchanged.
3. Export **Editable HTML** and reopen it offline. The next editor can resize the curve again and save a copy. **Export SVG** uses the updated curve.

![A selected Bézier curve with width 420 and height 210 in Properties](curve-sizing.png)

**Images.** The chain starts on for a single image. Turn it off to change width and height independently. This choice only applies while editing the current selection.

**Layout.** The fields show the dimensions displayed on the canvas before rotation. In auto layout a resized axis becomes fixed. The parent still controls placement and the other axis keeps its sizing rule unless the ratio is locked. A free frame continues to apply its child constraints. For one ungrouped layer in a free layout, edits elsewhere can arrive while you type. If the layer or its parent changes, check the new size and enter the value again. Frame, group, auto-layout and multiple-selection drafts require an unchanged board.

### Keep a point fixed

Open [Quick create](../examples/quick-chain.foldot) on the development branch. The first square connects to the second at the midpoint of its right edge. Give the first step more room without moving that endpoint.

1. Select **Step** on the left and press **Alt/Option + Q**. On a phone, open **Properties**.
2. Open **Resize origin** beside the chain. Pick **Right** in the middle row. With a keyboard, move with the arrow keys and confirm with Enter. Escape dismisses the picker.
3. Turn on **Keep proportions**. Enter `+40` in **Width** and press Enter. The first square grows to 196 × 196. Its right midpoint stays at (196, 198) and both connector paths stay in place. Undo once to restore the original size.

![The first blue step expands to the left while its outgoing connector stays in place](resize-origin.png)

Choose **Center** to grow evenly around the center, or a corner to keep that corner fixed. Points rotate with the object. **Keep X and Y** restores the default position rule, which can differ from fixing the top left of a rotated shape.

The choice applies to the current object while Properties stays open. The board and editable exports store the resulting geometry only. Auto layout controls the position of its children. For several objects use [Match size](#match-size).

### Move a selection precisely

On the development branch you can place an entire selection using one pair of coordinates. All selected layers move the same distance. Their spacing, sizes, connections and stacking order stay intact.

1. Open [Quick create](../examples/quick-chain.foldot). Press **Ctrl/⌘ + A**, then **Alt/Option + X**. You can also choose **Move selection** in Quick actions or open **Properties** on a multiple selection.
2. Choose **Move to**. The X and Y fields initially show the top left of the combined visual bounds. Choose **Position reference → Center** to see X 354 and Y 198. Use the arrow keys to navigate the nine points, then press Enter to choose one.
3. Enter **400** for X and **245.5** for Y. Tab between fields. The summary shows how far the selection will move. Press **Enter** or choose **Move** to commit both coordinates. The first rectangle now starts at X 86 and Y 167.5. Undo once to restore the entire row. Escape or **Cancel** discards a draft.
4. Choose **Move by** for distances. Enter **−12** and **32** to move left 12 and down 32. Arrow keys change a field by one unit. Hold Shift for ten. When placing the selection absolutely, a negative number is a coordinate. Leave an axis untouched to preserve its full precision.
5. Export **Editable HTML** and open the file offline. The layers keep their positions. The reference point is local to the inspector. Choose another reference or distance and save a copy.

![Selection center set to X 400 and Y 245.5 before moving three connected shapes](selection-position.png)

![The nine reference points in Properties](selection-reference.png)

Coordinates are relative to the shared parent frame, or to the page for top-level layers and selections across frames. Rotated layers contribute their visible rectangular bounds. A selected frame carries its children once. Select complete groups in free layouts on one page. Locked, hidden, linked or automatically positioned layers cannot be moved this way. If another editor changes the selection geometry, choose **Refresh** and review the new distance before moving. A rename that leaves the geometry unchanged can be kept without refreshing.

### Match positions across frames

On the development branch, place headings at the same inset on several screens in one edit.

1. Open [Carousel](../examples/print-guides.foldot). Select **Daylight**, then Shift-click **Nightfall**. Press **Alt/Option + X** or choose **Move selection** in Quick actions.
2. Choose **Per frame**. The two titles have different X coordinates and the same Y coordinate. Keep the top-left reference point. Under **Use a position from**, choose **02 · Evening** to copy its coordinates. The summary shows that only one layer will move.
3. Press **Enter** or choose **Move**. Daylight moves from X 64 to X 40 in its frame. Nightfall stays in place. Undo once to restore the two original margins.
4. To change only one axis, type into that field and leave the other untouched. With several layers in a frame, Foldot moves their combined bounds and preserves the distances between them. **Position reference** also supports side midpoints, corners and center.

![Two poster headings with the left margin of the second poster ready to apply](frame-position.png)

For a shared translation, use **Move by**. To place the whole selection at a page coordinate, use **Move to**. The local position list shows each parent’s current and proposed coordinates. Check the warning if any selection will extend outside its frame. Existing links and frame membership stay intact.

![Local heading positions in the phone inspector](frame-position-phone.png)

**Per frame** appears when the selected layers belong to two or more free-layout frames. A selection including top-level objects can still move as one block. Select complete groups on one page and exclude locked, hidden, linked or automatically positioned layers. If a peer moves a parent during a draft, refresh before confirming. In **Editable HTML** the recipient can move the layers again. **Presentation HTML** plays both poster links.

### Move to frame

On the development branch, select a shape or a complete group, then press **Alt/Option + M**. You can also use **Properties → Move to frame**, Quick actions or the context menu. This changes which frame owns the selection. To align layers while keeping their current frames, use [Per frame](#match-positions-across-frames).

1. Open [Carousel](../examples/print-guides.foldot). Select the blue circle in **01 · Matinee**. Open **Move to frame** and search for **Evening**. Up and Down cycle through the results. The outline in the preview shows where the selection will go.
2. Choose **Find space**. The circle cannot fit between the existing layers. Foldot keeps the destination visible and disables **Move**. Choose **Keep frame coordinates** to reuse X 295 and Y 84, or **Set X and Y** to try X 285 and Y 72. The warning lets you decide whether the overlap is intentional.
3. Press Enter in a field or choose **Move**. The circle now belongs to Evening. Undo once to restore its original frame and position. Escape cancels a draft. Try **Find space** with the Matinee program heading instead. A gap is available at X 40 and Y 313, but the heading and frame share the same color. Check the warning and adjust the text color yourself if you move it.
4. Export **Editable HTML** and reopen offline. Select the moved layer, open **Move to frame**, choose **Page** and save a copy. The layer keeps its canvas position and leaves the frame. **Presentation HTML** only plays the slides. Unframed artwork stays out of playback.

![The proposed position of the Matinee circle in Evening, with an overlap warning](move-to-frame.png)

![The frame picker and position preview on a phone](move-to-frame-phone.png)

**Center in frame** centers the combined visual bounds. **Keep canvas position** changes the parent while preserving the page coordinates, which can put artwork outside the destination. **Keep frame coordinates** needs a single source frame. **Find space** checks visible sibling bounds, excluding wires and comments. It tries up to 256 rows with an eight-unit gap and up to 256 with no gap. A crowded frame can require manual placement. Pages with over 1,000 objects omit the thumbnail.

Use visible, unlocked layers and free layouts on one page. Generated screens, linked positions and prototype destinations have additional protections. When a peer changes the board, select **Refresh** and check the preview again. If the target disappears, choose another destination explicitly.

### Continue a flow inside a frame

On this development branch, draw the first step outside an empty frame. While typing the first label, choose **Add next connected shape**. Type the second label and choose **Choose next shape → Ellipse**. Enter the third label and press Enter. Shift-click to select the three steps together, then use **Alt/Option + M** and **Find space** to move them into the frame.

Open an **Editable HTML** copy offline. Double-click the ellipse and choose **Choose next shape → Diamond**. The new step belongs to the same frame. The diamond stays visible while you type. Press Enter and save a copy. Existing connections keep their endpoints.

![Three quick-created steps followed by a decision inside the same frame in an offline copy](frame-flow.png)

### Edit selected dimensions

On this development branch, open [Print run](../examples/match-size.foldot). Press **V**, then **Ctrl/⌘ + A** to select all three connected steps.

1. Open **Properties** or press **Alt/Option + Q** to focus **Width**. **Mixed** means the selected objects have different values for that field.
2. To keep the three original heights, leave the chain button off. To keep each card’s proportions, turn on **Keep proportions** first.
3. Enter `240`. Press **Enter** to apply or **Tab** to apply and move to **Height**. Each card now measures 240 across. The two 116-unit gaps and both connections stay in place.
4. Press **Ctrl/⌘ + Z** once to undo one field. Save an editable HTML file to let another editor continue offline.

![Three connected cards set to the same width with individual proportions preserved](selected-dimensions.png)

**Keyboard.** In a numeric value, Up and Down adjust by one unit. Hold Shift for ten. In a mixed field the arrows start at zero and add or subtract from each object. A percentage changes by one or ten percentage points. Esc cancels the current draft. If Tab skips buttons in Safari, use Option + Tab from Height to reach Keep proportions and press Space. You can also find **Edit selected dimensions** in Quick actions.

**Multiple objects.** Use visible, unlocked siblings in a free layout. A complete group counts as one object. For groups containing rotated objects, turn on **Keep proportions**. Scattered items keep their centers. Rows, columns and regular grids keep their gaps. Use [Match size](#match-size) for a preview or to change both dimensions in one undo step.

**Collaboration.** Typing stays local until Enter or leaving the field. If the board changes during input, review the latest sizes and enter the value again. The chain button applies to this selection in the open panel.

### Resize by an amount or percentage

In [Print run](../examples/match-size.foldot), select all three steps and press **Alt/Option + Q**. Enter `+16` for **Width** and press Enter. Draft, Proof and Print grow from 216, 296 and 196 to 232, 312 and 212. Their two 116-unit gaps stay intact. Undo once to restore all three.

| Input in Width or Height | Effect on each selected object |
| --- | --- |
| `240` | Set that dimension to 240 |
| `+16` or `-8` | Add 16 or subtract 8 |
| `125%` or `+25%` | Multiply by 1.25 |
| `-25%` | Keep three quarters |
| `*1.5` or `/2` | Multiply by 1.5 or divide by two |

Enter one operation per field. The other dimension stays unchanged unless **Keep proportions** is on. The sizes apply to object bounds. Font size and stroke weight stay unchanged.

**Preview on desktop or touch.** Open **Match size** with the toolbar or **Alt/Option + Shift + Q**. Under **Match to**, choose **Add to each**, **Subtract from each** or **Scale each**. Use **Both** and enter `125` under **Scale percentage** to enlarge each original card by a quarter. Compare **Before** and **After**, then choose **Apply sizes**. To preserve centers instead of gaps, switch off **Keep gaps**.

![Three different card sizes previewed at 125 percent with the original spacing](relative-sizing.png)

A change that would leave any object without a positive width or height stops the entire edit. If a collaborator changes a size during preview, **Refresh preview** recalculates using the latest dimensions. Check the result again before applying.

### Match size

Open [Print run](../examples/match-size.foldot) on this development branch. Draft, Proof and Print have different dimensions and the same 116 px gaps. Use Proof as the reference to match the other two cards.

1. Press **V**, then **Ctrl/⌘ + A**. Choose **Match size** in the selection toolbar, Properties, the context menu or Quick actions. The shortcut is **Alt/Option + Shift + Q**. On a phone, swipe along the selection toolbar if needed.
2. In **Match to**, choose **Proof**. If you already chose a key object in [Alignment tools](#align-to-a-key-object), use the shortcut while those tools are open to reuse that object.
3. Choose **Both**, **Width** or **Height**. For a single dimension, choose **Keep proportions** to scale the other dimension with it. Enter a number to switch to a custom size. Up and Down adjust by one pixel, or ten with Shift.
4. Compare **Before** and **After**. In this example **Both** and **Keep gaps** give all three cards the same 296 × 182 px size. Proof stays in place. Click **Apply sizes**. One undo restores the original layout. Esc cancels the preview.
5. Export **Editable HTML** for someone else to continue. The reference and preview stay local. If the shared board changes before you apply, refresh and check the new preview.

![Match size previews three print steps with Proof as the reference](match-size.png)

**Spacing.** A row, column or regular grid keeps its original gaps by default, including unequal gaps and a partial final row. With a key object, the layout expands around the key. Without one, the first edge stays fixed. Turn off **Keep gaps** to keep centers in place instead. Scattered selections use centers. Check the warning if the change creates an overlap or extends outside the frame.

**Dimensions.** Largest and smallest choose each dimension independently. One rotated layer uses its own width and height. A complete group uses its visible bounds. For a group with rotated members, use proportional resizing to avoid skew. Frames keep their child layout rules. Matching a content-sized dimension sets it to fixed. Locked, hidden, partially selected groups and auto-positioned children cannot be resized this way.

### Align to a key object

Open [Studio handoff](../examples/align-key.foldot) on this development branch. Keep the Review diamond in place and bring the other steps to its center line.

1. Press **V** to select, then **Ctrl/⌘ + A** to select the three steps. Choose **Alignment tools** in the selection toolbar, the context menu or Quick actions. The shortcut is **Alt/Option + Shift + V**.
2. Click **Review**. An extra dashed outline marks the key object. You can also pick **Review** from **Align to**. Click the same object again to return to **Selection**.
3. Choose **Align vertical centers** or press **Alt/Option + V**. The other two steps move and the arrows follow. Finish with the check mark or Esc. Undo restores both positions in one step.
4. Export **Editable HTML**. Reopen it and check the three positions. The choice of key object stays local to the editor.

![Alignment tools with Review marked as the key object between Design and Deliver](key-alignment.png)

| Align to | Effect |
| --- | --- |
| Selection | Uses the outer bounds of the selected objects. A whole group moves together. |
| Key object | Uses one selected object or group as a stationary reference. |
| Parent frame | Moves the selection together within the frame. The gaps and relative positions stay fixed. A single child uses the frame automatically. |

Hold **Alt** on Windows or Linux, or **Option** on Mac, and use **A**, **H**, **D** for left, horizontal centers and right. Use **W**, **V**, **S** for top, vertical centers and bottom. These keys also work directly on a selection. When a browser or operating system reserves a shortcut, use the toolbar.

Select visible, unlocked siblings in a free layout. Include every member of each group. Auto-layout children, mind map topics and linked positions have their own placement rules. Rotated objects use their visible bounds. Alignment can put objects on top of one another. Use [spacing](#adjust-spacing-on-the-canvas) to set gaps.

### Exact spacing and grids

Select two or more objects in a free layout and open Properties. Set Horizontal gap or Vertical gap to keep the first edge fixed and move the other objects in order. For a grid, enter the column count and gap, then choose Apply grid. Rotation and layer order are preserved. Undo restores the previous arrangement.

### Auto layout

Select sibling objects and press **Shift+A** to place them in an auto-layout frame in reading order. Use the same shortcut on a free-layout frame to turn on layout. The command is also available in the context menu and quick actions.

Select a frame and open Properties. Choose horizontal, vertical or grid layout. Set spacing and padding, distribute along the main axis and align or stretch on the cross axis. **Fit content** resizes the frame once. Drag a child into another layout slot to change its order. Hidden children do not take up space. Free layout restores original child coordinates.

Select sibling objects or frames and choose Create frame from the context menu. Remove frame only keeps the contents and can be undone. The outermost frames define slides and PDF pages. Hide or lock a frame to apply it to its descendants. Frame layout uses axis-aligned containers.

**Width sizing** and **Height sizing** work independently. Choose **Hug contents** on an auto-layout frame to keep fitting its visible children when their sizes or spacing change. **Fill container** shares remaining space between flexible siblings on the main axis and fills the available cross axis. A child in a hugging parent uses its stored size along the parent's hugging axis to avoid a circular dependency. **Fixed** preserves the displayed size. Editing a dimension or dragging a resize handle makes the changed axis fixed.

Use **Separate padding** to set each edge independently. Rejoining uses the top value for all edges. Grid layouts allow different column and row gaps. Keep width fixed or filled for wrapping. Choosing Hug contents for grid width fits all items on one row.

Open **Studio schedule** to try it. Change the outer width from 640 to 740. The three rows expand and the middle labels take the extra 100 units. The room labels remain fixed. Change a row's padding to see the parent height adapt.

![Responsive layout with a selected enclosing frame](studio-schedule.png)

Use Layers to find objects by type, content, table cells or custom name. Collapse a frame, rename a layer without changing canvas text, lock it, toggle visibility or change its position among siblings. Multi-select siblings in a free layout and choose Properties for visual alignment and equal spacing.

### Reusable components

Select an object, open Properties and choose Add to library. Use Formats → Components on another page to insert an instance. Choose Go to main component to locate the original. An instance can override text and appearance, reset to the original or detach. When another compatible main component exists, use Swap component to switch sources while keeping position, links and overrides. Editing an instance color leaves the original shared palette untouched. Reset overrides to follow the new source.

To reuse several objects together, select unlocked originals in the same free layout and choose **Save as component group**. This groups and publishes the selection inside this board. Search for any member in Formats → Components, then click the preview to insert the whole group. Each new member follows its own source for text and appearance. Positions, new or removed members and internal connectors are copied at insertion time. External navigation links are omitted. To restore inheritance or detach all members at once, select the instance group and open Properties. Frames, tables, stacks, topics and comments cannot be members.

In Properties choose Solid, Linear gradient or Radial gradient. Adjust direction or swap the two colors. Copy style and Paste style are available from the object menu and quick actions. Ctrl/⌘ Alt+C and Ctrl/⌘ Alt+V transfer compatible appearance settings without changing text or geometry.

## Drawing and images

The Shapes and lines menu also includes triangles, polygons, stars, chevrons and callouts. Hold Shift when starting a drag to constrain proportions or snap a line to 45° increments. Open Properties to change stroke color, width, pattern, polygon sides or star geometry.

Select two or more unlinked, unlabeled shapes in a free layout and choose Combine shapes. Union, Subtract front, Intersect and Exclude overlap create one compound object. Curves become polygon outlines. An empty result leaves the input intact. Undo restores original shapes.

The Pen palette includes freehand, pressure brush, highlighter and vector pen. A tap creates a dot. The pressure brush reads stylus pressure when available and uses full pressure for a mouse. The result is an editable filled outline. Chromium tests simulate pressure and pinch input. These checks do not replace physical stylus testing.

### Vector pen

![A closed Bézier path with editable handles](curves.png)

Press J to start. Click for corners or drag for smooth Bézier anchors. Click the first point to close a path, Enter to finish an open path or Esc to cancel. Double-click an existing path to edit it. Drag a midpoint to add an anchor, Ctrl/⌘-click to toggle smoothing and Alt-click to remove. Shift-drag a control handle to mirror its opposite. Choose Properties to close or open a path or change its interior color. P remains the freehand pen.

### Editing tips

- Double-click a pen stroke to reshape it. Drag the small handles between points to insert a vertex and Alt-click a point to remove it. Drag the purple handles on linked objects to change either end.
- Double-click a photo to crop it. Editable files and SVG retain the source image, including hidden pixels.
- Double-click a cell to edit. Use Tab, Shift+Tab or Enter to move and Escape to cancel. Paste a spreadsheet block at the active cell. Select the table and press Enter for whole-grid editing. Tables created before alpha.6 retain whole-table collaboration semantics.

Double-click a photo and choose a crop ratio. Original, square, landscape, portrait and custom proportions are supported. Pan or zoom to compose the image. Changing ratios preserves the center and area of the frame in free layouts. Reset restores the original aspect and field of view.

### SVG input

Drop a simple SVG file on the canvas, paste SVG source or choose Image. Shapes become editable objects in a single undo step. Use solid-color paths, rectangles, circles, ellipses, polygons, polylines and lines. Keep files under 1 MB and under 2,000 objects. Composite effects, text, CSS-based styling and filled compound paths are unsupported. The importer approximates stroke and transform details. SVG export is for viewing. Use .foldot for round trips.

### Moving artwork between boards

Use **Export → Selection .foldot** to save just the selected objects and their editable contents. Choose **Foldot → Insert .foldot** to place them beside existing work, or drop a file at the desired position. For a multi-page file choose a source page. Undo removes the insertion in one step. Open .foldot is still available to open the whole document.

Insertion accepts one file up to 32 MiB. It keeps internal connectors, groups and visible descendants. It excludes comments and hidden layers, drops links to unselected objects and uses the displayed color without linking the source palette. Custom widget data and original pixels of cropped images remain in editable files.

Copy a selection to another page with internal links intact. An object copied without its frame is placed independently. Select or drop several images to place them in a grid with one undo step. Batches allow up to 50 files totaling 12 MB. The shared editor checks a trial snapshot before accepting an import. Leave room for future edits as the room limit includes history.

## Workshops

### Follow a view

In a shared editing room choose Follow a view. Optionally set Display name and click Apply to label your pointer and shared view for this session. Clear it to return to Guest. Names are unverified and never saved in the board. Choose Share my view to broadcast your viewport. Turn off Share my cursor to stop broadcasting pointer movements. Show others’ cursors affects only your own display. Neither setting stops a shared view. Another editor can choose Follow Guest to follow page and viewport changes. Each device fits the shared rectangle to its own display. Drag or zoom to resume independent navigation. Choose Stop sharing view to end the broadcast.

### Timer

Use More tools → Timer to start a countdown of up to two hours. In a shared room any editor can pause, extend, resume or stop it. Timers are transient and clear when the last subscriber disconnects. They never enter exports. Use a matching server before enabling room timing.

### Voting

Share a board containing 2–200 notes, then open More tools → Voting. Set a choice limit, vote once per note and select a note again to remove that vote. Closing the round reveals totals. Choose Insert results table to keep an editable copy. This is informal, session-based voting. It does not verify identities. Every room editor can end the round. The final participant leaving clears unsaved results.

### Comments

Press C and click to place a discussion, or choose Comments → Add comment. Enter posts, Shift+Enter adds a line. Open resolved threads from the Comments menu to reopen them. Click an object to attach the discussion to it. The pin follows moves, rotation, resizing and frame layout. Click empty canvas for a fixed pin. Drag a pin or use **Move pin** to choose a new spot. **Detach** leaves it at its current position. Hiding the target hides its pin, but the thread stays in Comments.

Deleting the target leaves the discussion on the page. Undo restores the attachment. If someone posts while offline and the object is deleted elsewhere, the discussion uses its last explicitly placed coordinates. Page duplication copies discussions and remaps their targets. Copying selected objects leaves discussions behind.

Comments are anonymous. Any editor can edit or delete a message. Deleting a thread also removes its replies. Use Undo to restore it. If the conversation changes during confirmation, check the new messages and confirm again. If someone edits the same message, copy your draft before cancelling. They are visible to everyone with the editable file or room link, including after resolution. Presentation and PNG/SVG output omit discussions. Use alpha.71 or newer on all room clients and the server for attached comments.

## Review and playback

### Prototype actions

Select an object inside a frame. In **Properties → Prototype → On click**, choose a behavior.

| Action | During presentation |
| --- | --- |
| Navigate to | Go to another frame, dismissing overlays. Existing links keep this behavior. |
| Open overlay | Display the destination over the current frame. Choose an edge or the center and whether a click outside closes it. |
| Swap overlay | Replace the top overlay without adding a step, or open it if there is none. |
| Close overlay | Dismiss just the top layer. |
| Back | Close a layer first, then return to the last visited frame. |
| None | Clear the action and destination. |

Press **Present**. Tab moves between active controls. Escape dismisses the top layer, then exits when no layers remain. Restart returns to the starting frame. Up to twelve distinct overlays can be open at once. Only the actions are saved. Each viewer controls their own playback.

Try the [Jetty example](../examples/print-shop.foldot) in a new board. Choose a size, open the paper details and close them. Pick A4, change to A3 and preview the confirmation. The print shop is fictional. This example also works in an exported editable HTML file.

### Ordered actions and compound conditions

Choose **Templates → Prototype → Side A records**. This demo uses a simulated cart. It never submits an order.

- Select **Shop as member** on the first frame and open **Properties → Prototype variables**. The first step sets the account type. Two more steps set the quantity and subtotal. Click the up or down arrows to change the order. The trash button removes one step.
- Select **Add a record**. Each click adds one record and 24 to the subtotal without changing screens. Choose **Add action** to append a step. Each step reads the result of earlier steps.
- Select **Check shipping**. The first comparison checks membership. The next one checks for at least two records. Choose **All conditions** for both or **Any condition** for either. Choose **Add condition** to test another value. Use the same variable twice to check a numeric range.
- For a Boolean variable, choose the pencil to set true and false labels, such as Member and Guest. Rules still compare Boolean values. Clearing both labels restores Yes and No.
- Under **Present → Test variables**, try a different account or quantity during playback. These fields are independent, so editing one test value does not run other actions. Reset values restores defaults on the current screen. Restart also returns to the start. The test panel is available to authors in editable boards. It is absent from view links, filtered previews and presentation HTML.

![Editing several comparisons in one shipping rule](rules.png)

One click accepts up to 16 ordered writes followed by one flat group of up to 16 comparisons. Mixed nested expressions are outside this version. All writes are evaluated together. A missing input or a number outside the supported range prevents the entire activation. Deleting a referenced variable removes its entire action or comparison list. Removing a comparison list also removes the conditional link. Use Undo to restore the prior rule. Coordinate edits to the same list with other authors since it syncs as one property.

### Prototype variables

Open **Templates → Prototype → Pulp juice bar** on main. Press **Present**, choose Berry, add a bottle and toggle Cold. Find my counter opens Counter B with two bottles. Choose Edit order to go back without losing those choices. Restart the prototype and select Citrus. This time you get one bottle at Counter A.

![Two choices lead to the same order form. The solid and dashed links go to separate counters.](pulp.png)

#### Build the same interaction

1. Select a frame or one of its buttons. Open **Properties → Prototype → Prototype variables → New variable**. Give Flavor the Text type and the initial value Citrus. Create Bottles as a Number starting at 1 and Serve cold as a Boolean starting at False.
2. Select the Berry button. Choose **On click → Navigate to** and the order frame. Set **Set on click → Flavor**, choose Set and enter Berry. Repeat with Citrus on the other button. Both buttons open the same screen.
3. On the order screen, set **Show value** on a text layer to Flavor. In playback the variable replaces the label. Use `Juice · {{value}}` to keep a prefix. A Boolean displays Yes or No. The editor keeps the source label for static artwork.
4. For the quantity control, use **Set on click → Bottles → Add** and an amount of 1. Negative amounts subtract. For Cold, choose **Serve cold → Toggle**. Leave the destination unset to stay on the order screen.
5. For Find my counter, set the destination to Counter A. Under **Branch on**, select Flavor, compare with Equals and enter Citrus. Choose Counter B under **Otherwise**. The solid arrow is the match and the dashed arrow is the alternative.

The player runs the [ordered assignments](#ordered-actions-and-compound-conditions) before testing their results. Numbers support ordering as well as equality. Text comparisons are case sensitive. To try a change, select another flow or restart. Each player begins with its own defaults. The underlying board and other viewers' choices stay unchanged.

Select the button on the canvas. Drag the solid handle to change the matching destination or the dashed handle to change **Otherwise**. Dropping on a layer selects its outer frame. Undo restores the previous link. Links that skip a frame on the same row can pass below the intervening screen. Use **Fit all** to bring the paths into view. SVG, PNG and board previews include both paths when both targets are visible.

![The selected button has a solid handle for Counter A and a dashed handle for Counter B](pulp-anchors.png)

A conditional link needs two different destination frames. Removing either target or its test variable clears the whole conditional link. Undo restores it. Hiding a target removes the link from presentation exports and live review.

**Before sharing** check both outcomes. A single-flow export includes both reachable paths even when one is unreachable with the initial value. Defaults, comparisons, assignment values and visible content are readable. Use synthetic data. Editable HTML contains all pages, author names for variables, hidden layers and comments. Only open HTML from a trusted source. Use matching main builds of the app, SDK and server.

### Scrolling a prototype

Design the complete page in one top-level frame. In **Properties → Prototype → Scrolling** choose vertical, horizontal or both directions. Set **View H** or **View W** to the size of the initial window. The dashed outline shows what the audience sees at the start. A window never extends beyond the artwork. Choose **Entire frame** to remove the viewport.

Select a child and use **Fix position when scrolling** to keep it in view. Fixing a nested frame keeps all its children together. To jump to a section, choose **On click → Navigate to**, then choose an item in **Scroll to layer**. Allow space for a fixed header above a destination. Viewers can use touch, wheel, Page Up and Page Down. Hold Shift for horizontal movement. An overlay keeps the page beneath it at its current position. Back restores the preceding visit and Restart returns to the top.

Try [Northline](../examples/weekend-guide.foldot). Press Present, choose **See all stops**, visit each location, then choose **Back to the top**. The example uses editable native shapes. Each top-level frame can scroll independently in the player. In a nested frame, the outermost frame controls scrolling. Static exports show the full artwork.

![Northline hero, scrolled itinerary and a bottom overlay](weekend-guide.png)

### Live review links

Choose Share → Get view link and copy **View link** to share a live preview. Keep the edit link private. To stop updates choose Revoke view link. Anyone with the edit link can manage the room's single review link. Viewers receive all pages, visible objects and their original images, including pixels outside a crop. Hidden layers, comments, custom component props and edit history are excluded. Viewers can retain copies. Use a flattened PNG or PDF when hidden image pixels must stay private. The app and server must support review links.

In a shared editing room, right-click an object and choose **Link to selection**. It opens at the selected object on the correct page. This grants **editing rights to the entire room**. For viewing only, use the separate View link.

Click **Present** on a view link to explore frame prototypes without editing. Show hotspots reveals clickable destinations. Tab and Enter follow a link, Backspace retraces visited screens, arrows move in reading order, Home and End jump to the first and last frames, and Esc exits.

### Workspace color in review

Open a [view link](#live-review-links) on this development branch. A saved board background appears behind the drawing, even when your controls use a different theme. The viewer keeps the page picker for boards with more than one page.

![A read-only review with dark controls and three outlined steps on a light workspace](review-workspace.png)

With no saved background, **Auto** checks the visible text and strokes on each page. Choose **Light**, **Dark** or **Match UI** from **Workspace color** to adjust your own view. On a phone, look for the contrast icon. With keyboard focus in the review, **Alt/Option + Shift + W** focuses the picker. If the editor sets a background, it takes precedence and the picker disappears. Undoing that edit restores your choice.

The choice lasts for the current review session. A reload starts with Auto. The artwork, other viewers and the editor stay unchanged. These controls do not appear in the presentation.

### Export for review

Select a frame or objects for Selection SVG or Selection PNG. PNG scale ranges from 1× to 4× (default 2×), capped at 4096 pixels on the longer side. Choose Include canvas color for an opaque PNG or SVG. Both default to transparency. Export PDF uses one flattened image per visible frame in reading order, keeping labeled diagram arrows between visible members and excluding navigation links and items outside those frames. Without frames, it exports the visible page as one sheet. Each image is capped at 4096 pixels on its longest side. Text in PDF is rasterized. Download Editable HTML or Save .foldot for editing. PDF creation runs locally using pdf-lib.

## Storage

### Board library and backups

Choose Preview on a card in My boards to inspect the latest saved snapshot. You can play the prototype, duplicate the board as a new local document, or insert its objects into the active page. Choose a source page for multi-page documents. When inserting into a room, review the sharing notice before confirming. The resulting objects are independent copies. Undo removes the insertion without affecting the source.

![A device library with boards, stars and recoverable archives](boards.png)

Open Foldot → My boards to find, star or archive boards stored in this browser. Archived boards remain available under Archived. Back up all downloads a .foldot-backup file with local boards and their named local versions, including archived boards. It excludes room caches, room links and undo history. Treat backups as private. Restore backup creates new local copies in one transaction and leaves existing boards unchanged. Keep backups under 128 MiB. For larger collections export individual .foldot files.

### Local version history

Choose Preview in Version history to inspect a saved board without opening a new copy. Switch between Saved version and Current snapshot to compare. The snapshot is captured when the version opens. Counts include all entities, including pages, styles, hidden objects and comments. Each changed relation counts against its source. View-only playback omits hidden layers and comments. Open copy always restores the saved version into a separate local board.

Use Board menu → Version history to name and save a checkpoint. Open copy creates an independent local board. Duplicate board copies the current state directly. This device is the default. Local copies are removed with site data. Choose Shared room to save the committed server graph for all editors, including hidden content and comments. Opening a copy never replaces the live room. Keep exported backups. Close older Foldot tabs during the first upgrade to allow IndexedDB to add its version stores.

### Local save recovery

Local tabs on the same browser origin receive committed changes and merge stale saves against the latest IndexedDB checkpoint. A failed write offers Retry save and Download a copy. A disconnected room shows local save status separately from server sync. Wait for Live before assuming others have received your edits. Keep independent backups of important work.

Offline edits to a page deleted by another editor can appear under **Recovered page**. Wires and replies whose targets were concurrently removed stay out of the current board. Undo of the deletion can restore their targets and relationships. Editable JSON and HTML carry only current content.

### Embed the editor

For a React host, start with the [typed widget example](https://github.com/foldot/foldot-sdk/blob/main/examples/extension.tsx). Custom widgets can render their own UI, register drawing gestures and expose inspector controls. Editable files carry component IDs and data. Review links show fallback labels and omit custom properties. Only load trusted extension code.

### Help Center

On main, click **Help** in the lower-right toolbar or press **?** or **/** on the canvas. Search for a task or key. Try **bezier**, **frame design**, **offline** or **Cmd + K**. Use ↑ and ↓ to move between results, Enter to open one and Esc to close Help. Returning from a guide restores your query and focus.

Select a note before opening **Design screens from notes** to jump directly from the guide to **Use frame design**. The six guides and shortcut search work inside editable HTML without a network connection. The GitHub link opens the project online.

![Offline Help Center with six guides and a shortcut reference](help-center.png)

### Keyboard menus

Press **F1** or choose **Shortcuts** in the Help Center. Search by action or key, or browse by category. The footer links to Foldot on GitHub. Help itself works offline.

- Press **F2** to display temporary letter codes on visible controls. Type the code to activate a button or focus a field. Press **Esc** to dismiss the hints. Open another panel and use F2 again for the controls inside it. Use Tab in dialogs and standard editing keys in text fields.
- Press **Ctrl/⌘ K** to search tools, board commands and host extensions. Use the arrow keys to choose a result and press Enter to run it. Some commands require an active selection or a shared board.
- **S** opens shapes, **L** connects objects, **G** cycles grids, **M** toggles the minimap, **Shift Enter** presents a frame. While editing text, Shift Enter adds a line. If your system uses function keys for hardware controls, try Fn with the key.

![Searchable keyboard shortcuts with tool and navigation groups](shortcuts.png)

Press Shift+F10 to open actions for the selection or canvas. Use arrow keys, Home or End to choose an action, Enter to activate it and Escape to dismiss. Shortcut hints use platform-specific modifiers. The test suite runs automated accessibility checks against the initial canvas, menu, layers, presentation, properties, quick actions, template gallery and local boards. These checks cover selected rules and sample states.

### Responsive constraints

Inside a free-layout frame, select a child and open Properties → Constraints. Choose which edges stay fixed, center the object, stretch it across both edges or scale its position and size proportionally. A frame resize and the resulting child changes share one undo step. Auto layout and locked children take precedence.

### Shared colors

Select a shape and open Properties → Color styles. Name its fill and click Save color. Select another object and choose the named style to link them across pages. Changing the shared color updates linked objects. Detach color retains its current appearance. Remove style from board removes the definition and keeps the colors on each object.

### Select matching objects

Select one unlocked object. Right-click it or press Ctrl/⌘ K and type **Select same**. Choose a type, fill, text style or component when available. The selection includes visible, editable matches across frames on this page. Press Shift+2 to see the selection. Locked layers, hidden layers and collapsed branches stay out.

Fill compares colors and gradients. Text style compares base size, font, weight, alignment, ink, line height and tracking on text layers. Inline emphasis and actual words do not affect matching. Component selection includes the source and its instances. Copy style transfers line height and tracking along with the rest of the appearance.

On this development branch, use **Select similar** in the selection toolbar, right-click menu or Quick actions for a preview. You can also press **Ctrl + Alt + A** on Windows and Linux or **⌘ + Option + A** on macOS.

1. Open [Weekend escapes](../examples/weekend-escapes.foldot) and select **Reserve**. **Type** starts with six editable rectangles. Add **Fill** and **Size** to find three green buttons of the same size.
2. **Page** searches the reference page. **Frame** searches its nearest parent frame, including the nested Extras frame. **Siblings** stays at the same level under the same parent. This example gives three, two and one result respectively.
3. Go back to **Page**. Uncheck **Add cruise**, check **Zoom to fit** and press **Ctrl/⌘ + Enter**. Change **Color** to edit the two remaining buttons. One Undo restores their fills. Press **Esc** in a preview to leave your current selection alone.

![Two matching buttons selected across frames with a third excluded](select-similar.png)

The list includes the reference. Every checked property must match. **Size** compares layout width and height before rotation. **Text** compares exact words and case, **Layer name** uses an explicit name, and **Stroke color** uses the visible stroke. Completely transparent layers, connectors and comments stay out. **Show more** reveals 40 more rows at a time. The count and selection include matches beyond the displayed rows. Use **Shift + 2** to find an offscreen selection if you kept your current zoom.

A board edit pauses the preview. Choose **Refresh** to recalculate while keeping your exclusions. If a collaborator locks or removes the reference, close the preview and choose another layer. The preview adds no undo step and leaves the saved board unchanged.

### Cluster workshop notes

Paste one idea per line. Add a space and a hashtag such as `#research` or `#设计` to each idea. Select the notes and open **Properties → Cluster notes → By #tag**. Foldot puts each first tag in a separate column, ignores case and keeps untagged notes in the last column. **By color** uses each note's base fill instead. The view fits the result. Undo restores all note positions together.

Select ungrouped, unlocked sticky notes on the same page, either on the canvas or in a single free-layout frame. A disabled action means there is only one category or the notes are already arranged. Clustering moves notes without renaming them or creating permanent groups.

### Named text styles

Select a heading and open **Properties → Text styles**. Enter a name and choose **Save text style**. Select one or more other labels and choose the style from the menu. The toolbar displays the linked name. Change the font, size, bold weight, line height or letter spacing to update linked objects on every page. Check the linked count before making a change. Text content, alignment, ink and emphasis on individual words stay local.

**Detach text style** keeps the current appearance on the selected object. **Remove text style** asks for confirmation and detaches all its users. Undo restores the definition and its links. Fixed-size text boxes may need resizing for larger type.

![Two headings linked to one text style](text-styles.png)

### Choose an overlapping layer

Right-click a stack of objects and choose **Select layer**. The menu lists the visible objects under that point, front to back. Search by layer name or label, use the arrow keys and press Enter. Each row shows a color, object type, size and lock state. Picking one item leaves the rest of the group in place. For a visible member, hold Ctrl (⌘ on Mac) and click it directly. Shift adds or removes individual members. Locked objects remain protected.

![Search the layers behind the pointer](choose-layer.png)

### Hide the interface

Choose **Zoom and navigation → Hide interface** or press Ctrl/⌘ + backslash. The current camera and selection stay in place. Canvas gestures, keyboard shortcuts and quick actions remain available. Use the upper-right **Show interface** button or repeat the shortcut. Escape also restores the controls from Hand or Select after dismissing open panels. Each editor has its own setting and reloading restores the standard interface.

### Browse the board by keyboard

Press **Alt/Option+O** on the canvas to open Layers, then type a layer name or part of its text. Press Enter to select the first visible match or use the up and down arrows to browse. Right expands a frame or enters it. Left collapses a frame or moves to its parent. Home and End reach the first and last visible rows. Enter centers the selected layer and returns keyboard focus to the canvas. Escape closes the panel. Locked layers are available for inspection. Hidden layers are skipped when moving with the arrow keys.

The standard desktop rail uses 40 px buttons. On a short screen the rail can scroll and its popovers stay within the board. Mobile controls use 44 px targets. Embedded applications can request the compact desktop density.

### Workspace color

On this development branch, try [three connected shapes](#quick-create-on-four-sides) on a new board. Choose **Dark** in the Foldot menu. The controls turn dark while the dark labels and outlines stay on a light surface.

![Dark tools and a light workspace behind three outlined steps](workspace-color.png)

1. Press **Alt/Option + Shift + W** or open **Zoom and navigation → Workspace color**. Quick actions also finds **Workspace color**.
2. **Auto** considers visible top-level text, outlined shapes and strokes on the current page. Dark marks can bring up a light workspace and pale marks a dark one. Empty pages and ties follow the interface. Objects inside frames have their own backing.
3. Choose **Light** or **Dark** to hold a fixed surface, or **Match UI** to follow the controls. Press Escape to return to the canvas. A single background may leave some mixed colors hard to see.
4. **Board** means the document already sets its background. This disables the local picker. Changing **Background color** edits the shared document.

The preference applies across tabs in this browser on this site. It stays out of undo, collaboration, exports and offline copies. Editable HTML starts in Auto each time. **Include canvas color** still uses the saved paper or the original export default.

### Interface themes

On main, open the Foldot menu and choose **System**, **Light** or **Dark**. You can also press Ctrl or Command + K and search for **Theme**. When the menu is open, use the arrow keys to move, Enter to choose and Esc to return to the menu button. The choice applies to other tabs for this browser and site. Offline HTML files use the system preference when opened. You can switch the interface for that session.

On main, a workspace without an explicit paper color follows the interface. Use **Background color** to set the paper for the document. Selection borders respond to the layers beneath them. On an image they use two contrasting strokes. These guides are absent from exports.

Use **V** for selection, **H** for the hand and **F1** for shortcuts. At 680 CSS pixels or narrower, the tools move to the bottom. **More tools** includes the hand, frames and page management. On the smallest screens it also includes history commands. Zoom stays on a separate row. On touch screens tap a connection port, then tap a destination. After the first tap, the source targets move out of the way.

See [interface coverage](interface-audit.md) for the current checks and outstanding work.

### Compact toolbars

Open **Foldot → Compact toolbars** to switch between the standard and compact desktop creation and zoom controls. The web app remembers this choice for the same site in this browser and applies it to other tabs. It leaves board data, undo history, exported files and collaborators' settings unchanged. Local HTML files start in the standard mode each time. Both modes retain 44 px creation targets on narrow screens.

### Component variants

Open **Templates → Design → Little Kiln**. Select **10:00** on the right, open Properties and set Glaze to Cobalt and State to Chosen. The button changes color and keeps its time. Change the corresponding original on the left to update all instances that still inherit the field.

![Little Kiln with nine button originals and three linked instances](ceramics.png)

1. Select at least two ungrouped originals of the same type. Open **Properties → Combine as variants**. Give the set a name and replace State with a property name if needed.
2. Use **Add property** for additional dimensions, up to six. Enter one distinct combination per original and choose **Create set**. This works with buttons, rectangles, ellipses, text, sticky notes and several basic polygon shapes.
3. Choose **Formats → Components**. Search by set name or combine words from different properties, such as “Cobalt Chosen”. Insert an instance on this page or another page. The dropdowns in Properties only enable available combinations. You can change multiple selected instances from the same set together.
4. Select an original to add a variant, edit property values, rename the set or remove a member. **Dissolve set** keeps the components and their existing instances. All these operations support Undo.

If two offline editors create the same combination, both originals remain available. Edit one combination or use Swap component to choose an original explicitly. A stale values form preserves your draft and asks you to review the latest values. Set properties control appearance and content. Instance dimensions and prototype links stay local. An editable file preserves definitions. Inserting a complete set creates an independent set with new IDs. A partial selection carries its displayed artwork. Review links omit definitions.

### Editing the same component offline

In a shared Little Kiln board, two editors can select the same time slot. If one changes State and the other changes Glaze offline, reconnecting applies both changes when the combination exists. Each editor can undo their own change. Two changes to the same property resolve to one value. If no single component matches, Properties shows a warning. Choose a valid combination or keep the displayed original. Resolve the warning before exporting a portable file, since only the displayed result travels with it.

### Frame color modes

On **main**, choose **Templates → Design → Solstice** to compare day and night. Select the Midnight frame and open Properties. Change Heading in the Color mode panel. The day frame keeps its base text color. Use Reset to follow the base value again.

![Solstice color mode controls and two frames](observatory.png)

1. Select a shape or text layer and save a named color in Properties. Apply it to other objects using Color style.
2. Select one or more frames. Enter a mode name and click **New mode**. Change an individual swatch or recolor a linked layer. Other frames using that mode update together.
3. Choose **Inherit** inside a nested frame or **Base colors** on a root frame to stop applying a mode. Duplicate copies the values to an independent mode. Removing a mode affects all frames assigned to it.
4. Insert an entire page with modes to carry its visible palette under fresh IDs. Existing names receive a numeric suffix. Portable selection exports keep the resolved colors without the mode library.

A linked instance resolves named colors in its own frame. If the original is in Midnight and the instance is on the plain canvas, it uses the base paint. Removing a named style preserves each displayed color. An instance that looks different from its original gets a local paint override. Other fields keep following the original. Clipboard copies retain displayed paints without joining an unrelated palette. Use **Duplicate** to keep bindings on the same board.

Older releases cannot read the new mode data. Self-host from compatible main commits before sharing a document with color modes.
