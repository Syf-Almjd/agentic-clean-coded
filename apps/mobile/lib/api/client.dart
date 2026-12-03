import 'dart:convert';
import 'package:http/http.dart' as http;

/// Mirrors packages/contracts. Replace with the generated client (`make mobile-client`).
class ApiClient {
  ApiClient({String? baseUrl, http.Client? client})
      : baseUrl = baseUrl ?? const String.fromEnvironment('API_URL', defaultValue: 'http://localhost:8080'),
        _http = client ?? http.Client();

  final String baseUrl;
  final http.Client _http;

  /// POST /identity/register → User. Throws ApiError with the server's message.
  Future<Map<String, dynamic>> register({required String email, required String password, required String name}) async {
    final res = await _http.post(Uri.parse('$baseUrl/identity/register'),
        headers: {'content-type': 'application/json'}, body: jsonEncode({'email': email, 'password': password, 'name': name}));
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode == 201) return body;
    throw ApiError(res.statusCode, (body['error'] as Map?)?['message'] as String? ?? 'Request failed');
  }
}

class ApiError implements Exception {
  ApiError(this.status, this.message);
  final int status;
  final String message;
  @override
  String toString() => 'ApiError($status): $message';
}
