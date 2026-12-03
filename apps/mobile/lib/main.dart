import 'package:flutter/material.dart';
import 'data/api_client.dart';
import 'features/register/register_view.dart';
import 'features/register/register_view_model.dart';

void main() => runApp(App(api: ApiClient()));

/// Composition root: builds dependencies and hands them to view-models.
class App extends StatelessWidget {
  const App({super.key, required this.api});
  final ApiClient api;
  @override
  Widget build(BuildContext context) =>
      MaterialApp(title: 'App', home: RegisterView(viewModel: RegisterViewModel(api)));
}
