// ============================================================================
// Hotel and Reservation Management System - MongoDB Seed, CRUD, Aggregation & Benchmark Script
// Run with: mongosh hotel_seed_and_test_2.js
// ============================================================================

const db = db.getSiblingDB("hotel_db");

// Clean slate for repeatable runs
db.rooms.drop();
db.guests.drop();
db.reservations.drop();

// 1. Create Collections with $jsonSchema Validation
db.createCollection("rooms", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["roomNumber", "floor", "roomType", "baseRate", "maxOccupancy", "status"],
      properties: {
        roomNumber: { bsonType: "string" },
        floor: { bsonType: "int", minimum: 1, maximum: 100 },
        roomType: { enum: ["Standard", "Deluxe", "Suite", "Family"] },
        baseRate: { bsonType: ["double", "int", "long"], minimum: 0 },
        maxOccupancy: { bsonType: "int", minimum: 1, maximum: 12 },
        amenities: { bsonType: "array", items: { bsonType: "string" } },
        status: { enum: ["Available", "Occupied", "Cleaning", "Maintenance", "OutOfService"] },
        lastCleanedAt: { bsonType: ["date", "null"] }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

db.createCollection("guests", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["fullName", "email", "phone", "loyaltyTier", "createdAt"],
      properties: {
        fullName: { bsonType: "string", minLength: 2 },
        email: { bsonType: "string" },
        phone: { bsonType: "string" },
        loyaltyTier: { enum: ["None", "Silver", "Gold", "Platinum"] },
        preferences: {
          bsonType: "object",
          properties: {
            highFloor: { bsonType: "bool" },
            pillows: { bsonType: "string" },
            dietaryNotes: { bsonType: "string" }
          }
        },
        createdAt: { bsonType: "date" }
      }
    }
  }
});

db.createCollection("reservations", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["bookingCode", "guestId", "roomId", "checkIn", "checkOut", "status", "lineItems", "totalAmount"],
      properties: {
        bookingCode: { bsonType: "string" },
        guestId: { bsonType: "objectId" },
        roomId: { bsonType: "objectId" },
        checkIn: { bsonType: "date" },
        checkOut: { bsonType: "date" },
        guestsCount: { bsonType: "int", minimum: 1 },
        status: { enum: ["Pending", "Confirmed", "CheckedIn", "CheckedOut", "Cancelled", "NoShow"] },
        lineItems: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["description", "category", "amount", "addedAt"],
            properties: {
              description: { bsonType: "string" },
              category: { enum: ["RoomCharge", "Dining", "Minibar", "Laundry", "Tax", "Discount"] },
              amount: { bsonType: ["double", "int", "long"] },
              addedAt: { bsonType: "date" }
            }
          }
        },
        payments: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["method", "amount", "paidAt"],
            properties: {
              method: { enum: ["Cash", "Card", "BankTransfer", "Wallet"] },
              amount: { bsonType: ["double", "int", "long"], minimum: 0 },
              paidAt: { bsonType: "date" }
            }
          }
        },
        totalAmount: { bsonType: ["double", "int", "long"], minimum: 0 }
      }
    }
  }
});

// 2. Seed Rooms & Guests
const roomTypes = [
  { type: "Standard", rate: 12000.0, cap: 2, amenities: ["Wi-Fi", "AC", "TV"] },
  { type: "Deluxe", rate: 18500.0, cap: 3, amenities: ["Wi-Fi", "AC", "TV", "Mini-Bar", "Desk"] },
  { type: "Suite", rate: 28000.0, cap: 4, amenities: ["Wi-Fi", "AC", "TV", "Lounge", "Mini-Bar", "Balcony"] },
  { type: "Family", rate: 22000.0, cap: 5, amenities: ["Wi-Fi", "AC", "TV", "Two Beds", "Kitchenette"] }
];
const statuses = ["Available", "Occupied", "Cleaning", "Maintenance"];

const roomDocs = [];
for (let floor = 1; floor <= 5; floor++) {
  for (let n = 1; n <= 10; n++) {
    const rt = roomTypes[(floor + n) % roomTypes.length];
    const roomNum = `${floor}${n < 10 ? "0" + n : n}`;
    roomDocs.push({
      roomNumber: roomNum,
      floor: Int32(floor),
      roomType: rt.type,
      baseRate: rt.rate,
      maxOccupancy: Int32(rt.cap),
      amenities: rt.amenities,
      status: statuses[(floor * 3 + n) % statuses.length],
      lastCleanedAt: new Date("2026-12-16T09:00:00Z")
    });
  }
}
const insertedRooms = db.rooms.insertMany(roomDocs).insertedIds;
const roomIds = Object.values(insertedRooms);

const tiers = ["None", "Silver", "Gold", "Platinum"];
const guestDocs = [];
for (let i = 1; i <= 100; i++) {
  guestDocs.push({
    fullName: `Guest User ${i}`,
    email: `guest${i}@hoteltest.local`,
    phone: `+92-300-${String(1000000 + i).slice(1)}`,
    loyaltyTier: tiers[i % tiers.length],
    preferences: {
      highFloor: i % 2 === 0,
      pillows: i % 3 === 0 ? "Firm" : "Soft"
    },
    createdAt: new Date(2026, i % 11, (i % 27) + 1, 10, 0, 0)
  });
}
const insertedGuests = db.guests.insertMany(guestDocs).insertedIds;
const guestIds = Object.values(insertedGuests);

