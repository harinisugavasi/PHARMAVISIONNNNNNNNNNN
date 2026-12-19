import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tz;
import 'package:timezone/timezone.dart' as tz;
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

class NotificationService {
  static final NotificationService _instance = NotificationService._internal();

  factory NotificationService() => _instance;
  NotificationService._internal();

  final FlutterLocalNotificationsPlugin _plugin =
      FlutterLocalNotificationsPlugin();

  static const String _channelId = 'medicine_alarm_channel';
  static const String _channelName = 'Medicine Reminders';
  static const String _channelDesc = 'Medicine dose reminders';

  bool _initialized = false;

  // ─── Init ────────────────────────────────────────────────────────────────

  Future<void> init() async {
    if (_initialized) return;

    tz.initializeTimeZones();
    try {
      final info = await FlutterTimezone.getLocalTimezone();
      tz.setLocalLocation(tz.getLocation(info.identifier));
    } catch (e) {
      debugPrint('NotificationService: timezone error: $e');
    }

    const androidSettings =
        AndroidInitializationSettings('@mipmap/launcher_icon');
    const initSettings = InitializationSettings(android: androidSettings);

    await _plugin.initialize(
      settings: initSettings,
      onDidReceiveNotificationResponse: _onTapped,
    );

    await _createChannel();
    _initialized = true;
  }

  Future<void> _createChannel() async {
    final android = _plugin.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    if (android == null) return;

    const channel = AndroidNotificationChannel(
      _channelId,
      _channelName,
      description: _channelDesc,
      importance: Importance.max,
      playSound: true,
      enableVibration: true,
      enableLights: true,
    );
    await android.createNotificationChannel(channel);
  }

  void _onTapped(NotificationResponse response) {
    debugPrint('Notification tapped: ${response.payload}');
  }

  // ─── Permissions ─────────────────────────────────────────────────────────

  Future<bool> requestPermissions() async {
    final android = _plugin.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    if (android == null) return true;
    
    // Request exact alarms permission for Android 14+
    await android.requestExactAlarmsPermission();
    
    final granted = await android.requestNotificationsPermission();
    return granted ?? false;
  }

  // ─── Daily recurring alarm (scheduled at medicine dosage times) ───────────

  Future<void> scheduleDailyMedicineAlarm(
    String medicineName,
    int alarmId,
    TimeOfDay time,
  ) async {
    if (!_initialized) await init();

    final now = tz.TZDateTime.now(tz.local);
    var scheduled = tz.TZDateTime(
      tz.local,
      now.year, now.month, now.day,
      time.hour, time.minute,
    );
    if (scheduled.isBefore(now)) {
      scheduled = scheduled.add(const Duration(days: 1));
    }

    const details = AndroidNotificationDetails(
      _channelId, _channelName,
      channelDescription: _channelDesc,
      importance: Importance.max,
      priority: Priority.high,
      fullScreenIntent: true,
      category: AndroidNotificationCategory.alarm,
      playSound: true,
      enableVibration: true,
      autoCancel: false,
    );

    await _plugin.zonedSchedule(
      id: alarmId,
      title: 'Time to take your medicine 💊',
      body: medicineName,
      scheduledDate: scheduled,
      notificationDetails: const NotificationDetails(android: details),
      androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
      matchDateTimeComponents: DateTimeComponents.time, // repeats daily
      payload: medicineName,
    );

    // Log to Firestore notifications history
    await _logNotification(
      medicineName: medicineName,
      alarmId: alarmId,
      timeStr:
          '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}',
      type: 'daily',
      scheduledAt: scheduled,
    );

    debugPrint(
        'NotificationService: Daily alarm $alarmId → $medicineName at ${time.hour}:${time.minute.toString().padLeft(2, '0')}');
  }

  // ─── One-off notification (from bell icon on detail screen) ──────────────

  /// Schedules a single notification for [medicineName] at [time] TODAY.
  /// If [time] has already passed it fires immediately via a 5-second delay.
  Future<void> scheduleOneOffNotification(
    String medicineName,
    int alarmId,
    TimeOfDay time,
  ) async {
    if (!_initialized) await init();

    final now = tz.TZDateTime.now(tz.local);
    var scheduled = tz.TZDateTime(
      tz.local,
      now.year, now.month, now.day,
      time.hour, time.minute,
    );
    // If already past, fire after 5 seconds
    if (scheduled.isBefore(now)) {
      scheduled = now.add(const Duration(seconds: 5));
    }

    const details = AndroidNotificationDetails(
      _channelId, _channelName,
      channelDescription: _channelDesc,
      importance: Importance.max,
      priority: Priority.high,
      playSound: true,
      enableVibration: true,
      autoCancel: true,
    );

    await _plugin.zonedSchedule(
      id: alarmId,
      title: 'Reminder 🔔',
      body: 'Time to take $medicineName',
      scheduledDate: scheduled,
      notificationDetails: const NotificationDetails(android: details),
      androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
      // No matchDateTimeComponents → fires ONCE, not recurring
      payload: medicineName,
    );

    // Log to Firestore notifications history
    await _logNotification(
      medicineName: medicineName,
      alarmId: alarmId,
      timeStr:
          '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}',
      type: 'one_off',
      scheduledAt: scheduled,
    );

    debugPrint(
        'NotificationService: One-off $alarmId → $medicineName at $scheduled');
  }

  // ─── Cancel ──────────────────────────────────────────────────────────────

  Future<void> cancelAlarm(int alarmId) async {
    await _plugin.cancel(id: alarmId);
  }

  Future<void> cancelAllAlarmsForMedicine(int baseId) async {
    await _plugin.cancel(id: baseId + 1);
    await _plugin.cancel(id: baseId + 2);
    await _plugin.cancel(id: baseId + 3);
  }

  // ─── Firestore logging ───────────────────────────────────────────────────

  Future<void> _logNotification({
    required String medicineName,
    required int alarmId,
    required String timeStr,
    required String type, // 'daily' | 'one_off'
    required tz.TZDateTime scheduledAt,
  }) async {
    try {
      final user = FirebaseAuth.instance.currentUser;
      if (user == null) return;

      await FirebaseFirestore.instance.collection('notifications').add({
        'userId': user.uid,
        'medicineName': medicineName,
        'alarmId': alarmId,
        'timeStr': timeStr,
        'type': type,
        'scheduledAt': Timestamp.fromDate(scheduledAt.toLocal()),
        'createdAt': FieldValue.serverTimestamp(),
      });
    } catch (e) {
      debugPrint('NotificationService: Failed to log notification: $e');
    }
  }
}
