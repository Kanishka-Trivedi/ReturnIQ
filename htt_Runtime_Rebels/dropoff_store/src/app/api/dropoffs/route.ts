import { NextRequest, NextResponse } from 'next/server';
import { getAllDropoffs, getDropoffsByStore, getAllReturns } from '@/lib/shared-store';

// GET /api/dropoffs?kiranaId=KS-001
// Fetch dropoffs from shared store for the kirana partner dashboard
export async function GET(request: NextRequest) {
  const kiranaId = request.nextUrl.searchParams.get('kiranaId') || '';

  try {
    let dropoffs = kiranaId ? await getDropoffsByStore(kiranaId) : await getAllDropoffs();

    // Also find returns that have this kirana selected but haven't been dropped off yet
    const returns = await getAllReturns();
    const pendingReturns = returns.filter(
      r => r.dropoff_store_id === kiranaId && (r.status === 'dropoff_selected' || r.status === 'pending')
    );

    return NextResponse.json({
      dropoffs,
      pendingReturns,
      total: dropoffs.length,
      pending: dropoffs.filter(d => d.status === 'pending').length,
      completed: dropoffs.filter(d => d.status === 'completed' || d.status === 'decided').length,
    });
  } catch (error) {
    console.error('[Dropoffs API] Error:', error);
    return NextResponse.json({ dropoffs: [], pendingReturns: [], total: 0, pending: 0, completed: 0 });
  }
}
