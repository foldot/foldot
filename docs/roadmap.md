# Foldot roadmap

[简体中文](roadmap.zh-CN.md) · [Try the canvas](../README.md) · [Workflow checks and gaps](workflows.md)

**Unfold your ideas.** The open-source canvas you can build on.

Foldot (Fold + Dot) is an open-source canvas for turning ideas into interactive work someone else can continue. Developers can build specialist tools on the same board. We use Miro and Figma as reference points for workflows, interaction and quality. Foldot is in alpha and has [known gaps](workflows.md).

## What works on main

- Collect sticky notes, connect shapes, arrange frames, use shared styles and component variants, then play a prototype.
- [Generate editable screens from sticky notes](guide.md#offline-handoff), respecting connections and branches. Export a playback-only HTML with one [named flow](guide.md#prototype-flows) or all visible frames on this page. Its contents and original images are readable.
- [Recolor a selection](guide.md#selection-colors), preview multiple changes together and link repeating fills to a named style.
- [Remember choices across screens](guide.md#prototype-variables). Set text, change counts, toggle a Boolean and branch to two destinations in live and offline playback.
- Edit locally, exchange .pinraft files, or export editable HTML that works offline. A recipient can make changes and save another copy. [Configurable transitions](guide.md#prototype-transitions) and [Smart animate](guide.md#smart-animate) travel with both HTML formats. Editable exports include source data, including comments and hidden layers. Only run HTML from a trusted source.
- Self-host collaboration with Docker. Editors can share a separate view link. It omits comments, hidden layers and editing history. It still sends visible content and original images, including cropped pixels.
- Embed the React editor, define typed widgets, supply a properties panel, register commands, [file readers](https://github.com/pinraft/pinraft-sdk#custom-file-importers) and exporters. See the [working host](https://github.com/pinraft/pinraft-sdk/tree/main/examples).

## What comes next

| Priority | Workflow | Acceptance check |
| --- | --- | --- |
| 1 · Canvas | Workshop, precision design, prototyping and collaboration | Start with notes, connect a flow, build a playable prototype and hand off a single offline file. The sender can clearly choose between presentation and editable source. The next editor can modify and save a new copy without an account. |
| 2 · SDK | Extend the same editor the app uses | A host can add objects, properties, rendering, interactions, relations, rules and import/export without patching core. Changes survive undo, collaboration and reopening. Existing documents and unknown widgets remain usable. |
| 3 · Later | AI-native tools and external platforms | Explore after the board and extension workflows are dependable. |

Material substitution and bill-of-materials review in apparel, and the connection of electrical pins, are future tests of the extension model. They are outside the current product scope.

## What stays open

[Canvas](../LICENSE), the [collaboration server](https://github.com/pinraft/pinraft-server/blob/main/LICENSE) and the [base SDK](https://github.com/pinraft/pinraft-sdk/blob/main/LICENSE) needed for a complete self-hosted board remain open source under MIT. Existing MIT capabilities stay available. No paid component is required for self-hosting.

Future standalone professional capabilities may be paid. We are also considering commercial support, a fully managed cloud service, enterprise customization and industry modules. Pricing and commercial terms are undecided. We plan one shared code line with reusable modules and isolated customer rules and integrations.

## Compatibility and changes

Foldot is the public name. GitHub paths, `@pinraft/react`, the `Pinraft` React export, .pinraft files and browser storage keys remain compatible. The app, SDK and database share the objects, properties and relations of `pinraft.board/1`. The contract lives in the SDK. There is no separate ontology package.

Use matching editor and server builds. New features can add data older releases cannot read. Test saved boards, collaboration, undo, exports and real browser layouts before merging changes. Update this document and its Chinese counterpart when a workflow ships. Normal changes go to main. Tagged releases mark milestones.
