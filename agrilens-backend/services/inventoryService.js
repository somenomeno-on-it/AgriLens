function inventoryDeduction(amount, counter) {
  return {
    initialQuantity: { $ifNull: ["$initialQuantity", "$quantity"] },
    quantity: { $subtract: ["$quantity", amount] },
    [counter]: { $add: [{ $ifNull: [`$${counter}`, 0] }, amount] },
  };
}

module.exports = { inventoryDeduction };
