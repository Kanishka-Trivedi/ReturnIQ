import { NextRequest, NextResponse } from 'next/server';
import { getEventsSince, getAllReturns, getAllDropoffs, getLastUpdated } from '@/lib/shared-store';

// GET /api/shared-events?since=<ISO timestamp>
// Returns events since the given timestamp + current state
// Used by all dashboards for live polling
export async function GET(request: NextRequest) {
  const since = request.nextUrl.searchParams.get('since') || '';
  const includeState = request.nextUrl.searchParams.get('state') === 'true';

  const events = await getEventsSince(since);
  const lastUpdated = await getLastUpdated();

  const response: Record<string, unknown> = {
    events,
    lastUpdated,
    eventCount: events.length,
  };

  if (includeState) {
    response.returns = await getAllReturns();
    response.dropoffs = await getAllDropoffs();
  }

  return NextResponse.json(response, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}

export async function OPTIONS() {
  return NextResponse.json({}, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
