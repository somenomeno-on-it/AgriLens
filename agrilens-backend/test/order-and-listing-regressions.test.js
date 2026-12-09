const assert = require("node:assert/strict");
const { test } = require("node:test");
const { Types } = require("mongoose");
const { updateOrderStatus } = require("../controllers/orderController");
const { updateInventory } = require("../controllers/produceController");
const { getPublicListings } = require("../controllers/marketplaceController");
const { getPendingListing } = require("../controllers/verificationController");
const { verifyAgentRegion } = require("../middleware/agentRegionGuard");
const { assignedFarmFilter, normalizeAgentRegions } = require("../middleware/regionScope");
const Farm = require("../models/Farm");
const FarmerProfile = require("../models/FarmerProfile");
const Listing = require("../models/Listing");
const Notification = require("../models/Notification");
const Order = require("../models/Order");
const Produce = require("../models/Produce");

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
  };
}

test("agent scope uses both region names and pending detail uses the scoped listing", async (t) => {
  const farmId = new Types.ObjectId();
  const listing = { _id: new Types.ObjectId(), farmId, status: "pending" };
  const regions = normalizeAgentRegions([{ district: " Narayanganj ", upazila: "Sadar (North)" }]);
  const req = { params: { id: listing._id.toString() }, user: { regions } };
  const [{ "location.district": district, "location.upazila": upazila }] =
    assignedFarmFilter(regions).$or;

  assert.ok(district.test("Narayanganj"));
  assert.ok(upazila.test(" Sadar (North) "));
  assert.ok(!district.test("Dhaka"));
  assert.ok(!upazila.test("Sadar North"));

  t.mock.method(Listing, "findById", async () => listing);
  const findFarm = t.mock.method(Farm, "exists", async () => null);
  const denied = response();
  await verifyAgentRegion(req, denied, () => assert.fail("out-of-region request reached handler"));
  assert.equal(denied.statusCode, 403);
  assert.deepEqual(findFarm.mock.calls[0].arguments[0], { _id: farmId, ...assignedFarmFilter(regions) });

  findFarm.mock.mockImplementation(async () => ({ _id: farmId }));
  const allowed = response();
  await verifyAgentRegion(req, allowed, () => getPendingListing(req, allowed));
  assert.equal(allowed.payload, listing);
});

test("failed delivery completion can be retried without deducting inventory twice", async (t) => {
  const order = {
    _id: new Types.ObjectId(), listingId: new Types.ObjectId(),
    farmerId: "farmer", customerId: "customer", status: "out_for_delivery",
    produceName: "Rice", orderedQty: 2, unit: "kg", statusHistory: [],
  };
  const req = {
    params: { id: order._id.toString() },
    user: { id: order.farmerId, role: "farmer" },
    body: { status: "delivered" },
  };

  t.mock.method(Order, "findById", () => ({ select: () => ({ lean: async () => ({ ...order }) }) }));
  t.mock.method(Order, "updateOne", async (filter, updates) => {
    assert.deepEqual(filter.deliveryPending, { $ne: true });
    Object.assign(order, updates.$set);
    return { modifiedCount: 1 };
  });
  const recorded = new Set();
  let quantity = 5;
  t.mock.method(Listing, "updateOne", async (filter, update) => {
    const key = filter.fulfilledOrderIds.$ne;
    assert.equal(key, order._id);
    const changes = update[0].$set;
    assert.deepEqual(changes.quantity, { $subtract: ["$quantity", { $min: ["$quantity", 2] }] });
    assert.equal(changes.fulfilledOrderIds.$concatArrays[1][0], key);
    if (!recorded.has(key)) {
      quantity -= Math.min(quantity, order.orderedQty);
      recorded.add(key);
    }
  });
  let fail = true;
  t.mock.method(Order, "findOneAndUpdate", async (filter, updates) => {
    assert.equal(filter.deliveryPending, true);
    if (fail) throw new Error("Order write unavailable");
    Object.assign(order, updates.$set);
    delete order.deliveryPending;
    order.statusHistory.push(updates.$push.statusHistory);
    return { ...order };
  });
  const notify = t.mock.method(Notification, "create", async () => ({}));

  const first = response();
  await updateOrderStatus(req, first);
  assert.equal(first.statusCode, 500);
  assert.equal(order.status, "out_for_delivery");
  assert.equal(quantity, 3);

  fail = false;
  const retry = response();
  await updateOrderStatus(req, retry);
  assert.equal(retry.statusCode, 200);
  assert.equal(retry.payload.status, "delivered");

  await updateOrderStatus(req, response());
  const reject = response();
  await updateOrderStatus({ ...req, body: { status: "rejected" } }, reject);
  assert.equal(reject.statusCode, 409);
  assert.equal(quantity, 3);
  assert.equal(order.statusHistory.length, 1);
  assert.equal(notify.mock.callCount(), 1);
});

test("inventory refuses a deduction when the conditional stock update does not match", async (t) => {
  const req = {
    params: { listingId: new Types.ObjectId().toString() },
    user: { id: "farmer" },
    body: { amount: 4, type: "reserved" },
  };
  const update = t.mock.method(Produce, "findOneAndUpdate", () => ({ lean: async () => null }));
  t.mock.method(Produce, "exists", async () => ({ _id: req.params.listingId }));

  const res = response();
  await updateInventory(req, res);
  assert.equal(res.statusCode, 400);
  const [filter, pipeline] = update.mock.calls[0].arguments;
  assert.deepEqual(filter.quantity, { $gte: 4 });
  assert.equal(filter.farmerId, req.user.id);
  assert.deepEqual(pipeline[0].$set.reservedQuantity, { $add: [{ $ifNull: ["$reservedQuantity", 0] }, 4] });
});

test("marketplace hides suspended and missing farmer profiles before pagination", async (t) => {
  const listings = ["suspended", "missing", "active"].map((farmerId) => ({
    _id: farmerId, farmerId, cropType: "Rice", quantity: 3,
  }));
  t.mock.method(Listing, "find", () => ({
    populate: () => ({ sort: () => ({ lean: async () => listings }) }),
  }));
  t.mock.method(FarmerProfile, "find", () => ({
    select: () => ({ lean: async () => [
      { userId: "active", verifiedBadge: true },
      { userId: "suspended", isSuspended: true },
    ] }),
  }));
  const res = response();
  await getPublicListings({ query: { limit: "1" } }, res);
  assert.equal(res.payload.total, 1);
  assert.equal(res.payload.listings[0].id, "active");
  assert.equal(res.payload.listings[0].farmerBadge, true);
});
