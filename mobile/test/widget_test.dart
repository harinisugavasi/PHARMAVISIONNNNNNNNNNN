// Basic smoke test for PharmaVision app.
import 'package:flutter_test/flutter_test.dart';
import 'package:pharma_vision_app/main.dart';

void main() {
  testWidgets('App smoke test - PharmaVisionApp renders without crashing',
      (WidgetTester tester) async {
    // Build the app and trigger a frame.
    await tester.pumpWidget(const PharmaVisionApp());
    // Just verify the widget tree builds without throwing.
    expect(find.byType(PharmaVisionApp), findsOneWidget);
  });
}
