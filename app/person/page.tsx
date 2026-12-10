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

export default function PersonPage() {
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
      return true;
    } catch (exception) {
      setError((exception as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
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
          <section className={styles.today} aria-labelledby="today-heading">
            <h2 id="today-heading">Today</h2>
            {feed.daily.length ? <ul>
              {feed.daily.map((item) => <li key={JSON.stringify([item.metric, item.label, item.unit])}>
                <span>{item.metric === 'mood' ? 'Average mood' : item.label}</span>
                <strong>{amount(item.value, item.unit)}</strong>
              </li>)}
            </ul> : <p>No metrics logged today.</p>}
          </section>
          <details className={styles.composer} open={feed.items.length === 0 && !filter || undefined}>
            <summary>Log something</summary>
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
