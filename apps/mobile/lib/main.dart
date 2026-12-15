import 'package:flutter/material.dart';
import 'data/api_client.dart';
import 'features/arena/arena_view.dart';
import 'features/arena/arena_view_model.dart';
import 'features/register/register_view.dart';
import 'features/register/register_view_model.dart';

void main() => runApp(App(api: ApiClient(), launchArena: true));

/// Composition root: builds dependencies and hands them to view-models.
class App extends StatelessWidget {
  const App({super.key, required this.api, this.launchArena = false});
  final ApiClient api;
  final bool launchArena;

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Cyber Clash',
        debugShowCheckedModeBanner: false,
        home: launchArena
            ? ArenaView(viewModel: ArenaViewModel())
            : RegisterView(viewModel: RegisterViewModel(api)),
      );
}
