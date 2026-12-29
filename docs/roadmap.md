# Foldot roadmap

[简体中文](roadmap.zh-CN.md) · [Try the canvas](../README.md) · [Workflow checks and gaps](workflows.md)

**Unfold your ideas.** The open-source canvas you can build on.

Foldot (Fold + Dot) is an open-source canvas for turning ideas into interactive work someone else can continue. Developers can build specialist tools on the same board. We use Miro and Figma as reference points for workflows, interaction and quality. Foldot is in alpha and has [known gaps](workflows.md).

## Development branch

[Keep manual points](guide.md#keep-manual-points) when moving or removing an intermediate step. Compare routes and inspect covered points before committing. The SDK offers the same choice with `routePoints`.

[Move a connected step](guide.md#move-a-connected-step) onto another line. Preview the reconnected path and the new order together. Host apps can use `stepDestinations` and `planStepMove`.

[Remove and reconnect](guide.md#remove-and-reconnect) previews a shortcut through one intermediate step. Generated buttons can follow the shorter route while the artwork stays editable. React hosts can use `planStepRemoval`.

[Insert between steps](guide.md#insert-between-steps) from a selected node. Pick an incoming or outgoing connection by label, then optionally review linked screens. React hosts can use `stepConnections` with `planConnectorStep`.

[Preview a step in its layout](guide.md#preview-a-step-in-its-layout) before choosing a shape. Host applications can use `planFramedStep` and `previewScene()` for projected page coordinates.

[Keep typing at the end of a layout](guide.md#keep-typing-at-the-end-of-a-layout) with one shortcut. React hosts can check `plan.canAppend` for the same placement decision.

[Continue in auto layout](guide.md#continue-in-auto-layout) with a preview of the position and frame size. A React host can use the same placement and undo behavior with `planFramedStep` and `order`.

[Continue past a frame edge](guide.md#continue-past-a-frame-edge) in Quick create. Preview the new frame size or leave the next step on the page. React hosts can inspect the same placements with `planFramedStep`.

[Continue from a label](guide.md#continue-from-a-label) with controls for the next shape, direction and sibling branches. The active label follows changes to the editor size without changing zoom.

[Keep a point fixed](guide.md#keep-a-point-fixed) while changing dimensions. Hold any corner, edge midpoint or center in Properties or pass `origin` to `planMatchSize` in React.

[Resize one object](guide.md#resize-one-object) using the same numeric controls as a multiple selection. Paths scale with their handles and single images start with proportions locked.

[Resize by an amount or percentage](guide.md#resize-by-an-amount-or-percentage) from a mixed field or compare the original and proposed sizes in Match size. Each object starts from its own dimensions.

[Edit selected dimensions](guide.md#edit-selected-dimensions) from Properties. Set an exact width or height, optionally preserving each object’s proportions. React hosts can read mixed values with `measureMatchSize`.

[Find prototype changes](guide.md#find-prototype-changes) by screen, field and text. Applying a filtered review includes checked matches and their displayed dependencies.

[Apply selected changes](guide.md#apply-selected-prototype-changes) to linked screens. Dependent edits stay together. A second editor can finish the review offline.

[Review changes of destination](guide.md#redirect-linked-choices) for generated buttons. A redirected connector keeps the same button through editing, undo and offline handoff. Include new destination screens explicitly.

[Choose a connector path and line pattern](guide.md#choose-a-connector-path-in-quick-create) before adding a step. Continue with the same path or start a sibling branch. React hosts can check both settings in `connectionRule`.

[Connect to an existing step](guide.md#connect-to-an-existing-step) closes loops and rejoins branches from Quick create. [Drag the endpoints or enter exact positions](guide.md#adjust-the-connection-points) and preview the route before connecting. A React host can list targets and validate a proposed connection with `reviewQuickLinks`.

[Replace selected matches](guide.md#replace-selected-matches) covers individual occurrences in text, table cells and connector captions. Canvas and the React SDK use the same review and undo operation.

[Compare screen styles](guide.md#compare-screen-styles) reviews local overrides across linked screens with a before-and-after preview. Canvas and the SDK share the same batch reset and undo operation.

[Reset a single style](guide.md#reset-a-single-style) reconnects a linked layer’s font size, paint or another local style to its original design. The React SDK exposes the same fields and reset operation.

[Select similar](guide.md#select-matching-objects) combines properties within a page, frame or sibling set. Review individual matches before editing. Host applications can use the same queries through the React SDK.

[Review before export](guide.md#review-before-export) shows pending prototype changes, protected edits and new steps for the selected presentation scope. The SDK exposes the same comparison through `prototypeUpdates`.

[Choose a starting step](guide.md#choose-a-starting-step) opens the prototype preview from a final label. Hosts can use `prototypeStarts` to find upstream entries, including independent routes that merge.

[Move to frame](guide.md#move-to-frame) previews the same-page transfer of a selection. Search for a free-layout frame, find space or set coordinates. Move back to the page in one edit. React hosts can use `reviewFrameMove`.

[Match positions across frames](guide.md#match-positions-across-frames) by choosing one frame’s coordinates or entering a shared local target. A single undo restores the original layout. Move to and Move by keep the selection together across frames.

[Move a selection precisely](guide.md#move-a-selection-precisely) by a signed offset or by placing a corner, side midpoint or center at exact coordinates. The editor and React hosts share the same move operation.

[Continue a styled connector](guide.md#continue-a-styled-connector) in Quick create. Inspect the incoming style, swap tips and create siblings with separate markers where space permits, including in an editable offline file.

[Style new connectors](guide.md#style-new-connectors) while building a flow. Extend flow follows matching incoming lines. Bulk create and Connect in order can apply one style to all new wires. Developers can inspect the same incoming style with `incomingConnectorStyle`.

[Extend flow](guide.md#extend-flow) attaches a list to a selected card as a sequence, a fork or a fork with a shared end. The starting card and existing wires keep their identities. React hosts pass `fromId` and `direction` to `planBulkCreate`.

[Bulk create](guide.md#bulk-create) turns a list, paragraphs or pasted cells into editable cards and optional connections. A decision can open the prototype preview after one commit. Hosts use the same SDK planner and connection rules.

[Switching between notes and shapes](guide.md#turn-a-sticky-note-into-a-decision) preserves object identity, comments, connector endpoints and prototype sources. A matching server build handles simultaneous changes to the object type and diagram settings.

[Layout grids](guide.md#layout-grids) add frame-local columns, rows and square overlays, with shared settings and local visibility. The editor and SDK use the same measurements for preview and snapping.

[Rulers and guides](guide.md#rulers-and-guides) give editors shared page margins. They travel with editable files and stay out of playback and exported artwork.

[Rename layers](guide.md#rename-layers) previews names and their effect on Smart animate. The editor and React SDK share the same matching rules and undo step.

[Match size](guide.md#match-size) reuses the alignment reference to resize a selection and preserve gaps. The editor and React SDK use the same geometry and undo operation.

[Key object alignment](guide.md#align-to-a-key-object) is available on this development branch. Align to a fixed object or move a selection together to its parent frame.

[Arrange labels](guide.md#arrange-labels) previews changes to connector text positions without rerouting the lines. It uses the existing board format and is available for review on the development branch.

[Named branches](guide.md#named-branches) lets you add labels while drawing a decision. The labels become buttons when you generate a prototype. The SDK can validate a proposed label before inserting the step and connection.

[Choose next shape](guide.md#choose-next-shape) and [Repeat copies](guide.md#repeat-copies) cover two ways to build a diagram quickly. Continue a connected flow as you type, or duplicate existing artwork with exact offsets and grid gaps. Both are available for review on the development branch.

The branch includes [source connector navigation](guide.md#trace-a-prototype-button), persistence for parallel choices and an optional upgrade for existing generated buttons. Use matching builds of the three repositories. These changes are awaiting review.

## What works on main

- [Find space for a layer](guide.md#find-space-for-a-layer). Inspect overlap regions and move incoming artwork around local edits.

- [Review design layers](guide.md#review-design-layers). Compare additions and moves, check overlaps and choose whether to remove old copies.

- [Follow screen layout](guide.md#follow-screen-layout) across pages. Keep local changes, reset a single coordinate or freeze one screen.

- [Link screen appearance](guide.md#link-screen-appearance). Change typography and paint across screens while keeping local edits, or reset and detach one screen.

- [Use your own frame design](guide.md#use-a-frame-design) to turn notes into editable screens. Preview each one, then extend the flow without replacing existing layouts.

- [Review changes from workshop notes](guide.md#update-from-notes) before applying them to existing screens. Keep hand-written titles, add a note as a screen and undo the batch.

- Collect sticky notes, connect shapes, arrange frames, use shared styles and component variants, then play a prototype.
- [Bend diagram links](guide.md#diagram-connectors) and separate two-way connections. Manual bends travel with the board through collaboration and offline handoffs.
- [Choose line patterns, weights and arrowheads](guide.md#style-a-line) and [search shortcuts](guide.md#keyboard-menus). Use F2 for key hints on visible controls.

- [Select matching connectors](guide.md#select-matching-connectors) by appearance or a single property and edit fractional stroke weights.

- [Edit multiple connectors](guide.md#edit-multiple-connectors), inspect mixed values, enter a hex color and copy one line’s appearance to others. Undo each batch in one step.

- [Choose either connector tip](guide.md#style-each-end-of-a-connector), swap the decorations or reverse the relationship. Offline playback and SVG carry the same markers.

- [Keep typing](guide.md#keep-typing) with ⌘ / Ctrl Enter. Capture separate notes or draw a connected row of shapes without returning to the toolbar.

- [Create a connected object](guide.md#connect-to-a-new-shape) from a connection port or the keyboard. Adding the object and its wire is a single undo step. A host rule can reject both.

- [Place connector ends along an outline](guide.md#connect-anywhere-on-a-shape) by dragging or entering percentages. The same data travels through live review and offline HTML.

- [Drag from a shape and fix either end to a local side](guide.md#connect-from-a-side). Resume automatic attachment without removing the wire.

- [Route curved and elbow connectors around moving objects](guide.md#automatic-connector-routing). Use manual points when automatic paths cannot find a passage.

- [Route connectors through multiple points and move their labels](guide.md#waypoints-and-labels). The same path appears in the editor, SVG and offline presentations.

- [Generate editable screens from sticky notes](guide.md#offline-handoff), respecting connections and branches. Export a playback-only HTML with one [named flow](guide.md#prototype-flows) or all visible frames on this page. Its contents and original images are readable.
- [Recolor a selection](guide.md#selection-colors), preview multiple changes together and link repeating fills to a named style.
- [Run ordered actions and combine conditions](guide.md#ordered-actions-and-compound-conditions), including author-only test values and custom Boolean labels.
- [Remember choices across screens](guide.md#prototype-variables). Set text, change counts, toggle a Boolean and branch to two destinations in live and offline playback.
- Edit locally, exchange .foldot files, or export editable HTML that works offline. A recipient can make changes and save another copy. [Configurable transitions](guide.md#prototype-transitions) and [Smart animate](guide.md#smart-animate) travel with both HTML formats. Editable exports include source data, including comments and hidden layers. Only run HTML from a trusted source.
- Self-host collaboration with Docker. Editors can share a separate view link. It omits comments, hidden layers and editing history. It still sends visible content and original images, including cropped pixels.
- Embed the React editor, define typed widgets, supply a properties panel, register commands, [file readers](https://github.com/foldot/foldot-sdk#custom-file-importers) and exporters. See the [working host](https://github.com/foldot/foldot-sdk/tree/main/examples).

## What comes next

| Priority | Workflow | Acceptance check |
| --- | --- | --- |
| 1 · Canvas | Workshop, precision design, prototyping and collaboration | Start with notes, connect a flow, build a playable prototype and hand off a single offline file. The sender can clearly choose between presentation and editable source. The next editor can modify and save a new copy without an account. |
| 2 · SDK | Extend the same editor the app uses | A host can add objects, properties, rendering, interactions, relations, rules and import/export without patching core. Changes survive undo, collaboration and reopening. Existing documents and unknown widgets remain usable. |
| 3 · Later | AI-native tools and external platforms | Explore after the board and extension workflows are dependable. |

Material substitution and bill-of-materials review in apparel, and the connection of electrical pins, are future tests of the extension model. They are outside the current product scope.

## What stays open

[Canvas](../LICENSE), the [collaboration server](https://github.com/foldot/foldot-server/blob/main/LICENSE) and the [base SDK](https://github.com/foldot/foldot-sdk/blob/main/LICENSE) needed for a complete self-hosted board remain open source under MIT. Existing MIT capabilities stay available. No paid component is required for self-hosting.

Future standalone professional capabilities may be paid. We are also considering commercial support, a fully managed cloud service, enterprise customization and industry modules. Pricing and commercial terms are undecided. We plan one shared code line with reusable modules and isolated customer rules and integrations.

## Compatibility and changes

The [Foldot organization](https://github.com/foldot) hosts foldot, foldot-sdk and foldot-server. Main uses `@foldot/react`, the `Foldot` React export, .foldot files and a new local database. See [migration steps](../README.md#storage-and-limits). The app, SDK and database share the objects, properties and relations of `foldot.board/1`. The contract lives in the SDK. There is no separate ontology package.

Use matching editor and server builds. New features can add data older releases cannot read. Test saved boards, collaboration, undo, exports and real browser layouts before merging changes. Update this document and its Chinese counterpart when a workflow ships. Normal changes go to main. Tagged releases mark milestones.
