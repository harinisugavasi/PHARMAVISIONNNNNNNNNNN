import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:image_cropper/image_cropper.dart';

import '../theme/app_theme.dart';

class ImagePreprocessException implements Exception {
  final String message;
  final bool canRecrop;

  ImagePreprocessException(this.message, {this.canRecrop = false});

  @override
  String toString() => message;
}

class PreprocessedImage {
  final File file;
  final String mimeType;
  final int width;
  final int height;
  final int byteLength;

  const PreprocessedImage({
    required this.file,
    required this.mimeType,
    required this.width,
    required this.height,
    required this.byteLength,
  });
}

class ImageDimensions {
  final int width;
  final int height;

  const ImageDimensions(this.width, this.height);
}

typedef CropImageFn = Future<String?> Function(String sourcePath, String mimeType);
typedef ReadDimensionsFn = Future<ImageDimensions> Function(Uint8List bytes);
typedef ResizePngFn = Future<Uint8List> Function(
  Uint8List pngBytes,
  int targetWidth,
  int targetHeight,
);
typedef FlattenPngToWhiteAndCompressJpegFn = Future<Uint8List> Function(
  Uint8List pngBytes,
  int targetWidth,
  int targetHeight,
  int quality,
);
typedef CompressJpegFn = Future<Uint8List> Function(
  Uint8List jpegBytes,
  int targetWidth,
  int targetHeight,
  int quality,
);

/// Handles format validation, free-form cropping (>= 512x512 px),
/// 2048 px longest-edge downscaling, and <1 MB / 90% compression rules.
class ImagePreprocessService {
  static const int minDimensionPx = 512;
  static const int maxLongestEdgePx = 2048;
  static const int compressionThresholdBytes = 1024 * 1024; // 1 MB
  static const int maxUploadBytes = 4 * 1024 * 1024; // 4 MB (Vercel limit guard)
  static const int jpegQuality = 90;

  final CropImageFn _cropImage;
  final ReadDimensionsFn _readDimensions;
  final ResizePngFn _resizePng;
  final FlattenPngToWhiteAndCompressJpegFn _flattenPngToJpeg;
  final CompressJpegFn _compressJpeg;

  ImagePreprocessService({
    CropImageFn? cropImage,
    ReadDimensionsFn? readDimensions,
    ResizePngFn? resizePng,
    FlattenPngToWhiteAndCompressJpegFn? flattenPngToJpeg,
    CompressJpegFn? compressJpeg,
  })  : _cropImage = cropImage ?? _defaultCropImage,
        _readDimensions = readDimensions ?? _defaultReadDimensions,
        _resizePng = resizePng ?? _defaultResizePng,
        _flattenPngToJpeg =
            flattenPngToJpeg ?? _defaultFlattenPngToWhiteAndCompressJpeg,
        _compressJpeg = compressJpeg ?? _defaultCompressJpeg;

  /// Inspects magic bytes to validate JPEG or PNG and return its MIME type.
  static String? detectSupportedMime(Uint8List bytes) {
    if (bytes.length < 8) return null;
    if (bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF) {
      return 'image/jpeg';
    }
    if (bytes[0] == 0x89 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x4E &&
        bytes[3] == 0x47 &&
        bytes[4] == 0x0D &&
        bytes[5] == 0x0A &&
        bytes[6] == 0x1A &&
        bytes[7] == 0x0A) {
      return 'image/png';
    }
    return null;
  }

  /// Computes target dimensions capping longest edge at 2048 px without upscaling.
  static ImageDimensions computeExportDimensions(int width, int height) {
    final longest = math.max(width, height);
    if (longest <= maxLongestEdgePx) {
      return ImageDimensions(width, height);
    }
    final scale = maxLongestEdgePx / longest;
    return ImageDimensions(
      math.max(1, (width * scale).round()),
      math.max(1, (height * scale).round()),
    );
  }

