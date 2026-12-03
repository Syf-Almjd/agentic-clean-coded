import 'package:flutter/material.dart';
import 'api/client.dart';

void main() => runApp(const App());

class App extends StatelessWidget {
  const App({super.key, this.api});
  final ApiClient? api;
  @override
  Widget build(BuildContext context) =>
      MaterialApp(title: 'App', home: RegisterScreen(api: api ?? ApiClient()));
}

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key, required this.api});
  final ApiClient api;
  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _name = TextEditingController(), _email = TextEditingController(), _password = TextEditingController();
  String? _message;
  bool _ok = false;

  Future<void> _submit() async {
    if (_password.text.length < 8) return setState(() { _ok = false; _message = 'Password must be at least 8 characters'; });
    try {
      final user = await widget.api.register(email: _email.text, password: _password.text, name: _name.text);
      setState(() { _ok = true; _message = 'Welcome, ${user['name']}. Check your email.'; });
    } on ApiError catch (e) {
      setState(() { _ok = false; _message = e.message; });
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Create account')),
        body: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: [
            TextField(controller: _name, decoration: const InputDecoration(labelText: 'Name')),
            TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email')),
            TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
            const SizedBox(height: 16),
            FilledButton(onPressed: _submit, child: const Text('Create account')),
            if (_message != null)
              Padding(padding: const EdgeInsets.only(top: 16), child: Text(_message!, style: TextStyle(color: _ok ? null : Colors.red))),
          ]),
        ),
      );
}
