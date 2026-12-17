# Browser and accessibility

1. Start the app the way the project documents. Use the browser tool the host or project already has.
2. Walk the changed path as a user: open, act, see the result, reload. Watch the console and failed requests.
3. Screenshot at the project's breakpoints. Without any, use 360, 768 and 1280 pixels wide. Cover light and dark if both exist, and the states the change affects: empty, loading, error, long text, many items.
4. Look at each screenshot before reporting. Check overlap, clipping, contrast, alignment and horizontal scrolling. Compare with the previous version if there is one.
5. Use only the keyboard: every control is reachable in visual order, focus is visible, dialogs hold and return focus, Escape closes them.
6. Check names and roles of changed controls, labels and errors tied to fields, heading order, 200% zoom and reduced motion. Run the project's accessibility checker if it has one. A clean automated result does not prove the page is accessible.

Test real interactions, not only rendering. Report what you could not reach, such as screen readers or a real device.
