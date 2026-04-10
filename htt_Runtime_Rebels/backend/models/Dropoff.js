const mongoose = require('mongoose');

const DropoffSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  return_id: { type: String, required: true },
  kirana_id: { type: String, required: true },
  kirana_name: { type: String, required: true },
  qr_code: { type: String, required: true },
  status: { type: String, default: 'pending' },
  product_name: { type: String },
  product_price: { type: Number },
  customer_email: { type: String },
  commission_earned: { type: Number, default: 0 },
  ai_decision: { type: String },
  ai_confidence: { type: Number },
  refund_saved: { type: Number, default: 0 },
  swap_available: { type: Boolean, default: false },
  swap_product: { type: String },
  created_at: { type: Date, default: Date.now },
  dropped_at: { type: Date },
  decided_at: { type: Date },
  pickup_at: { type: Date },
  completed_at: { type: Date }
});

module.exports = mongoose.model('Dropoff', DropoffSchema);
