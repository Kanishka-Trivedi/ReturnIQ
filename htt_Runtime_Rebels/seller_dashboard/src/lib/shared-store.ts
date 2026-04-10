// Shared Data Store - Cross-app data synchronization via Centralized Backend
// All three apps (ReturnIQ, Dropoff Store, Seller Dashboard) talk to the Render Backend
// This replaces the filesystem-based store for production deployment

export interface SharedReturn {
  id: string;
  return_id: string;
  order_id: string;
  customer_email: string;
  product_name: string;
  product_price: number;
  product_image?: string;
  return_reason: string;
  return_reason_category: string;
  brand_id: string;
  // AI analysis
  fraud_score: number;
  fraud_level: 'Low' | 'Medium' | 'High';
  recommended_action: string;
  confidence: number;
  ai_reasoning: string;
  damage_classification: string;
  sentiment_score: number;
  reason_image_mismatch: boolean;
  past_return_count: number;
  exchange_suggestion: {
    type: string;
    title: string;
    description: string;
    savings: number;
  } | null;
  refund_loss_prevented: number;
  risk_factors: Array<{
    category: string;
    label: string;
    score: number;
    severity: string;
    icon: string;
  }>;
  // Status tracking
  status: string;
  seller_status: string;
  refund_status: string;
  // Dropoff info
  dropoff_store_id?: string;
  dropoff_store_name?: string;
  dropoff_store_address?: string;
  qr_code?: string;
  // Kirana decision
  kirana_ai_decision?: string;
  kirana_ai_confidence?: number;
  kirana_condition?: string;
  kirana_refund_saved?: number;
  kirana_swap_available?: boolean;
  kirana_swap_product?: string;
  // Seller fields
  seller_notes?: string;
  rejection_reason?: string;
  condition_status?: string;
  trust_score?: number;
  // Timestamps
  created_at: string;
  updated_at: string;
  dropped_at?: string;
  inspected_at?: string;
  decided_at?: string;
  received_at?: string;
  verified_at?: string;
  refund_processed_at?: string;
  completed_at?: string;
}

export interface SharedDropoff {
  id: string;
  return_id: string;
  kirana_id: string;
  kirana_name: string;
  qr_code: string;
  status: string;
  product_name?: string;
  product_price?: number;
  customer_email?: string;
  commission_earned?: number;
  ai_decision?: string;
  ai_confidence?: number;
  refund_saved?: number;
  swap_available?: boolean;
  swap_product?: string;
  created_at: string;
  dropped_at?: string;
  decided_at?: string;
  pickup_at?: string;
  completed_at?: string;
}

export interface SharedEvent {
  id: string;
  type: string;
  return_id: string;
  source: string;
  data: Record<string, unknown>;
  timestamp: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// ─── Returns ─────────────────────────────────────────────────────────

export async function getAllReturns(): Promise<SharedReturn[]> {
  try {
    const res = await fetch(`${API_BASE}/api/returns`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch returns');
    return await res.json();
  } catch (e) {
    console.error('Error in getAllReturns:', e);
    return [];
  }
}

export async function getReturnById(id: string): Promise<SharedReturn | undefined> {
  try {
    const res = await fetch(`${API_BASE}/api/returns/${id}`, { cache: 'no-store' });
    if (!res.ok) return undefined;
    return await res.json();
  } catch (e) {
    console.error('Error in getReturnById:', e);
    return undefined;
  }
}

export async function addReturn(ret: SharedReturn): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/returns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ret)
    });
  } catch (e) {
    console.error('Error in addReturn:', e);
  }
}

export async function updateReturn(id: string, updates: Partial<SharedReturn>): Promise<SharedReturn | undefined> {
  try {
    const res = await fetch(`${API_BASE}/api/returns/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) return undefined;
    return await res.json();
  } catch (e) {
    console.error('Error in updateReturn:', e);
    return undefined;
  }
}

// ─── Dropoffs ────────────────────────────────────────────────────────

export async function getAllDropoffs(): Promise<SharedDropoff[]> {
  try {
    const res = await fetch(`${API_BASE}/api/dropoffs`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch dropoffs');
    return await res.json();
  } catch (e) {
    console.error('Error in getAllDropoffs:', e);
    return [];
  }
}

export async function getDropoffsByStore(kiranaId: string): Promise<SharedDropoff[]> {
  try {
    const res = await fetch(`${API_BASE}/api/dropoffs/store/${kiranaId}`, { cache: 'no-store' });
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('Error in getDropoffsByStore:', e);
    return [];
  }
}

export async function getDropoffByReturnId(returnId: string): Promise<SharedDropoff | undefined> {
  try {
    const dropoffs = await getAllDropoffs();
    return dropoffs.find(d => d.return_id === returnId);
  } catch (e) {
    return undefined;
  }
}

export async function addDropoff(dropoff: SharedDropoff): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/dropoffs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dropoff)
    });
  } catch (e) {
    console.error('Error in addDropoff:', e);
  }
}

export async function updateDropoff(id: string, updates: Partial<SharedDropoff>): Promise<SharedDropoff | undefined> {
  try {
    const res = await fetch(`${API_BASE}/api/dropoffs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) return undefined;
    return await res.json();
  } catch (e) {
    console.error('Error in updateDropoff:', e);
    return undefined;
  }
}

// ─── Events ──────────────────────────────────────────────────────────

export async function addEvent(event: Omit<SharedEvent, 'id' | 'timestamp'>): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event)
    });
  } catch (e) {
    console.error('Error in addEvent:', e);
  }
}

export async function getEventsSince(since: string): Promise<SharedEvent[]> {
  try {
    const res = await fetch(`${API_BASE}/api/events?since=${since}`, { cache: 'no-store' });
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error('Error in getEventsSince:', e);
    return [];
  }
}

export async function getLastUpdated(): Promise<string> {
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    const data = await res.json();
    return data.timestamp;
  } catch (e) {
    return new Date().toISOString();
  }
}
