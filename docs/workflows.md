# How to evaluate Foldot

Run the [local board](../README.md) with collaboration enabled. Use two separate browser profiles and a disposable room. Keep edit links private. These exercises check the current alpha and describe work still needed. Passing an exercise covers the listed behavior only.

| Workflow | Try it | Expected result | Remaining work |
| --- | --- | --- | --- |
| Hand off a flow | [Create a prototype](guide.md#offline-handoff) from three notes. Export both HTML files and disconnect. | The presentation plays without editor controls. Edit the source and save a new copy. The original stays unchanged. | Incremental regeneration from a changed note flow and user-defined screen templates |
| Share one flow | Open [Night ferry](guide.md#prototype-flows). Export Passenger, disconnect and try the boarding pass. | The gate opens over the ticket. Crew data stays out of that presentation file. A live review shortcut still permits viewing all visible pages. | Reusable interaction presets |
| Remember an order | Play [Pulp](guide.md#prototype-variables). Pick Berry, add a bottle and find the counter. Restart and try Citrus. | The order form sends Berry to B and Citrus to A. Going back preserves choices. Restart and other viewers have fresh values. | Multiple writes, compound comparisons and custom Boolean labels |
| Exchange a table | Drop [Field day](../examples/field-day.csv) on the canvas. Change a cell, rename a column and download CSV. | Header and rows remain editable after an offline handoff. A failed import keeps the prior work. | Column type inference and spreadsheet workbook support |
| Facilitate a retro | Paste four ideas with two different hashtags, select the notes, cluster by tag, undo, then vote. | The original text survives. Undo restores the positions. Peers see the shared layout. | Large sessions with independent facilitator roles and moderation |
| Revise a design | Save a named text style on a heading, link another heading, change tracking and line height, then detach one. | Linked typography updates across pages. The words and inline marks stay intact. Detached layers keep their appearance. | Local font management, variables for layout measurements and cross-file libraries |
| Animate a state change | Play [Solstice](guide.md#smart-animate) and switch to midnight. Jump to the Planet layer from the matched layer list and reposition it. | Named layers follow their own paths. An offline presentation plays without publishing the source names. | Interpolating path vertices, effects on overlay swaps and timing per layer |
| Recolor a selection | Open [Seed swap](guide.md#selection-colors), select the left poster and swap two colors. Toggle the original, apply and undo. | Only that poster changes. Named colors stay intact. One undo restores both colors. | Recoloring image pixels and cross-file color libraries |
| Compare color modes | In the Solstice template on main, change the Heading swatch for Midnight, then reset it. | Daylight stays unchanged. The reset restores the base color. | Variable aliases and shared color collections across files |
| Maintain components | Create a component group from two sibling shapes, insert a linked group, edit a source label and override one instance. | Linked fields update while an override remains local. | Propagating changes to the set of children and shared libraries across files |
| Switch variants | In Little Kiln select 10:00. Choose Cobalt and Chosen in Properties. Change a source and undo. | The instance keeps its time and follows the selected source. Other slots remain independent. | Compound component sets and resizing from source dimensions |
| Review a prototype | Play the Jetty print shop. Open the size sheet, inspect paper details, swap sizes and confirm. Export editable HTML and reopen offline. | Navigation and editing work without the server. | Timeline editing and independent scrolling inside nested frames |
| Recover a design | Save a named version, change one object, preview the earlier object and insert it. Undo in the original editor. | The new edit survives. In a room a second editor sees the insertion and its removal. | Branch comparison and merging concurrent design alternatives |
| Embed the editor | Build the [React example](https://github.com/pinraft/pinraft-sdk/tree/main/examples). Edit a widget, undo and export. | The host can use the SDK without the web app. | Sandboxed extensions and granular permissions for untrusted code |

## Reproduce an issue

Start with a synthetic board. Include the release tag, browser, operating system, input method, zoom and steps. Describe what should happen, what actually happened and whether undo or reload changed it. Never attach room links, personal content or a live database. See [Contributing](../CONTRIBUTING.md).

Regression tests live in [canvas](../test/canvas.test.mjs), [editor](../test/editor.test.mjs), [SDK](https://github.com/pinraft/pinraft-sdk/tree/main/test) and [storage](https://github.com/pinraft/pinraft-server/tree/main/test). For visual changes also inspect the board at small and large viewport sizes. A successful build does not verify layout.
