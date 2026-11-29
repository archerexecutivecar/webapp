'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';

interface EmailTemplateRow {
  id: number;
  key: string;
  name: string;
  category: string;
  description: string | null;
  subject: string;
  body: string;
  placeholders: string[] | null;
  is_active: boolean;
  updated_at: string;
}

const SAMPLE_VALUES: Record<string, string> = {
  customer_name: 'Alexander Sterling',
  applicant_name: 'Jordan Vance',
  email: 'alex@example.com',
  login_url: 'https://app.archerexecutivecar.com/login',
  portal_url: 'https://app.archerexecutivecar.com/rides/1042',
  track_url: 'https://archerexecutivecar.com/careers?track=APP-8492A1',
  dispatch_phone: '(848) 231-9997',
  dispatch_email: 'dispatch@archerexecutivecar.com',
  reference: 'ARC-7842',
  reference_code: 'APP-8492A1',
  service: 'Hourly',
  date_time: '2026-12-15 at 18:30',
  pickup: 'Teterboro Airport (TEB), NJ',
  dropoff: 'The Plaza Hotel, New York, NY',
  vehicle: 'Cadillac Escalade',
  status_label: 'Chauffeur Dispatched',
  old_status: 'pending',
  new_status: 'dispatched',
  cancellation_reason: '',
  cancellation_line: '',
  driver_name: 'Marcus Vance',
  driver_block: "\nAssigned Chauffeur:\n  • Name: Marcus Vance\n",
  job_title: 'Executive Chauffeur',
  department: 'Chauffeur Operations',
  location: 'New York / New Jersey',
  selected_tier: 'Tier 2 · Executive',
  tier_line: "\n  Selected Tier: Tier 2 · Executive",
  code: '482910',
  ttl_minutes: '15',
};

const CATEGORY_COLORS: Record<string, string> = {
  customer: '#3b82f6',
  rides: '#e87722',
  careers: '#22c55e',
  auth: '#a855f7',
};

export default function EmailTemplatesPage() {
  const [templates, setTemplates] = useState<EmailTemplateRow[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const loadTemplates = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api<{ templates: EmailTemplateRow[] }>('/admin/email-templates', { auth: true });
      const list = res.templates || [];
      setTemplates(list);
      if (list.length > 0) {
        setSelectedKey((prev) => {
          const target = list.find((t) => t.key === prev) || list[0];
          setSubject(target.subject);
          setBody(target.body);
          setIsActive(target.is_active);
          return target.key;
        });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load email templates.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const selected = useMemo(
    () => templates.find((t) => t.key === selectedKey) || null,
    [templates, selectedKey],
  );

  const selectTemplate = (tpl: EmailTemplateRow) => {
    setSelectedKey(tpl.key);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setIsActive(tpl.is_active);
    setError(null);
    setSuccess(null);
  };

  const insertPlaceholder = (token: string) => {
    const tag = `{{${token}}}`;
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${tag}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + tag + body.slice(end);
    setBody(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + tag.length, start + tag.length);
    }, 0);
  };

  const renderPreview = (text: string) => {
    let out = text;
    for (const [k, v] of Object.entries(SAMPLE_VALUES)) {
      out = out.replaceAll(`{{${k}}}`, v);
    }
    return out.replace(/\n{3,}/g, '\n\n').trim();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      setSaving(true);
      setError(null);
      const res = await api<{ message: string; template: EmailTemplateRow }>(
        `/admin/email-templates/${selected.key}`,
        {
          method: 'PUT',
          auth: true,
          body: { subject, body, is_active: isActive },
        },
      );
      setTemplates((prev) => prev.map((t) => (t.key === res.template.key ? res.template : t)));
      setSuccess(res.message);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save email template.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!selected) return;
    if (!confirm(`Reset "${selected.name}" back to the default subject and body?`)) return;
    try {
      setSaving(true);
      setError(null);
      const res = await api<{ message: string; template: EmailTemplateRow }>(
        `/admin/email-templates/${selected.key}/reset`,
        { method: 'POST', auth: true },
      );
      setTemplates((prev) => prev.map((t) => (t.key === res.template.key ? res.template : t)));
      setSubject(res.template.subject);
      setBody(res.template.body);
      setIsActive(res.template.is_active);
      setSuccess(res.message);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reset template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>
            <Link href="/settings" style={{ color: 'var(--accent)', textDecoration: 'none' }}>
              ← Back to Settings
            </Link>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)' }}>
            Outgoing Email Templates
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>
            Customize the subject, body, and active state for every outgoing system email using dynamic placeholders.
          </p>
        </div>
      </div>

      {error && (
        <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 8, padding: 12, marginBottom: 16, color: '#ef4444', fontSize: '0.84rem' }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: 8, padding: 12, marginBottom: 16, color: '#22c55e', fontSize: '0.84rem' }}>
          {success}
        </div>
      )}

      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)', fontSize: '0.85rem' }}>
          Loading email templates...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr', gap: 20, alignItems: 'start' }}>
          {/* Template List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {templates.map((tpl) => {
              const active = tpl.key === selectedKey;
              const catColor = CATEGORY_COLORS[tpl.category] || '#888';
              return (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => selectTemplate(tpl)}
                  style={{
                    textAlign: 'left',
                    height: 'auto',
                    minHeight: 'auto',
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                    background: active ? 'var(--surface-2)' : 'var(--surface)',
                    color: 'var(--text)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: catColor }}>
                      {tpl.category}
                    </span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 600, color: tpl.is_active ? '#16a34a' : '#ef4444' }}>
                      {tpl.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text)' }}>{tpl.name}</div>
                  {tpl.description && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--muted)', lineHeight: 1.35, fontWeight: 400 }}>
                      {tpl.description}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Template Editor */}
          {selected && (
            <form
              onSubmit={handleSave}
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
                <div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)' }}>{selected.name}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', fontFamily: 'monospace' }}>
                    Key: {selected.key}
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text)' }}>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    style={{ width: 16, height: 16, minHeight: 'auto', accentColor: '#E87722' }}
                  />
                  <span>Template Enabled</span>
                </label>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
                  Email Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>

              {/* Placeholders */}
              {selected.placeholders && selected.placeholders.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
                    Available Placeholders (click to insert into body)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {selected.placeholders.map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => insertPlaceholder(token)}
                        style={{
                          height: 'auto',
                          minHeight: 'auto',
                          padding: '4px 8px',
                          borderRadius: 4,
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          color: 'var(--accent)',
                          fontSize: '0.74rem',
                          fontFamily: 'monospace',
                          fontWeight: 600,
                        }}
                      >
                        {`{{${token}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)' }}>
                    Email Body
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    style={{
                      height: 'auto',
                      minHeight: 'auto',
                      padding: '3px 10px',
                      background: 'transparent',
                      border: '1px solid var(--border)',
                      color: 'var(--text)',
                      fontSize: '0.74rem',
                    }}
                  >
                    {showPreview ? 'Hide Preview' : 'Preview with Sample Data'}
                  </button>
                </div>
                <textarea
                  ref={bodyRef}
                  rows={14}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  style={{ width: '100%', fontFamily: 'monospace', fontSize: '0.8rem', lineHeight: 1.5 }}
                />
              </div>

              {showPreview && (
                <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 6, padding: 14 }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 4 }}>
                    Sample Preview
                  </div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>
                    Subject: {renderPreview(subject)}
                  </div>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.8rem', color: 'var(--text)', lineHeight: 1.5 }}>
                    {renderPreview(body)}
                  </pre>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  Reset to Default
                </button>
                <button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Template'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
