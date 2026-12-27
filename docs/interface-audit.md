# Foldot interface audit

This checklist tracks the Canvas app and the React SDK on main. The interface follows the [design rules](../AGENTS.md). Use a synthetic board and keep room URLs, personal work and browser data out of screenshots. The [guide](guide.md#interface-themes) covers theme choice, keyboard access and small screens.

## Manual points on the development branch

- [Open Print routes](guide.md#keep-manual-points). Compare [desktop at 200%](route-points.png) and [landscape touch](route-points-phone.png). Verify both themes, 44 px touch targets, focus, Space, cancel and reset on both move and removal. Include 320 × 568 and 568 × 320.
- Compare SVG and PNG across themes. Drag onto the curved section, reopen offline, remove the intermediate step, check the point coordinates and undo. Test Chromium, WebKit and Firefox.
- Check hidden controls, overflow, covered points and refreshing a peer rename after opting to reset. Physical phones and screen reader announcements still need review.

## Moving a connected step on the development branch

- [Move Inspect after Pack](guide.md#move-a-connected-step). Compare [desktop](relocate-step.png) at 200% and [phone](relocate-step-phone.png) in dark mode. Check both themes at 320, 390, 568, 640, 844 and 1360 px, keyboard focus, touch rotation, IME, repeated Enter and conflict feedback.
- Check Shift movement, cancellation, parallel labels, the three button targets and a peer rename before confirmation. Compare SVG and PNG between themes. Play and edit the offline files in Chromium, WebKit and Firefox.
- Check physical touch keyboards and screen readers separately. Review customized actions separately.

## Removing a step on the development branch

- [Select Pack in Shipping](guide.md#remove-and-reconnect). Check the [desktop preview](remove-step.png) at 200% and the [phone preview](remove-step-phone.png). Compare six viewport sizes in both themes, touch targets, focus return, IME, repeated keys, conflicting captions and unchanged PNG and SVG across themes.
- Try the context menu while building a Quick create chain, the selection toolbar, Quick actions and both keyboard shortcuts. Cancel, check ordinary Delete, refresh after a peer changes Ship and undo without losing their edit.
- In Chromium, WebKit and Firefox, remove Inspect in Order review, reopen editable HTML offline, remove Pack and play the shortened file. Confirm the original screen layers still exist. Physical mobile keyboards and screen reader announcements remain open.

## Inserting from a selected step on the development branch

- [Choose a branch in Editorial flow](guide.md#insert-between-steps). Check keyboard, touch, Quick actions, cancellation, focus return and the two named links to the same screen. Verify that review can be declined and that the second route still skips the inserted screen.
- Check desktop at 200% and touch viewports in both themes, including 320 × 568 and 568 × 320. Check the small diamond remains selectable at overview zoom, the label is visible before the endpoint, and the connection field and confirmation stay reachable. Compare [desktop](insert-between.png) and [phone](insert-between-phone.png).
- Verify one undo per operation, a stale branch removed by a peer and an offline file reopened in Chromium, Firefox and WebKit. Compare light and dark PNG and SVG. Physical touch keyboards and screen reader announcements still need review.

## Layout preview on the development branch

- [Open Order review](guide.md#preview-a-step-in-its-layout) and compare the preview and committed position of the new card, its neighbors and their links. Include horizontal and vertical layouts, wrapping, Fill, a locked neighbor, named and independent notes, switching to an existing destination, cancellation and shared undo.
- Check both themes at 320, 390, 568, 640, 844 and 1360 px. Inspect status text, keyboard focus, touch reach and clipping in [desktop](layout-picker.png) and [landscape](layout-picker-phone.png) views. Compare PNG and SVG across themes and reopen the offline download in Chromium, WebKit and Firefox.
- The picker changes only the local drawing. A blocked placement offers review. Check physical mobile keyboards and screen reader announcements separately.

## Repeating at the end of an automatic layout on the development branch

- [Open Shipping](guide.md#keep-typing-at-the-end-of-a-layout) on desktop and a touch viewport. Repeat from the selection and while editing, check focus, 44 px touch targets, zoom, keyboard repeat, IME composition and independent sticky notes. Compare the [desktop](append.png) and [phone](append-phone.png) views.
- Check fixed space, wrap, Hug, Fill, a vertical arrow and a manual order change. Require review for a fixed resize, movement of another layer or an occupied destination. Cancel the full picker, undo and redo, then verify shared undo leaves the other participant’s words intact.
- Compare the drawing in both themes, SVG and PNG, edit the single-file download and play the next copy offline. Test Chromium, Firefox and WebKit. Physical phones with hardware keyboards and screen readers remain open.

## Quick create in auto layout on the development branch

- Open [Order review](guide.md#continue-in-auto-layout) in Chromium, WebKit and Firefox. Check the position, keyboard confirmation, composition, focus in the new step, cancel, undo and redo. Inspect a wrapping grid, a locked neighbor, long Chinese frame names and a Hug column with Fill children.
- Compare light and dark desktop and touch layouts at 320, 390, 640, 844 and 1360 px. Check the 44 px targets and rotate the viewport while preserving the chosen position. Compare SVG and PNG, then edit an offline copy and verify both presentations. See [desktop](auto-step.png) and [phone viewport](auto-step-phone.png).
- Change a label in a second editor before confirming. Refresh the preview and undo the new step without losing the label. Physical phone keyboards and screen readers remain open.
- Open [the finished prototype](../examples/order-prototype.foldot). Follow all five screens and restart on a phone viewport. Check the return from the bottom button to the screen above it. When there is space beside the column, the return runs along its edge. Check the editor path against SVG and an offline copy. A crowded column can still require moving a screen.

## Continue from a label on the development branch

- Try [the three continuation controls](guide.md#continue-from-a-label) with touch and a pointer. Check an independent sticky note, a corner, a sibling, one incoming wire, a canceled click, composition events and a rejected connection in an independent SDK host.
- Change width while text is selected at 320, 390, 568, 640, 681, 844 and desktop sizes. Verify focus, caret range, active zoom, tap targets, missing edge space and returning to the drawing controls. Try both themes, landscape and 200% zoom. Compare editable data and PNG and SVG output.
- Have a peer change the same words. Recover the draft, confirm a new step, undo once and inspect both editors. Check editable HTML offline and verify the saved copy. Physical phone keyboards, suggestion strips and screen readers remain open.

## Resize origin on the development branch

- [Enlarge the first step](guide.md#keep-a-point-fixed) with its right midpoint fixed. Compare both connector paths, the saved graph and the restored size after undo. For a rotated object, check all nine points against an attached comment.
- In both themes check keyboard focus, cancellation, reset, 44 px touch targets and the return to the width and height fields. Include 568 × 320 landscape, 320 × 568 portrait, 390, 640 at 200%, 844 and 1280 px. Compare light and dark PNG, SVG and editable data. Reopen offline and change the origin for the next edit.
- Check wrapped frame height and constrained children, updates from a second editor and one undo. Verify in Chromium, WebKit and Firefox. Screen readers and hardware keyboards on physical phones remain open.

## Single-object dimensions on the development branch

- Use [Curve study](guide.md#resize-one-object) in both themes at 320, 390, 640, 844 and 1280 px. Check the rotation handle, width and height fields, error feedback, focus, touch targets, ratio toggle and panel placement. Check the default image ratio separately.
- Compare the Bézier controls, painted path and hit path. Verify the SVG path and compare PNG and SVG across themes. Undo, redo, reopen editable HTML offline, change one axis and save a second copy.
- Test an outdated input during peer edits and ensure undo preserves the other editor’s curve. Verify fill, hug and frame constraints. Physical keyboards on mobile devices and screen readers remain to be checked.

## Relative sizing on the development branch

- [Resize a row](guide.md#resize-by-an-amount-or-percentage) with unequal widths, including a Shift + arrow adjustment, decimal entry, IME input, Escape, Tab and one undo. Check zero and negative results, invalid operators, old exact sizes and a complete rotated group.
- Compare 125% against the original with both gaps preserved. At 320, 390, 640, 844 and 1280 px check both themes, touch targets and keyboard focus. Empty previews and validation errors should use the interface colors. Compare saved geometry, links and SVG across themes.
- Resize one step from a second browser during preview. Refresh, apply and undo. Reopen a saved editable copy offline, resize again, create three screens and play both connectors. Physical touch keyboards and screen readers remain to be tested.

## Edit selected dimensions

- In [Print run](guide.md#edit-selected-dimensions), test mixed and shared values, exact decimals, input composition, keyboard increments, focus, cancel and invalid values. Toggle Keep proportions by keyboard and touch. Check one undo per field, both connectors, frame constraints, rotated groups and a stale edit after a peer update.
- At 320, 390, 640, 844 and 1280 px in both themes, keep all three steps visible, clear the selection toolbar and restore the original view after close. Check 44 px touch targets, light and dark SVG equality, the editable graph and a second offline save. Also test Quick create with two squares and a circle.
- Follow up with a physical phone keyboard and screen reader. For a visual comparison before applying, use Match size.

## Find a change in a linked prototype

- Use [Open house](../examples/open-house.foldot) in both themes on desktop and at 320, 390, 640 and 844 px. Search by old and new text, combine fields and screen filters, check no results, clear with Esc and verify keyboard focus. Test a partial selection with an input method active.
- Apply one title, undo, redo and reopen offline. Check that seven other changes remain. Finish the review, then play both routes offline. Refresh while a peer edits another screen and confirm that undo keeps the peer's change.
- On physical phones, check the software keyboard and screen reader. Long screen names may be shortened in closed selectors.

## Select prototype changes

- Try [Visitor desks](../examples/visitor-desks.foldot). Clear all, use Space to select Guest and check the mixed state, Later badge, count and disabled action. Verify that Ctrl or Command with Enter applies only the checked route, leaving Member for another editor. Confirm undo, redo and offline review on the editable copy. Play both routes after the second edit.
- Test both themes at 320, 390, 640, 844 and 1280 px, keyboard focus and scroll, touch labels and peer edits during review. Confirm grouped changes stay together when adding a screen, resizing a stack or exchanging labels.
- Physical keyboards on mobile devices, pen input and screen reader checks remain open.

## Review redirected choices

- In [Visitor desks](../examples/visitor-desks.foldot), swap the destinations. Confirm both comparisons, cancel, save editable HTML and reopen the review offline. Verify the IDs, styles, positions and connector relationships, then undo, redo and play both branches in presentation HTML.
- Check both themes at 320, 390, 640, 844 and 1280 px. Verify that the body scrolls from the keyboard and leaves the footer accessible. Change a step from another browser while the review is open. Refresh and confirm that undo keeps the other editor's text.
- Follow up on physical touch hardware and with a screen reader. Older unlinked choices do not have stable connector IDs.

## Adjust both endpoints before connecting

- In [Print review](../examples/return-flow.foldot) drag both ends of a return path. Cancel a drag, adjust a point from the keyboard, reject invalid percentages, then confirm. Compare the preview to the saved wire, undo and redo, and reopen a second editable HTML copy.
- Check focus after cancel and accept, input composition, compact touch targets, long searches and the bottom toolbar at 320, 390, 640 and 844 px. A peer edit must invalidate the draft. Refresh before connecting and undo only the local change.
- Hardware checks remain for pen capture and mobile keyboards. At very low zoom, use the side menus when the two hit areas would overlap.

## Quick create path selector on the development branch

- Cycle all six patterns with **Alt/Option + 4**. Compare the preview and final wire for the dash lengths, offset, path and fit at the arrow. Change the shape and direction, switch to an existing destination, refresh after a peer edit and cancel another draft. Check the saved pattern on a sibling after reopening offline, a free drop on touch and a dragged port snapping to an existing object.

- In [Print review](../examples/return-flow.foldot), preview a second branch from Brief. Change path from the keyboard, switch to an existing destination and back, turn, cancel and reopen. Check the saved path after a repeat, free drop and sibling branch. Confirm a second editor sees the card and line together only after confirmation and loses both on undo.
- In both themes check the connector label and path control at 320 × 568, 390 × 844, 640 × 406, 844 × 390 and desktop size. Check focus, invalid captions, a 44 px touch target and the 12 px minimum for a preview caption. The final connector keeps its authored appearance. Test editable HTML offline and play a return link in presentation HTML.
- Physical touch devices, mobile keyboards, stylus and screen reader checks remain open. Very long captions can cover nearby content in an overview.

## Reviewing linked screens before export

- Use [Island pass](../examples/island-pass.foldot) in both themes. Verify scope selection, pending counts, protected text, keyboard focus after Cancel or Apply, the updated frame count and one-step undo. Export both versions and play the four-screen route offline.
- Check the export panel at 320 × 568, 390 × 844, 844 × 390, 640 × 406 at double pixel density and a desktop size. Keep the review button and scope picker reachable. Refresh the review after another editor changes a note and confirm that the discarded draft never reached the room.
- Physical keyboards, screen readers and touch devices still need hardware checks.

## Starting a prototype from the last step

- In [Two ways to launch](../examples/launch-routes.foldot), select Publish. Check the disabled create button, choose both entries and switch to Review. Verify the first preview resets, action labels match, and the footer and start selector remain usable at 320 × 568 and 844 × 390.
- From an active label, try **Alt/Option + Shift + P** during composition and again once it ends. Check Cancel, one-step undo, playback-only HTML and editable HTML. Lock the chosen start from a second browser and refresh.
- Check on a physical touch device and with assistive technology. The native selector can be slow to browse in a very long chain.

## Quick create while typing on the development branch

- In a blank board, type in a rectangle and click the right port twice, choosing a rectangle and then an ellipse. Check the focused field, four ports, shared undo of each card with its line, and saving another editable HTML copy offline.
- At 320 × 568, 390 × 844 and 844 × 390, check that all four touch targets are at least 44 px, remain inside the viewport after quick creation and accept a tap. Test a separate sticky note, a connected drag, composition and two editors changing the same label.
- In both themes, use **Alt/Option + B** and Quick actions. Search for **circle**, **贝塞尔** and a missing tool. Check focus, keyboard navigation, clearing, escape, selection bar placement and identical board, SVG and PNG exports.
- Repeat at 10%, 25% and 50% zoom. Check the active field near each edge, enter a second line, create a sibling and reopen the label at full scale. The toolbar should leave the entire input visible. Confirm that the original font, dimensions and connector endpoints stay intact.
- Follow up with real mobile keyboards, stylus input and screen readers. Oversized artwork can put ports outside the viewport at high zoom. Use **Ctrl/⌘ + Shift + Enter** while typing to open the directional picker.

## Checked in the first pass

| Area | Changes and checks | Further checks |
| --- | --- | --- |
| Canvas shell and workspace | System, Light and Dark. Local preference, multiple tabs, offline defaults, explicit paper and independent SDK instances. | Real touch laptops switching between a pen, touch and mouse. |
| Creation and view controls | Separate select and hand tools, one current tool, compact mode, touch sizing, More, zoom and export. Checked both sides of 680 px and phone widths down to 320 px. | Very short split windows and left or right safe areas in landscape. |
| Selection and connectors | Fixed-size handles and ports, contrast against underlying layers, mixed background halo and touch destination picking. Checked zoom at 100% and 200%, line styles, bends, tips, undo and playback. | Fine-grained path points, dense overlapping handles and connector endpoints in very small selections. Sampled contrast cannot detect every detail in a textured background. |
| Properties and panels | Text, image, layout, linked screens, colors, variables, connector controls, position fields and keyboard menus. | All combinations of nested tables, component variants, widget properties, validation errors and floating panels at short heights. |
| Pages, layers and navigation | Page controls, layers, quick actions, frame list, templates, local boards and Help Center. | Extra-long localized titles and reorder feedback in all views. |
| Dialogs, keyboard and input | Share and import errors use native modal focus. Checked Esc and return focus, board menu navigation, shortcut search, text input and IME handling. | Screen reader pass, focus return for every nested chooser and full hardware keyboard testing on tablets. |
| Collaboration and comments | Live link, follow a view, comments list, separate editor and review controls, revoked links. | Offline conflict recovery, reconnect and loading transitions, votes, timers and dense presence displays in each theme. |
| Playback and review | Live view, presentation controls, replay and distinct editable and presentation HTML handoffs. | Long flow names, rotated phones and every nested overlay configuration. |
| Empty, disabled and error states | New board, disabled history and presentation, invalid file, unavailable review link, widget fallback. | Storage quota and server outage recovery with focus and high contrast settings. |

## Connector controls follow-up

- The toolbar leaves room for the creation rail in landscape. A compact, multi-selection toolbar on a small screen keeps the delete command with the selection count. Touch targets stay at least 44 px in the line panel.
- The [line inspector](guide.md#style-a-line) shows a contrasting sample of the current color, pattern and tips. The preview stays visible as the panel scrolls. A close button and Esc restore focus to the trigger. Pattern buttons show the pattern even when the line itself matches the panel color.
- Repeat on a 320 × 568 phone, a 390 × 844 phone, an 844 × 390 landscape viewport, a 680 × 420 viewport at double pixel density and a 1360 × 840 desktop. Check both themes in Chromium, WebKit and Firefox. Use **Rail services** and recheck mixed styles after selecting several lines. Hardware pen use and densely overlapping endpoints still need a separate pass.

## Quick create follow-up

- Check a hover preview, a second branch on the same side, the independent sticky-note gesture, dragging to a destination and keyboard direction changes. Verify text focus, undo, offline reopening and a peer locking the source before confirmation. The expanded shape library should retain recent choices in the current editor.
- Hover over Ellipse, switch to Rectangle and back with arrow keys, then use Shift + Down. Confirm with Enter. The preview, focused tile and new shape should match. Cancel and reopen to check that the source shape is selected again.
- Exercise the touch picker and the existing two-tap connection separately. The app keeps the same document format. At very low zoom or near the viewport boundary, use the selection toolbar or the direction shortcuts when a port is hard to reach.

## Fitted diagram labels

- Open [Review desk](../examples/shape-labels.foldot). Toggle fitting through the toolbar, Properties, context menu, shortcuts and quick actions. Check one undo across a mixed selection. Keep the authored size and all text after a resize, type change, peer edit or offline handoff.
- Compare SVG lines with playback and the editor using the same browser. Check rich text, explicit breaks, combining marks, emoji, Chinese words, tracking and narrow star outlines. Inspect dark and light text entry, zoom at 200%, and edit in 844 × 390 after closing Properties. When there is no vertical clearance, the toolbar should scroll to one side.
- Still to check on hardware are stylus input, screen readers and device-specific font substitution. A very dense label can be shortened visually. Double-click to see the full string.

## Parallel choices

- In [Print options](../examples/press-options.foldot), check all three choices in the preview and both offline files. Verify a caption edit and an undo with two editors. The other print button and the peer's label must survive.
- At 320 × 568, 390 × 844 and 844 × 390, verify that both rows of choices are above the footer after following Review. Use Tab and Enter as well as touch. A taller group scrolls with the dialog body. Recheck unusual font sizes, custom designs and physical touch devices.

## Long prototypes

- Open [Press run](../examples/press-run.foldot). Search for Binding and #13. Check keyboard navigation, missing results, composition, dismissal and focus return. Create screens, undo and redo once. Verify the current step is visible after jumping beyond the first eight steps.
- On a 320 px phone, tap the playback search icon and find Restart in the dialog. Repeat in landscape and at 390 px. Verify the scope excludes unrelated flows in a 101-screen playback export. Review the hundredth step after another editor changes its title.
- Continue testing physical keyboards, screen readers and very large designs. Verify limits against the complete proposed layer count.

## Nested flow sources

- Open [Studio handoff](../examples/studio-handoff.foldot) and trace from the sticky note through both child frames. Verify frame-relative and projected coordinates, locked or hidden parents, source selection, manual additions and one-step undo. Change a parent lock from another browser and refresh the pending preview.
- Check **Filter by frame** and **Include connected steps** on desktop and at 320, 390 and 844 px with touch. On small canvases check that the right port stays reachable without intercepting a tap on the next step. Test all four ports, a two-tap link, the selected branch and an offline copy.
- Check the export warning with **All visible frames**. Compare the embedded slide data for the page and the named flow. Repeat after changing a source in an editable HTML copy. Very dense groups, clipped children, real pens and screen readers need further checks.

## Prototype from flow

- Open [Editorial flow](../examples/editorial-flow.foldot). Focus the yellow sticky note and press Alt/Option + Shift + P. Follow both outcomes, return to the start, jump between screens, and cancel. Check that the preview stays local. Repeat on a touch screen and create all four screens in one edit.
- Exercise 320 × 568, 390 × 844, 844 × 390, desktop, both themes, keyboard focus after each branch and 200% zoom. Test a locked destination, a long chain of reachable nodes, a stale preview in a room and an explicit selection. Test a frame design with linked appearance and layout. Check author links in editable HTML and their absence from playback.
- Remaining checks include screen readers, real pen input, crowded flows with crossing wires and reconciling customized action stacks.

## Change shape

- Open [Review flow](../examples/review.foldot) on desktop and a 320 px touch screen. Test the toolbar, right-click menu, quick actions, shortcut list, hover, Enter, Esc and 200% zoom. Compare a triangle preview with the committed connector paths. Check the original shape indicator, mixed selection and one-step undo.
- Edit the label from a second browser during a preview. The first client should close the picker and keep the new text. Recheck a changed shape after an offline save, reopen and second save. Compare exported SVG, graph and PNG across themes.
- Check physical pens and screen readers separately. Very crowded or zoomed views can still obscure neighboring layers. A pointed shape may require a larger text box.

## Reordering a selection

- Try [Small edition](guide.md#reorder-a-selection). Check pointer hover, the position while dragging, Escape, commit, undo and redo. Compare the comment anchor, layer IDs, paint order, directional links and individual gaps. Repeat in a column and with mixed sizes and rotations.
- At 320, 390, 680, 844 and 1360 px check the item picker, enabled and disabled controls, touch cancellation and key focus in both themes. Inspect the toolbar at 200% zoom. Try a peer rename during a drag and undo only a subsequent move. Reopen offline and play the revised prototype.
- Physical phone, pen and screen reader checks remain open. Very small cards use the toolbar. Grids and stacked layers are outside this command.

## Spacing on the canvas

- Open [Three steps](guide.md#adjust-spacing-on-the-canvas). Check horizontal and vertical grips with uneven sizes, rotation and decimal gaps. Check both themes at 320, 390, 680, 844 and 1360 px. At 200% zoom, verify the gap and source stay in sync.
- The narrow touch column should leave its middle card accessible. Test toolbar scrolling, all four corners of the grip, touch cancellation, focus return, keyboard increments and a stale drag during a peer edit.
- After an offline handoff, check that only positions changed. The same row should remain editable after Undo. Physical phones, pens and screen readers remain open checks.

## Arrange flow

- [Print room](guide.md#arrange-a-flow) covers a single connected step, a custom selection, four directions and two gaps. Check focus return, keyboard increments, IME composition, empty and out-of-range values, reset, Apply and Undo. Keep overlaps opt-in. Pause a stale preview after a peer edit.
- Exercise 320, 390, 680, 844 and 1360 px in both themes. Check 44 px touch targets, visible focus, the footer in landscape and the context menu at 200% zoom. Compare preview paths with committed wires. Reopen offline and inspect both branches, the anchored comment and the six-screen handoff.
- Open checks include physical phones, pens, screen readers and very dense flow previews. Check overflow and line crossings by eye. Space search tries one axis at a time.

## Connected selection

- Try [Wayfinding](../examples/parcel-paths.foldot). Compare upstream, downstream, neighbors, entire flow and the two shortest paths. Repeat from a wire and from two selected cards. Check empty directions, focus return, arrow keys and a peer lock while the dialog is open.
- In both themes at 320, 390, 680, 844 and 1360 px, check the picker, footer and zoom. At 200% zoom confirm selection is local. Reopen offline after changing the selected wires. Verify the Invoice branch retains its original paint.
- Continue checking real pen input, physical devices, screen readers and very dense flows. Counts replace the preview above 600 objects. Direct navigation actions and groups are outside the traversal.

## Joining independent flows

- Open [Folio dispatch](../examples/dispatch-review.foldot). Try Shift selection and dragging a whole branch, the shortcut, Quick actions and the touch picker. Compare the highlighted paths with the dialog and the committed graph. Try one return, both returns, a closed loop, an existing grid, a nearby obstacle and a stale review in a room.
- Test the empty and unavailable states, cancel and focus return, locked wires, 320 × 568, 390 × 840, 680 × 420, 844 × 390, desktop and 200% zoom in both themes. Reopen editable HTML, check the pinned discussion and verify that playback excludes source layers.
- Still to check on hardware are tablet keyboards, pens and screen readers. A very large flow can be hard to inspect in a small preview. Complex paths can still cross.

## Moving an existing step

- Try [Folio proofs](../examples/print-check.foldot) in light and dark. Drop the note, check the attached discussion, undo and redo. Try Shift while dragging, Escape, moving away from a line, touch cancellation, a locked wire and a peer edit before release. Check comment presence in the editable handoff and absence in playback.
- Try **Use existing** on desktop and at 320, 390, 680 and 844 px. Check the focus and touch size of the picker, name collisions, filters, empty results, the disabled submit action, grid expansion and overlap decisions. Verify the last card clears the bottom toolbar after Fit to screen.
- Keep the auto-routing fixture in the test run. Dragging an existing blocker should change the detour. The dialog offers deliberate insertion. Check larger collections and hardware pen, tablet and screen reader behavior separately.

## Picking a segment

- Open [Kiln notes](../examples/kiln-route.foldot). Click the curve around 65%. Check the inline plus, Alt/Option + Shift + Enter, centered Alt/Option + Shift + N and focus return. Use all nine shapes and check the position arrows. Confirm that dragging an existing handle or label still works.
- Test vertical, reversed, straight, elbow, manual loop and automatically routed lines. Keep clear of the hit path and adjustment handles. With obstacles on both sides, use the keyboard. Lock the wire, clear the selection and test a stale preview after a peer edit.
- Exercise 320 × 568, 390 × 840, 680 × 420, 844 × 390 and desktop in both themes. Check touch targets, IME input, 200% zoom, offline editing and playback. Very dense coincident paths, real pen input and screen readers need further testing.

## Inserting a step

- Verify that Esc returns focus to the connector toolbar. Try a position change and a blank name at 320 × 568, 390 × 844 and 844 × 390. Keep the primary action visible while scrolling the body of the dialog.
- Lock an endpoint from a second browser. A stale preview must require a refresh before it can commit. Unlock, refresh and check that one undo restores the previous wire in both editors.
- In the SDK host reject the second leg, then retry with a valid name. Test a rotated obstacle, manual points and a free-layout parent. The preview describes the local connection and omits unrelated objects. Check complex detours on the resulting canvas.

## Auto-layout insertion

- Test insertion between adjacent siblings, gaps across multiple layers, reversed connections, a nested frame and a wrapping grid. Verify hidden layers do not consume gaps. Check that Hug and Fill remeasure the preview and do not rewrite stored child positions.
- In [Studio release grid](../examples/studio-lane.foldot) check that expansion is opt-in. The checkbox label, Cancel and Insert step stay reachable at 320 × 568, 390 × 844 and 844 × 390. A peer edit should reset approval without losing the proposed name. Check undo, redo, live peers, editable HTML and playback.
- Additional checks include assistive technologies, very large frames and diagrams with coincident ports. Review changes to the enclosing frames when the shared frame grows.

## Nested frame sizes

- In [Editorial studio](../examples/release-stack.foldot) compare the three size proposals with the actual board, then undo and redo. Compare each preview connector path with its committed path. Reopen editable and playback HTML offline.
- Check empty, long and composed labels, keyboard approval, mobile scrolling, and a peer edit before submission. The proposal stays local. On refresh the name survives and approval clears.
- Larger surrounding canvases and assistive technologies still need broader coverage. The preview draws a local subset and uses the rest of the visible page to route the two legs.

## Outer frame overlap

- Insert a step in [the calendar example](../examples/release-calendar.foldot). Check both placement choices and explicit resize approval. With no clear move, cancel or keep the overlap. Undo and redo should never move the calendar.
- Check keyboard focus, a long composed name, contrast in both themes, 320 × 568 and landscape touch controls, stale approval in a room and both offline files. Verify connector paths against the moved preview.
- Screen readers, real pen input, existing overlaps that grow, and layers that extend past their parent still need separate checks.

## Narrow resize regression

- Change a wide host to 320 px in a single frame, without waiting for a resize observer. Check the gap between the board and collaboration controls and the six visible creation buttons. Repeat at 327, 328, 375, 376, 576, 577 and 680 px in both densities.
- The editor uses container queries for the first paint. Controls that move into More or the zoom bar should disappear at their old locations immediately. A browser window can be wider than its embedded editor.

## Free drops and fast touch reordering on the development branch

- Open [From draft to release](../examples/quick-drop.foldot). Drag a port to empty canvas and switch between the note, diamond and ellipse with a pointer and the arrow keys. Check that the picker stays put, the arrow meets the outline and confirmation matches the preview. Cancel, lock from a peer and reopen an editable file. No preview should be saved or shared.
- Checked both themes in Chromium, WebKit and Firefox at 320 × 568, 390 × 844, 680 × 820, 844 × 390, 1360 × 840 and 1440 × 900. The last size uses 200% canvas zoom. For the example drop points, both endpoints stay clear of the menu. The selection toolbar steps aside until a destination is chosen.
- On Linux Chromium, drag a card quickly in the reorder tool and immediately tap **Move earlier**. The first tap must move the card back. Check cancellation separately. The touch handler only suppresses a single-finger move during reordering.
- Still to check on physical phones and with a screen reader or pen. Very large previews may have no clear menu position. Automatic layout can change the final child position.

## Grid swaps on the development branch

- The [studio example](guide.md#swap-cards-in-a-grid) covers cross-row dragging, keyboard swaps, undo, peer changes and comment anchors. The toolbar shows row and column numbers. On short and narrow screens it wraps to two rows to keep all four arrows and Finish in view.
- Checked light and dark interfaces in Chromium, WebKit and Firefox at 320 × 568, 390 × 844, 680 × 820, 844 × 390, 1360 × 840 and 1440 × 900. The last size uses 200% canvas zoom. Checked keyboard focus, disabled directions, touch targets, offline editing and playback. Test physical touchscreens, pens, screen readers and unusually large grids separately.

## Grid spacing on the development branch

- [Adjust grid gaps](guide.md#adjust-grid-gaps) checks independent horizontal and vertical drags, cancellation, touch target separation, mixed gaps, decimal values, focus order, a remote edit during a drag and offline reopening.
- Checked both themes in Chromium, WebKit and Firefox at the six grid swap sizes above, including 200% canvas zoom. Compared the exported board, artwork and presentation data across themes. Check hardware touch and pen input, screen reader announcements and crowded canvases separately.

## Empty shape labels on the development branch

- [Quick create](guide.md#quick-create-on-four-sides) focuses the new label. A native placeholder stays local and disappears on input. Small labels omit the hint. The editor uses its existing label field on mixed backgrounds or similar foreground and background tones.
- Check a blank label after saving, reopening, undo and a peer edit. Compare the authored colors before and after switching themes. Transparent artwork with dark ink can remain hard to see against a dark workspace after editing. Set an explicit paper color for that board. Test hardware keyboards and screen readers separately.

## Workspace color on the development branch

- Checked [Workspace color](guide.md#workspace-color) in Chromium, Firefox and WebKit across both themes and six viewports at 320–1440 px, including 200% canvas zoom. Check keyboard focus, touch targets, automatic contrast, a saved paper color, selection outlines and the grid together.
- Compare native, SVG, PNG and editable HTML exports across workspace choices. Exercise two tabs, an independent collaborator, offline reload and undo. Confirm the editor never changes the object's own color or the saved paper.
- Mixed light and dark marks may still need a manual choice. Test custom palettes, hardware touch, pen input and screen readers separately.

## Live review backgrounds on the development branch

- [Read-only reviews](guide.md#workspace-color-in-review) use the saved paper, or automatic contrast on each page. The viewer can change the local surface when paper is unset. The toolbar hides the page selector on a single-page board.
- Compared the same two live review boards with and without saved paper in both themes at six sizes in Chromium, Firefox and WebKit. Checked zoom, keyboard access, touch sizes and the SVG data. Tested page switches, an editor setting and undoing a paper color, hidden content and link revocation.
- Check physical touchscreens, screen readers and very long page lists separately.

## Connect in order on the development branch

- [Try the print sequence](guide.md#connect-in-order) from a pasted list or an existing selection. Check the order, routes, keyboard focus, reversal and touch controls before connecting. Verify Escape, private preview, refresh after a collaborator edits a label, one undo and redo with existing branches.
- Checked Chromium, WebKit and Firefox in both themes across six screen sizes, including 320 px and 200% canvas zoom. Reopened the six-screen handoff offline, edited a note, applied the screen changes and played the saved copy.
- Check very large mixed-size selections, physical touch, pens and screen readers separately.

## Branch and rejoin on the development branch

- [The print desk](guide.md#branch-and-rejoin) covers choosing a start and shared end, editing labels, cancelling changes, restoring a preview after a peer edit and reusing links. Keyboard users can press Enter to advance between labels. Errors keep their field and order.
- Checked six viewport sizes in Chromium, Firefox and WebKit in light and dark. Verified both choices in the preview and exported presentation. Opened the editable file offline, changed the source, applied the change and played both branches in the new copy.
- Check physical keyboards, touch, pens, screen readers and diagrams with many crossing branches separately.

## Editing choices on the development branch

- [Edit choices](guide.md#edit-choices) checks label editing, destinations, parallel wires, keyboard ordering, touch actions, removal, cancellation, stale previews, refresh and one-step undo. An explicit prototype review reorders an untouched button stack while preserving IDs, existing numbers and keyboard order.
- Checked six sizes and both themes in Chromium, Firefox and WebKit. Reopened the four-screen file offline, added a direct collection choice, saved a copy, tested all routes and checked that the presentation omits the editable diagram.
- Check physical keyboards, screen readers, pens, large destination lists and ambiguous parallel changes after reload separately.

## Tracing prototype buttons on the development branch

- [Choice links](guide.md#trace-a-prototype-button) connect a generated action to a specific diagram wire. Check both jump directions, the selection bar outside the button stack, opt-in binding on older boards, undo, redo and compatibility export.
- Checked six viewport sizes in Chromium, Firefox and WebKit across both interface themes. Tested a deferred review after renaming and inserting parallel paths, offline editing, a second editor reloading, presentation and read-only projections.
- Repeat on hardware touch, pen and screen readers. Verify unusually long labels and simultaneous layout changes separately.

## Repeating copies on the development branch

- [Repeat copies](guide.md#repeat-copies) covers the selection bar, Quick actions, context menu, shortcut help, a private preview, invalid input, stale previews and undo. The original stays visible during an Alt/Option drag. The landscape touch toolbar can scroll beside the selection. A tap on the canvas cannot activate a newly opened selection button underneath it.
- Checked the real editor in Chromium, Firefox and WebKit at 320, 390, 680, 844, 1360 and 1440 px in both themes, with touch emulation at the four smaller widths and 200% canvas zoom at 1440. Tested keyboard entry, Escape, Enter, Undo and Redo. Checked the live peer refresh and changed one label in a reopened offline sheet.
- Still to check on physical devices are virtual keyboards, stylus input, screen readers and gesture navigation. Large selections show dimensions without a thumbnail when the batch exceeds 400 new objects.

## Choosing a shape while typing on the development branch

- [Choose next shape](guide.md#choose-next-shape) covers switching shape and direction, continuing from the last card, changing the selection, text composition, separate notes, cancellation and undo. The picker fits the source and preview together. Handles return after dismissal.
- Check the three browser engines at 320, 390, 680, 844, 1360 and 1440 px in both themes. Include 200% canvas zoom, touch emulation, collision with a previous card, arrow navigation and Escape restoring the original view. Cover live text commitment before the private preview, followed by a shared insertion and undo.
- At 1280 × 812, turn down from the right end of three aligned cards, then up from the left. Check that the picker clears all three cards and the preview. Cancel and compare screen coordinates. At 640 × 406, leave the document controls above the picker when space permits. Dense boards can still have secondary content behind the menu.
- The offline check creates four connected steps, builds four screens, plays the delivery, revises a label on the editable copy, reviews the prototype and plays it again. Native IME candidate windows, physical phones and assistive technology still need device checks.

## Named branches on the development branch

- [Named branches](guide.md#named-branches) checks Quick create, the line label shortcut, long input, composition events, a branch from a previous step, undo, cancellation, a peer deleting an incoming wire and handoff. With the label field focused, text keys edit the label. Enter restores the active shape. Escape returns to the step where a sibling branch started.
- At 844 × 390 the compact picker uses two rows of shapes and leaves the zoom toolbar accessible. At 320 px check the error text and Cancel together. Check the full font name in the text toolbar. Use both themes in Chromium, Firefox and WebKit and repeat at 200% canvas zoom.
- The SDK example and UI should produce equivalent coordinates, styles, text and relations. The two outgoing labels should survive offline editing and playback. Continue device checks for actual IME candidates, external keyboards, screen readers and the visible area above a software keyboard.

## Connector label layout on the development branch

- [Arrange labels](guide.md#arrange-labels) covers whole-page and selected-wire scope, before and after, zoom, row inspection, exact preferences, protected labels, no available positions and peer edits. Escape returns focus to the toolbar. Check that neither the selection nor document geometry changes during the preview.
- Check Chromium, WebKit and Firefox in both themes at 320, 390, 680, 844, 1360 and 1440 px, including 200% canvas zoom and simulated touch. The museum example should show two distinct captions, retain every connector path and export readable text. Compare the text coordinates with SVG and check long captions in the PNG itself.
- Continue checking physical devices, screen readers, unusually wide fonts, self-intersecting paths and densely overlapping diagrams.

## Aligning to a key object on the development branch

- In [Studio handoff](guide.md#align-to-a-key-object), switch references by selecting a key on the canvas or in the dropdown. The extra dashed outline, focus and reference choice are private. Check peer locks and undo after a remote rename.
- Check the six commands at 320, 390, 680, 844, 1360 and 1440 px in light and dark across Chromium, Firefox and WebKit. Use touch emulation on the four smaller sizes and 200% canvas zoom on the largest. All buttons and the selector should be reachable, including in short landscape windows.
- Verify nested frame coordinates, rotated bounds, preserved groups and comment pins. The offline exercise keeps the same connector IDs, turns the three aligned steps into screens and updates the review title in the handoff.
- Physical devices, browser-reserved shortcuts and assistive technologies still need independent checks.

## Matching sizes on the development branch

- [Match size](guide.md#match-size) covers a private preview, key handoff from Alignment tools, custom fields, arrow increments, focus return, both dimension modes, proportional resizing and warnings. A remote change pauses the preview until the user refreshes it.
- Check all controls in Chromium, Firefox and WebKit at 320, 390, 680, 844, 1360 and 1440 px in both themes. Include long reference names, invalid numbers, a short landscape window, simulated touch, keyboard navigation and 200% canvas zoom. Inspect the 680 px WebKit selector for horizontal overflow.
- Compare the exported geometry and relations with the SDK example. In the offline file, generate the three screens, revise the proof title and play both presentations. Confirm a single undo restores the original dimensions and unequal gaps. Hardware keyboards, assistive technology and physical touch screens still need separate verification.

## Renaming layers on the development branch

- In [Harbor signals](guide.md#rename-layers), compare the search results with the selection. Test Shift across frame boundaries in both directions. Verify that Ctrl/⌘ + A inside search selects the query. Check focus on cancel and changing a single name through the touch menu.
- Test the layer list and dialog at 320, 390, 680, 844, 1360 and 1440 px in both themes. Check long labels, a 161-character name, IME composition, 200% canvas zoom, touch targets and a warning visible next to the submit button in landscape.
- Compare the graph and both rendered exports before and after naming. Change a layer on a second client, refresh, apply and undo on the first. Open the saved editable file offline. Confirm that the presentation keeps three anonymous pairs and that unmatched titles and buttons disappear before the next labels appear.
- Physical touch devices, screen readers and virtual keyboards still need checks.

## Sticky notes and diagram shapes on the development branch

- [Gallery check](guide.md#turn-a-sticky-note-into-a-decision) covers a note with an anchored comment, an incoming connector and two labeled branches. Check a preview and cancellation, click, tap, keyboard selection, a mixed selection, undo and redo. While hovering, the original kind keeps the check mark. Test a peer label edit during preview and a shared undo after confirmation.
- Verify all nine tiles and Cancel at 320, 390, 680, 844, 1360 and 1440 px in both themes. Check a long prompt and 200% canvas zoom. Compare the selection bounds and the viewport before and after closing. Check the three allowed choices on a variable display.
- Compare the saved graph with the SDK example. Generate four screens, convert the source back to a note offline, edit its text and review the changes. Verify both routes and compare all source links. Confirmation uses a single undo step. Test physical pens, mobile keyboards and screen readers separately.

## Bulk creation on the development branch

- Test [Bulk create](guide.md#bulk-create) with an empty board and a crowded one. Use the sticky note menu, context menu, Quick actions and the keyboard. Check focus return from the expanded preview, 100% scrolling, Esc, IME input, long text, color, empty or invalid input, branch labels, blocked connections and the alternate entry paths of a merge.
- Verify preview and confirmation on light and dark workspaces at 320, 390, 680, 844, 1360 and 1440 px. Include a short landscape viewport, touch targets, keyboard and 200% canvas zoom. Check the diagram appears near the input on narrow screens.
- Compare card geometry and wire endpoints against the SDK. Verify undo and redo, refresh after a remote edit, and a complete offline copy with two playable branches and the same source links. Physical keyboards, software keyboards, pens and screen readers still need checks on devices.

## Rulers and guides on the development branch

- [Carousel](guide.md#rulers-and-guides) exercises ruler ticks, negative coordinates, page margins, selection edges and centers, keyboard nudges, guide locks and precise decimal input. Check a line drag on blank canvas, Alt/Option-drag, Escape, delete by returning to the ruler and one-step undo. Check a group move, a resize and snapping turned off.
- Check both themes on desktop, 200% canvas zoom and simulated touch at 320, 390, 680 and 844 px. Check the menu, locked, empty, error and focus states. Fit to screen must reserve space for rulers. Keyboard users should be able to enter the same positions without dragging.
- Verify two clients adding lines and undoing their own changes, cancellation on a peer edit, duplicate pages and offline re-editing. Compare PNG, SVG and presentation bytes before and after adding guides to the same work. Check the live review projection separately. Physical pens, phone keyboards and screen readers still need checks.

## Frame layout grids on the development branch

- [Coast walks](guide.md#layout-grids) uses two widths. Verify a single or mixed selection, local preview, clipping, duplicate, hide, remove, empty list and clear. Verify conflict recovery when another editor changes grids. Check Undo after confirmation, frame resize, and the global visibility shortcut.
- Verify all controls at 320, 390, 680, 844, 1360 and 1440 px in light and dark themes, including touch, 200% canvas zoom, long names and invalid settings. On a small portrait screen scroll the fields while keeping the frame preview visible. Check keyboard focus and Ctrl/⌘ + Enter.
- Confirm that a child snaps its outside edge to the first margin even when a nearby column boundary is closer to its center. Compare before and after PNG, SVG and presentation bytes. Check both screens after offline editing. Physical devices and screen readers still need independent checks.

## Selecting similar layers on the development branch

- On [Weekend escapes](guide.md#select-matching-objects), verify the Page, Frame and Siblings counts, individual exclusions, no selected properties, Clear, All, Zoom to fit and Escape. A lock on another client requires a refresh. Locking the reference disables confirmation. Cancel returns focus to the tool when available. Apply returns it to the canvas.
- Check both themes at 1280 × 812, 390 × 844, 320 × 568, 844 × 390 and 640 × 406 at double density for the last viewport. Verify 44 px touch targets, stable filter positions, scrolling in landscape, long labels, IME, 200% canvas zoom and multiple batches. Recheck focus, collaboration and automated contrast after changing controls.
- Verify keyboard and offline selection in Chromium, Firefox and WebKit. Compare editable file graphs before and after selecting. Undo a batch removal offline. Recolor two squares and a circle made with Quick create and check the two connectors after undo.
- Physical phones, pen input, platform shortcut conflicts and screen readers still need independent checks.

## Resetting one linked style on the development branch

- Open [Ridge Club](guide.md#reset-a-single-style) and compare the local and linked values in light and dark. Try keyboard activation, Quick actions, focus after removing a row, a peer changing the design and a lock on the edited layer. Screen-level reset remains separate.
- At 1280 × 812, 390 × 844, 320 × 568, 844 × 390 and 640 × 406, verify touch targets and scrolling. Reopen a saved copy offline, change one field and compare the presentation with the design links removed. Check the layout values and the remaining style overrides after undo.
- Hardware keyboards, assistive technology and physical devices need independent checks.

## Comparing screen styles on the development branch

- In [Compare screen styles](guide.md#compare-screen-styles), compare two different headline sizes, check a locked third title and keep the other overrides. Verify selection outside filters, Selected only, empty results, long names, a second batch of 40, Escape, focus return and keyboard confirmation.
- Test both themes at 1280 × 812, 390 × 844, 320 × 568, 844 × 390 and 640 × 406. Check touch targets, scrolling, 200% zoom, automated accessibility and the current and proposed thumbnails. Physical phones, pens and screen readers still need separate checks.
- Open the review in a live room and lock a layer on a second client. Refresh and reselect only the eligible layers. Undo the batch. Reopen editable HTML offline and confirm that design edits still propagate. Presentation HTML should omit design links and overrides.

## Find and quick create on the development branch

- In [Print desk](guide.md#replace-selected-matches), check the second occurrence and the connector. Verify focus return, Enter, Shift + Enter, IME composition, a rejected caption, empty results and protection for locked text. Select 61 occurrences across pages, navigate back and undo once. Change the board from a second client and review fresh results.
- Check light and dark controls at 1280 × 812, 390 × 844, 320 × 568, 844 × 390 and 640 × 406. At 200% canvas zoom check focus and Escape. On touch, open a long result and use the compact bar in both directions. Confirm 44 px targets, no horizontal clipping and no formatting bar over the result. Test the saved editable copy without network access. Compare the text ranges, endpoints and all other document fields after saving a second copy.
- [Repeat a shape](guide.md#keep-typing) four times with the keyboard. At desktop, phone and landscape sizes check that the next connection point stays on screen. Use it to continue from the active label. Confirm manual drag placement separately. Physical touch devices, pens and screen readers still need verification.
- At 844 × 390, [edit the last step](guide.md#edit-a-flow-in-landscape) in both themes. Check that no toolbar covers a step, a port or another control. Repeat with the keyboard and check focus before typing. Open the saved HTML offline, edit the new label and undo. When neither strip has enough room the normal selection toolbar placement still applies.

## Rejoining a flow on the development branch

- Open [Print review](guide.md#connect-to-an-existing-step). Try the right and bottom ports, caption entry and **Use existing**. Compare the preview with the saved path for fixed start and end sides, and compare the destination label pixels with and without its highlight. Check the 4 px offset and the photo halo. Switch paths using Alt/Option + 1, 2 and 3, then commit from a select with Ctrl/⌘ + Enter. Test keyboard focus, IME composition, no results, ambiguous parallel captions, Back, cancellation, offline editing and a second copy.
- At 1280 × 812, 390 × 844, 320 × 568, 844 × 390 and 640 × 406, check both themes. Keep the selected result, the path and both steps visible on the sample. Test 44 px touch targets, keyboard navigation across 82 repeated titles, a 200% view and automated accessibility. Physical phones, pens and screen readers need separate checks.
- In a shared room, rename the destination in a second client and refresh the preview before applying. Undo the wire and check the other editor’s label. In a separate file, turn the cycle into a prototype and test the return in presentation HTML with the network disabled.

## Extend flow on the development branch

- Open [Print review](guide.md#extend-flow). Check toolbar, context menu, Quick actions, keyboard entry and shortcut search. Try a blank draft, a long line, text composition, rotation, wrapping, color changes and four directions with English and Chinese captions. Check that Escape returns focus and a locked source cannot start an extension.
- Check [the dialog](extend-flow.png) and [the result](extended-branches.png) in light and dark at 1360 × 840, 390 × 844, 320 × 568, 844 × 390 and 640 × 420. Check the 44 px touch controls, visible footer, expanded preview, keyboard focus and automated accessibility. Compare SVG and PNG bytes and the editable graph across themes. Physical phones, pens and screen readers still need separate checks.
- Use a second client to lock the source, unlock and rename it. Refresh, confirm and undo. Compare the entire saved graph with the version after the rename. In Chromium, WebKit and Firefox, create four screens, open an editable copy offline, update one step and play both routes from a presentation without source data.

## Line style in flow dialogs on the development branch

- Open the [green connector example](guide.md#style-new-connectors). Check the [expanded controls](flow-line-style.png), swapping tips, restore and reset. Check Alt/Option + 1 through 4 with a focused text field and during composition. In Connect in order, reuse two connectors and confirm the new style applies only to new wires. In Bulk create, switch between a sequence and a grid.
- Test both themes at 1360 × 840, 320 × 568, 390 × 844, 844 × 390 and 640 × 420. Check that targets reach 44 px on touch, long tip names are readable and the footer remains reachable. Compare SVG and PNG bytes, then reopen and edit an offline copy in Chromium, WebKit and Firefox. Physical devices, native color picker interaction and screen readers need separate checks.
- In two clients, change the incoming weight while drafting a dotted path. Refresh and check both values before confirming. Undo from the author and compare the other editor’s graph with their version before confirmation.

## Quick create line styles on the development branch

- In [the sample workflow](guide.md#continue-a-styled-connector), compare the preview and the committed line, including the path, stroke, pattern, offset and both marker outlines. Check reset, match and swap with the line sample and Alt/Option + 0, 8 and 9. Test IME, cancellation, repeated steps, existing destinations and a return to the shapes menu. Check separate marker positions after an offline sibling addition.
- Test both themes at 1360 × 840, 320 × 568, 390 × 844, 844 × 390 and 640 × 420. Check the 44 px touch controls, rotation and keyboard focus. Compare exported SVG and PNG bytes and the reopened board. Confirm a peer sees only committed lines, and that undo preserves another editor’s color choice.
- Physical keyboards, touch devices, platform picker announcements and screen readers remain unverified. Very short or crowded edges may need manual adjustment.

## Selection position on the development branch

- Open the [three-step example](guide.md#move-a-selection-precisely). Check Alt/Option + X, Quick actions, keyboard reference selection, signed decimals, blank or invalid edits, board limits, IME and Escape. Tab between both coordinates and confirm one undo. Check readback in an offline copy.
- Inspect all nine touch targets and keyboard focus on light and dark backgrounds at 1360 × 840, 320 × 568, 390 × 844, 844 × 390 and 640 × 420. Rotate with a draft. Check that the panel keeps the inputs and the action row reachable. Verify SVG and PNG across themes. Physical keyboards, devices and screen readers still need separate checks.
- In a room, move a selected object from a second client and confirm the draft requires refresh. Rename another selected step. Confirm the move on the first client and undo. Compare the complete graph on the second client with its version after the rename.

## Cross-frame positioning on the development branch

- Use [Carousel](guide.md#match-positions-across-frames) in both themes. Select both poster titles. Check one position panel, mixed X, common Y, long frame names, copying a local position, one-axis input, overflow warnings, cancellation and undo. Change the selection with the inspector open and check that the draft resets.
- Check the [desktop preview](frame-position.png) and [phone controls](frame-position-phone.png) at 1360 × 840, 390 × 844, 320 × 568, 844 × 390 and 640 × 420. Check focus, rotation, 44 px touch targets, accessible names and exports. Physical touch devices and screen readers need separate checks.
- Move a frame from a second client during input. Refresh, confirm, undo and compare the entire board with the version after the peer edit. Check that the editable file reopens offline and that the presentation can navigate both ways between Matinee and Evening.

## Move to frame on the development branch

- Open [Carousel](guide.md#move-to-frame) with Alt/Option + M, Properties, Quick actions and the context menu. Compare the [desktop](move-to-frame.png) and [phone](move-to-frame-phone.png) views in light and dark. Check a full frame, a clear slot with matching text and frame colors, invalid coordinates, overlap, overflow, filtering, arrow keys, IME Enter, cancellation and focus return.
- Check 1360 × 840, 390 × 844, 320 × 568, 844 × 390 and 640 × 420. Check 44 px touch targets and rotate with a draft. Compare the saved graph, SVG and PNG across themes. Physical devices and screen readers need separate checks.
- In a shared room, move the destination from a second client. Refresh the draft, apply and undo. Check the peer’s edit survives. Lock the target and confirm refresh requires an explicit new destination. In a disconnected editable file move the selection to Page and save again. Play both poster links in the presentation.

- [Continue the flow](guide.md#continue-a-flow-inside-a-frame) in the offline editor. Check the new diamond during typing and the original connections after saving. Test triangle, polygon, star, chevron and callout labels in both themes. Keep the shape visible and restore the old label on Escape.

## Frame edges in Quick create on the development branch

- Follow [Checkout flow](guide.md#continue-past-a-frame-edge) through both placements. Compare the [desktop](expand-frame.png) and [narrow](expand-frame-phone.png) previews in light and dark themes. Check keyboard focus, touch rotation, IME, cancellation, long names and overlap approval. Physical keyboards, phones and screen readers need separate checks.
- Check one undo before naming a new step, a peer move during preview and a shared undo after confirming. Reopen an editable file offline, add a sixth step and verify both presentations. Compare exported SVG and PNG across themes. Test nested growth, constrained siblings and pinned comments in the SDK.

## Standalone playback styles on the development branch

- Keep the editor on `@foldot/react/styles.css` and the presentation entry on `@foldot/react/player.css`. Check the size limit on the privacy sample, the absence of editor controls and private layers in the exported file, and the presence of screen search. Reopen the editable copy separately.
- Compare the same frames before and after packaging in light and dark, portrait and landscape. Verify artwork, links, scroll positions, overlays, screen search and keyboard focus. Check narrow playback captions on physical devices.

## Repeat the checks

1. Build both repositories with Node 24 following their contributing guides. Use a fresh browser context with the running app and sync service. Run the SDK unit, host and workspace suites. Run the Canvas browser, collaboration and compatibility suites.
2. Open the sample board in each scheme. Select a label, change tools, open the inspector and operate the menu by keyboard. Check focus separately from selected, disabled, hover and pressed states. Repeat with reduced motion and a narrow touch viewport. Check a manually zoomed viewport after resizing.
3. Exercise the same board with light, dark and image backing. Compare unselected frame pixels and the exported graph, SVG and PNG within each browser. Compare the embedded board and slides across builds. The HTML includes a copy of the running code, so a new application build changes the file.
4. Save both HTML variants, turn off network access and reopen them. Edit the source-bearing copy and save again. Verify that playback-only files have no editing path. Repeat in an isolated review link, then revoke the link.
5. The host checks live in [editor.test.mjs](../test/editor.test.mjs), [handoff.test.mjs](../test/handoff.test.mjs) and [accessibility.test.mjs](../test/accessibility.test.mjs). SDK packaging and side-by-side themes are exercised in [consumer.mjs](https://github.com/foldot/foldot-sdk/blob/main/test/consumer.mjs). Keep the remaining checks above current as each area changes.
