import { NextRequest, NextResponse } from 'next/server';
import { getEventsSince, getAllReturns, getAllDropoffs } from '@/lib/shared-store';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const since = searchParams.get('since') || '';
    const includeState = searchParams.get('includeState') === 'true';

    const events = await getEventsSince(since);

    const response: Record<string, unknown> = { events };

    if (includeState) {
      response.returns = await getAllReturns();
      response.dropoffs = await getAllDropoffs();
    }

    return NextResponse.json(response, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Events API error:', error);
    return NextResponse.json({ events: [] }, { status: 200 });
  }
}
