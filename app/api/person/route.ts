import { and, desc, eq, gte, inArray, isNotNull, lte, sql } from 'drizzle-orm';
import { getDb } from '../../../db';
import { observations } from '../../../db/schema';
import { isOwner, rejectWrite } from '../../../lib/access';
import { cursorSchema, daySchema, idSchema, metricNames, metricSchema, observationInput, ratingMetrics } from '../../../lib/person';

const headers = { 'Cache-Control': 'private, no-store' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
const pageSize = 10;

export async function GET(request: Request) {
  if (!await isOwner(request)) return json({ error: 'Owner sign-in required.' }, 403);

  const params = new URL(request.url).searchParams;
  const rawCursor = params.get('cursor');
  const metric = params.has('metric') ? metricSchema.safeParse(params.get('metric')) : null;
  const day = params.has('day') ? daySchema.safeParse(params.get('day')) : null;
  if (metric?.success === false || day?.success === false) return json({ error: 'Invalid metric or day.' }, 400);

  let cursor;
  if (rawCursor !== null) {
    try {
      cursor = cursorSchema.parse(JSON.parse(rawCursor));
    } catch {
      return json({ error: 'Invalid cursor.' }, 400);
    }
  }

  const db = getDb();
  const summaryDay = !cursor && day?.success ? day.data : null;
  const start = summaryDay ? new Date(summaryDay + 'T00:00:00Z') : null;
  if (start) start.setUTCDate(start.getUTCDate() - 6);
  const startDay = start?.toISOString().slice(0, 10);
  const [rows, daily, week] = await Promise.all([
    db.select().from(observations)
      .where(and(
        metric?.success ? eq(observations.metric, metric.data) : undefined,
        cursor ? sql`(${observations.day}, ${observations.created}, ${observations.id}) < (${cursor[0]}, ${cursor[1]}, ${cursor[2]})` : undefined,
      ))
      .orderBy(desc(observations.day), desc(observations.created), desc(observations.id))
      .limit(pageSize + 1),
    summaryDay ? db.select({
      metric: observations.metric,
      label: observations.label,
      unit: observations.unit,
      value: sql<number>`case when ${inArray(observations.metric, ratingMetrics)}
        then round(avg(${observations.value}), 2)
        else round(sum(${observations.value}), 2) end`,
    }).from(observations)
      .where(and(eq(observations.day, summaryDay), isNotNull(observations.value)))
      .groupBy(observations.metric, observations.label, observations.unit)
      .orderBy(observations.metric, observations.label, observations.unit) : [],
    startDay && summaryDay ? db.select({
      metric: observations.metric,
      days: sql<number>`count(distinct ${observations.day})`,
      value: sql<number>`case when ${inArray(observations.metric, ratingMetrics)}
        then round(avg(${observations.value}), 2)
        when ${observations.metric} = 'sleep'
        then round(sum(${observations.value}) / count(distinct ${observations.day}), 2)
        else round(sum(${observations.value}), 2) end`,
    }).from(observations)
      .where(and(gte(observations.day, startDay), lte(observations.day, summaryDay),
        inArray(observations.metric, metricNames.filter((metric) => metric !== 'custom' && metric !== 'note'))))
      .groupBy(observations.metric).orderBy(observations.metric) : [],
  ]);
  const items = rows.slice(0, pageSize);
  const last = items.at(-1);
  const nextCursor = rows.length > pageSize && last ? JSON.stringify([last.day, last.created, last.id]) : null;
  return json({ items, nextCursor, daily, week });
}

export async function POST(request: Request) {
  const denied = await rejectWrite(request);
  if (denied) return json({ error: await denied.text() }, denied.status);

  const raw = await request.json().catch(() => null);
  const parsed = observationInput.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);

  const row = { ...parsed.data, id: crypto.randomUUID(), created: new Date().toISOString() };
  await getDb().insert(observations).values(row);
  return json(row, 201);
}

export async function DELETE(request: Request) {
  const denied = await rejectWrite(request);
  if (denied) return json({ error: await denied.text() }, denied.status);

  const id = idSchema.safeParse(new URL(request.url).searchParams.get('id'));
  if (!id.success) return json({ error: 'Invalid observation ID.' }, 400);
  await getDb().delete(observations).where(eq(observations.id, id.data));
  return json({ ok: true });
}
