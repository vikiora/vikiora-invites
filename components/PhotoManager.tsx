'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  PHOTO_CATEGORY_MAP,
  computeR2CleanupDate,
  getTemplatePhotoProfile,
  suggestSceneAssignments,
  type PhotoCategoryId,
  type TemplatePhotoProfile,
} from '@/lib/photo-config';
import type { Occasion } from '@/lib/types';

export type MediaItem = {
  id: string;
  category: PhotoCategoryId;
  serialNo: number;
  stdFilename: string;
  origFilename: string;
  r2Key: string;
  url: string;
  publicUrl?: string;
  mimeType: string;
  fileBytes: number;
  sortOrder: number;
  r2Status: string;
  r2CleanupOn: string | null;
};

export type SceneAssignment = {
  id: string;
  sceneId: string;
  slotId: string;
  mediaId: string;
  focalX: number;
  focalY: number;
  zoomPct: number;
  sortOrder: number;
};

type InvitationSummary = {
  id: string;
  publicUid: string;
  slug: string;
  occasion: string;
  template: string;
  eventTitle: string;
  status: string;
};

type UploadTask = {
  tempId: string;
  category: PhotoCategoryId;
  file: File;
  replaceMediaId?: string;
  progress: number;
  status: 'uploading' | 'error';
  error?: string;
};

type PhotoManagerProps = {
  manageKey?: string;
  /** Draft mode props (used inside /create modal before the invitation is saved) */
  draftUid?: string;
  occasion?: Occasion;
  template?: string;
  eventTitle?: string;
  eventDate?: string;
  draftMedia?: MediaItem[];
  draftAssignments?: SceneAssignment[];
  onDraftChange?: (nextMedia: MediaItem[], nextAssignments: SceneAssignment[]) => void;
  /** Optional modal close callback (for both draft and edit modals) */
  onClose?: () => void;
  /** Callback when saved-mode media changes so CreateForm can sync preview photos */
  onSavedSync?: (media: MediaItem[], assignments: SceneAssignment[]) => void;
};

function formatDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PhotoManager({
  manageKey,
  draftUid,
  occasion = 'wedding',
  template = 'royal-marigold',
  eventTitle = 'Your Celebration',
  eventDate,
  draftMedia,
  draftAssignments,
  onDraftChange,
  onClose,
  onSavedSync,
}: PhotoManagerProps) {
  const isDraft = !manageKey;

  const [loading, setLoading] = useState(!isDraft);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'upload' | 'scenes'>('upload');

  const [invitation, setInvitation] = useState<InvitationSummary | null>(null);
  const [savedMedia, setSavedMedia] = useState<MediaItem[]>([]);
  const [savedAssignments, setSavedAssignments] = useState<SceneAssignment[]>([]);
  const [savedProfile, setSavedProfile] = useState<TemplatePhotoProfile | null>(null);
  const [r2CleanupDate, setR2CleanupDate] = useState<string | null>(null);
  const [storageProvider, setStorageProvider] = useState<'r2' | 'local'>('local');

  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [busyId, setBusyId] = useState<string>('');
  const [autoAssigning, setAutoAssigning] = useState(false);

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<{ mediaId: string; category: PhotoCategoryId } | null>(null);
  const serialCountersRef = useRef<Record<string, number>>({});

  const media = isDraft ? (draftMedia ?? []) : savedMedia;
  const assignments = isDraft ? (draftAssignments ?? []) : savedAssignments;

  const draftProfile = useMemo(
    () => getTemplatePhotoProfile(template, occasion),
    [template, occasion],
  );
  const profile = isDraft ? draftProfile : savedProfile;
  const effectiveCleanupDate = isDraft
    ? computeR2CleanupDate(eventDate).toISOString()
    : r2CleanupDate;

  const loadData = useCallback(async () => {
    if (!manageKey) return;
    try {
      const res = await fetch(`/api/media?key=${encodeURIComponent(manageKey)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load Photo Manager.');
      setInvitation(data.invitation);
      const nextMedia: MediaItem[] = data.media || [];
      const nextAssignments: SceneAssignment[] = data.assignments || [];
      setSavedMedia(nextMedia);
      setSavedAssignments(nextAssignments);
      setSavedProfile(data.templateProfile);
      setR2CleanupDate(data.r2CleanupDate || null);
      setStorageProvider(data.storageProvider === 'r2' ? 'r2' : 'local');
      onSavedSync?.(nextMedia, nextAssignments);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load Photo Manager.');
    } finally {
      setLoading(false);
    }
  }, [manageKey, onSavedSync]);

  useEffect(() => {
    if (!isDraft) loadData();
  }, [isDraft, loadData]);

  // Keep latest draft refs so concurrent uploads don't clobber each other
  const draftMediaRef = useRef<MediaItem[]>(media);
  const draftAssignRef = useRef<SceneAssignment[]>(assignments);
  useEffect(() => {
    draftMediaRef.current = media;
    draftAssignRef.current = assignments;
  }, [media, assignments]);

  const nextDraftSerial = useCallback((category: PhotoCategoryId) => {
    const existingMax = draftMediaRef.current
      .filter((m) => m.category === category)
      .reduce((mx, m) => Math.max(mx, m.serialNo), 0);
    const prev = Math.max(existingMax, serialCountersRef.current[category] || 0);
    const next = prev + 1;
    serialCountersRef.current[category] = next;
    return next;
  }, []);

  const uploadSingleFile = useCallback(
    (category: PhotoCategoryId, file: File, replaceMediaId?: string, retryTempId?: string) => {
      const tempId = retryTempId || `${category}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setTasks((prev) => {
        const filtered = prev.filter((t) => t.tempId !== tempId);
        return [...filtered, { tempId, category, file, replaceMediaId, progress: 8, status: 'uploading' }];
      });

      const form = new FormData();
      if (manageKey) {
        form.append('key', manageKey);
      } else {
        form.append('draftUid', draftUid || 'draft-session');
        form.append('serialNo', String(nextDraftSerial(category)));
      }
      form.append('category', category);
      form.append('file', file);
      if (replaceMediaId) form.append('replaceMediaId', replaceMediaId);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/media');
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const pct = Math.min(95, Math.max(10, Math.round((ev.loaded / ev.total) * 100)));
          setTasks((prev) => prev.map((t) => (t.tempId === tempId ? { ...t, progress: pct } : t)));
        }
      };
      xhr.onload = async () => {
        try {
          const d = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && d.media) {
            setTasks((prev) => prev.filter((t) => t.tempId !== tempId));
            setNotice(
              replaceMediaId
                ? `Replaced photo with ${d.media.stdFilename || file.name}.`
                : `Uploaded ${d.media.stdFilename || file.name}.`,
            );
            if (isDraft) {
              const cur = draftMediaRef.current;
              let next: MediaItem[];
              if (replaceMediaId) {
                next = cur.map((m) => (m.id === replaceMediaId ? { ...d.media, sortOrder: m.sortOrder } : m));
              } else {
                const catCount = cur.filter((m) => m.category === category).length;
                next = [...cur, { ...d.media, sortOrder: catCount }];
              }
              draftMediaRef.current = next;
              onDraftChange?.(next, draftAssignRef.current);
            } else {
              await loadData();
            }
          } else {
            setTasks((prev) =>
              prev.map((t) =>
                t.tempId === tempId ? { ...t, status: 'error', error: d.error || 'Upload failed.' } : t,
              ),
            );
          }
        } catch {
          setTasks((prev) =>
            prev.map((t) => (t.tempId === tempId ? { ...t, status: 'error', error: 'Unexpected server response.' } : t)),
          );
        }
      };
      xhr.onerror = () => {
        setTasks((prev) =>
          prev.map((t) =>
            t.tempId === tempId ? { ...t, status: 'error', error: 'Network interrupted. Click Retry.' } : t,
          ),
        );
      };
      xhr.send(form);
    },
    [manageKey, draftUid, isDraft, nextDraftSerial, onDraftChange, loadData],
  );

  function handleSelectFiles(category: PhotoCategoryId, fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || !profile) return;
    setError('');
    setNotice('');
    const spec = PHOTO_CATEGORY_MAP[category];
    const max = profile.maxPerCategory[category] ?? spec.max;
    const currentCount = media.filter((m) => m.category === category).length;
    const remaining = Math.max(0, max - currentCount);

    if (remaining === 0) {
      setError(`Maximum ${max} photos already uploaded for ${spec.label}. Delete or replace an existing photo first.`);
      return;
    }

    const files = Array.from(fileList);
    if (files.length > remaining) {
      setError(
        `Only ${remaining} more photo${remaining === 1 ? '' : 's'} can be added to ${spec.label} (max ${max}). Uploading the first ${remaining}.`,
      );
    }
    files.slice(0, remaining).forEach((f) => uploadSingleFile(category, f));
  }

  async function handleDelete(item: MediaItem) {
    setBusyId(item.id);
    setError('');
    setNotice('');
    if (isDraft) {
      const nextMedia = media.filter((m) => m.id !== item.id);
      const nextAssign = assignments.filter((a) => a.mediaId !== item.id);
      onDraftChange?.(nextMedia, nextAssign);
      setNotice(`Removed ${item.stdFilename}.`);
      setBusyId('');
      return;
    }
    try {
      const res = await fetch('/api/media', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, mediaId: item.id }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not delete photo.');
      setNotice(`Removed ${item.stdFilename}.`);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete photo.');
    } finally {
      setBusyId('');
    }
  }

  async function handleMove(category: PhotoCategoryId, index: number, delta: -1 | 1) {
    const items = media.filter((m) => m.category === category);
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    if (isDraft) {
      const orderMap = new Map(reordered.map((it, i) => [it.id, i]));
      const nextMedia = media
        .map((m) => (orderMap.has(m.id) ? { ...m, sortOrder: orderMap.get(m.id)! } : m))
        .sort((a, b) => a.category.localeCompare(b.category) || a.sortOrder - b.sortOrder);
      onDraftChange?.(nextMedia, assignments);
      return;
    }

    setBusyId(moved.id);
    try {
      const res = await fetch('/api/media', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          key: manageKey,
          action: 'reorder',
          category,
          orderedIds: reordered.map((i) => i.id),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not reorder photos.');
      }
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reorder photos.');
    } finally {
      setBusyId('');
    }
  }

  async function handleAssign(sceneId: string, mediaId: string, focalX = 50, focalY = 50, zoomPct = 100) {
    if (!profile) return;
    const scene = profile.scenes.find((s) => s.sceneId === sceneId);
    const item = media.find((m) => m.id === mediaId);
    if (!scene || !item) return;
    if (item.category !== scene.category) {
      setError(`Category mismatch: "${scene.title}" only accepts ${PHOTO_CATEGORY_MAP[scene.category].label}.`);
      return;
    }

    if (isDraft) {
      let next = [...assignments];
      if (!scene.allowMultiple) {
        next = next.filter((a) => !(a.sceneId === scene.sceneId && a.slotId === scene.slotId));
      }
      const existingIdx = next.findIndex((a) => a.sceneId === scene.sceneId && a.mediaId === mediaId);
      if (existingIdx >= 0) {
        next[existingIdx] = { ...next[existingIdx], focalX, focalY, zoomPct };
      } else {
        const currentForScene = next.filter((a) => a.sceneId === scene.sceneId);
        if (currentForScene.length >= scene.maxAssigned) {
          setError(`"${scene.title}" supports at most ${scene.maxAssigned} assigned photos.`);
          return;
        }
        next.push({
          id: `draft-assign-${scene.sceneId}-${mediaId}`,
          sceneId: scene.sceneId,
          slotId: scene.slotId,
          mediaId,
          focalX,
          focalY,
          zoomPct,
          sortOrder: currentForScene.length,
        });
      }
      onDraftChange?.(media, next);
      return;
    }

    setBusyId(`${sceneId}:${mediaId}`);
    setError('');
    try {
      const res = await fetch('/api/media', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, action: 'assign', sceneId, mediaId, focalX, focalY, zoomPct }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not assign photo.');
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not assign photo.');
    } finally {
      setBusyId('');
    }
  }

  async function handleRemoveAssignment(assignmentId: string) {
    if (isDraft) {
      onDraftChange?.(media, assignments.filter((a) => a.id !== assignmentId));
      return;
    }
    setBusyId(assignmentId);
    setError('');
    try {
      const res = await fetch('/api/media', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, action: 'remove_assignment', assignmentId }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not remove assignment.');
      }
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove assignment.');
    } finally {
      setBusyId('');
    }
  }

  async function handleAutoAssign() {
    if (!profile) return;
    if (isDraft) {
      const suggestions = suggestSceneAssignments(
        profile,
        media.map((m) => ({ id: m.id, category: m.category, sortOrder: m.sortOrder })),
      );
      const next: SceneAssignment[] = suggestions.map((s) => ({
        id: `draft-assign-${s.sceneId}-${s.mediaId}`,
        sceneId: s.sceneId,
        slotId: s.slotId,
        mediaId: s.mediaId,
        focalX: 50,
        focalY: 50,
        zoomPct: 100,
        sortOrder: s.sortOrder,
      }));
      onDraftChange?.(media, next);
      setNotice('Auto-assigned matching category photos to your template scenes. Review or adjust any scene below.');
      return;
    }
    setAutoAssigning(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/media', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: manageKey, action: 'auto_assign' }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Auto-assign failed.');
      setNotice('Auto-assigned matching category photos to your template scenes. Review or adjust any scene below.');
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Auto-assign failed.');
    } finally {
      setAutoAssigning(false);
    }
  }

  if (loading) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
        <p className="muted">Loading Photo Manager…</p>
      </div>
    );
  }

  if (!profile || (!isDraft && !invitation)) {
    return (
      <div className="notice bad">
        {error || 'Invitation not found.'}{' '}
        <Link href="/">Return home</Link>
      </div>
    );
  }

  const displayTitle = isDraft ? eventTitle : invitation!.eventTitle;
  const displayOccasion = isDraft ? occasion : invitation!.occasion;
  const totalUploaded = media.length;
  const mediaById = new Map(media.map((m) => [m.id, m]));

  return (
    <div className="pm-wrap">
      {/* Hidden input for replacing a single photo */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && replaceTarget) {
            uploadSingleFile(replaceTarget.category, f, replaceTarget.mediaId);
          }
          e.target.value = '';
          setReplaceTarget(null);
        }}
      />

      {/* Top Header */}
      <div className="pm-head">
        <div>
          <div className="eyebrow">Photo Manager · {displayOccasion}</div>
          <h1 style={{ margin: '4px 0 6px', fontSize: onClose ? 24 : undefined }}>{displayTitle}</h1>
          <p className="muted small" style={{ margin: 0 }}>
            Every photo category is <strong>100% optional</strong>. Upload 0 photos or organize portraits by category — your invitation looks complete either way.
          </p>
        </div>
        <div className="pm-head-actions">
          {onClose ? (
            <button type="button" className="btn primary small" onClick={onClose}>
              ✓ Done — Apply to Invitation
            </button>
          ) : (
            <>
              <Link className="btn small" href={`/manage/${manageKey}`}>
                ← Dashboard
              </Link>
              <Link className="btn small" href={`/i/${invitation!.slug}`} target="_blank">
                Preview Invite
              </Link>
              <a className="btn primary small" href={`/api/keepsake/${manageKey}`}>
                ⬇ Download Keepsake (.html)
              </a>
            </>
          )}
        </div>
      </div>

      {/* Storage & 15-Day Cleanup Banner */}
      <div className="pm-retention-bar">
        <div>
          <strong>Private {storageProvider === 'r2' ? 'Cloudflare R2' : 'Media'} Storage · 15-Day Post-Event Auto-Cleanup</strong>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            Uploaded photos are auto-renamed by category (e.g. <code>BRIDE_001.jpg</code>) and safely purged{' '}
            {effectiveCleanupDate ? <>on <b>{formatDate(effectiveCleanupDate)}</b> (15 days after your event)</> : '15 days after your event'}.{' '}
            You can download a permanent offline keepsake anytime from your dashboard.
          </p>
        </div>
        <span className="pill ok">{totalUploaded} uploaded</span>
      </div>

      {error && (
        <div className="notice bad" role="alert" style={{ marginTop: 4 }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="notice ok" role="status" style={{ marginTop: 4 }}>
          {notice}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="pm-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upload'}
          className={`pm-tab ${tab === 'upload' ? 'active' : ''}`}
          onClick={() => setTab('upload')}
        >
          1. Upload Photos ({totalUploaded})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'scenes'}
          className={`pm-tab ${tab === 'scenes' ? 'active' : ''}`}
          onClick={() => setTab('scenes')}
        >
          2. Scene Assignment ({assignments.length}/{profile.scenes.length} scenes)
        </button>
      </div>

      {/* TAB 1: 6 OPTIONAL PHOTO CATEGORIES */}
      {tab === 'upload' && (
        <div className="pm-cat-grid">
          {profile.categories.map((catId) => {
            const spec = PHOTO_CATEGORY_MAP[catId];
            const max = profile.maxPerCategory[catId] ?? spec.max;
            const items = media.filter((m) => m.category === catId);
            const catTasks = tasks.filter((t) => t.category === catId);
            const atLimit = items.length >= max;

            return (
              <section className="panel pm-cat-card" key={catId} aria-label={spec.label}>
                <div className="pm-cat-head">
                  <div>
                    <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                      <h3 style={{ margin: 0 }}>{spec.label}</h3>
                      <span className="pill">Optional</span>
                    </div>
                    <p className="muted small" style={{ margin: '4px 0 0' }}>
                      {spec.description}
                    </p>
                  </div>
                  <div className="pm-cat-right">
                    <span className={`pill ${items.length > 0 ? 'ok' : ''}`}>
                      {items.length}/{max}
                    </span>
                    <label
                      className={`btn small ${atLimit ? '' : 'primary'}`}
                      style={{ cursor: atLimit ? 'not-allowed' : 'pointer', opacity: atLimit ? 0.55 : 1 }}
                    >
                      + Upload Photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={atLimit}
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          handleSelectFiles(catId, e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Upload progress & retry queue */}
                {catTasks.length > 0 && (
                  <div className="pm-queue">
                    {catTasks.map((t) => (
                      <div className={`pm-task ${t.status === 'error' ? 'err' : ''}`} key={t.tempId}>
                        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="small">
                            <b>{t.file.name}</b> ({formatBytes(t.file.size)})
                          </span>
                          {t.status === 'uploading' ? (
                            <span className="small muted">{t.progress}%</span>
                          ) : (
                            <div className="row" style={{ gap: 6 }}>
                              <button
                                type="button"
                                className="btn small primary"
                                onClick={() => uploadSingleFile(t.category, t.file, t.replaceMediaId, t.tempId)}
                              >
                                Retry
                              </button>
                              <button
                                type="button"
                                className="btn small"
                                onClick={() => setTasks((prev) => prev.filter((x) => x.tempId !== t.tempId))}
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                        {t.status === 'uploading' && (
                          <div className="pm-prog-track">
                            <div className="pm-prog-bar" style={{ width: `${t.progress}%` }} />
                          </div>
                        )}
                        {t.error && <p className="small" style={{ color: '#b3261e', margin: '4px 0 0' }}>{t.error}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Uploaded photos list */}
                {items.length === 0 ? (
                  <div className="pm-empty">
                    <span>No photos uploaded — your template will gracefully show its decorative design.</span>
                  </div>
                ) : (
                  <div className="pm-photo-grid">
                    {items.map((item, idx) => (
                      <div className="pm-photo-card" key={item.id}>
                        <div className="pm-thumb-box">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.url} alt={item.stdFilename} />
                          <span className="pm-serial-badge">{item.stdFilename}</span>
                        </div>
                        <div className="pm-photo-meta">
                          <span className="small muted" title={item.origFilename} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.origFilename}
                          </span>
                          <span className="pm-status-dot">
                            ✓ {storageProvider === 'r2' ? 'R2' : 'Saved'} · {formatBytes(item.fileBytes)}
                          </span>
                        </div>
                        <div className="pm-photo-actions">
                          <button
                            type="button"
                            className="btn small"
                            title="Move left"
                            disabled={idx === 0 || busyId === item.id}
                            onClick={() => handleMove(catId, idx, -1)}
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            title="Move right"
                            disabled={idx === items.length - 1 || busyId === item.id}
                            onClick={() => handleMove(catId, idx, 1)}
                          >
                            →
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            disabled={busyId === item.id}
                            onClick={() => {
                              setReplaceTarget({ mediaId: item.id, category: catId });
                              replaceInputRef.current?.click();
                            }}
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            className="btn small danger"
                            disabled={busyId === item.id}
                            onClick={() => handleDelete(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* TAB 2: SCENE ASSIGNMENT */}
      {tab === 'scenes' && (
        <div className="pm-scenes-wrap">
          <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0 }}>Assign Photos to Invitation Scenes</h3>
              <p className="muted small" style={{ margin: '4px 0 0' }}>
                Each scene only accepts photos from its matching category. Unassigned scenes automatically render decorative artwork.
              </p>
            </div>
            <button
              type="button"
              className="btn primary small"
              disabled={autoAssigning || totalUploaded === 0}
              onClick={handleAutoAssign}
            >
              {autoAssigning ? 'Suggesting…' : '✨ Auto-Suggest Assignments'}
            </button>
          </div>

          <div className="pm-scene-grid">
            {profile.scenes.map((scene) => {
              const catSpec = PHOTO_CATEGORY_MAP[scene.category];
              const available = media.filter((m) => m.category === scene.category);
              const assigned = assignments.filter((a) => a.sceneId === scene.sceneId);

              return (
                <div className="panel pm-scene-card" key={scene.sceneId}>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <h3 style={{ margin: 0 }}>{scene.title}</h3>
                      <span className="muted small">
                        Category: <b>{catSpec.label}</b> · Aspect {scene.aspectRatio} ·{' '}
                        {scene.allowMultiple ? `Up to ${scene.maxAssigned} photos` : '1 featured photo'}
                      </span>
                    </div>
                    <span className={`pill ${assigned.length > 0 ? 'ok' : ''}`}>
                      {assigned.length}/{scene.maxAssigned} assigned
                    </span>
                  </div>

                  {/* Preview of assigned photo(s) OR decorative fallback */}
                  {assigned.length === 0 ? (
                    <div className="pm-fallback-preview">
                      <strong>Decorative Fallback Active</strong>
                      <p className="muted small" style={{ margin: '4px 0 0' }}>
                        {scene.fallbackBehavior}
                      </p>
                    </div>
                  ) : (
                    <div className="pm-assigned-list">
                      {assigned.map((a) => {
                        const m = mediaById.get(a.mediaId);
                        if (!m) return null;
                        return (
                          <div className="pm-assigned-item" key={a.id}>
                            <div className="pm-crop-frame" data-ratio={scene.aspectRatio}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={m.url}
                                alt={m.stdFilename}
                                style={{
                                  objectPosition: `${a.focalX}% ${a.focalY}%`,
                                  transform: `scale(${a.zoomPct / 100})`,
                                }}
                              />
                              <span className="pm-serial-badge">{m.stdFilename}</span>
                            </div>
                            <div className="pm-crop-controls">
                              <label className="small">
                                Focus X ({a.focalX}%)
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  defaultValue={a.focalX}
                                  onMouseUp={(e) =>
                                    handleAssign(scene.sceneId, a.mediaId, Number(e.currentTarget.value), a.focalY, a.zoomPct)
                                  }
                                  onTouchEnd={(e) =>
                                    handleAssign(scene.sceneId, a.mediaId, Number(e.currentTarget.value), a.focalY, a.zoomPct)
                                  }
                                />
                              </label>
                              <label className="small">
                                Focus Y ({a.focalY}%)
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  defaultValue={a.focalY}
                                  onMouseUp={(e) =>
                                    handleAssign(scene.sceneId, a.mediaId, a.focalX, Number(e.currentTarget.value), a.zoomPct)
                                  }
                                  onTouchEnd={(e) =>
                                    handleAssign(scene.sceneId, a.mediaId, a.focalX, Number(e.currentTarget.value), a.zoomPct)
                                  }
                                />
                              </label>
                              <label className="small">
                                Zoom ({a.zoomPct}%)
                                <input
                                  type="range"
                                  min={100}
                                  max={160}
                                  defaultValue={a.zoomPct}
                                  onMouseUp={(e) =>
                                    handleAssign(scene.sceneId, a.mediaId, a.focalX, a.focalY, Number(e.currentTarget.value))
                                  }
                                  onTouchEnd={(e) =>
                                    handleAssign(scene.sceneId, a.mediaId, a.focalX, a.focalY, Number(e.currentTarget.value))
                                  }
                                />
                              </label>
                              <button
                                type="button"
                                className="btn small danger"
                                disabled={busyId === a.id}
                                onClick={() => handleRemoveAssignment(a.id)}
                              >
                                Remove from scene
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Matching-category photo picker */}
                  <div className="pm-picker">
                    <span className="small muted">
                      Available {catSpec.label} ({available.length}):
                    </span>
                    {available.length === 0 ? (
                      <button
                        type="button"
                        className="btn small"
                        style={{ marginTop: 6 }}
                        onClick={() => setTab('upload')}
                      >
                        Upload {catSpec.label} (Optional)
                      </button>
                    ) : (
                      <div className="pm-picker-row">
                        {available.map((m) => {
                          const isSelected = assigned.some((a) => a.mediaId === m.id);
                          return (
                            <button
                              type="button"
                              key={m.id}
                              className={`pm-pick-thumb ${isSelected ? 'selected' : ''}`}
                              disabled={busyId === `${scene.sceneId}:${m.id}`}
                              onClick={() => handleAssign(scene.sceneId, m.id)}
                              title={`Assign ${m.stdFilename} to ${scene.title}`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={m.url} alt={m.stdFilename} />
                              <span>{m.stdFilename}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
