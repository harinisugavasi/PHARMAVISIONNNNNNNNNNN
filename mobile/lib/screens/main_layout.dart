import 'dart:async';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:pharma_vision_app/l10n/app_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../theme/app_theme.dart';
import '../../core/ai_service.dart';
import '../../core/image_preprocess_service.dart';

class MainLayout extends StatefulWidget {
  final StatefulNavigationShell navigationShell;

  const MainLayout({
    super.key,
    required this.navigationShell,
  });

  @override
  State<MainLayout> createState() => _MainLayoutState();
}

class _MainLayoutState extends State<MainLayout> {
  final ImagePicker _picker = ImagePicker();
  final AIService _aiService = AIService();
  final ImagePreprocessService _preprocessService = ImagePreprocessService();

  Future<void> _processImage(ImageSource source) async {
    final XFile? image = await _picker.pickImage(source: source);
    if (image == null) return;

    final sourceFile = File(image.path);
    PreprocessedImage? processed;

    while (true) {
      try {
        processed = await _preprocessService.preprocess(sourceFile);
        if (processed == null) {
          return; // User cancelled crop
        }
        break;
      } on ImagePreprocessException catch (e) {
        if (!mounted) return;
        if (e.canRecrop) {
          final shouldRecrop = await _showPreprocessRetryDialog(e.message);
          if (shouldRecrop == true) {
            continue;
          }
          return;
        }
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.message)),
        );
        return;
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to prepare image: $e')),
        );
        return;
      }
    }

    await _uploadAndExtract(processed);
  }

  Future<bool?> _showPreprocessRetryDialog(String message) {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Adjust Crop'),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Crop Again'),
          ),
        ],
      ),
    );
  }

  Future<void> _uploadAndExtract(PreprocessedImage processed) async {
    if (!mounted) return;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => const AlertDialog(
        content: Row(
          children: [
            CircularProgressIndicator(),
            SizedBox(width: 20),
            Expanded(child: Text('Reading your medicine...')),
          ],
        ),
      ),
    );

    try {
      final extractedData = await _aiService.extractMedicineInfo(
        processed.file,
        mimeType: processed.mimeType,
      );

      if (!mounted) return;
      Navigator.of(context, rootNavigator: true).pop();
      context.push('/medicine_add', extra: extractedData);
    } on AIServiceException catch (e) {
      if (!mounted) return;
      Navigator.of(context, rootNavigator: true).pop();

      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            e.isRetryable ? 'Service Temporarily Busy' : 'Could Not Read Medicine',
          ),
          content: Text(e.message),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(ctx).pop();
                context.push('/medicine_add');
              },
              child: const Text('Add Manually'),
            ),
            if (e.isRetryable)
              ElevatedButton(
                onPressed: () {
                  Navigator.of(ctx).pop();
                  _uploadAndExtract(processed);
                },
                child: const Text('Retry'),
              )
            else
              ElevatedButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('OK'),
              ),
          ],
        ),
      );
    } catch (e) {
      if (!mounted) return;
      Navigator.of(context, rootNavigator: true).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Failed to process image: $e')),
      );
    }
  }

  void _showAddMedicineOptions(BuildContext context) {
    unawaited(_aiService.warmUp());
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return SafeArea(
          child: Wrap(
            children: [
              ListTile(
                leading: const Icon(Icons.camera_alt, color: AppTheme.primary),
                title: const Text('Scan / Take Photo'),
                onTap: () {
                  Navigator.pop(context);
                  _processImage(ImageSource.camera);
                },
              ),
              ListTile(
                leading: const Icon(Icons.photo_library, color: AppTheme.primary),
                title: const Text('Choose from Gallery'),
                onTap: () {
                  Navigator.pop(context);
                  _processImage(ImageSource.gallery);
                },
              ),
              ListTile(
                leading: const Icon(Icons.shield_outlined, color: AppTheme.primary),
                title: const Text('Verify Packaging (Counterfeit Triage)'),
                onTap: () {
                  Navigator.pop(context);
                  _goBranch(2);
                },
              ),
              ListTile(
                leading: const Icon(Icons.edit, color: AppTheme.primary),
                title: const Text('Add Manually'),
                onTap: () {
                  Navigator.pop(context);
                  context.push('/medicine_add');
                },
              ),
            ],
          ),
        );
      },
    );
  }

  void _goBranch(int index) {
    widget.navigationShell.goBranch(
      index,
      initialLocation: index == widget.navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context) {
    // 4 real branches: home(0), medicines(1), counterfeit_detector(2), notifications(3)
    // Bottom nav has 5 items: Home(0) | +(1, phantom) | Medicines(2) | Detector(3) | Notifications(4)
    final int currentIndex = widget.navigationShell.currentIndex;
    final int bottomNavIndex;
    if (currentIndex == 0) {
      bottomNavIndex = 0;
    } else if (currentIndex == 1) {
      bottomNavIndex = 2;
    } else if (currentIndex == 2) {
      bottomNavIndex = 3;
    } else {
      bottomNavIndex = 4;
    }

    return Scaffold(
      body: widget.navigationShell,
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.05),
              blurRadius: 10,
              offset: const Offset(0, -5),
            ),
          ],
        ),
        child: BottomNavigationBar(
          currentIndex: bottomNavIndex,
          onTap: (index) {
            if (index == 1) {
              // The + button was tapped
              _showAddMedicineOptions(context);
            } else {
              // Map nav index back to branch index
              final int branchIndex;
              if (index == 0) {
                branchIndex = 0;
              } else if (index == 2) {
                branchIndex = 1;
              } else if (index == 3) {
                branchIndex = 2;
              } else {
                branchIndex = 3;
              }
              _goBranch(branchIndex);
            }
          },
          type: BottomNavigationBarType.fixed,
          backgroundColor: Colors.white,
          selectedItemColor: AppTheme.primary,
          unselectedItemColor: Colors.black87,
          showSelectedLabels: true,
          showUnselectedLabels: true,
          selectedLabelStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 11),
          unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.w500, fontSize: 11, color: Colors.black87),
          elevation: 0,
          items: [
            BottomNavigationBarItem(
              icon: const Padding(
                padding: EdgeInsets.only(bottom: 4.0),
                child: Icon(Icons.home_filled),
              ),
              label: AppLocalizations.of(context)!.navHome,
            ),
            BottomNavigationBarItem(
              icon: Padding(
                padding: const EdgeInsets.only(bottom: 4.0),
                child: Container(
                  padding: const EdgeInsets.all(6),
                  decoration: const BoxDecoration(
                    color: AppTheme.primary,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.add, color: Colors.white, size: 20),
                ),
              ),
              label: AppLocalizations.of(context)!.navAdd,
            ),
            BottomNavigationBarItem(
              icon: const Padding(
                padding: EdgeInsets.only(bottom: 4.0),
                child: Icon(Icons.medication_outlined),
              ),
              label: AppLocalizations.of(context)!.navMedicines,
            ),
            BottomNavigationBarItem(
              icon: const Padding(
                padding: EdgeInsets.only(bottom: 4.0),
                child: Icon(Icons.verified_user_outlined),
              ),
              label: AppLocalizations.of(context)!.navDetector,
            ),
            BottomNavigationBarItem(
              icon: const Padding(
                padding: EdgeInsets.only(bottom: 4.0),
                child: Icon(Icons.notifications_outlined),
              ),
              label: AppLocalizations.of(context)!.navNotifications,
            ),
          ],
        ),
      ),
    );
  }
}
