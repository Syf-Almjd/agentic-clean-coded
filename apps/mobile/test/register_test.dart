import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:app_mobile/data/api_client.dart';
import 'package:app_mobile/main.dart';

Future<void> fillAndSubmit(WidgetTester tester, {required String password}) async {
  await tester.enterText(find.widgetWithText(TextField, 'Name'), 'Dana');
  await tester.enterText(find.widgetWithText(TextField, 'Email'), 'dana@example.test');
  await tester.enterText(find.widgetWithText(TextField, 'Password'), password);
  await tester.tap(find.widgetWithText(FilledButton, 'Create account'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('short password shows an error without calling the API', (tester) async {
    var calls = 0;
    final api = ApiClient(client: MockClient((_) async { calls++; return http.Response('{}', 500); }));
    await tester.pumpWidget(App(api: api));
    await fillAndSubmit(tester, password: 'short');
    expect(find.text('Password must be at least 8 characters'), findsOneWidget);
    expect(calls, 0);
  });

  testWidgets('successful registration greets the user', (tester) async {
    final api = ApiClient(client: MockClient((req) async {
      expect(req.url.path, '/identity/register');
      final body = jsonDecode(req.body) as Map<String, dynamic>;
      return http.Response(jsonEncode({'id': 'u1', 'email': body['email'], 'name': body['name'], 'createdAt': '2026-01-01T00:00:00Z'}), 201);
    }));
    await tester.pumpWidget(App(api: api));
    await fillAndSubmit(tester, password: 'long-enough-pw');
    expect(find.text('Welcome, Dana. Check your email.'), findsOneWidget);
  });

  testWidgets('server error message is shown', (tester) async {
    final api = ApiClient(client: MockClient((_) async =>
        http.Response(jsonEncode({'error': {'code': 'email_taken', 'message': 'Email is already registered', 'requestId': 'r'}}), 409)));
    await tester.pumpWidget(App(api: api));
    await fillAndSubmit(tester, password: 'long-enough-pw');
    expect(find.text('Email is already registered'), findsOneWidget);
  });
}
