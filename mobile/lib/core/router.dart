import 'package:go_router/go_router.dart';
import '../screens/splash/splash_screen.dart';
import '../screens/onboarding/onboarding_screen_1.dart';
import '../screens/onboarding/onboarding_screen_2.dart';
import '../screens/onboarding/onboarding_screen_3.dart';
import '../screens/auth/login_screen.dart';
import '../screens/medicines/medicine_add_screen.dart';
import '../screens/medicines/medicines_screen.dart';
import '../screens/medicines/medicine_detail_screen.dart';
import '../screens/notifications/notifications_screen.dart';
import '../screens/counterfeit/counterfeit_detector_screen.dart';
import '../screens/main_layout.dart';
import '../screens/home/home_screen.dart';

final GoRouter appRouter = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const SplashScreen(),
    ),
    GoRoute(
      path: '/onboarding1',
      builder: (context, state) => const OnboardingScreen1(),
    ),
    GoRoute(
      path: '/onboarding2',
      builder: (context, state) => const OnboardingScreen2(),
    ),
    GoRoute(
      path: '/onboarding3',
      builder: (context, state) => const OnboardingScreen3(),
    ),
    GoRoute(
      path: '/login',
      builder: (context, state) => const LoginScreen(),
    ),
    GoRoute(
      path: '/language_selection',
      builder: (context, state) => const OnboardingScreen2(isPostLogin: true),
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) {
        return MainLayout(navigationShell: navigationShell);
      },
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/home',
              builder: (context, state) => const HomeScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/medicines',
              builder: (context, state) => const MedicinesScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/counterfeit_detector',
              builder: (context, state) => const CounterfeitDetectorScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/notifications',
              builder: (context, state) => const NotificationsScreen(),
            ),
          ],
        ),
      ],
    ),
    GoRoute(
      path: '/medicine_detail',
      builder: (context, state) {
        final medicine = state.extra as Map<String, dynamic>;
        return MedicineDetailScreen(medicine: medicine);
      },
    ),
    GoRoute(
      path: '/medicine_add',
      builder: (context, state) {
        final initialData = state.extra as Map<String, dynamic>?;
        return MedicineAddScreen(initialData: initialData);
      },
    ),
  ],
);
