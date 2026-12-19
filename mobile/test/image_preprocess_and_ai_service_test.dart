import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pharma_vision_app/core/ai_service.dart';
import 'package:pharma_vision_app/core/image_preprocess_service.dart';

Uint8List _fakeJpeg(int sizeBytes) {
  final bytes = Uint8List(sizeBytes);
  bytes[0] = 0xFF;
  bytes[1] = 0xD8;
  bytes[2] = 0xFF;
  bytes[3] = 0xE0;
  return bytes;
}

Uint8List _fakePng(int sizeBytes) {
  final bytes = Uint8List(sizeBytes);
  bytes.setRange(0, 8, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  return bytes;
}

Future<File> _writeTempFile(String name, Uint8List bytes) async {
  final file = File(
    '${Directory.systemTemp.path}${Platform.pathSeparator}${DateTime.now().microsecondsSinceEpoch}_$name',
  );
  await file.writeAsBytes(bytes, flush: true);
  return file;
}

void main() {
  group('ImagePreprocessService', () {
    test('detectSupportedMime identifies JPEG and PNG magic bytes', () {
      expect(ImagePreprocessService.detectSupportedMime(_fakeJpeg(16)), 'image/jpeg');
      expect(ImagePreprocessService.detectSupportedMime(_fakePng(16)), 'image/png');
      expect(
        ImagePreprocessService.detectSupportedMime(Uint8List.fromList([1, 2, 3, 4, 5, 6, 7, 8])),
        isNull,
      );
    });

    test('computeExportDimensions caps longest edge at 2048 px and never upscales', () {
      final small = ImagePreprocessService.computeExportDimensions(600, 800);
      expect(small.width, 600);
      expect(small.height, 800);

      final exact = ImagePreprocessService.computeExportDimensions(2048, 1024);
      expect(exact.width, 2048);
      expect(exact.height, 1024);

      final largeLandscape = ImagePreprocessService.computeExportDimensions(4096, 2048);
      expect(largeLandscape.width, 2048);
      expect(largeLandscape.height, 1024);

      final largePortrait = ImagePreprocessService.computeExportDimensions(1500, 3000);
      expect(largePortrait.width, 1024);
      expect(largePortrait.height, 2048);
    });

    test('rejects unsupported file format before cropping', () async {
      final badFile = await _writeTempFile('bad.txt', Uint8List.fromList(utf8.encode('not an image')));
      addTearDown(() async {
        if (await badFile.exists()) await badFile.delete();
      });

      final service = ImagePreprocessService(
        cropImage: (_, _) async => fail('cropImage should not be called'),
        readDimensions: (_) async => const ImageDimensions(1000, 1000),
      );

      expect(
        () => service.preprocess(badFile),
        throwsA(isA<ImagePreprocessException>()),
      );
    });

    test('rejects cropped image smaller than 512x512 px with canRecrop=true', () async {
      final jpegFile = await _writeTempFile('small_crop.jpg', _fakeJpeg(50000));
      addTearDown(() async {
        if (await jpegFile.exists()) await jpegFile.delete();
      });

      final service = ImagePreprocessService(
        cropImage: (path, _) async => path,
        readDimensions: (_) async => const ImageDimensions(511, 800),
      );

      expect(
        () => service.processCroppedFile(jpegFile),
        throwsA(
          isA<ImagePreprocessException>().having((e) => e.canRecrop, 'canRecrop', true),
        ),
      );
    });

    test('sends cropped image < 1 MB directly without re-compression', () async {
      final smallJpeg = _fakeJpeg(500 * 1024);
      final jpegFile = await _writeTempFile('under_1mb.jpg', smallJpeg);
      addTearDown(() async {
        if (await jpegFile.exists()) await jpegFile.delete();
      });

      bool compressedCalled = false;
      final service = ImagePreprocessService(
        cropImage: (path, _) async => path,
        readDimensions: (_) async => const ImageDimensions(1024, 768),
        compressJpeg: (bytes, _, _, _) async {
          compressedCalled = true;
          return bytes;
        },
      );

      final result = await service.preprocess(jpegFile);
      expect(result, isNotNull);
      addTearDown(() async {
        if (await result!.file.exists()) await result.file.delete();
      });

      expect(compressedCalled, isFalse);
      expect(result!.mimeType, 'image/jpeg');
      expect(result.byteLength, 500 * 1024);
      expect(result.width, 1024);
      expect(result.height, 768);
    });

    test('flattens >= 1 MB PNG onto white background before 90% JPEG compression', () async {
      final bigPng = _fakePng(1500 * 1024);
      final pngFile = await _writeTempFile('big.png', bigPng);
      addTearDown(() async {
        if (await pngFile.exists()) await pngFile.delete();
      });

      bool flattenedCalled = false;
      int? usedQuality;
      int? usedWidth;
      int? usedHeight;

      final service = ImagePreprocessService(
        cropImage: (path, _) async => path,
        readDimensions: (_) async => const ImageDimensions(3000, 1500),
        resizePng: (bytes, w, h) async => bytes,
        flattenPngToJpeg: (bytes, w, h, quality) async {
          flattenedCalled = true;
          usedWidth = w;
          usedHeight = h;
          usedQuality = quality;
          return _fakeJpeg(420 * 1024);
        },
      );

      final result = await service.preprocess(pngFile);
      expect(result, isNotNull);
      addTearDown(() async {
        if (await result!.file.exists()) await result.file.delete();
      });

      expect(flattenedCalled, isTrue);
      expect(usedWidth, 2048);
      expect(usedHeight, 1024);
      expect(usedQuality, 90);
      expect(result!.mimeType, 'image/jpeg');
      expect(result.byteLength, 420 * 1024);
    });

    test('rejects image still exceeding 4 MB after compression with canRecrop=true', () async {
      final hugeJpeg = _fakeJpeg(5 * 1024 * 1024);
      final jpegFile = await _writeTempFile('huge.jpg', hugeJpeg);
      addTearDown(() async {
        if (await jpegFile.exists()) await jpegFile.delete();
      });

      final service = ImagePreprocessService(
        cropImage: (path, _) async => path,
        readDimensions: (_) async => const ImageDimensions(1800, 1800),
        compressJpeg: (bytes, _, _, _) async => _fakeJpeg(4 * 1024 * 1024 + 100),
      );

      expect(
        () => service.preprocess(jpegFile),
        throwsA(
          isA<ImagePreprocessException>().having((e) => e.canRecrop, 'canRecrop', true),
        ),
      );
    });
  });

  group('AIService', () {
    test('uploads image as multipart/form-data to /api/extract and maps others -> unknown', () async {
      final sampleFile = await _writeTempFile('label.jpg', _fakeJpeg(256));
      addTearDown(() async {
        if (await sampleFile.exists()) await sampleFile.delete();
      });

      Uri? capturedUri;
      String? capturedContentType;
      String? capturedAuthHeader;
      String? capturedBody;

      final mockClient = MockClient((request) async {
        capturedUri = request.url;
        capturedContentType = request.headers['content-type'];
        capturedAuthHeader = request.headers['Authorization'];
        capturedBody = utf8.decode(request.bodyBytes, allowMalformed: true);

        return http.Response.bytes(
          utf8.encode(
            jsonEncode({
              'brand_name': 'Dolo 650',
              'generic_name': 'Paracetamol',
              'medicine_form': 'others',
              'general_usage': {'en': 'Pain relief', 'te': 'నొప్పి', 'ta': 'வலி'},
            }),
          ),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      });

      final service = AIService(
        client: mockClient,
        tokenProvider: ({bool forceRefresh = false}) async => 'test-firebase-token',
        baseUrl: 'https://example.vercel.app/',
      );

      final result = await service.extractMedicineInfo(sampleFile, mimeType: 'image/jpeg');

      expect(capturedUri.toString(), 'https://example.vercel.app/api/extract');
      expect(capturedContentType, contains('multipart/form-data'));
      expect(capturedAuthHeader, 'Bearer test-firebase-token');
      expect(capturedBody, contains('name="image"'));
      expect(result['brand_name'], 'Dolo 650');
      expect(result['medicine_form'], 'unknown');
    });

    test('maps 503 service_unavailable response to retryable AIServiceException', () async {
      final sampleFile = await _writeTempFile('label.png', _fakePng(256));
      addTearDown(() async {
        if (await sampleFile.exists()) await sampleFile.delete();
      });

      final mockClient = MockClient((_) async {
        return http.Response(
          jsonEncode({
            'error': 'The AI extraction service is temporarily experiencing high demand.',
            'code': 'service_unavailable',
            'retryable': true,
          }),
          503,
        );
      });

      final service = AIService(
        client: mockClient,
        tokenProvider: ({bool forceRefresh = false}) async => 'test-firebase-token',
        baseUrl: 'https://example.vercel.app',
      );

      expect(
        () => service.extractMedicineInfo(sampleFile, mimeType: 'image/png'),
        throwsA(
          isA<AIServiceException>()
              .having((e) => e.statusCode, 'statusCode', 503)
              .having((e) => e.code, 'code', 'service_unavailable')
              .having((e) => e.isRetryable, 'isRetryable', true),
        ),
      );
    });

    test('warmUp sends GET /api/extract and swallows errors silently', () async {
      Uri? capturedUri;
      String? capturedMethod;

      final okClient = MockClient((request) async {
        capturedUri = request.url;
        capturedMethod = request.method;
        return http.Response('{"ok":true,"status":"warm"}', 200);
      });

      final service = AIService(
        client: okClient,
        baseUrl: 'https://example.vercel.app/',
      );
      await service.warmUp(force: true);

      expect(capturedMethod, 'GET');
      expect(capturedUri.toString(), 'https://example.vercel.app/api/extract');

      final failingClient = MockClient((_) async {
        throw http.ClientException('Software caused connection abort');
      });
      final failingService = AIService(
        client: failingClient,
        baseUrl: 'https://example.vercel.app',
      );
      await failingService.warmUp(force: true);
    });

    test('extractMedicineInfo auto-retries once with fresh http.Client on ClientException', () async {
      final sampleFile = await _writeTempFile('retry.jpg', _fakeJpeg(256));
      addTearDown(() async {
        if (await sampleFile.exists()) await sampleFile.delete();
      });

      var factoryCalls = 0;

      final firstClient = MockClient((_) async {
        throw http.ClientException('Software caused connection abort');
      });

      final freshClient = MockClient((request) async {
        return http.Response.bytes(
          utf8.encode(
            jsonEncode({
              'brand_name': 'Dolo 650',
              'medicine_form': 'tablet',
              'general_usage': {'en': 'Fever', 'te': 'జ్వరం', 'ta': 'காய்ச்சல்'},
            }),
          ),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      });

      final service = AIService(
        client: firstClient,
        clientFactory: () {
          factoryCalls++;
          return freshClient;
        },
        tokenProvider: ({bool forceRefresh = false}) async => 'test-firebase-token',
        baseUrl: 'https://example.vercel.app',
      );

      final result = await service.extractMedicineInfo(sampleFile, mimeType: 'image/jpeg');
      expect(factoryCalls, 1);
      expect(result['brand_name'], 'Dolo 650');
    });

    test('extractMedicineInfo throws retryable AIServiceException when retry ClientException also fails', () async {
      final sampleFile = await _writeTempFile('retry_fail.jpg', _fakeJpeg(256));
      addTearDown(() async {
        if (await sampleFile.exists()) await sampleFile.delete();
      });

      var factoryCalls = 0;
      final failingClient = MockClient((_) async {
        throw http.ClientException('Software caused connection abort');
      });

      final service = AIService(
        client: failingClient,
        clientFactory: () {
          factoryCalls++;
          return MockClient((_) async {
            throw http.ClientException('Software caused connection abort');
          });
        },
        tokenProvider: ({bool forceRefresh = false}) async => 'test-firebase-token',
        baseUrl: 'https://example.vercel.app',
      );

      await expectLater(
        () => service.extractMedicineInfo(sampleFile, mimeType: 'image/jpeg'),
        throwsA(
          isA<AIServiceException>()
              .having((e) => e.isRetryable, 'isRetryable', true)
              .having((e) => e.message, 'message', contains('Connection was interrupted')),
        ),
      );
      expect(factoryCalls, 1);
    });

    test('throws non-retryable 401 AIServiceException when user is not signed in', () async {
      final sampleFile = await _writeTempFile('unauth.jpg', _fakeJpeg(256));
      addTearDown(() async {
        if (await sampleFile.exists()) await sampleFile.delete();
      });

      final service = AIService(
        client: MockClient((_) async => fail('Should not send request without token')),
        tokenProvider: ({bool forceRefresh = false}) async => null,
        baseUrl: 'https://example.vercel.app',
      );

      await expectLater(
        () => service.extractMedicineInfo(sampleFile, mimeType: 'image/jpeg'),
        throwsA(
          isA<AIServiceException>()
              .having((e) => e.statusCode, 'statusCode', 401)
              .having((e) => e.code, 'code', 'unauthorized')
              .having((e) => e.isRetryable, 'isRetryable', false),
        ),
      );
    });

    test('refreshes token once on 401 and retries upload', () async {
      final sampleFile = await _writeTempFile('refresh.jpg', _fakeJpeg(256));
      addTearDown(() async {
        if (await sampleFile.exists()) await sampleFile.delete();
      });

      final observedAuthHeaders = <String?>[];
      final service = AIService(
        client: MockClient((request) async {
          observedAuthHeaders.add(request.headers['Authorization']);
          return http.Response('{"error":"expired","code":"unauthorized","retryable":false}', 401);
        }),
        clientFactory: () => MockClient((request) async {
          observedAuthHeaders.add(request.headers['Authorization']);
          return http.Response(
            jsonEncode({
              'brand_name': 'Okacet',
              'medicine_form': 'tablet',
              'general_usage': {'en': 'Allergy', 'te': 'Allergy', 'ta': 'Allergy'},
            }),
            200,
          );
        }),
        tokenProvider: ({bool forceRefresh = false}) async =>
            forceRefresh ? 'fresh-token' : 'stale-token',
        baseUrl: 'https://example.vercel.app',
      );

      final result = await service.extractMedicineInfo(sampleFile, mimeType: 'image/jpeg');
      expect(observedAuthHeaders, ['Bearer stale-token', 'Bearer fresh-token']);
      expect(result['brand_name'], 'Okacet');
    });
  });
}
