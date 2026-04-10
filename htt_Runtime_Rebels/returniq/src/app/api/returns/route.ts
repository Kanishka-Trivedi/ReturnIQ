import { NextRequest, NextResponse } from 'next/server';
import { getReturnRequests, addReturnRequest, getDashboardStats } from '@/lib/mock-data';
import { analyzeReturn } from '@/lib/ai-engine';
import { ReturnReasonCategory } from '@/types';
import { generateId } from '@/lib/utils';
import { addReturn, addEvent, getAllReturns } from '@/lib/shared-store';

export async function GET(request: NextRequest) {
    const brandId = request.nextUrl.searchParams.get('brandId') || undefined;
    const returns = getReturnRequests(brandId);
    const stats = getDashboardStats(brandId);
    return NextResponse.json({ returns, stats });
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { order_id, customer_email, product_name, product_price, return_reason, return_reason_category, order_date, image_url, image_base64, brand_id, is_video } = body;

        if (!order_id || !customer_email || !return_reason || !return_reason_category) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        const aiResult = await analyzeReturn({
            reasonCategory: return_reason_category as ReturnReasonCategory,
            reasonText: return_reason,
            productPrice: product_price || 0,
            orderDate: order_date || new Date().toISOString(),
            hasImage: !!image_url,
            customerEmail: customer_email,
            productName: product_name || 'Unknown Product',
            imageBase64: image_base64,
            isVideo: !!is_video,
        });

        const returnId = generateId();
        const now = new Date().toISOString();

        const newReturn = {
            id: returnId,
            order_id, customer_email,
            product_name: product_name || 'Unknown Product',
            product_price: product_price || 0,
            return_reason, return_reason_category,
            image_url: image_url || null,
            video_url: is_video ? (image_url || 'https://www.w3schools.com/html/mov_bbb.mp4') : undefined,
            fraud_score: aiResult.fraudScore, fraud_level: aiResult.fraudLevel,
            recommended_action: aiResult.recommendedAction,
            confidence: aiResult.confidence,
            ai_reasoning: aiResult.reasoning,
            status: 'pending' as const,
            created_at: now,
            brand_id: brand_id || 'brand-urbanstyle',
            damage_classification: aiResult.damageClassification,
            sentiment_score: aiResult.sentimentScore,
            reason_image_mismatch: aiResult.reasonImageMismatch,
            past_return_count: aiResult.pastReturnCount,
            exchange_suggestion: aiResult.exchangeSuggestion,
            refund_loss_prevented: aiResult.refundLossPrevented,
            risk_factors: aiResult.riskFactors,
            resale_item: aiResult.resaleItem,
        };

        addReturnRequest(newReturn);

        // ─── Sync to shared store (visible to Seller Dashboard & Dropoff Store) ───
        try {
            await addReturn({
                id: returnId,
                return_id: returnId,
                order_id,
                customer_email,
                product_name: product_name || 'Unknown Product',
                product_price: product_price || 0,
                product_image: image_url || undefined,
                return_reason,
                return_reason_category,
                brand_id: brand_id || 'brand-urbanstyle',
                fraud_score: aiResult.fraudScore,
                fraud_level: aiResult.fraudLevel,
                recommended_action: aiResult.recommendedAction,
                confidence: aiResult.confidence,
                ai_reasoning: aiResult.reasoning,
                damage_classification: aiResult.damageClassification,
                sentiment_score: aiResult.sentimentScore,
                reason_image_mismatch: aiResult.reasonImageMismatch,
                past_return_count: aiResult.pastReturnCount,
                exchange_suggestion: aiResult.exchangeSuggestion,
                refund_loss_prevented: aiResult.refundLossPrevented,
                risk_factors: aiResult.riskFactors,
                status: 'pending',
                seller_status: 'initiated',
                refund_status: 'pending',
                trust_score: Math.max(0, 100 - aiResult.fraudScore),
                created_at: now,
                updated_at: now,
            });

            await addEvent({
                type: 'return_created',
                return_id: returnId,
                source: 'returniq',
                data: {
                    product_name: product_name || 'Unknown Product',
                    product_price: product_price || 0,
                    customer_email,
                    recommended_action: aiResult.recommendedAction,
                    fraud_level: aiResult.fraudLevel,
                },
            });
        } catch (e) {
            console.error('[SharedStore] Failed to sync return:', e);
        }

        return NextResponse.json(newReturn, { status: 201 });
    } catch (error) {
        console.error('Error creating return:', error);
        return NextResponse.json({ error: 'Failed to create return' }, { status: 500 });
    }
}
