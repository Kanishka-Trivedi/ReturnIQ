const mongoose = require('mongoose');

const ReturnSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  return_id: { type: String, required: true },
  order_id: { type: String, required: true },
  customer_email: { type: String, required: true },
  product_name: { type: String, required: true },
  product_price: { type: Number, required: true },
  product_image: { type: String },
  return_reason: { type: String, required: true },
  return_reason_category: { type: String, required: true },
  brand_id: { type: String, required: true },
  
  // AI analysis
  fraud_score: { type: Number, default: 0 },
  fraud_level: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Low' },
  recommended_action: { type: String },
  confidence: { type: Number },
  ai_reasoning: { type: String },
  damage_classification: { type: String },
  sentiment_score: { type: Number },
  reason_image_mismatch: { type: Boolean, default: false },
  past_return_count: { type: Number, default: 0 },
  
  exchange_suggestion: {
    type: { type: String },
    title: { type: String },
    description: { type: String },
    savings: { type: Number }
  },
  
  refund_loss_prevented: { type: Number, default: 0 },
  
  risk_factors: [{
    category: String,
    label: String,
    score: Number,
    severity: String,
    icon: String
  }],
  
  // Status tracking
  status: { type: String, default: 'pending' },
  seller_status: { type: String, default: 'initiated' },
  refund_status: { type: String, default: 'pending' },
  
  // Dropoff info
  dropoff_store_id: { type: String },
  dropoff_store_name: { type: String },
  dropoff_store_address: { type: String },
  qr_code: { type: String },
  
  // Kirana decision
  kirana_ai_decision: { type: String },
  kirana_ai_confidence: { type: Number },
  kirana_condition: { type: String },
  kirana_refund_saved: { type: Number },
  kirana_swap_available: { type: Boolean },
  kirana_swap_product: { type: String },
  
  // Seller fields
  seller_notes: { type: String },
  rejection_reason: { type: String },
  condition_status: { type: String },
  trust_score: { type: Number },
  
  // Timestamps
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  dropped_at: { type: Date },
  inspected_at: { type: Date },
  decided_at: { type: Date },
  received_at: { type: Date },
  verified_at: { type: Date },
  refund_processed_at: { type: Date },
  completed_at: { type: Date }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

module.exports = mongoose.model('Return', ReturnSchema);
