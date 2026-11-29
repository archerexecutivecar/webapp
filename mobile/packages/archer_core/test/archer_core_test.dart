import 'package:flutter_test/flutter_test.dart';
import 'package:archer_core/archer_core.dart';

void main() {
  test('ArcherColors defines gold and dark theme colors', () {
    expect(ArcherColors.gold.value, isNotNull);
    expect(ArcherColors.background.value, isNotNull);
  });

  test('CustomerUser json parsing', () {
    final user = CustomerUser.fromJson({
      'id': 42,
      'name': 'Alexander Wright',
      'email': 'alexander@example.com',
      'preferences': {'home_address': '100 Main St, Newark, NJ'}
    });
    expect(user.id, 42);
    expect(user.name, 'Alexander Wright');
    expect(user.homeAddress, '100 Main St, Newark, NJ');
  });

  test('Ride.fromJson parses Laravel CustomerPortalController payload without fake plate', () {
    final ride = Ride.fromJson({
      'id': 12,
      'reference': 'AR-9012',
      'status': 'on_my_way',
      'status_label': 'On the way',
      'pickup_location': 'Teterboro Airport (TEB)',
      'dropoff_location': 'Hudson Yards, NYC',
      'ride_date': '2026-12-01',
      'ride_time': '09:30',
      'vehicle': 'first|suv',
      'chauffeur': {
        'name': 'Devon Brooks',
        'phone': '+15551234567',
        'bio': 'Executive chauffeur',
        'vehicle_model': 'Cadillac Escalade ESV',
      },
      'summary': {
        'tier_title': '1st Class',
        'vehicle_size_label': 'Full-size SUV',
      },
    });

    expect(ride.id, '12');
    expect(ride.reference, 'AR-9012');
    expect(ride.pickupAddress, 'Teterboro Airport (TEB)');
    expect(ride.dropoffAddress, 'Hudson Yards, NYC');
    expect(ride.formattedStatus, 'On the way');
    expect(ride.driverName, 'Devon Brooks');
    expect(ride.vehiclePlate, isNull);
    expect(ride.vehicleModel, 'Cadillac Escalade ESV');
  });

  test('DriverOffer.fromJson parses Laravel DriverOfferCard payload', () {
    final offer = DriverOffer.fromJson({
      'id': '88',
      'reference': 'AR-4411',
      'client_name': 'Jane Doe',
      'service_type': 'airport',
      'driver_tier': '1',
      'ride_date': '2026-12-02',
      'ride_time': '14:00',
      'pickup_location': 'EWR Terminal A',
      'dropoff_location': 'Midtown Manhattan',
      'vehicle': 'Chevrolet Suburban',
      'driver_pay': 185.5,
      'notes': ['VIP meet and greet'],
    });

    expect(offer.rideId, '88');
    expect(offer.clientName, 'Jane Doe');
    expect(offer.pickupAddress, 'EWR Terminal A');
    expect(offer.dropoffAddress, 'Midtown Manhattan');
    expect(offer.vehicleClass, 'Chevrolet Suburban');
    expect(offer.estimatedPayout, 185.5);
    expect(offer.notes, ['VIP meet and greet']);
  });

  test('RideTrackingInfo.fromJson parses live tracking response', () {
    final tracking = RideTrackingInfo.fromJson({
      'status': 'on_my_way',
      'status_label': 'On the way',
      'is_live': true,
      'eta_minutes': 9,
      'driver': {'lat': 40.75, 'lng': -74.0, 'heading': 90.0},
      'pickup': {'lat': 40.76, 'lng': -73.98},
      'dropoff': {'lat': 40.77, 'lng': -73.97},
    });

    expect(tracking.isLive, isTrue);
    expect(tracking.etaMinutes, 9);
    expect(tracking.driverLat, 40.75);
    expect(tracking.pickupLat, 40.76);
  });
}
