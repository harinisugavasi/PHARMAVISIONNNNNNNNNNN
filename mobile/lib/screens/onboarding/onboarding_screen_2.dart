import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../theme/app_theme.dart';
import '../../core/auth_service.dart';

class OnboardingScreen2 extends StatefulWidget {
  final bool isPostLogin;
  const OnboardingScreen2({super.key, this.isPostLogin = false});

  @override
  State<OnboardingScreen2> createState() => _OnboardingScreen2State();
}

class _OnboardingScreen2State extends State<OnboardingScreen2> {
  String _selectedLanguage = 'en';
  bool _isSaving = false;

  void _saveLanguageAndContinue(String language) async {
    if (!widget.isPostLogin) return;
    
    setState(() {
      _selectedLanguage = language;
      _isSaving = true;
    });

    try {
      await AuthService().saveUserLanguage(language);
      if (mounted) {
        context.go('/home');
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error saving language: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSaving = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: GestureDetector(
        onHorizontalDragEnd: widget.isPostLogin ? null : (details) {
          if (details.primaryVelocity != null && details.primaryVelocity! < 0) {
            context.go('/onboarding3');
          } else if (details.primaryVelocity != null && details.primaryVelocity! > 0) {
            context.go('/onboarding1');
          }
        },
        child: Container(
        color: AppTheme.surfaceContainerLowest,
        child: SafeArea(
          bottom: false,
          child: Column(
            children: [
              // Header
              if (!widget.isPostLogin)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 8.0),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      IconButton(
                        icon: const Icon(Icons.arrow_back, color: AppTheme.onSurface),
                        onPressed: () => context.pop(),
                      ),
                      Row(
                        children: [
                          _buildDot(false),
                          const SizedBox(width: 4),
                          _buildDot(true), // active
                          const SizedBox(width: 4),
                          _buildDot(false),
                          const SizedBox(width: 4),
                          _buildDot(false),
                        ],
                      ),
                      const SizedBox(width: 48, height: 48), // Spacer
                    ],
                  ),
                ),

              // Image Area
              Expanded(
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24.0),
                    child: Image.asset(
                      'assets/images/onboarding_2.png',
                      fit: BoxFit.contain,
                    ),
                  ),
                ),
              ),

              // Content Area
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Your Language, Your Comfort',
                      style: Theme.of(context).textTheme.displaySmall?.copyWith(
                            color: AppTheme.primary,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Use PharmaVision in the language you are most comfortable with — English, తెలుగు, or தமிழ்.',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: AppTheme.onSurfaceVariant,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 32),
                    
                    // Language Selection (Only show post login)
                    if (widget.isPostLogin) ...[
                      if (_isSaving)
                        const CircularProgressIndicator()
                      else
                        Row(
                          children: [
                            Expanded(child: _buildLangButton('en', 'English')),
                            const SizedBox(width: 8),
                            Expanded(child: _buildLangButton('te', 'తెలుగు')),
                            const SizedBox(width: 8),
                            Expanded(child: _buildLangButton('ta', 'தமிழ்')),
                          ],
                        ),
                    ],

                    const SizedBox(height: 48),
                    
                    // Next and Skip Buttons (Only show during onboarding)
                    if (!widget.isPostLogin) ...[
                      ElevatedButton(
                        onPressed: () {
                          context.go('/onboarding3');
                        },
                        style: ElevatedButton.styleFrom(
                          shape: const CircleBorder(),
                          padding: const EdgeInsets.all(16),
                          minimumSize: const Size(64, 64),
                        ),
                        child: const Icon(Icons.arrow_forward, size: 32),
                      ),
                      const SizedBox(height: 16),
                      TextButton(
                        onPressed: () {
                          context.go('/login');
                        },
                        child: const Text('Skip'),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      ),
    );
  }

  Widget _buildLangButton(String code, String text) {
    bool isSelected = _selectedLanguage == code;
    return GestureDetector(
      onTap: () => _saveLanguageAndContinue(code),
      child: Container(
        height: 48,
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primary : AppTheme.secondaryContainer,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Center(
          child: Text(
            text,
            style: Theme.of(context).textTheme.labelMedium?.copyWith(
                  color: isSelected ? AppTheme.onPrimary : AppTheme.onSecondaryContainer,
                ),
          ),
        ),
      ),
    );
  }

  Widget _buildDot(bool isActive) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 300),
      width: isActive ? 24 : 8,
      height: 8,
      decoration: BoxDecoration(
        color: isActive ? AppTheme.primary : AppTheme.surfaceVariant,
        borderRadius: BorderRadius.circular(4),
      ),
    );
  }
}