  /// Runs the full pre-processing pipeline. Returns null if the user cancels cropping.
  Future<PreprocessedImage?> preprocess(File sourceFile) async {
    final sourceBytes = await sourceFile.readAsBytes();
    final sourceMime = detectSupportedMime(sourceBytes);
    if (sourceMime == null) {
      throw ImagePreprocessException(
        'Unsupported image format. Please choose a JPEG or PNG photo.',
      );
    }

    final sourceDims = await _readDimensions(sourceBytes);
    if (sourceDims.width < minDimensionPx || sourceDims.height < minDimensionPx) {
      throw ImagePreprocessException(
        'Image is too small (${sourceDims.width}x${sourceDims.height} px). '
        'Please select or capture a photo that is at least 512x512 px.',
      );
    }

    final croppedPath = await _cropImage(sourceFile.path, sourceMime);
    if (croppedPath == null) {
      return null; // User cancelled cropping
    }

    return processCroppedFile(File(croppedPath));
  }

  /// Validates a cropped file, caps longest edge at 2048 px, and applies <1 MB / 90% rules.
  Future<PreprocessedImage> processCroppedFile(File croppedFile) async {
    final croppedBytes = await croppedFile.readAsBytes();
    final croppedMime = detectSupportedMime(croppedBytes);
    if (croppedMime == null) {
      throw ImagePreprocessException(
        'Unsupported cropped image format. Only JPEG and PNG are supported.',
      );
    }

    final croppedDims = await _readDimensions(croppedBytes);
    if (croppedDims.width < minDimensionPx ||
        croppedDims.height < minDimensionPx) {
      throw ImagePreprocessException(
        'Cropped area is too small (${croppedDims.width}x${croppedDims.height} px). '
        'Please crop an area of at least 512x512 px around the label.',
        canRecrop: true,
      );
    }

    final targetDims =
        computeExportDimensions(croppedDims.width, croppedDims.height);
    final needsDownscale = targetDims.width != croppedDims.width ||
        targetDims.height != croppedDims.height;

    Uint8List workingBytes = croppedBytes;
    String workingMime = croppedMime;

    if (needsDownscale) {
      if (croppedMime == 'image/png') {
        workingBytes = await _resizePng(
          croppedBytes,
          targetDims.width,
          targetDims.height,
        );
      } else {
        workingBytes = await _compressJpeg(
          croppedBytes,
          targetDims.width,
          targetDims.height,
          100,
        );
      }
    }

    if (workingBytes.length >= compressionThresholdBytes) {
      if (workingMime == 'image/png') {
        // Composite transparent PNG onto solid white (#FFFFFF) before JPEG export
        // so transparent pharmacy bottle/box backgrounds do not turn black.
        workingBytes = await _flattenPngToJpeg(
          workingBytes,
          targetDims.width,
          targetDims.height,
          jpegQuality,
        );
        workingMime = 'image/jpeg';
      } else {
        workingBytes = await _compressJpeg(
          workingBytes,
          targetDims.width,
          targetDims.height,
          jpegQuality,
        );
      }
    }

    if (workingBytes.length > maxUploadBytes) {
      throw ImagePreprocessException(
        'Image is still larger than 4 MB after compression. '
        'Please crop tighter around the medicine label or take/upload a new photo.',
        canRecrop: true,
      );
    }

    final ext = workingMime == 'image/png' ? 'png' : 'jpg';
    final outFile = File(
      '${Directory.systemTemp.path}${Platform.pathSeparator}pv_scan_${DateTime.now().microsecondsSinceEpoch}.$ext',
    );
    await outFile.writeAsBytes(workingBytes, flush: true);

    return PreprocessedImage(
      file: outFile,
      mimeType: workingMime,
      width: targetDims.width,
      height: targetDims.height,
      byteLength: workingBytes.length,
    );
  }

