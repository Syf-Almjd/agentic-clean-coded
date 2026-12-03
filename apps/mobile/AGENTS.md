# mobile
Flutter, MVVM. Lane: `mobile`. Calls only the gateway (`--dart-define=API_URL=...`).

| Folder | Role | May import |
|---|---|---|
| `lib/main.dart` | composition root: builds dependencies | everything |
| `lib/features/<name>/<name>_view.dart` | widgets only | its view-model |
| `lib/features/<name>/<name>_view_model.dart` | state and actions, a `ChangeNotifier` | `lib/data/` |
| `lib/data/` | API client, generated from `packages/contracts/openapi.json` (`make mobile-client`) | `package:http` |

- View-models get a unit test. Views get a widget test with a fake `http.Client`.
- A mobile release is `2-coordinated`: old app versions stay installed, so the API must keep supporting them.
