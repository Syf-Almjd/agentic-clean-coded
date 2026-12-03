import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:app_mobile/data/api_client.dart';
import 'package:app_mobile/features/register/register_view_model.dart';

void main() {
  test('rejects a short password locally', () async {
    final vm = RegisterViewModel(ApiClient(client: MockClient((_) async => fail('API must not be called'))));
    await vm.submit(name: 'A', email: 'a@b.co', password: 'short');
    expect(vm.success, isFalse);
    expect(vm.message, 'Password must be at least 8 characters');
  });

  test('is busy during the call and successful after', () async {
    late RegisterViewModel vm;
    vm = RegisterViewModel(ApiClient(client: MockClient((_) async {
      expect(vm.busy, isTrue);
      return http.Response(jsonEncode({'name': 'Ann'}), 201);
    })));
    await vm.submit(name: 'Ann', email: 'a@b.co', password: 'long-enough');
    expect(vm.busy, isFalse);
    expect(vm.success, isTrue);
    expect(vm.message, 'Welcome, Ann. Check your email.');
  });
}
