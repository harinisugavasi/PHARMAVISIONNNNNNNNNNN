import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../theme/app_theme.dart';

class OnboardingScreen3 extends StatelessWidget {
  const OnboardingScreen3({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: GestureDetector(
        onHorizontalDragEnd: (details) {
          if (details.primaryVelocity != null && details.primaryVelocity! < 0) {
            context.go('/login');
          } else if (details.primaryVelocity != null && details.primaryVelocity! > 0) {
            context.go('/onboarding2');
          }
        },
        child: Container(
        color: AppTheme.surfaceContainerLowest,
        child: SafeArea(
          bottom: false,
          child: Column(
            children: [
              // Header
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
                        _buildDot(false),
                        const SizedBox(width: 4),
                        _buildDot(true), // active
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
                      'assets/images/onboarding_3.png',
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
                      'Never Miss a Dose\nor Expiry',
                      style: Theme.of(context).textTheme.displaySmall?.copyWith(
                            color: AppTheme.primary,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Automatically get dosage alarms and find expiry dates, organize your medicines, and get reminders before they expire.',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: AppTheme.onSurfaceVariant,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 64),
                    
                    // Next Button (Circular)
                    ElevatedButton(
                      onPressed: () {
                        // Normally this would go to onboarding 4, but user specified 3 screens and then login
                        context.go('/login');
                      },
                      style: ElevatedButton.styleFrom(
                        shape: const CircleBorder(),
                        padding: const EdgeInsets.all(16),
                        minimumSize: const Size(64, 64),
                      ),
                      child: const Icon(Icons.arrow_forward, size: 32),
                    ),
                    const SizedBox(height: 16),
                    
                    // Skip Button
                    TextButton(
                      onPressed: () {
                        context.go('/login');
                      },
                      child: const Text('Skip'),
                    ),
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