  static Future<String?> _defaultCropImage(
    String sourcePath,
    String mimeType,
  ) async {
    final cropped = await ImageCropper().cropImage(
      sourcePath: sourcePath,
      compressFormat: mimeType == 'image/png'
          ? ImageCompressFormat.png
          : ImageCompressFormat.jpg,
      compressQuality: 100,
      uiSettings: [
        AndroidUiSettings(
          toolbarTitle: 'Crop Medicine Label',
          toolbarColor: AppTheme.primary,
          toolbarWidgetColor: AppTheme.onPrimary,
          activeControlsWidgetColor: AppTheme.primary,
          initAspectRatio: CropAspectRatioPreset.original,
          lockAspectRatio: false,
          hideBottomControls: false,
        ),
      ],
    );
    return cropped?.path;
  }

  static Future<ImageDimensions> _defaultReadDimensions(Uint8List bytes) async {
    final codec = await ui.instantiateImageCodec(bytes);
    final frame = await codec.getNextFrame();
    final image = frame.image;
    final dims = ImageDimensions(image.width, image.height);
    image.dispose();
    codec.dispose();
    return dims;
  }

  static Future<Uint8List> _renderOntoCanvas(
    Uint8List bytes,
    int targetWidth,
    int targetHeight, {
    required bool fillWhite,
  }) async {
    final codec = await ui.instantiateImageCodec(bytes);
    final frame = await codec.getNextFrame();
    final src = frame.image;

    final recorder = ui.PictureRecorder();
    final canvas = ui.Canvas(
      recorder,
      ui.Rect.fromLTWH(0, 0, targetWidth.toDouble(), targetHeight.toDouble()),
    );

    if (fillWhite) {
      canvas.drawRect(
        ui.Rect.fromLTWH(0, 0, targetWidth.toDouble(), targetHeight.toDouble()),
        ui.Paint()..color = const Color(0xFFFFFFFF),
      );
    }

    final srcRect = ui.Rect.fromLTWH(
      0,
      0,
      src.width.toDouble(),
      src.height.toDouble(),
    );
    final dstRect = ui.Rect.fromLTWH(
      0,
      0,
      targetWidth.toDouble(),
      targetHeight.toDouble(),
    );
    canvas.drawImageRect(
      src,
      srcRect,
      dstRect,
      ui.Paint()..filterQuality = ui.FilterQuality.high,
    );

    final picture = recorder.endRecording();
    final rendered = await picture.toImage(targetWidth, targetHeight);
    final byteData = await rendered.toByteData(format: ui.ImageByteFormat.png);

    src.dispose();
    codec.dispose();
    rendered.dispose();
    picture.dispose();

    if (byteData == null) {
      throw ImagePreprocessException('Failed to render processed image.');
    }
    return byteData.buffer.asUint8List();
  }

  static Future<Uint8List> _defaultResizePng(
    Uint8List pngBytes,
    int targetWidth,
    int targetHeight,
  ) {
    return _renderOntoCanvas(
      pngBytes,
      targetWidth,
      targetHeight,
      fillWhite: false,
    );
  }

  static Future<Uint8List> _defaultFlattenPngToWhiteAndCompressJpeg(
    Uint8List pngBytes,
    int targetWidth,
    int targetHeight,
    int quality,
  ) async {
    final flattenedPng = await _renderOntoCanvas(
      pngBytes,
      targetWidth,
      targetHeight,
      fillWhite: true,
    );
    return _defaultCompressJpeg(
      flattenedPng,
      targetWidth,
      targetHeight,
      quality,
    );
  }

  static Future<Uint8List> _defaultCompressJpeg(
    Uint8List bytes,
    int targetWidth,
    int targetHeight,
    int quality,
  ) async {
    return FlutterImageCompress.compressWithList(
      bytes,
      minWidth: targetWidth,
      minHeight: targetHeight,
      quality: quality,
      format: CompressFormat.jpeg,
      keepExif: false,
    );
  }
}
