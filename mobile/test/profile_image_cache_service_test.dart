import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pharma_vision_app/services/profile_image_cache_service.dart';

void main() {
  group('ProfileImageCacheService', () {
    late Directory tempRoot;

    setUp(() async {
      tempRoot = await Directory.systemTemp.createTemp('pv_profile_cache_test_');
    });

    tearDown(() async {
      if (await tempRoot.exists()) {
        await tempRoot.delete(recursive: true);
      }
    });

    test('downloads once, serves from disk on subsequent loads, and clears on logout', () async {
      var httpCalls = 0;
      final fakeBytes = Uint8List.fromList([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4]);

      final service = ProfileImageCacheService(
        client: MockClient((_) async {
          httpCalls++;
          return http.Response.bytes(fakeBytes, 200);
        }),
        baseDirProvider: () async => tempRoot,
      );

      const uid = 'user-123';
      const url = 'https://lh3.googleusercontent.com/a/test-avatar';

      // Cache miss initially
      expect(await service.getCachedFile(uid, url), isNull);

      // First fetch downloads and stores locally
      final firstFile = await service.fetchAndCache(uid, url);
      expect(firstFile, isNotNull);
      expect(await firstFile!.exists(), isTrue);
      expect(await firstFile.readAsBytes(), fakeBytes);
      expect(httpCalls, 1);

      // Second fetch reads directly from disk without hitting network
      final secondFile = await service.fetchAndCache(uid, url);
      expect(secondFile, isNotNull);
      expect(secondFile!.path, firstFile.path);
      expect(httpCalls, 1);

      // Clearing cache removes all cached files
      await service.clearCache();
      expect(await firstFile.exists(), isFalse);
      expect(await service.getCachedFile(uid, url), isNull);
    });

    test('replaces older cached avatar when photoUrl changes', () async {
      final firstBytes = Uint8List.fromList([1, 2, 3, 4]);
      final secondBytes = Uint8List.fromList([5, 6, 7, 8]);
      var callCount = 0;

      final service = ProfileImageCacheService(
        client: MockClient((_) async {
          callCount++;
          return http.Response.bytes(callCount == 1 ? firstBytes : secondBytes, 200);
        }),
        baseDirProvider: () async => tempRoot,
      );

      const uid = 'user-123';
      final firstFile = await service.fetchAndCache(uid, 'https://example.com/a.jpg');
      final secondFile = await service.fetchAndCache(uid, 'https://example.com/b.jpg');

      expect(firstFile, isNotNull);
      expect(secondFile, isNotNull);
      expect(await firstFile!.exists(), isFalse);
      expect(await secondFile!.exists(), isTrue);
      expect(await secondFile.readAsBytes(), secondBytes);
    });
  });
}
