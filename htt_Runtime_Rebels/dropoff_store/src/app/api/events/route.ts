import { NextRequest, NextResponse } from 'next/server';
import { getEventsSince, getAllReturns, getAllDropoffs, getLastUpdated } from '@/lib/shared-store';

// GET /api/events?since=<ISO timestamp>&kiranaId=<id>
// Live polling endpoint for dropoff store
export async function GET(request: NextRequest) {
  const since = request.nextUrl.searchParams.get('since') || '';
  const kiranaId = request.nextUrl.searchParams.get('kiranaId') || '';

  try {
    const events = await getEventsSince(since);
    const lastUpdated = await getLastUpdated();

    // Filter dropoffs for this kirana
    const allDropoffs = await getAllDropoffs();
    const storeDropoffs = kiranaId
      ? allDropoffs.filter(d => d.kirana_id === kiranaId)
      : allDropoffs;

    // Get returns that are destined for this kirana
    const allReturns = await getAllReturns();
    const storeReturns = kiranaId
      ? allReturns.filter(r => r.dropoff_store_id === kiranaId)
      : allReturns;

    return NextResponse.json({
      events: events.filter(e =>
        !kiranaId || storeDropoffs.some(d => d.return_id === e.return_id) || storeReturns.some(r => r.id === e.return_id)
      ),
      dropoffs: storeDropoffs,
      returns: storeReturns,
      lastUpdated,
    });
  } catch (error) {
    console.error('[Events API] Error:', error);
    return NextResponse.json({ events: [], dropoffs: [], returns: [], lastUpdated: '' });
  }
}
