// server/services/profileFields.js : the ONE list of user fields that the other party in a ride or rental may see.
// Deliberately excluded: email, home address, emergency contact, marital status, licence and other documents.
export const PROFILE_FIELDS =
  "firstName lastName profilePicture ratings gender location createdAt completedTrips livenessVerified emailVerified verified " +
  "phoneNumber carDetails vehicleType gearType YOE languageSpoken currentLocation driverRoles interstate isACHAN airportBase " +
  "companyName agentRegion rideTypeRequest.approvedTypes";

// Same, without the phone number (truck owners browsed by people who have not booked yet)
export const PUBLIC_PROFILE_FIELDS = PROFILE_FIELDS.replace(" phoneNumber", "");