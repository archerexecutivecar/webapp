class CustomerUser {
  final int id;
  final String name;
  final String email;
  final String? phone;
  final String? homeAddress;

  CustomerUser({
    required this.id,
    required this.name,
    required this.email,
    this.phone,
    this.homeAddress,
  });

  factory CustomerUser.fromJson(Map<String, dynamic> json) {
    final prefs = (json['preferences'] as Map<String, dynamic>?) ?? {};
    return CustomerUser(
      id: json['id'] is int ? json['id'] : int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      name: json['name']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      phone: json['phone']?.toString(),
      homeAddress: json['home_address']?.toString() ?? prefs['home_address']?.toString(),
    );
  }
}

class DriverStats {
  final int totalRides;
  final int pendingRides;
  final int completedRides;
  final int unreadNotifications;

  DriverStats({
    this.totalRides = 0,
    this.pendingRides = 0,
    this.completedRides = 0,
    this.unreadNotifications = 0,
  });

  factory DriverStats.fromJson(Map<String, dynamic> json) {
    return DriverStats(
      totalRides: json['total_rides'] is int ? json['total_rides'] : 0,
      pendingRides: json['pending_rides'] is int ? json['pending_rides'] : 0,
      completedRides: json['completed_rides'] is int ? json['completed_rides'] : 0,
      unreadNotifications: json['unread_notifications'] is int ? json['unread_notifications'] : 0,
    );
  }
}

class DriverProfile {
  final String id;
  final String name;
  final String email;
  final String? phone;
  final bool isOnline;
  final String tier;
  final DriverStats stats;

  DriverProfile({
    required this.id,
    required this.name,
    required this.email,
    this.phone,
    this.isOnline = false,
    this.tier = 'Executive Chauffeur',
    required this.stats,
  });

  factory DriverProfile.fromJson(Map<String, dynamic> json) {
    final driver = (json['driver'] as Map<String, dynamic>?) ?? json;
    final statsJson = (json['stats'] as Map<String, dynamic>?) ?? {};
    final tierJson = driver['tier'] as Map<String, dynamic>?;

    return DriverProfile(
      id: driver['id']?.toString() ?? '',
      name: driver['name']?.toString() ?? (driver['first_name'] != null ? '${driver['first_name']} ${driver['last_name']}' : 'Chauffeur'),
      email: driver['email']?.toString() ?? '',
      phone: driver['phone']?.toString(),
      isOnline: driver['is_online'] == true || driver['presence_status'] == 'online',
      tier: tierJson?['name']?.toString() ?? 'Executive Tier',
      stats: DriverStats.fromJson(statsJson),
    );
  }
}

class Ride {
  final String id;
  final String reference;
  final String status;
  final String? statusLabel;
  final String pickupAddress;
  final String dropoffAddress;
  final DateTime? pickupTime;
  final String? rideDate;
  final String? rideTime;
  final String? vehicleClass;
  final String? tierName;
  final double? distanceMiles;
  final double? totalAmount;
  final String? driverName;
  final String? driverPhone;
  final String? driverBio;
  final String? driverAvatarUrl;
  final String? vehicleModel;
  final String? vehiclePlate;
  final double? pickupLat;
  final double? pickupLng;
  final double? dropoffLat;
  final double? dropoffLng;
  final bool canCancel;
  final String? cancellationReason;

  Ride({
    required this.id,
    required this.reference,
    required this.status,
    this.statusLabel,
    required this.pickupAddress,
    required this.dropoffAddress,
    this.pickupTime,
    this.rideDate,
    this.rideTime,
    this.vehicleClass,
    this.tierName,
    this.distanceMiles,
    this.totalAmount,
    this.driverName,
    this.driverPhone,
    this.driverBio,
    this.driverAvatarUrl,
    this.vehicleModel,
    this.vehiclePlate,
    this.pickupLat,
    this.pickupLng,
    this.dropoffLat,
    this.dropoffLng,
    this.canCancel = false,
    this.cancellationReason,
  });

