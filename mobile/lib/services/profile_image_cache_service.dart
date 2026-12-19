import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

/// Caches the signed-in user's profile avatar locally on device until logout.
class ProfileImageCacheService {
  static const String _cacheFolderName = 'profile_cache';
  static const Duration _downloadTimeout = Duration(seconds: 10);

  final http.Client _client;
  final Future<Directory> Function() _baseDirProvider;

  ProfileImageCacheService({
    http.Client? client,
    Future<Directory> Function()? baseDirProvider,
  })  : _client = client ?? http.Client(),
        _baseDirProvider = baseDirProvider ?? getApplicationDocumentsDirectory;

  Future<Directory> _cacheDirectory() async {
    final baseDir = await _baseDirProvider();
    return Directory('${baseDir.path}${Platform.pathSeparator}$_cacheFolderName');
  }

  String _hashString(String input) {
    // 64-bit FNV-1a hash in hex so filenames stay short and filesystem-safe
    var hash = BigInt.parse('cbf29ce484222325', radix: 16);
    final prime = BigInt.parse('100000001b3', radix: 16);
    final mask = BigInt.parse('ffffffffffffffff', radix: 16);

    for (final byte in utf8.encode(input)) {
      hash = (hash ^ BigInt.from(byte)) & mask;
      hash = (hash * prime) & mask;
    }
    return hash.toRadixString(16).padLeft(16, '0');
  }

  String _sanitizeUid(String uid) {
    return uid.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
  }

  Future<File> _fileFor(String uid, String photoUrl) async {
    final dir = await _cacheDirectory();
    final safeUid = _sanitizeUid(uid);
    final urlHash = _hashString(photoUrl);
    return File('${dir.path}${Platform.pathSeparator}avatar_${safeUid}_$urlHash.img');
  }

  /// Returns the locally cached avatar file if it exists and is non-empty.
  Future<File?> getCachedFile(String uid, String photoUrl) async {
    if (uid.trim().isEmpty || photoUrl.trim().isEmpty) return null;
    try {
      final file = await _fileFor(uid, photoUrl);
      if (await file.exists() && await file.length() > 0) {
        return file;
      }
    } catch (_) {
      // Ignore cache read failures
    }
    return null;
  }

  /// Returns a cached avatar file or downloads and persists it locally.
  Future<File?> fetchAndCache(String uid, String photoUrl) async {
    if (uid.trim().isEmpty || photoUrl.trim().isEmpty) return null;

    final existing = await getCachedFile(uid, photoUrl);
    if (existing != null) return existing;

    try {
      final uri = Uri.tryParse(photoUrl);
      if (uri == null || !uri.hasScheme) return null;

      final response = await _client.get(uri).timeout(_downloadTimeout);
      if (response.statusCode != 200 || response.bodyBytes.isEmpty) {
        return null;
      }

      final cacheDir = await _cacheDirectory();
      if (!await cacheDir.exists()) {
        await cacheDir.create(recursive: true);
      }

      final targetFile = await _fileFor(uid, photoUrl);
      // Remove any older cached avatar files so stale images don't accumulate
      await for (final entity in cacheDir.list()) {
        if (entity is File && entity.path != targetFile.path) {
          try {
            await entity.delete();
          } catch (_) {}
        }
      }

      await targetFile.writeAsBytes(response.bodyBytes, flush: true);
      return targetFile;
    } catch (_) {
      return null;
    }
  }

  /// Deletes all locally cached profile avatar files (called on logout).
  Future<void> clearCache() async {
    try {
      final cacheDir = await _cacheDirectory();
      if (await cacheDir.exists()) {
        await cacheDir.delete(recursive: true);
      }
    } catch (_) {
      // Best-effort cleanup
    }
  }
}
