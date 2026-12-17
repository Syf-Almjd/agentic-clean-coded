# Flutter

1. Run `flutter analyze` and `flutter test` with the project's flags. Use the version pinned by the project, for example through FVM.
2. Find widgets by type, key or semantics. Text alone often matches a title and a button. Pump specific durations where an animation never settles.
3. Run the changed path on one Android and one iOS target if available. Use `integration_test` if the project has it. Say which platforms were not run.
4. Screenshot a small phone, a large phone and a tablet if supported, in light and dark, with text scale 1.0 and 2.0. Check overflow stripes, safe areas, the open keyboard and right-to-left layout if the app supports it.
5. Check semantics labels, tap targets of at least 48 logical pixels, offline and slow network, app background and resume, and denied permissions.
6. For golden tests, look at the changed images before updating them. Update only the ones the change explains.
7. Check a release or profile build for performance, plugins or native changes. Debug mode does not represent either.