  factory Ride.fromJson(Map<String, dynamic> json) {
    final chauffeur = json['chauffeur'] as Map<String, dynamic>?;
    final assignedDriver = json['assigned_driver'] as Map<String, dynamic>?;
    final driver = chauffeur ?? assignedDriver;
    final summary = json['summary'] as Map<String, dynamic>?;

    DateTime? parsedTime;
    final rideDate = json['ride_date']?.toString();
    final rideTime = json['ride_time']?.toString();
    if (json['pickup_time'] != null) {
      parsedTime = DateTime.tryParse(json['pickup_time'].toString());
    } else if (rideDate != null && rideDate.isNotEmpty) {
      final timePart = (rideTime != null && rideTime.isNotEmpty) ? rideTime : '00:00';
      parsedTime = DateTime.tryParse('${rideDate}T$timePart');
    }

    final ref = json['reference']?.toString() ?? (json['id']?.toString() ?? '');

    return Ride(
      id: json['id']?.toString() ?? '',
      reference: ref,
      status: json['status']?.toString() ?? 'pending',
      statusLabel: json['status_label']?.toString(),
      pickupAddress: json['pickup_address']?.toString() ?? json['pickup_location']?.toString() ?? '',
      dropoffAddress: json['dropoff_address']?.toString() ?? json['dropoff_location']?.toString() ?? '',
      pickupTime: parsedTime,
      rideDate: rideDate,
      rideTime: rideTime,
      vehicleClass: json['vehicle_class']?.toString() ??
          json['vehicle_type']?.toString() ??
          summary?['vehicle_size_label']?.toString() ??
          summary?['vehicle_text']?.toString() ??
          json['vehicle']?.toString(),
      tierName: json['tier_name']?.toString() ?? summary?['tier_title']?.toString() ?? summary?['tier_label']?.toString(),
      distanceMiles: (json['distance_miles'] as num?)?.toDouble(),
      totalAmount: (json['total_amount'] as num?)?.toDouble() ?? (json['fare'] as num?)?.toDouble(),
      driverName: driver?['name']?.toString() ?? json['driver_name']?.toString(),
      driverPhone: driver?['phone']?.toString() ?? json['driver_phone']?.toString(),
      driverBio: driver?['bio']?.toString() ?? json['driver_bio']?.toString(),
      driverAvatarUrl: driver?['avatar_url']?.toString(),
      vehicleModel: driver?['vehicle_model']?.toString() ?? summary?['vehicle_model']?.toString() ?? summary?['vehicle_text']?.toString(),
      vehiclePlate: driver?['vehicle_plate']?.toString(),
      pickupLat: (json['pickup_lat'] as num?)?.toDouble(),
      pickupLng: (json['pickup_lng'] as num?)?.toDouble(),
      dropoffLat: (json['dropoff_lat'] as num?)?.toDouble(),
      dropoffLng: (json['dropoff_lng'] as num?)?.toDouble(),
      canCancel: json['can_cancel'] == true,
      cancellationReason: json['cancellation_reason']?.toString(),
    );
  }

  String get formattedStatus {
    if (statusLabel != null && statusLabel!.trim().isNotEmpty) {
      return statusLabel!;
    }
    switch (status) {
      case 'on_my_way':
        return 'Chauffeur En Route';
      case 'at_doorstep':
      case 'at_your_doorstep':
        return 'Chauffeur Arrived';
      case 'ride_started':
      case 'in_progress':
        return 'Trip In Progress';
      case 'completed':
        return 'Completed';
      case 'dispatched':
        return 'Chauffeur Assigned';
      case 'pending':
      case 'new':
        return 'Confirmed';
      case 'cancelled':
        return 'Cancelled';
      default:
        return status.replaceAll('_', ' ').toUpperCase();
    }
  }
}

