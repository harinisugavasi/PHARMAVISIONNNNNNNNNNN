import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import 'image_preprocess_service.dart';

class AIServiceException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;
  final bool isRetryable;

  AIServiceException(
    this.message, {
    this.statusCode,
    this.code,
    this.isRetryable = false,
  });

  @override
  String toString() => message;
}

class AIService {
  static const String _placeholderBaseUrl = 'https://your-vercel-app.vercel.app';
  static const Duration _requestTimeout = Duration(seconds: 58);
  static const Duration _warmupTimeout = Duration(seconds: 5);
  static const Duration _warmupCooldown = Duration(seconds: 60);
  static DateTime? _lastWarmupAt;

  final http.Client _client;
  final http.Client Function() _clientFactory;
  final Future<String?> Function({bool forceRefresh}) _tokenProvider;
  final String? _baseUrlOverride;

  AIService({
    http.Client? client,
    http.Client Function()? clientFactory,
    Future<String?> Function({bool forceRefresh})? tokenProvider,
    String? baseUrl,
  })  : _client = client ?? http.Client(),
        _clientFactory = clientFactory ?? http.Client.new,
        _tokenProvider = tokenProvider ?? _defaultTokenProvider,
        _baseUrlOverride = baseUrl;

  static Future<String?> _defaultTokenProvider({bool forceRefresh = false}) async {
    if (Firebase.apps.isEmpty) return null;
    return FirebaseAuth.instance.currentUser?.getIdToken(forceRefresh);
  }

  /// Sends a best-effort GET /api/extract ping to warm up the Vercel function.
  Future<void> warmUp({bool force = false}) async {
    final now = DateTime.now();
    if (!force &&
        _lastWarmupAt != null &&
        now.difference(_lastWarmupAt!) < _warmupCooldown) {
      return;
    }
    _lastWarmupAt = now;

    try {
      final baseUrl = _resolveBaseUrl();
      final uri = Uri.parse('$baseUrl/api/extract');
      await _client.get(uri).timeout(_warmupTimeout);
    } catch (_) {
      // Best-effort warmup; never block startup or surface errors
    }
  }

  String _resolveBaseUrl() {
    String? raw = _baseUrlOverride;
    if ((raw == null || raw.trim().isEmpty) && dotenv.isInitialized) {
      raw = dotenv.env['API_BASE_URL'];
    }
    if (raw == null || raw.trim().isEmpty) {
      const envUrl = String.fromEnvironment('API_BASE_URL');
      if (envUrl.isNotEmpty) {
        raw = envUrl;
      }
    }

    final trimmed = (raw ?? '').trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.isEmpty || trimmed == _placeholderBaseUrl) {
      throw AIServiceException(
        'API_BASE_URL is not configured in .env. Please set your Vercel backend URL.',
      );
    }
    return trimmed;
  }

  Future<http.Response> _sendMultipartUpload(
    http.Client client,
    Uri uri,
    File imageFile,
    String resolvedMime,
    String idToken,
  ) async {
    final request = http.MultipartRequest('POST', uri)
      ..headers['Authorization'] = 'Bearer $idToken'
      ..files.add(
        await http.MultipartFile.fromPath(
          'image',
          imageFile.path,
          contentType: MediaType.parse(resolvedMime),
        ),
      );

    final streamed = await client.send(request).timeout(_requestTimeout);
    return http.Response.fromStream(streamed).timeout(_requestTimeout);
  }

  Future<Map<String, dynamic>> extractMedicineInfo(
    File imageFile, {
    String? mimeType,
  }) async {
    final idToken = await _tokenProvider(forceRefresh: false);
    if (idToken == null || idToken.trim().isEmpty) {
      throw AIServiceException(
        'Please sign in to scan medicine labels.',
        statusCode: 401,
        code: 'unauthorized',
        isRetryable: false,
      );
    }

    final baseUrl = _resolveBaseUrl();
    final uri = Uri.parse('$baseUrl/api/extract');

    String resolvedMime = mimeType ?? '';
    if (resolvedMime.isEmpty) {
      final bytes = await imageFile.readAsBytes();
      resolvedMime = ImagePreprocessService.detectSupportedMime(bytes) ?? 'image/jpeg';
    }

    late http.Response response;
    for (var attempt = 0; attempt < 2; attempt++) {
      final isRetry = attempt == 1;
      final activeClient = isRetry ? _clientFactory() : _client;
      try {
        response = await _sendMultipartUpload(
          activeClient,
          uri,
          imageFile,
          resolvedMime,
          idToken.trim(),
        );
        break;
      } on http.ClientException {
        if (!isRetry) {
          continue; // Auto-retry once with a fresh http.Client()
        }
        throw AIServiceException(
          'Connection was interrupted while uploading the image. Please check your internet and try again.',
          isRetryable: true,
        );
      } on TimeoutException {
        throw AIServiceException(
          'The request timed out while reading your medicine label. Please try again.',
          isRetryable: true,
        );
      } on SocketException {
        throw AIServiceException(
          'Could not reach the server. Please check your internet connection and try again.',
          isRetryable: true,
        );
      } catch (e) {
        throw AIServiceException(
          'Network error while uploading image: $e',
          isRetryable: true,
        );
      } finally {
        if (isRetry) {
          activeClient.close();
        }
      }
    }

    if (response.statusCode == 401) {
      final refreshedToken = await _tokenProvider(forceRefresh: true);
      if (refreshedToken != null && refreshedToken.trim().isNotEmpty) {
        final refreshClient = _clientFactory();
        try {
          response = await _sendMultipartUpload(
            refreshClient,
            uri,
            imageFile,
            resolvedMime,
            refreshedToken.trim(),
          );
        } catch (_) {
          // Keep original 401 response if refresh attempt fails on network
        } finally {
          refreshClient.close();
        }
      }
    }

    if (response.statusCode != 200) {
      String message = 'Failed to extract medicine information.';
      String? code;
      bool retryable = response.statusCode == 503 || response.statusCode == 429;

      try {
        final decoded = jsonDecode(response.body);
        if (decoded is Map<String, dynamic>) {
          if (decoded['error'] is String && (decoded['error'] as String).isNotEmpty) {
            message = decoded['error'] as String;
          }
          if (decoded['code'] is String) {
            code = decoded['code'] as String;
          }
          if (decoded['retryable'] is bool) {
            retryable = decoded['retryable'] as bool;
          }
        }
      } catch (_) {
        if (response.body.isNotEmpty) {
          message = 'Server error (${response.statusCode}): ${response.body}';
        }
      }

      throw AIServiceException(
        message,
        statusCode: response.statusCode,
        code: code,
        isRetryable: retryable,
      );
    }

    try {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      // Align web schema ("others") with mobile MedicineAddScreen forms ("unknown")
      if (data['medicine_form']?.toString().toLowerCase() == 'others') {
        data['medicine_form'] = 'unknown';
      }
      return data;
    } catch (e) {
      throw AIServiceException(
        'Failed to parse extracted medicine information: $e',
        isRetryable: false,
      );
    }
  }
}
