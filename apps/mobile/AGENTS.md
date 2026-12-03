# mobile
Flutter app. Lane: `mobile`. Calls only the gateway (`--dart-define=API_URL=...`).
- API client is generated from `packages/contracts/openapi.json`: `make mobile-client`. Never hand-edit `lib/api/generated/`.
- Until generated, `lib/api/client.dart` is a thin hand-written client that mirrors the contracts.
- A mobile release is `2-coordinated`: old app versions stay in the wild, so the API must keep supporting them.
- Tests: `flutter test`. Widget tests for each screen.
