import { z } from 'zod';

export const metrics = {
  sleep: { label: 'Sleep', unit: 'h', step: 0.1, max: 24 },
  water: { label: 'Water', unit: 'mL', step: 1, max: 100000 },
  workout: { label: 'Workout', unit: 'min', step: 1, max: 1440 },
  screen: { label: 'Screen time', unit: 'min', step: 1, max: 1440 },
  focus: { label: 'Focus', unit: 'min', step: 1, max: 1440 },
  mood: { label: 'Mood', unit: '/ 5', step: 1, max: 5 },
  steps: { label: 'Steps', unit: 'steps', step: 1, max: 100000 },
  walking: { label: 'Walking', unit: 'min', step: 1, max: 1440 },
  stretching: { label: 'Stretching', unit: 'min', step: 1, max: 1440 },
  meditation: { label: 'Mindfulness', unit: 'min', step: 1, max: 1440 },
  energy: { label: 'Energy', unit: '/ 5', step: 1, max: 5 },
  stress: { label: 'Stress', unit: '/ 5', step: 1, max: 5 },
  sleep_quality: { label: 'Sleep quality', unit: '/ 5', step: 1, max: 5 },
  outdoors: { label: 'Time outside', unit: 'min', step: 1, max: 1440 },
  reading: { label: 'Reading', unit: 'min', step: 1, max: 1440 },
  scrolling: { label: 'Doomscrolling', unit: 'min', step: 1, max: 1440 },
  social: { label: 'Social time', unit: 'min', step: 1, max: 1440 },
  caffeine: { label: 'Caffeinated drinks', unit: 'cups', step: 0.5, max: 30 },
  fruit: { label: "Fruit", unit: 'servings', step: 1, max: 20 },
  vegetables: { label: "Vegetables", unit: 'servings', step: 1, max: 20 },
  meals: { label: "Meals", unit: 'meals', step: 1, max: 15 },
  home_meals: { label: "Home-cooked meals", unit: 'meals', step: 1, max: 15 },
  pages: { label: "Pages read", unit: 'pages', step: 1, max: 2000 },
  french: { label: "French practice", unit: 'min', step: 1, max: 1440 },
  research: { label: "Research", unit: 'min', step: 1, max: 1440 },
  coding: { label: "Coding practice", unit: 'min', step: 1, max: 1440 },
  music: { label: "Music listening", unit: 'min', step: 1, max: 1440 },
  guitar: { label: "Guitar practice", unit: 'min', step: 1, max: 1440 },
  art: { label: "Art practice", unit: 'min', step: 1, max: 1440 },
  film: { label: "Film watching", unit: 'min', step: 1, max: 1440 },
  dental: { label: "Dental care", unit: 'sessions', step: 1, max: 10 },
  journaling: { label: "Journaling", unit: 'min', step: 1, max: 1440 },
  quiet: { label: "Quiet time", unit: 'min', step: 1, max: 1440 },
  chores: { label: "Personal chores", unit: 'min', step: 1, max: 1440 },
  custom: { label: 'Custom metric', unit: '', step: 'any', max: 1000000000 },
  note: { label: 'Note', unit: '', step: 'any', max: 0 },
} as const;

export type Metric = keyof typeof metrics;
export const ratingMetrics: readonly Metric[] = ['mood', 'energy', 'stress', 'sleep_quality'];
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
  if (value === null || value < (ratingMetrics.includes(metric) ? 1 : 0) || value > metrics[metric].max ||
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
