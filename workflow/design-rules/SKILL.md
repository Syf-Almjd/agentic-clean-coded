---
name: design-rules
description: Design context and quality rules for building, changing or reviewing a screen, page, component or chart.
---

Use this for any visible change. It keeps one design context and one steering layer.

## 1. Find the truth

Read, in this order, what exists: `DESIGN.md`, `PRODUCT.md`, design tokens and theme files, shared components, then two or three real screens. Brand and product rules win over everything below. An existing design system wins over personal taste.

If a substantial interface has no `PRODUCT.md` or `DESIGN.md`, offer to write them. `PRODUCT.md` holds the audience, their task and claims that are true. `DESIGN.md` holds tokens, components, voice and what the product must not look like. Record what the code does today and get agreement before adding anything new.

## 2. Use one steering layer

Check `.agentic/workplace.json` and the installed skills. If one of these is present, use it for direction and keep the rules here as the final check:

- **Impeccable** for products with an existing interface
- **Taste** for landing pages, portfolios and redesigns, not dashboards or multi-step product screens
- **UI/UX Pro Max** for new products with no design system

If more than one is installed, ask which to use and stop the others from steering this task. Their advice conflicts.

## 3. Do a design read

Before changing the screen, write four short lines: who is here and what they need to finish, which kind of surface this is (persuade, operate, read or experience), what to keep, and the one thing that deserves attention. For a new visual direction, show the read and get agreement first.

## 4. Build and look

Read [the rules](references/rules.md). Build with the project's tokens and components. Then look at real screenshots at real breakpoints, fix what you see and look again. Code that reads well can still render badly.

## 5. Show evidence

List the screens, sizes and states you looked at. Name any rule you broke and why. If nothing is wrong with a screen, suggest at most three refinements and leave it alone.

For diagrams, use Archify when the claim is about the code and Diagram Design for posts, docs and decks, if installed. Otherwise use the format the project already has.
