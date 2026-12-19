import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../theme/app_theme.dart';

class OnboardingScreen1 extends StatelessWidget {
  const OnboardingScreen1({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: GestureDetector(
        onHorizontalDragEnd: (details) {
          if (details.primaryVelocity != null && details.primaryVelocity! < 0) {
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
                child: Center(
                  child: Column(
                    children: [
                      Text(
                        'Pharma Vision',
                        style: Theme.of(context).textTheme.displaySmall?.copyWith(
                              color: AppTheme.primary,
                            ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          _buildDot(true),
                          const SizedBox(width: 4),
                          _buildDot(false),
                          const SizedBox(width: 4),
                          _buildDot(false),
                          const SizedBox(width: 4),
                          _buildDot(false),
                        ],
                      )
                    ],
                  ),
                ),
              ),

              // Image Area
              Expanded(
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24.0),
                    child: Image.asset(
                      'assets/images/onboarding_1.png',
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
                      'Medicine, Your Way',
                      style: Theme.of(context).textTheme.displaySmall?.copyWith(
                            color: AppTheme.primary,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Add your medicines using a photo, your voice, or simple text. PharmaVision makes medicine management easier.',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: AppTheme.onSurfaceVariant,
                          ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 64),
                    
                    // Next Button (Circular)
                    ElevatedButton(
                      onPressed: () {
                        context.go('/onboarding2');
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
