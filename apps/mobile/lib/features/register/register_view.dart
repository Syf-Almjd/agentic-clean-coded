import 'package:flutter/material.dart';
import 'register_view_model.dart';

/// View: widgets only. Reads the view-model and forwards events to it.
class RegisterView extends StatefulWidget {
  const RegisterView({super.key, required this.viewModel});
  final RegisterViewModel viewModel;
  @override
  State<RegisterView> createState() => _RegisterViewState();
}

class _RegisterViewState extends State<RegisterView> {
  final _name = TextEditingController(), _email = TextEditingController(), _password = TextEditingController();

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Create account')),
        body: ListenableBuilder(
          listenable: widget.viewModel,
          builder: (context, _) {
            final vm = widget.viewModel;
            return Padding(
              padding: const EdgeInsets.all(16),
              child: Column(children: [
                TextField(controller: _name, decoration: const InputDecoration(labelText: 'Name')),
                TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email')),
                TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: vm.busy ? null : () => vm.submit(name: _name.text, email: _email.text, password: _password.text),
                  child: const Text('Create account'),
                ),
                if (vm.message != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 16),
                    child: Text(vm.message!, style: TextStyle(color: vm.success ? null : Colors.red)),
                  ),
              ]),
            );
          },
        ),
      );
}
