Hotel and Reservation Management System (hotel_db)

Advanced Database Management Systems (ADBMS) project implementing a MongoDB database for hotel operations, room availability checks, atomic billing updates, indexing benchmarks, schema validation, and aggregation reporting.

Collections
rooms: Room inventory (roomNumber, floor, roomType, baseRate, maxOccupancy, amenities, status, lastCleanedAt).
guests: Guest profiles (fullName, email, phone, loyaltyTier, preferences, createdAt).
reservations: Booking records with ObjectId references (guestId, roomId) and embedded billing/payment arrays (lineItems, payments), checkIn, checkOut, guestsCount, status, totalAmount, and cancelledAt.

Repository Contents
MongoDB script (.js) for database setup, $jsonSchema validation, indexes, seeding, test cases, and operational/aggregation queries.
Final project report (.docx / .pdf) with query outputs, performance benchmarks, and schema diagram.


How to Run
Open mongosh and load your .js script file:

load("hotel_seed_and_test_2.js")


