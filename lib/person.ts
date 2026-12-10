import { z } from 'zod';

export const metrics = {
  sleep: { label: 'Sleep', unit: 'h', step: 0.1, max: 24 },
  water: { label: 'Water', unit: 'mL', step: 1, max: 100000 },
  workout: { label: 'Workout', unit: 'min', step: 1, max: 1440 },
  screen: { label: 'Screen time', unit: 'min', step: 1, max: 1440 },
  focus: { label: 'Focus', unit: 'min', step: 1, max: 1440 },
  mood: { label: 'Mood', unit: '/ 5', step: 1, max: 5 },
  custom: { label: 'Custom metric', unit: '', step: 'any', max: 1000000000 },
  note: { label: 'Note', unit: '', step: 'any', max: 0 },
} as const;

export type Metric = keyof typeof metrics;
export const metricNames = Object.keys(metrics) as [Metric, ...Metric[]];
export const metricSchema = z.enum(metricNames);
export const idSchema = z.string().uuid();
export const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((day) => {
  const date = new Date(day + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
});
export const cursorSchema = z.tuple([daySchema, z.string().datetime(), idSchema]);

export const observationInput = z.object({
  metric: metricSchema,
  day: daySchema,
  label: z.string().trim().max(80).default(''),
  value: z.number().finite().nullable().default(null),
  unit: z.string().trim().max(24).default(''),
  note: z.string().trim().max(600).default(''),
}).superRefine((entry, ctx) => {
  const { metric, value, note, label, unit } = entry;
  if (metric === 'note') {
    if (!note || value !== null) ctx.addIssue({ code: 'custom', message: 'Enter a note without a numeric value.' });
    return;
  }
  if (value === null || value < (metric === 'mood' ? 1 : 0) || value > metrics[metric].max ||
      (metrics[metric].step === 1 && !Number.isInteger(value))) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid value for this metric.' });
  }
  if (metric === 'custom' && (!label || !unit)) {
    ctx.addIssue({ code: 'custom', message: 'Custom metrics need a name and unit.' });
  }
}).transform((entry) => ({
  ...entry,
  label: entry.metric === 'custom' || entry.metric === 'note'
    ? entry.label || metrics.note.label : metrics[entry.metric].label,
  unit: entry.metric === 'custom' ? entry.unit : metrics[entry.metric].unit,
}));

export type Observation = z.output<typeof observationInput> & { id: string; created: string };
export type DailyMetric = Pick<Observation, 'metric' | 'label' | 'unit'> & { value: number };
export type PersonFeed = { items: Observation[]; nextCursor: string | null; daily: DailyMetric[]; week: { metric: string; value: number; days: number }[] };
