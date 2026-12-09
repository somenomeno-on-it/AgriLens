const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const { inventoryDeduction } = require("../services/inventoryService");
const Listing = require("../models/Listing");
const Order = require("../models/Order");
const Customer = require("../models/Customer");
const {
  createNewOrderNotificationForFarmer,
  notifyCustomerOrderUpdate,
} = require("../services/notificationService");

// ─── Customer: place a new order ─────────────────────────────────────────────
async function placeOrder(req, res) {
  try {
    const { listingId, orderedQty, customerContact } = req.body;

    const qty = Number(orderedQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res
        .status(400)
        .json({ message: "orderedQty must be a number greater than 0" });
    }

    const phone = typeof customerContact?.phone === "string" ? customerContact.phone.trim() : "";
    const address = typeof customerContact?.address === "string" ? customerContact.address.trim() : "";
    if (!phone || !address) {
      return res.status(400).json({
        message: "customerContact.phone and customerContact.address are required",
      });
    }

    if (!mongoose.isObjectIdOrHexString(listingId)) {
      return res.status(404).json({ message: "Listing not found" });
    }

    const listing = await Listing.findOne({
      _id: listingId,
      status: "approved",
      isRemoved: { $ne: true },
    }).lean();

    if (!listing || !(await FarmerProfile.exists({
      userId: listing.farmerId,
      isSuspended: { $ne: true },
    }))) {
      return res.status(404).json({ message: "Listing not found" });
    }

    const [commitment] = await Order.aggregate([
      {
        $match: {
          listingId: listing._id,
          status: { $nin: ["delivered", "rejected"] },
        },
      },
      { $group: { _id: null, total: { $sum: "$orderedQty" } } },
    ]);
    const available = Number(listing.quantity) - Number(commitment?.total || 0);

    if (available <= 0) {
      return res.status(400).json({ message: "Listing is out of stock" });
    }

    if (qty > available) {
      return res.status(400).json({
        message: `orderedQty exceeds remaining quantity (${available})`,
      });
    }

    const order = await Order.create({
      customerId: req.user.id,
      listingId: listing._id,
      farmerId: listing.farmerId,
      produceName: listing.cropType,
      orderedQty: qty,
      unit: listing.unit,
      priceAtOrder: listing.pricePerUnit,
      customerContact: { phone, address },
      status: "pending",
      statusHistory: [{ status: "pending", changedAt: new Date() }],
    });

    try {
      await createNewOrderNotificationForFarmer({
        farmerUserId: listing.farmerId,
        produceName: listing.cropType,
        orderedQty: qty,
        unit: listing.unit,
        customerPhone: phone,
        customerAddress: address,
        listingId: listing._id,
      });
    } catch (notifyErr) {
      // Do not fail order placement if notification creation fails.
    }

    return res.status(201).json(order);
  } catch (err) {
    return res.status(500).json({ message: "Failed to place order" });
  }
}

// ─── Customer: list all own orders ───────────────────────────────────────────
async function getCustomerOrders(req, res) {
  try {
    const customerId = req.user.id; // always from JWT

    const orders = await Order.find({ customerId })
      .sort({ createdAt: -1 })
      .lean();

    // Enrich each order with farmName and district from the listing
    const listingIds = [...new Set(orders.map((o) => String(o.listingId)))];
    const listings = await Listing.find({ _id: { $in: listingIds } })
      .populate("farmId", "name location")
      .lean();

    const listingMap = {};
    for (const l of listings) {
      listingMap[String(l._id)] = l;
    }

    const enriched = orders.map((o) => {
      const listing = listingMap[String(o.listingId)] || {};
      const farm = listing.farmId || {};
      return {
        _id: o._id,
        produceName: o.produceName,
        orderedQty: o.orderedQty,
        unit: o.unit,
        priceAtOrder: o.priceAtOrder,
        farmName: farm.name || "",
        district: farm.location?.district || "",
        status: o.status,
        statusHistory: o.statusHistory,
        farmerNote: o.farmerNote,
        createdAt: o.createdAt,
      };
    });

    return res.json(enriched);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch orders" });
  }
}

