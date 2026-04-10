const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  type: { 
    type: String, 
    required: true,
    enum: ['return_created', 'return_updated', 'dropoff_created', 'dropoff_scanned', 'status_changed', 'seller_action', 'exchange_requested']
  },
  return_id: { type: String, required: true },
  source: { 
    type: String, 
    required: true,
    enum: ['returniq', 'dropoff_store', 'seller_dashboard']
  },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Event', EventSchema);
