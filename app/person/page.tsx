'use client';

import DailyPreview from './DailyPreview';
import Discover from './Discover';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { metrics, metricNames, ratingMetrics, type Metric, type Observation, type PersonFeed } from '../../lib/person';
import styles from './person.module.css';

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dayLabel(day: string) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

function amount(value: number, unit: string) {
  if (unit === 'mL' && value >= 1000) return (value / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 }) + ' L';
  return value.toLocaleString('en-IN', { maximumFractionDigits: 3 }) + ' ' + unit;
}

const minutes = (...values: number[]) => values.map((value) => [value, value + ' min'] as const);
const hours = (...values: number[]) => values.map((value) => [value, value + ' h'] as const);
const rating = (...labels: string[]) => labels.map((label, index) => [index + 1, label] as const);

const checkIns = {
  fruit: { icon: '✦', prompt: "How much fruit are you logging?", options: [[0,"0 servings"],[1,"1 servings"],[2,"2 servings"],[3,"3 servings"],[4,"4 servings"],[5,"5 servings"]] },
  vegetables: { icon: '✦', prompt: "How much vegetables are you logging?", options: [[0,"0 servings"],[1,"1 servings"],[2,"2 servings"],[3,"3 servings"],[4,"4 servings"],[5,"5 servings"]] },
  meals: { icon: '✦', prompt: "How much meals are you logging?", options: [[0,"0 meals"],[1,"1 meals"],[2,"2 meals"],[3,"3 meals"],[4,"4 meals"],[5,"5 meals"]] },
  home_meals: { icon: '✦', prompt: "How much home-cooked meals are you logging?", options: [[0,"0 meals"],[1,"1 meals"],[2,"2 meals"],[3,"3 meals"],[4,"4 meals"],[5,"5 meals"]] },
  pages: { icon: '✦', prompt: "How much pages read are you logging?", options: [[5,"5 pages"],[10,"10 pages"],[20,"20 pages"],[30,"30 pages"],[50,"50 pages"],[100,"100 pages"]] },
  french: { icon: '✦', prompt: "How much french practice are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  research: { icon: '✦', prompt: "How much research are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  coding: { icon: '✦', prompt: "How much coding practice are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  music: { icon: '✦', prompt: "How much music listening are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  guitar: { icon: '✦', prompt: "How much guitar practice are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  art: { icon: '✦', prompt: "How much art practice are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  film: { icon: '✦', prompt: "How much film watching are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  dental: { icon: '✦', prompt: "How much dental care are you logging?", options: [[0,"0 sessions"],[1,"1 sessions"],[2,"2 sessions"],[3,"3 sessions"],[4,"4 sessions"],[5,"5 sessions"]] },
  journaling: { icon: '✦', prompt: "How much journaling are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  quiet: { icon: '✦', prompt: "How much quiet time are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  chores: { icon: '✦', prompt: "How much personal chores are you logging?", options: minutes(5, 10, 15, 30, 45, 60) },
  water: { icon: '💧', prompt: 'How much did you drink?', options: [[150, '150 mL'], [250, '250 mL'], [330, '330 mL'], [500, '500 mL'], [750, '750 mL'], [1000, '1 L'], [1500, '1.5 L']] },
  sleep: { icon: '🌙', prompt: 'How long did you sleep?', options: hours(4, 5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 10) },
  sleep_quality: { icon: '🛌', prompt: 'How restful was your sleep?', options: rating('Restless', 'Poor', 'Okay', 'Good', 'Deep') },
  caffeine: { icon: '☕', prompt: 'How many caffeinated drinks?', options: [[0.5, '½ cup'], [1, '1 cup'], [2, '2 cups'], [3, '3 cups']] },
  workout: { icon: '⚡', prompt: 'How long did you work out?', options: minutes(5, 10, 15, 20, 30, 45, 60, 90) },
  steps: { icon: '👟', prompt: 'How many steps are you logging?', options: [[500, '500'], [1000, '1,000'], [2500, '2,500'], [5000, '5,000'], [7500, '7,500'], [10000, '10,000']] },
  walking: { icon: '🚶', prompt: 'How long did you walk?', options: minutes(5, 10, 20, 30, 45, 60) },
  stretching: { icon: '🤸', prompt: 'How long did you stretch?', options: minutes(2, 5, 10, 15, 20, 30) },
  mood: { icon: '✨', prompt: 'How are you feeling?', options: rating('😣 Rough', '🙁 Low', '😐 Okay', '🙂 Good', '😄 Great') },
  energy: { icon: '🔋', prompt: 'How much energy do you have?', options: rating('Drained', 'Low', 'Steady', 'Energized', 'Full') },
  stress: { icon: '🌊', prompt: 'How stressed do you feel?', options: rating('Calm', 'A little', 'Moderate', 'High', 'Overwhelmed') },
  meditation: { icon: '🪷', prompt: 'How long did you practice mindfulness?', options: minutes(2, 5, 10, 15, 20, 30) },
  focus: { icon: '🎯', prompt: 'How long did you focus?', options: minutes(10, 15, 25, 45, 60, 90, 120) },
  screen: { icon: '📱', prompt: 'How much screen time are you logging?', options: minutes(15, 30, 45, 60, 90, 120, 180) },
  scrolling: { icon: '🌀', prompt: 'How long did you doomscroll?', options: minutes(0, 5, 10, 20, 30, 45, 60, 90) },
  reading: { icon: '📚', prompt: 'How long did you read?', options: minutes(5, 10, 15, 20, 30, 45, 60) },
  outdoors: { icon: '🌿', prompt: 'How long were you outside?', options: minutes(5, 10, 20, 30, 45, 60, 90) },
  social: { icon: '💬', prompt: 'How long did you spend catching up?', options: minutes(5, 15, 30, 45, 60, 90, 120) },
} as const;

type QuickMetric = keyof typeof checkIns;

const categories = {
  'Nutrition': ["fruit","vegetables","meals","home_meals"],
  'Learning': ["pages","french","research","coding"],
  'Culture': ["music","guitar","art","film"],
  'Lifestyle': ["dental","journaling","quiet","chores"],
  'Body': ['water', 'sleep', 'sleep_quality', 'caffeine'],
  'Move': ['workout', 'steps', 'walking', 'stretching'],
  'Mind': ['mood', 'energy', 'stress', 'meditation'],
  'Time': ['focus', 'screen', 'scrolling', 'reading', 'outdoors', 'social'],
} as const satisfies Record<string, readonly QuickMetric[]>;

type Category = keyof typeof categories;
const categoryNames = Object.keys(categories) as Category[];

function AmountSlider({ metric, disabled, onSave }: {
  metric: QuickMetric;
  disabled: boolean;
  onSave: (value: number, label: string) => void;
}) {
  const options = checkIns[metric].options;
  const spec = metrics[metric];
  const [value, setValue] = useState<number>(options[0][0]);
  const limits: Partial<Record<QuickMetric, number>> = { water: 3000, sleep: 24, steps: 30000, caffeine: 10 };
  const max = Math.min(spec.max, limits[metric] ?? 240);
  const step = metric === 'water' ? 10 : metric === 'steps' ? 100 : metric === 'sleep' ? 0.5 : spec.step;

  return (
    <details className={styles.slider}>
      <summary>Choose an amount</summary>
      <label>
        <span>{spec.label}</span>
        <output>{amount(value, spec.unit)}</output>
        <input type="range" value={value} max={max} step={step} disabled={disabled}
          aria-valuetext={amount(value, spec.unit)} onChange={(event) => setValue(Number(event.target.value))} />
      </label>
      <button type="button" className={styles.action} disabled={disabled}
        onClick={() => onSave(value, amount(value, spec.unit))}>Log this amount</button>
    </details>
  );
}

export default function PersonPage() {
  const [recapIndex, setRecapIndex] = useState(0);
  const [category, setCategory] = useState<Category>('Body');
  const [quick, setQuick] = useState<QuickMetric>('water');
  const [lastCheckIn, setLastCheckIn] = useState<{ id: string; text: string } | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('sleep');
  const [filter, setFilter] = useState<Metric | ''>('');
  const [feed, setFeed] = useState<PersonFeed | null>(null);
  const [signIn, setSignIn] = useState('');
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [autoLoad, setAutoLoad] = useState(true);
  const request = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (selected: Metric | '', cursor?: string) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    const params = new URLSearchParams({ day: today() });
    if (selected) params.set('metric', selected);
    if (cursor) params.set('cursor', cursor);
    try {
      const response = await fetch('/api/person?' + params, { signal: controller.signal });
      if (response.status === 403) {
        const session = await fetch('/api/session', { signal: controller.signal });
        const identity = session.ok ? await session.json() as { signInPath?: string } : {};
        const path = identity.signInPath === '/signin-with-chatgpt?return_to=%2F'
          ? '/signin-with-chatgpt?return_to=%2Fperson' : '/owner?next=person';
        setFeed(null);
        setSignIn(path);
        return;
      }
      if (!response.ok) throw new Error('Could not load your feed.');
      const next: PersonFeed = await response.json();
      if (controller.signal.aborted) return;
      setFeed((previous) => cursor && previous
        ? { ...next, daily: previous.daily, week: previous.week, items: [...previous.items, ...next.items] }
        : next);
    } catch {
      if (!controller.signal.aborted) setError('Could not load your feed. Try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(''), 0);
    return () => {
      window.clearTimeout(timer);
      request.current?.abort();
    };
  }, [load]);

  const editionDay = useRef(today());
  useEffect(() => {
    function refreshDay() {
      if (!document.hidden && !busy && !saving && today() !== editionDay.current) {
        editionDay.current = today();
        void load(filter);
      }
    }
    const timer = window.setInterval(refreshDay, 60000);
    document.addEventListener("visibilitychange", refreshDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshDay);
    };
  }, [busy, saving, load, filter]);

  const cursor = feed?.nextCursor;
  useEffect(() => {
    if (!autoLoad || busy || saving || error || !cursor || !sentinel.current ||
        typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void load(filter, cursor);
      }
    }, { rootMargin: '160px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [autoLoad, busy, saving, error, cursor, filter, load]);

  async function mutate(options: RequestInit, query: string, success: string) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/person' + query, options);
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error || 'Could not save your changes.');
      }
      setNotice(success);
      await load(filter);
      return response;
    } catch (exception) {
      setError((exception as Error).message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function checkIn(value: number, label: string) {
    setLastCheckIn(null);
    const response = await mutate({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metric: quick, day: today(), value }),
    }, '', '');
    if (response) {
      const item = await response.json() as Observation;
      setLastCheckIn({ id: item.id, text: metrics[quick].label + ' logged · ' + label });
    }
  }

  async function undoCheckIn() {
    if (!lastCheckIn) return;
    const response = await mutate({ method: 'DELETE' }, '?id=' + lastCheckIn.id, 'Check-in undone.');
    if (response) setLastCheckIn(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const saved = await mutate({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        metric, day: day ?? today(), label: fields.get('label') || '', unit: fields.get('unit') || '',
        value: metric === 'note' ? null : Number(fields.get('value')),
        note: fields.get('note') || '',
      }),
    }, '', 'Saved to your personal log.');
    if (saved) form.reset();
  }

  function remove(item: Observation) {
    if (!window.confirm('Delete this observation?')) return;
    void mutate({ method: 'DELETE' }, '?id=' + item.id, 'Observation deleted.');
  }

  const spec = metrics[metric];
  const recap = feed?.daily[recapIndex % (feed.daily.length || 1)];

  return (
    <main className={styles.shell}>
      <header className={styles.heading}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Use full navigation between the private feed and public archive. */}
        <a href="/">← PrishStar archive</a>
        <h1>My life feed</h1>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {signIn ? <a className={styles.action} href={signIn}>Sign in to see your feed</a> : !feed ? (
        busy || !error ? <p role="status">Loading your feed…</p> :
          <button className={styles.action} onClick={() => void load(filter)}>Retry</button>
      ) : (
        <>
          <DailyPreview day={today()} />
          <Discover feed={feed} day={today()} />
          <section className={styles.checkIn} aria-labelledby="check-in-heading" data-check-in={quick}>
            <h2 id="check-in-heading">Quick check-in</h2>
            <div className={styles.categoryPicker} role="group" aria-label="Check-in category">
              {categoryNames.map((name) => (
                <button key={name} type="button" aria-pressed={name === category} disabled={saving} onClick={() => {
                  setCategory(name);
                  setQuick(categories[name][0]);
                }}>{name}</button>
              ))}
            </div>
            <div className={styles.metricPicker} role="group" aria-label="Check-in metric">
              {categories[category].map((key) => (
                <button key={key} type="button" aria-pressed={quick === key} disabled={saving} onClick={() => setQuick(key)}>
                  <span aria-hidden="true">{checkIns[key].icon}</span> {metrics[key].label}
                </button>
              ))}
            </div>
            <p className={styles.prompt} id="check-in-prompt">{checkIns[quick].prompt}</p>
            <div className={styles.presets} role="group" aria-labelledby="check-in-prompt">
              {checkIns[quick].options.map(([value, label]) => (
                <button key={value} type="button" disabled={saving} onClick={() => void checkIn(value, label)}>{label}</button>
              ))}
            </div>
            {!ratingMetrics.includes(quick) && <AmountSlider key={quick} metric={quick} disabled={saving}
              onSave={(value, label) => void checkIn(value, label)} />}
            <div className={styles.checkInFooter}>
              <span role="status">{lastCheckIn ? lastCheckIn.text : saving ? 'Saving…' : 'Tap an answer to log it for today.'}</span>
              {lastCheckIn && <button type="button" disabled={saving} onClick={() => void undoCheckIn()}>Undo</button>}
            </div>
          </section>
          <section className={styles.today} aria-labelledby="today-heading">
            <h2 id="today-heading">Today</h2>
            {recap ? (
              <div className={styles.recap}>
                <div aria-live="polite">
                  <span>{ratingMetrics.includes(recap.metric) ? recap.label + ' · average' : recap.label}</span>
                  <strong>{amount(recap.value, recap.unit)}</strong>
                </div>
                {feed.daily.length > 1 && <div className={styles.recapControls}>
                  <span aria-label="Stat position">{recapIndex % feed.daily.length + 1} / {feed.daily.length}</span>
                  <button type="button" aria-label="Previous stat" onClick={() => setRecapIndex((index) => (index + feed.daily.length - 1) % feed.daily.length)}>←</button>
                  <button type="button" onClick={() => setRecapIndex((index) => (index + 1) % feed.daily.length)}>
                  Next stat →
                  </button>
                </div>}
              </div>
            ) : <p>No check-ins yet today.</p>}
          </section>
          <details className={styles.composer}>
            <summary>Custom amount, note, or past date</summary>
            <form onSubmit={save}>
              <div className={styles.fields}>
                <label>Metric
                  <select value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>
                    {metricNames.map((key) => <option key={key} value={key}>{metrics[key].label}</option>)}
                  </select>
                </label>
                <label>Date<input type="date" value={day ?? today()} onChange={(event) => setDay(event.target.value)} required /></label>
              </div>
              {metric === 'custom' && <div className={styles.fields}>
                <label>Name<input name="label" maxLength={80} placeholder="e.g. Pages read" required /></label>
                <label>Unit<input name="unit" maxLength={24} placeholder="e.g. pages" required /></label>
              </div>}
              {metric !== 'note' && <label key={metric}>{metric === 'custom' ? 'Value' : spec.label + ' (' + spec.unit + ')'}
                <input name="value" type="number" min={ratingMetrics.includes(metric) ? 1 : 0} max={spec.max} step={spec.step} required />
              </label>}
              <label>{metric === 'note' ? 'Note' : 'Note (optional)'}
                <textarea name="note" rows={2} maxLength={600} required={metric === 'note'} />
              </label>
              <button className={styles.action} disabled={saving} type="submit">{saving ? 'Working…' : 'Save'}</button>
            </form>
          </details>
          {feed.week.length > 0 && <section className={styles.today} aria-labelledby="week-heading">
            <h2 id="week-heading">Last 7 days</h2>
            <ul className={styles.weekStrip}>
              {feed.week.map((item) => {
                const key = item.metric as Metric;
                const { label, unit } = metrics[key];
                return <li key={item.metric}>
                  <span>{key === 'sleep' || ratingMetrics.includes(key) ? label + ' · average' : label}</span>
                  <strong>{amount(item.value, unit)}</strong>
                  <small>{item.days} {item.days === 1 ? 'day' : 'days'} logged</small>
                </li>;
              })}
            </ul>
          </section>}
          <section aria-labelledby="history-heading">
            <div className={styles.toolbar}>
              <h2 id="history-heading">Your history</h2>
              <label>Filter
                <select value={filter} disabled={saving} onChange={(event) => {
                  const selected = event.target.value as Metric | '';
                  setFilter(selected);
                  setFeed({ ...feed, items: [], nextCursor: null });
                  void load(selected);
                }}>
                  <option value="">All metrics</option>
                  {metricNames.map((key) => <option key={key} value={key}>{metrics[key].label}</option>)}
                </select>
              </label>
              <label className={styles.auto}>
                <input type="checkbox" checked={autoLoad} onChange={(event) => setAutoLoad(event.target.checked)} />
                Auto-load
              </label>
            </div>
            <div className={styles.cards} aria-busy={busy}>
              {feed.items.map((item) => (
                <article key={item.id} className={styles.card} data-metric={item.metric}>
                  <div className={styles.cardHeader}>
                    <h3>{item.label}</h3>
                    <time dateTime={item.day}>{dayLabel(item.day)}</time>
                  </div>
                  {item.value !== null && <p className={styles.amount}>{amount(item.value, item.unit)}</p>}
                  {item.note && <p className={styles.note}>{item.note}</p>}
                  <button className={styles.remove} disabled={saving} onClick={() => remove(item)} aria-label={'Delete ' + item.label + ' from ' + dayLabel(item.day)}>Delete</button>
                </article>
              ))}
            </div>
            {cursor ? <button ref={sentinel} className={styles.more} disabled={busy || saving} onClick={() => void load(filter, cursor)}>
              {busy ? 'Loading…' : 'Load older cards'}
            </button> : error ? <button className={styles.more} onClick={() => void load(filter)}>Retry</button> :
              !busy && <p className={styles.end}>{feed.items.length ? 'You’ve reached your earliest card.' : 'No cards yet.'}</p>}
          </section>
        </>
      )}
    </main>
  );
}