class DriverOffer {
  final String rideId;
  final String reference;
  final String clientName;
  final String serviceType;
  final String driverTier;
  final String pickupAddress;
  final String dropoffAddress;
  final String? rideDate;
  final String? rideTime;
  final DateTime? pickupTime;
  final double? estimatedPayout;
  final double? hourlyRate;
  final double? tip;
  final String? vehicleClass;
  final int? passengers;
  final int? hours;
  final List<String> notes;

  DriverOffer({
    required this.rideId,
    required this.reference,
    this.clientName = 'Client',
    this.serviceType = '',
    this.driverTier = '',
    required this.pickupAddress,
    required this.dropoffAddress,
    this.rideDate,
    this.rideTime,
    this.pickupTime,
    this.estimatedPayout,
    this.hourlyRate,
    this.tip,
    this.vehicleClass,
    this.passengers,
    this.hours,
    this.notes = const [],
  });

  factory DriverOffer.fromJson(Map<String, dynamic> json) {
    final rideDate = json['ride_date']?.toString();
    final rideTime = json['ride_time']?.toString();
    DateTime? parsed;
    if (json['pickup_time'] != null) {
      parsed = DateTime.tryParse(json['pickup_time'].toString());
    } else if (rideDate != null && rideDate.isNotEmpty) {
      final t = (rideTime != null && rideTime.isNotEmpty) ? rideTime : '00:00';
      parsed = DateTime.tryParse('${rideDate}T$t');
    }

    final rawNotes = (json['notes'] as List<dynamic>?) ?? const [];

    return DriverOffer(
      rideId: json['ride_id']?.toString() ?? json['id']?.toString() ?? '',
      reference: json['reference']?.toString() ?? '',
      clientName: json['client_name']?.toString() ?? 'Client',
      serviceType: json['service_type']?.toString() ?? '',
      driverTier: json['driver_tier']?.toString() ?? '',
      pickupAddress: json['pickup_location']?.toString() ?? json['pickup_address']?.toString() ?? '',
      dropoffAddress: json['dropoff_location']?.toString() ?? json['dropoff_address']?.toString() ?? '',
      rideDate: rideDate,
      rideTime: rideTime,
      pickupTime: parsed,
      estimatedPayout: (json['driver_pay'] as num?)?.toDouble() ??
          (json['estimated_payout'] as num?)?.toDouble() ??
          (json['driver_payout'] as num?)?.toDouble(),
      hourlyRate: (json['hourly_rate'] as num?)?.toDouble(),
      tip: (json['tip'] as num?)?.toDouble(),
      vehicleClass: json['vehicle']?.toString() ?? json['vehicle_class']?.toString(),
      passengers: json['passengers'] is int ? json['passengers'] as int : int.tryParse(json['passengers']?.toString() ?? ''),
      hours: json['hours'] is int ? json['hours'] as int : int.tryParse(json['hours']?.toString() ?? ''),
      notes: rawNotes.map((e) => e.toString()).where((s) => s.isNotEmpty).toList(),
    );
  }
}

class BookingServiceOption {
  final String slug;
  final String name;
  final String? tagline;

  BookingServiceOption({
    required this.slug,
    required this.name,
    this.tagline,
  });

  factory BookingServiceOption.fromJson(Map<String, dynamic> json) {
    return BookingServiceOption(
      slug: json['slug']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      tagline: json['tagline']?.toString(),
    );
  }
}

class BookingTierOption {
  final int tier;
  final String label;
  final String title;
  final bool callOnly;

  BookingTierOption({
    required this.tier,
    required this.label,
    required this.title,
    this.callOnly = false,
  });

  factory BookingTierOption.fromJson(Map<String, dynamic> json) {
    return BookingTierOption(
      tier: json['tier'] is int ? json['tier'] as int : int.tryParse(json['tier']?.toString() ?? '1') ?? 1,
      label: json['label']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      callOnly: json['call_only'] == true,
    );
  }
}

