'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { metrics, metricNames, type Metric, type Observation, type PersonFeed } from '../../lib/person';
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
  return value.toLocaleString('en-IN', { maximumFractionDigits: 3 }) + ' ' + unit;
}

const weeklyMetrics = {
  sleep: { label: 'Average sleep', unit: 'h' },
  workout: { label: 'Time spent working out', unit: 'min' },
  focus: { label: 'Focus time', unit: 'min' },
  screen: { label: 'Screen time', unit: 'min' },
};

type QuickMetric = 'water' | 'sleep' | 'workout' | 'mood' | 'focus' | 'screen';

const checkIns = {
  water: { icon: '💧', prompt: 'How much did you drink?', options: [[250, '250 mL'], [500, '500 mL'], [750, '750 mL']] },
  sleep: { icon: '🌙', prompt: 'How long did you sleep?', options: [[5, '5 h'], [6, '6 h'], [7, '7 h'], [8, '8 h'], [9, '9 h']] },
  workout: { icon: '⚡', prompt: 'How long did you move?', options: [[10, '10 min'], [20, '20 min'], [30, '30 min'], [45, '45 min'], [60, '1 h']] },
  mood: { icon: '✨', prompt: 'How are you feeling?', options: [[1, '😣 Rough'], [2, '🙁 Low'], [3, '😐 Okay'], [4, '🙂 Good'], [5, '😄 Great']] },
  focus: { icon: '🎯', prompt: 'How long did you focus?', options: [[15, '15 min'], [25, '25 min'], [45, '45 min'], [60, '1 h']] },
  screen: { icon: '📱', prompt: 'How long were you on your screen?', options: [[10, '10 min'], [20, '20 min'], [30, '30 min'], [60, '1 h']] },
} as const;

const quickMetrics = Object.keys(checkIns) as QuickMetric[];

export default function PersonPage() {
  const [recapIndex, setRecapIndex] = useState(0);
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
          <section className={styles.checkIn} aria-labelledby="check-in-heading" data-check-in={quick}>
            <h2 id="check-in-heading">Quick check-in</h2>
            <div className={styles.metricPicker} role="group" aria-label="Check-in metric">
              {quickMetrics.map((key) => (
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
                  <span>{recap.metric === 'mood' ? 'Average mood' : recap.label}</span>
                  <strong>{amount(recap.value, recap.unit)}</strong>
                </div>
                {feed.daily.length > 1 && <button type="button" onClick={() => setRecapIndex((index) => (index + 1) % feed.daily.length)}>
                  Next stat →
                </button>}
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
                <input name="value" type="number" min={metric === 'mood' ? 1 : 0} max={spec.max} step={spec.step} required />
              </label>}
              <label>{metric === 'note' ? 'Note' : 'Note (optional)'}
                <textarea name="note" rows={2} maxLength={600} required={metric === 'note'} />
              </label>
              <button className={styles.action} disabled={saving} type="submit">{saving ? 'Working…' : 'Save'}</button>
            </form>
          </details>
          {feed.week.length > 0 && <section className={styles.today} aria-labelledby="week-heading">
            <h2 id="week-heading">Last 7 days</h2>
            <ul>
              {feed.week.map((item) => {
                const { label, unit } = weeklyMetrics[item.metric as keyof typeof weeklyMetrics];
                return <li key={item.metric}>
                  <span>{label}</span>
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
