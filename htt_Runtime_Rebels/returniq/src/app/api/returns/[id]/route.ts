import { NextRequest, NextResponse } from 'next/server';
import { updateReturnStatus } from '@/lib/mock-data';
import { updateReturn, addEvent } from '@/lib/shared-store';

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();
        const { status } = body;

        if (!status || !['approved', 'rejected', 'exchanged'].includes(status)) {
            return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        }

        const updated = updateReturnStatus(id, status);

        if (!updated) {
            return NextResponse.json({ error: 'Return request not found' }, { status: 404 });
        }

        // Sync to shared store
        try {
            const sellerStatus = status === 'approved' ? 'refund_approved'
                : status === 'rejected' ? 'refund_rejected'
                : status === 'exchanged' ? 'verified' : 'initiated';
            await updateReturn(id, {
                status,
                seller_status: sellerStatus,
                refund_status: status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending',
            });
            await addEvent({
                type: 'status_changed',
                return_id: id,
                source: 'returniq',
                data: { new_status: status },
            });
        } catch (e) {
            console.error('[SharedStore] Failed to sync status update:', e);
        }

        return NextResponse.json(updated);
    } catch (error) {
        console.error('Error updating return status:', error);
        return NextResponse.json({ error: 'Failed to update return request' }, { status: 500 });
    }
}
