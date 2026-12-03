import 'package:flutter/foundation.dart';
import '../../data/api_client.dart';

/// View-model: state and actions for the register screen. No widgets here, so it is unit-testable.
class RegisterViewModel extends ChangeNotifier {
  RegisterViewModel(this._api);
  final ApiClient _api;

  String? message;
  bool success = false;
  bool busy = false;

  Future<void> submit({required String name, required String email, required String password}) async {
    if (password.length < 8) return _show('Password must be at least 8 characters', ok: false);
    busy = true;
    notifyListeners();
    try {
      final user = await _api.register(email: email, password: password, name: name);
      _show('Welcome, ${user['name']}. Check your email.', ok: true);
    } on ApiError catch (e) {
      _show(e.message, ok: false);
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  void _show(String text, {required bool ok}) {
    message = text;
    success = ok;
    notifyListeners();
  }
}