// ─── Customer: single order detail ───────────────────────────────────────────
async function getCustomerOrderById(req, res) {
  try {
    const { id } = req.params;
    const order = await Order.findById(id).lean();

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Ownership check
    if (String(order.customerId) !== String(req.user.id)) {
      return res.status(403).json({ message: "Access denied" });
    }

    // Enrich with farm info
    const listing = await Listing.findById(order.listingId)
      .populate("farmId", "name location")
      .lean();
    const farm = listing?.farmId || {};

    return res.json({
      ...order,
      farmName: farm.name || "",
      district: farm.location?.district || "",
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch order" });
  }
}

// ─── Farmer: paginated order inbox ───────────────────────────────────────────
async function getFarmerOrders(req, res) {
  try {
    // farmerId always from JWT — never trust the :id param for security
    const farmerId = req.user.id;

    const { status, page = 1 } = req.query;
    const PAGE_SIZE = 20;
    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const skip = (pageNumber - 1) * PAGE_SIZE;

    const filter = { farmerId };
    if (status) filter.status = status;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(PAGE_SIZE)
        .lean(),
      Order.countDocuments(filter),
    ]);

    // Enrich with customer name from Customer collection
    const customerIds = [...new Set(orders.map((o) => String(o.customerId)))];
    const customers = await Customer.find({ userId: { $in: customerIds } })
      .select("userId name phone")
      .lean();

    const customerMap = {};
    for (const c of customers) {
      customerMap[String(c.userId)] = c;
    }

    const enriched = orders.map((o) => {
      const cust = customerMap[String(o.customerId)] || {};
      return {
        ...o,
        customerName: cust.name || "—",
        customerPhone: o.customerContact?.phone || cust.phone || "—",
        deliveryAddress: o.customerContact?.address || "—",
      };
    });

    return res.json({
      orders: enriched,
      total,
      page: pageNumber,
      pages: Math.ceil(total / PAGE_SIZE),
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch farmer orders" });
  }
}

// ─── Farmer / Admin: update order status ─────────────────────────────────────
const ORDER_STATUSES = ["pending", "confirmed", "packaging", "out_for_delivery", "delivered", "rejected"];
const UPDATABLE_STATUSES = ORDER_STATUSES.slice(1);

async function deductDeliveredStock(order) {
  // Persist the deduction and its order ID together so simultaneous requests and retries
  // cannot deduct twice, even if the order write fails after inventory has been updated.
  const amount = { $min: ["$quantity", order.orderedQty] };
  await Listing.updateOne(
    { _id: order.listingId, fulfilledOrderIds: { $ne: order._id } },
    [{
      $set: {
        ...inventoryDeduction(amount, "soldQuantity"),
        fulfilledOrderIds: { $concatArrays: [{ $ifNull: ["$fulfilledOrderIds", []] }, [order._id]] },
      },
    }]
  );
}

async function updateOrderStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, farmerNote } = req.body;

    if (!UPDATABLE_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${UPDATABLE_STATUSES.join(", ")}`,
      });
    }

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(404).json({ message: "Order not found" });
    }
    const current = await Order.findById(id).select("+deliveryPending").lean();
    if (!current) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (req.user.role === "farmer" && current.farmerId !== req.user.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    const { deliveryPending, ...currentOrder } = current;
    if (status === current.status) return res.json(currentOrder);

    if ((deliveryPending && status !== "delivered") ||
        ORDER_STATUSES.indexOf(current.status) >= ORDER_STATUSES.indexOf(status) ||
        current.status === "delivered") {
      return res.status(409).json({ message: "This order can no longer move to that status" });
    }

    const filter = { _id: id, status: current.status, deliveryPending: { $ne: true } };
    if (status === "delivered") {
      if (!deliveryPending) {
        const claim = await Order.updateOne(filter, { $set: { deliveryPending: true } });
        if (!claim.modifiedCount) {
          return res.status(409).json({ message: "The order changed. Refresh and try again." });
        }
      }
      await deductDeliveredStock(current);
      filter.deliveryPending = true;
    }

    const updates = { status };
    if (status === "rejected" && farmerNote !== undefined) {
      updates.farmerNote = String(farmerNote).trim();
    }
    const order = await Order.findOneAndUpdate(filter, {
      $set: updates,
      $unset: { deliveryPending: 1 },
      $push: { statusHistory: { status, changedAt: new Date() } },
    }, { new: true });

    if (!order) {
      const latest = await Order.findById(id);
      if (latest?.status === status) return res.json(latest);
      return res.status(409).json({ message: "The order changed. Refresh and try again." });
    }

    // Notify the customer
    try {
      await notifyCustomerOrderUpdate({
        customerUserId: order.customerId,
        status,
        produceName: order.produceName,
        orderedQty: order.orderedQty,
        unit: order.unit,
      });
    } catch (_) {
      // Notification failure must not break the status update
    }

    return res.json(order);
  } catch (err) {
    return res.status(500).json({ message: "Failed to update order status" });
  }
}

module.exports = {
  placeOrder,
  getCustomerOrders,
  getCustomerOrderById,
  getFarmerOrders,
  updateOrderStatus,
};
