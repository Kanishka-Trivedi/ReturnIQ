// API Route for Individual Return Operations
// Handles status updates, verification, and refund processing
// Syncs seller actions to shared store for cross-app live updates

import { NextRequest, NextResponse } from 'next/server';
import { ReturnItem, StatusChangeEvent, ConditionStatusType } from '@/types';
import { mockReturns } from '@/data/mockData';
import { ReturnEventSystem } from '@/services/returnService';
import { updateReturn, addEvent, getReturnById } from '@/lib/shared-store';

let returnsStore = [...mockReturns];

// GET /api/returns/[id] - Get single return
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  // Check local mock store first, then shared store
  let returnItem = returnsStore.find(r => r.return_id === id);
  
  if (!returnItem) {
    // Try shared store
    try {
      const shared = await getReturnById(id);
      if (shared) {
        returnItem = {
          return_id: shared.id || shared.return_id,
          order_id: shared.order_id,
          user_id: shared.customer_email,
          seller_id: shared.brand_id || 'brand-urbanstyle',
          product_id: shared.order_id,
          product_name: shared.product_name,
          product_price: shared.product_price,
          dropoff_store_id: shared.dropoff_store_id || 'store_pending',
          dropoff_store_name: shared.dropoff_store_name || 'Pending',
          qr_code_id: 'QR-SHARED',
          status: (shared.seller_status || 'initiated') as any,
          trust_score: shared.trust_score || Math.max(0, 100 - shared.fraud_score),
          condition_status: (shared.condition_status || 'new') as any,
          refund_status: (shared.refund_status || 'pending') as any,
          return_reason: shared.return_reason,
          user_comment: shared.return_reason,
          seller_notes: shared.seller_notes || '',
          rejection_reason: shared.rejection_reason || '',
          created_at: shared.created_at,
          updated_at: shared.updated_at,
          collected_at: shared.dropped_at,
          received_at: shared.received_at,
          verified_at: shared.verified_at,
          refund_processed_at: shared.refund_processed_at,
          ai_analysis: shared.ai_reasoning || '',
          fraud_level: shared.fraud_level,
          risk_factors: shared.risk_factors?.map(rf => ({ category: rf.category, label: rf.label, score: rf.score, severity: rf.severity })) || [],
          exchange_suggestion: shared.exchange_suggestion || null,
          refund_loss_prevented: shared.refund_loss_prevented || 0,
        };
      }
    } catch (e) {
      console.error('[Returns API] Failed to read shared store:', e);
    }
  }
  
  if (!returnItem) {
    return NextResponse.json(
      { error: 'Return not found' },
      { status: 404 }
    );
  }
  
  return NextResponse.json(returnItem);
}

// PATCH /api/returns/[id]/status - Update return status
// This is the central endpoint used by both seller_dashboard and dropoff_store
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { status, changed_by, metadata } = body;
    
    const returnIndex = returnsStore.findIndex(r => r.return_id === id);
    
    let previousStatus = 'initiated';
    const now = new Date().toISOString();
    
    if (returnIndex >= 0) {
      previousStatus = returnsStore[returnIndex].status;
      
      // Update the return
      returnsStore[returnIndex] = {
        ...returnsStore[returnIndex],
        status,
        updated_at: now,
        ...metadata,
      };
      
      // Set timestamp fields based on status
      if (status === 'seller_received') {
        returnsStore[returnIndex].received_at = now;
      } else if (status === 'verified') {
        returnsStore[returnIndex].verified_at = now;
      } else if (status === 'refund_approved') {
        returnsStore[returnIndex].refund_processed_at = now;
        returnsStore[returnIndex].refund_status = 'approved';
      } else if (status === 'refund_rejected') {
        returnsStore[returnIndex].refund_status = 'rejected';
        if (metadata?.rejection_reason) {
          returnsStore[returnIndex].rejection_reason = metadata.rejection_reason;
        }
      } else if (status === 'fraud_flagged') {
        returnsStore[returnIndex].refund_status = 'rejected';
        if (metadata?.fraud_reason) {
          returnsStore[returnIndex].seller_notes = `FRAUD: ${metadata.fraud_reason}`;
        }
      }
    }
    
    // ─── Sync to shared store ───
    try {
      const sharedUpdates: Record<string, any> = {
        seller_status: status,
        seller_notes: metadata?.seller_notes || metadata?.fraud_reason ? `FRAUD: ${metadata.fraud_reason}` : undefined,
        rejection_reason: metadata?.rejection_reason,
        condition_status: metadata?.condition_status,
      };

      if (status === 'seller_received') {
        sharedUpdates.received_at = now;
      } else if (status === 'verified') {
        sharedUpdates.verified_at = now;
      } else if (status === 'refund_approved') {
        sharedUpdates.refund_processed_at = now;
        sharedUpdates.refund_status = 'approved';
        sharedUpdates.status = 'approved';
      } else if (status === 'refund_rejected') {
        sharedUpdates.refund_status = 'rejected';
        sharedUpdates.status = 'rejected';
      } else if (status === 'fraud_flagged') {
        sharedUpdates.refund_status = 'rejected';
        sharedUpdates.status = 'rejected';
      }

      // Clean undefined values
      Object.keys(sharedUpdates).forEach(key => {
        if (sharedUpdates[key] === undefined) delete sharedUpdates[key];
      });

      await updateReturn(id, sharedUpdates);

      await addEvent({
        type: 'seller_action',
        return_id: id,
        source: 'seller_dashboard',
        data: {
          action: metadata?.action || status,
          new_status: status,
          previous_status: previousStatus,
          changed_by: changed_by || 'seller',
        },
      });
    } catch (e) {
      console.error('[Returns API] Failed to sync to shared store:', e);
    }
    
    const updatedReturn = returnIndex >= 0 ? returnsStore[returnIndex] : { return_id: id, status };
    
    // Emit event for real-time sync within this app
    const event: StatusChangeEvent = {
      return_id: id,
      previous_status: previousStatus as any,
      new_status: status,
      changed_by: changed_by || 'seller',
      timestamp: now,
      metadata,
    };
    
    ReturnEventSystem.emit('status:changed', event);
    
    return NextResponse.json(updatedReturn);
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to update status' },
      { status: 500 }
    );
  }
}

// PUT /api/returns/[id] - Update seller notes
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { seller_notes } = body;
    
    const returnIndex = returnsStore.findIndex(r => r.return_id === id);
    
    if (returnIndex >= 0) {
      returnsStore[returnIndex] = {
        ...returnsStore[returnIndex],
        seller_notes,
        updated_at: new Date().toISOString(),
      };
      
      return NextResponse.json(returnsStore[returnIndex]);
    }

    // Try updating in shared store
    try {
      await updateReturn(id, { seller_notes });
    } catch (e) {
      console.error('[Returns API] Failed to update notes in shared store:', e);
    }
    
    return NextResponse.json({ return_id: id, seller_notes });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to update notes' },
      { status: 500 }
    );
  }
}