// 3. Seed 1,200 Reservations for realistic explain() benchmarking
const resStatuses = ["Pending", "Confirmed", "CheckedIn", "CheckedOut", "Cancelled", "NoShow"];
const resDocs = [];
for (let i = 1; i <= 1200; i++) {
  const roomIdx = i % roomIds.length;
  const guestIdx = i % guestIds.length;
  const roomObj = roomDocs[roomIdx];
  const nights = (i % 4) + 1;
  const dayOffset = Math.floor(i / 6) % 90;
  const checkIn = new Date(Date.UTC(2026, 9, 1 + dayOffset, 14, 0, 0));
  const checkOut = new Date(checkIn.getTime() + nights * 24 * 60 * 60 * 1000);
  const roomCharge = roomObj.baseRate * nights;
  const diningCharge = (i % 5 === 0) ? 4500.0 : 0.0;
  const totalAmount = roomCharge + diningCharge;
  const st = resStatuses[i % resStatuses.length];

  const payments = [];
  if (st === "CheckedOut" || st === "CheckedIn") {
    payments.push({
      method: (i % 2 === 0) ? "Card" : "Cash",
      amount: (st === "CheckedOut") ? totalAmount : Number((totalAmount * 0.5).toFixed(2)),
      paidAt: checkIn
    });
  }

  resDocs.push({
    bookingCode: `HTL-2026-${String(2000 + i)}`,
    guestId: guestIds[guestIdx],
    roomId: roomIds[roomIdx],
    checkIn,
    checkOut,
    guestsCount: Int32(Math.min(roomObj.maxOccupancy, (i % 3) + 1)),
    status: st,
    lineItems: [
      {
        description: `${roomObj.roomType} ${nights} Night(s)`,
        category: "RoomCharge",
        amount: roomCharge,
        addedAt: checkIn
      },
      ...(diningCharge > 0 ? [{
        description: "In-Room Dining",
        category: "Dining",
        amount: diningCharge,
        addedAt: checkIn
      }] : [])
    ],
    payments,
    totalAmount
  });
}
db.reservations.insertMany(resDocs);

// 4. Performance Benchmark BEFORE Indexing (COLLSCAN)
const targetRoomId = roomIds[2];
const qStart = new Date("2026-11-10T14:00:00Z");
const qEnd = new Date("2026-11-15T12:00:00Z");

const beforeExplain = db.reservations.find({
  roomId: targetRoomId,
  status: { $nin: ["Cancelled", "NoShow"] },
  checkIn: { $lt: qEnd },
  checkOut: { $gt: qStart }
}).explain("executionStats");

print("=== BEFORE INDEXING ===");
print("Winning Plan Stage:", beforeExplain.queryPlanner.winningPlan.stage);
print("Total Docs Examined:", beforeExplain.executionStats.totalDocsExamined);
print("Total Keys Examined:", beforeExplain.executionStats.totalKeysExamined);
print("Execution Time (ms):", beforeExplain.executionStats.executionTimeMillis);

// 5. Create Indexes
db.rooms.createIndex({ roomNumber: 1 }, { unique: true });
db.rooms.createIndex({ roomType: 1, status: 1 });
db.guests.createIndex({ email: 1 }, { unique: true });
db.reservations.createIndex({ bookingCode: 1 }, { unique: true });
db.reservations.createIndex({ roomId: 1, status: 1, checkIn: 1, checkOut: 1 });

// 6. Performance Benchmark AFTER Indexing (IXSCAN)
const afterExplain = db.reservations.find({
  roomId: targetRoomId,
  status: { $nin: ["Cancelled", "NoShow"] },
  checkIn: { $lt: qEnd },
  checkOut: { $gt: qStart }
}).explain("executionStats");

print("\n=== AFTER INDEXING ===");
print("Winning Plan Stage:", afterExplain.queryPlanner.winningPlan.inputStage ? afterExplain.queryPlanner.winningPlan.inputStage.stage : afterExplain.queryPlanner.winningPlan.stage);
print("Total Docs Examined:", afterExplain.executionStats.totalDocsExamined);
print("Total Keys Examined:", afterExplain.executionStats.totalKeysExamined);
print("Execution Time (ms):", afterExplain.executionStats.executionTimeMillis);

// 7. Validation & Duplicate Key Test Cases
print("\n=== VALIDATION & CONSTRAINT TESTS ===");
try {
  db.guests.insertOne({
    fullName: "Duplicate Guest",
    email: "guest1@hoteltest.local",
    phone: "+92-300-9999999",
    loyaltyTier: "Silver",
    createdAt: new Date()
  });
  print("ERROR: Duplicate email was unexpectedly allowed.");
} catch (err) {
  print("PASS (Duplicate Email Rejected):", err.code || err.message);
}

try {
  db.reservations.insertOne({
    bookingCode: "HTL-INVALID-999",
    guestId: guestIds[0],
    roomId: roomIds[0],
    checkIn: new Date("2026-12-20T14:00:00Z"),
    checkOut: new Date("2026-12-22T12:00:00Z"),
    status: "InvalidStatus",
    lineItems: [],
    totalAmount: -500.0
  });
  print("ERROR: Invalid reservation was unexpectedly allowed.");
} catch (err) {
  print("PASS (Schema Validation Rejected):", err.code || err.message);
}

// 8. Sample Aggregation Report
print("\n=== REVENUE BY ROOM TYPE ===");
const revenueReport = db.reservations.aggregate([
  { $match: { status: { $nin: ["Cancelled", "NoShow"] } } },
  {
    $lookup: {
      from: "rooms",
      localField: "roomId",
      foreignField: "_id",
      as: "room"
    }
  },
  { $unwind: "$room" },
  {
    $group: {
      _id: "$room.roomType",
      bookings: { $sum: 1 },
      grossRevenue: { $sum: "$totalAmount" }
    }
  },
  { $sort: { grossRevenue: -1 } }
]).toArray();
printjson(revenueReport);