class FleetVehicleOption {
  final String vehicleClass;
  final String size;
  final String classLabel;
  final String sizeName;
  final String model;
  final int passengers;
  final int bags;
  final bool bookable;

  FleetVehicleOption({
    required this.vehicleClass,
    required this.size,
    required this.classLabel,
    required this.sizeName,
    required this.model,
    this.passengers = 0,
    this.bags = 0,
    this.bookable = true,
  });

  factory FleetVehicleOption.fromJson(Map<String, dynamic> json) {
    return FleetVehicleOption(
      vehicleClass: json['vehicle_class']?.toString() ?? '',
      size: json['size']?.toString() ?? '',
      classLabel: json['class_label']?.toString() ?? '',
      sizeName: json['size_name']?.toString() ?? '',
      model: json['model']?.toString() ?? '',
      passengers: json['passengers'] is int ? json['passengers'] as int : int.tryParse(json['passengers']?.toString() ?? '0') ?? 0,
      bags: json['bags'] is int ? json['bags'] as int : int.tryParse(json['bags']?.toString() ?? '0') ?? 0,
      bookable: json['bookable'] != false,
    );
  }
}

class FleetAvailabilityOption {
  final String vehicleClass;
  final String size;
  final bool available;
  final String? reason;

  FleetAvailabilityOption({
    required this.vehicleClass,
    required this.size,
    required this.available,
    this.reason,
  });

  factory FleetAvailabilityOption.fromJson(Map<String, dynamic> json) {
    return FleetAvailabilityOption(
      vehicleClass: json['vehicle_class']?.toString() ?? '',
      size: json['size']?.toString() ?? '',
      available: json['available'] != false,
      reason: json['reason']?.toString(),
    );
  }
}

class RideTrackingInfo {
  final String status;
  final String statusLabel;
  final bool isLive;
  final int? etaMinutes;
  final double? driverLat;
  final double? driverLng;
  final double? driverHeading;
  final double? driverSpeed;
  final String? driverLastLocationAt;
  final double? pickupLat;
  final double? pickupLng;
  final double? dropoffLat;
  final double? dropoffLng;

  RideTrackingInfo({
    required this.status,
    required this.statusLabel,
    required this.isLive,
    this.etaMinutes,
    this.driverLat,
    this.driverLng,
    this.driverHeading,
    this.driverSpeed,
    this.driverLastLocationAt,
    this.pickupLat,
    this.pickupLng,
    this.dropoffLat,
    this.dropoffLng,
  });

  factory RideTrackingInfo.fromJson(Map<String, dynamic> json) {
    final driver = json['driver'] as Map<String, dynamic>?;
    final pickup = json['pickup'] as Map<String, dynamic>?;
    final dropoff = json['dropoff'] as Map<String, dynamic>?;

    return RideTrackingInfo(
      status: json['status']?.toString() ?? '',
      statusLabel: json['status_label']?.toString() ?? '',
      isLive: json['is_live'] == true,
      etaMinutes: json['eta_minutes'] is int ? json['eta_minutes'] as int : int.tryParse(json['eta_minutes']?.toString() ?? ''),
      driverLat: (driver?['lat'] as num?)?.toDouble(),
      driverLng: (driver?['lng'] as num?)?.toDouble(),
      driverHeading: (driver?['heading'] as num?)?.toDouble(),
      driverSpeed: (driver?['speed'] as num?)?.toDouble(),
      driverLastLocationAt: driver?['last_location_at']?.toString(),
      pickupLat: (pickup?['lat'] as num?)?.toDouble(),
      pickupLng: (pickup?['lng'] as num?)?.toDouble(),
      dropoffLat: (dropoff?['lat'] as num?)?.toDouble(),
      dropoffLng: (dropoff?['lng'] as num?)?.toDouble(),
    );
  }
}
