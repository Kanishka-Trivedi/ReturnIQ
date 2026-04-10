import { NextRequest, NextResponse } from 'next/server';
import { updateReturn, updateDropoff, addDropoff, addEvent, getReturnById, getDropoffByReturnId } from '@/lib/shared-store';

// POST /api/scan - Kirana partner scans QR / enters return ID
// Updates shared store so seller dashboard + ReturnIQ see the change live
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { returnId, kiranaId, kiranaName, productName, productPrice, customerEmail } = body;

    if (!returnId) {
      return NextResponse.json({ error: 'Return ID required' }, { status: 400 });
    }

    // Check if return exists in shared store
    const existingReturn = await getReturnById(returnId);
    const existingDropoff = await getDropoffByReturnId(returnId);

    // Simulate AI inspection
    await new Promise(resolve => setTimeout(resolve, 300));

    const reasonLower = (existingReturn?.return_reason || '').toLowerCase();
    let aiDecision = 'Refund';
    let confidence = 88;
    let refundSaved = 0;
    let swapAvailable = false;
    let swapProduct = '';
    let condition = 'Good';

    const actualPrice = existingReturn?.product_price || productPrice || 3999;
    const actualProductName = existingReturn?.product_name || productName || 'Product';

    if (reasonLower.includes('size') || reasonLower.includes('fit') || reasonLower.includes('small') || reasonLower.includes('large')) {
      aiDecision = 'Exchange';
      confidence = 94;
      refundSaved = Math.round(actualPrice * 0.85);
      swapAvailable = true;
      swapProduct = `${actualProductName} (different size)`;
      condition = 'Like New';
    } else if (reasonLower.includes('mind') || reasonLower.includes('changed')) {
      aiDecision = 'Resale';
      confidence = 91;
      refundSaved = Math.round(actualPrice * 0.70);
      condition = 'Like New';
    } else if (reasonLower.includes('damaged') || reasonLower.includes('defective')) {
      aiDecision = 'Refund';
      confidence = 96;
      condition = 'Damaged';
    } else if (reasonLower.includes('wrong') || reasonLower.includes('different')) {
      aiDecision = 'Exchange';
      confidence = 92;
      refundSaved = Math.round(actualPrice * 0.90);
      swapAvailable = true;
      swapProduct = `Correct ${actualProductName}`;
      condition = 'Good';
    } else {
      aiDecision = 'Exchange';
      confidence = 87;
      refundSaved = Math.round(actualPrice * 0.80);
      swapAvailable = true;
      swapProduct = `${actualProductName} (replacement)`;
    }

    const now = new Date().toISOString();
    const commission = Math.round(actualPrice * 0.015);
    const dropoffId = existingDropoff?.id || `KD-${Date.now().toString(36).toUpperCase()}`;

    // Update shared store — return
    await updateReturn(returnId, {
      status: 'decided',
      seller_status: 'collected',
      kirana_ai_decision: aiDecision,
      kirana_ai_confidence: confidence,
      kirana_condition: condition,
      kirana_refund_saved: refundSaved,
      kirana_swap_available: swapAvailable,
      kirana_swap_product: swapProduct || undefined,
      dropped_at: now,
      inspected_at: now,
      decided_at: now,
      dropoff_store_id: kiranaId || existingReturn?.dropoff_store_id,
      dropoff_store_name: kiranaName || existingReturn?.dropoff_store_name,
      condition_status: condition === 'Like New' ? 'like_new' : condition === 'Good' ? 'good' : condition === 'Damaged' ? 'damaged' : 'new',
    });

    // Update or create dropoff in shared store
    if (existingDropoff) {
      await updateDropoff(existingDropoff.id, {
        status: 'decided',
        ai_decision: aiDecision,
        ai_confidence: confidence,
        refund_saved: refundSaved,
        swap_available: swapAvailable,
        swap_product: swapProduct || undefined,
        dropped_at: now,
        decided_at: now,
        product_name: actualProductName,
        product_price: actualPrice,
        customer_email: customerEmail || existingReturn?.customer_email,
        commission_earned: commission,
      });
    } else {
      await addDropoff({
        id: dropoffId,
        return_id: returnId,
        kirana_id: kiranaId || 'KS-001',
        kirana_name: kiranaName || 'Store',
        qr_code: '',
        status: 'decided',
        ai_decision: aiDecision,
        ai_confidence: confidence,
        refund_saved: refundSaved,
        swap_available: swapAvailable,
        swap_product: swapProduct || undefined,
        product_name: actualProductName,
        product_price: actualPrice,
        customer_email: customerEmail || existingReturn?.customer_email,
        commission_earned: commission,
        created_at: now,
        dropped_at: now,
        decided_at: now,
      });
    }

    // Add event for live updates
    await addEvent({
      type: 'dropoff_scanned',
      return_id: returnId,
      source: 'dropoff_store',
      data: {
        dropoff_id: dropoffId,
        kirana_id: kiranaId,
        ai_decision: aiDecision,
        condition,
        confidence,
        refund_saved: refundSaved,
        product_name: actualProductName,
        commission: commission,
      },
    });

    if (aiDecision === 'Exchange') {
      await addEvent({
        type: 'exchange_requested',
        return_id: returnId,
        source: 'dropoff_store',
        data: {
          product_name: actualProductName,
          swap_product: swapProduct,
          customer_email: customerEmail || existingReturn?.customer_email,
        },
      });
    }

    return NextResponse.json({
      success: true,
      dropoffId,
      returnId,
      status: 'decided',
      inspection: {
        condition,
        fraudRisk: 'Low',
        aiDecision,
        confidence,
        refundSaved,
        resellable: condition === 'Like New' || condition === 'Good',
      },
      swap: swapAvailable ? {
        available: true,
        product: swapProduct,
        message: 'Instant swap available at this kirana!',
      } : null,
      product: {
        name: actualProductName,
        price: actualPrice,
        customer_email: customerEmail || existingReturn?.customer_email,
      },
      commission,
    });
  } catch (error) {
    console.error('[Scan API] Error:', error);
    return NextResponse.json({ error: 'Scan processing failed' }, { status: 500 });
  }
}
