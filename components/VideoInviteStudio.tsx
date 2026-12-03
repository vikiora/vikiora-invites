'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { VideoTemplateMeta } from '@/lib/video-templates';
import type { TemplateMeta } from '@/lib/occasions';

type Props = {
  template: VideoTemplateMeta;
  htmlTemplates: TemplateMeta[];
  paymentMode: 'mock' | 'razorpay' | 'off';
};

export default function VideoInviteStudio({ template, htmlTemplates, paymentMode }: Props) {
  const [blessing, setBlessing] = useState(template.defaults.blessing);
  const [name1, setName1] = useState(template.defaults.name1);
  const [name2, setName2] = useState(template.defaults.name2);
  const [guestName, setGuestName] = useState(template.defaults.guestName);
  const [dateText, setDateText] = useState(template.defaults.dateText);
  const [timeText, setTimeText] = useState(template.defaults.timeText);
  const [venueName, setVenueName] = useState(template.defaults.venueName);

  // Optional Video + HTML Combo Upsell
  const [attachHtml, setAttachHtml] = useState(false);
  const [pairedHtmlId, setPairedHtmlId] = useState(
    htmlTemplates.some((t) => t.id === template.defaultPairedHtmlTemplate)
      ? template.defaultPairedHtmlTemplate
      : (htmlTemplates[0]?.id ?? 'royal-durbar'),
  );

  // Playback & Reveal state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [showInk, setShowInk] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  // "Edit First, Pay Later" Unlock & Export state
  const [unlocked, setUnlocked] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const coupleNames = [name1.trim(), name2.trim()].filter(Boolean).join(' & ') || 'Your Names';
  const totalPrice = template.priceInr + (attachHtml ? template.comboAddonInr : 0);

  // On mount, seek to Ganesha's open scroll frame so the user sees live typing immediately
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const seekOpen = () => {
      try {
        vid.currentTime = template.previewFrameSec;
      } catch { /* ignore */ }
      setShowInk(true);
    };
    if (vid.readyState >= 1) seekOpen();
    else vid.addEventListener('loadedmetadata', seekOpen, { once: true });

    const onTime = () => {
      if (vid.currentTime >= template.revealAtSec || vid.ended) setShowInk(true);
      else setShowInk(false);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setShowInk(true);
    };
    vid.addEventListener('timeupdate', onTime);
    vid.addEventListener('play', onPlay);
    vid.addEventListener('pause', onPause);
    vid.addEventListener('ended', onEnded);
    return () => {
      vid.removeEventListener('timeupdate', onTime);
      vid.removeEventListener('play', onPlay);
      vid.removeEventListener('pause', onPause);
      vid.removeEventListener('ended', onEnded);
    };
  }, [template.previewFrameSec, template.revealAtSec]);

  function playFullAnimation() {
    const vid = videoRef.current;
    if (!vid) return;
    setShowInk(false);
    try {
      vid.currentTime = 0;
    } catch { /* ignore */ }
    vid.play().catch(() => {
      vid.muted = true;
      setMuted(true);
      vid.play().catch(() => {});
    });
  }

  function jumpToOpenScroll() {
    const vid = videoRef.current;
    if (!vid) return;
    vid.pause();
    try {
      vid.currentTime = template.previewFrameSec;
    } catch { /* ignore */ }
    setShowInk(true);
  }

  function toggleMute() {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setMuted(vid.muted);
  }

  function handleUnlockCheckout() {
    setErrorMsg('');
    if (paymentMode === 'mock') {
      setUnlocked(true);
      setStatusMsg(
        attachHtml
          ? `Test Checkout Unlocked (₹${totalPrice}): Watermark removed! Download your HD video below and open your paired HTML invitation.`
          : `Test Checkout Unlocked (₹${totalPrice}): Watermark removed! Click "Download HD Video" below.`,
      );
      return;
    }
    setStatusMsg('Live Razorpay checkout will open here once RAZORPAY_KEY_ID is configured.');
  }

  /**
   * Client-side HD Video Renderer (Canvas + MediaRecorder + Web Audio):
   * Composites the base MP4 + printed parchment calligraphy + audio into a downloadable video file
   * with zero server rendering cost. Supports swapping to NEXT_PUBLIC_VIDEO_RENDER_API for cloud FFmpeg/Remotion.
   */
  async function handleDownloadVideo() {
    setErrorMsg('');
    setStatusMsg('');
    setExporting(true);
    setExportPct(0);

    try {
      const srcVideo = document.createElement('video');
      srcVideo.src = template.videoUrl;
      srcVideo.crossOrigin = 'anonymous';
      srcVideo.playsInline = true;
      srcVideo.muted = false;

      await new Promise<void>((resolve, reject) => {
        srcVideo.onloadedmetadata = () => resolve();
        srcVideo.onerror = () => reject(new Error('Could not load base video for rendering.'));
      });

      const width = srcVideo.videoWidth || 1280;
      const height = srcVideo.videoHeight || 720;
      const duration = srcVideo.duration || template.durationSec;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context not supported in this browser.');

      // Capture canvas stream + optional audio stream from the source video
      const canvasStream = canvas.captureStream(30);
      let audioCtx: AudioContext | null = null;
      try {
        audioCtx = new AudioContext();
        const source = audioCtx.createMediaElementSource(srcVideo);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        for (const track of dest.stream.getAudioTracks()) canvasStream.addTrack(track);
      } catch {
        /* Fallback to video-only track if audio capture is blocked */
      }

      const preferredTypes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = preferredTypes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || '';
      if (!mimeType) throw new Error('Your browser does not support video export. Please try Chrome or Edge.');

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 4_500_000 });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      const box = template.scrollBox;
      const cx = width * ((box.leftPct + box.widthPct / 2) / 100);
      const cy = height * ((box.topPct + box.heightPct / 2) / 100);
      const maxW = width * (box.widthPct / 100) * 0.88;

      const drawFrame = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(srcVideo, 0, 0, width, height);

        const t = srcVideo.currentTime;
        if (t >= template.revealAtSec) {
          const alpha = Math.min(0.93, (t - template.revealAtSec) / 0.85);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((box.rotateDeg * Math.PI) / 180);
          ctx.globalAlpha = alpha;
          ctx.globalCompositeOperation = 'multiply';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const scale = width / 1280;
          let yOff = -height * 0.14;

          if (blessing.trim()) {
            ctx.fillStyle = box.accentColor;
            ctx.font = `600 ${Math.round(22 * scale)}px "Cormorant Garamond", serif`;
            ctx.fillText(blessing.trim(), 0, yOff, maxW);
            yOff += 34 * scale;
          }

          if (guestName.trim()) {
            ctx.fillStyle = box.inkColor;
            ctx.font = `italic 600 ${Math.round(24 * scale)}px "Cormorant Garamond", serif`;
            ctx.fillText(`Dear ${guestName.trim()}`, 0, yOff, maxW);
            yOff += 36 * scale;
          }

          ctx.fillStyle = box.inkColor;
          ctx.font = `700 ${Math.round(44 * scale)}px "Cinzel", Georgia, serif`;
          ctx.fillText(coupleNames, 0, yOff + 10 * scale, maxW);
          yOff += 58 * scale;

          // Decorative ink rule
          ctx.strokeStyle = '#9e6320';
          ctx.lineWidth = Math.max(1, 2 * scale);
          ctx.beginPath();
          ctx.moveTo(-maxW * 0.28, yOff);
          ctx.lineTo(maxW * 0.28, yOff);
          ctx.stroke();
          yOff += 30 * scale;

          const dtLine = [dateText.trim(), timeText.trim()].filter(Boolean).join(' · ');
          if (dtLine) {
            ctx.fillStyle = '#5c2214';
            ctx.font = `700 ${Math.round(24 * scale)}px "Cormorant Garamond", serif`;
            ctx.fillText(dtLine, 0, yOff, maxW);
            yOff += 30 * scale;
          }

          if (venueName.trim()) {
            ctx.fillStyle = '#6d3a20';
            ctx.font = `600 ${Math.round(19 * scale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(venueName.trim(), 0, yOff, maxW);
          }

          ctx.restore();
        }

        setExportPct(Math.min(99, Math.round((t / duration) * 100)));
        if (!srcVideo.ended && !srcVideo.paused) {
          requestAnimationFrame(drawFrame);
        }
      };

      recorder.start(100);
      await srcVideo.play();
      drawFrame();

      await new Promise<void>((resolve) => {
        srcVideo.onended = () => {
          drawFrame();
          setTimeout(() => {
            recorder.stop();
            resolve();
          }, 250);
        };
      });

      const blob = await done;
      if (audioCtx) audioCtx.close().catch(() => {});

      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const safeSlug = coupleNames.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vikiora';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeSlug}-vikiora-video-invite.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportPct(100);
      setStatusMsg(`Downloaded ${safeSlug}-vikiora-video-invite.${ext} — ready to share on WhatsApp!`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not render video in this browser.');
    } finally {
      setExporting(false);
    }
  }

  const box = template.scrollBox;

  return (
    <div className="vs-wrap">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <div className="eyebrow">Video Invitation Studio · Edit First, Pay Later</div>
          <h1 style={{ margin: '2px 0 0', fontSize: 30 }}>{template.name}</h1>
        </div>
        <Link href="/videos" className="btn small">← All Video Invites</Link>
      </div>

      {statusMsg && <div className="notice ok" style={{ marginBottom: 14 }}>{statusMsg}</div>}
      {errorMsg && <div className="notice bad" style={{ marginBottom: 14 }}>{errorMsg}</div>}

      <div className="vs-grid">
        {/* Left: Focused Video Form */}
        <div className="panel" style={{ marginTop: 0 }}>
          <h3 style={{ marginTop: 0 }}>1. Customize Scroll Text</h3>
          <p className="muted small" style={{ marginTop: -6, marginBottom: 14 }}>
            Type your details below — watch them appear live on Ganesha&apos;s golden scroll.
          </p>

          <div className="field">
            <label htmlFor="vs-blessing">Top Blessing / Header</label>
            <input id="vs-blessing" type="text" value={blessing} onChange={(e) => setBlessing(e.target.value)} maxLength={40} />
          </div>

          <div className="two">
            <div className="field">
              <label htmlFor="vs-n1">Groom / First Name</label>
              <input id="vs-n1" type="text" value={name1} onChange={(e) => setName1(e.target.value)} maxLength={40} placeholder="Aarav" />
            </div>
            <div className="field">
              <label htmlFor="vs-n2">Bride / Second Name</label>
              <input id="vs-n2" type="text" value={name2} onChange={(e) => setName2(e.target.value)} maxLength={40} placeholder="Ananya" />
            </div>
          </div>

          <div className="two">
            <div className="field">
              <label htmlFor="vs-date">Event Date</label>
              <input id="vs-date" type="text" value={dateText} onChange={(e) => setDateText(e.target.value)} maxLength={40} placeholder="Fri, 12 Feb 2027" />
            </div>
            <div className="field">
              <label htmlFor="vs-time">Time</label>
              <input id="vs-time" type="text" value={timeText} onChange={(e) => setTimeText(e.target.value)} maxLength={30} placeholder="8:00 PM" />
            </div>
          </div>

          <div className="field">
            <label htmlFor="vs-venue">Venue</label>
            <input id="vs-venue" type="text" value={venueName} onChange={(e) => setVenueName(e.target.value)} maxLength={80} placeholder="Raj Vilas Palace, Jaipur" />
          </div>

          <div className="field">
            <label htmlFor="vs-guest">Optional VIP Guest Greeting (leave blank for general video)</label>
            <input id="vs-guest" type="text" value={guestName} onChange={(e) => setGuestName(e.target.value)} maxLength={50} placeholder="e.g. Ramesh Mama & Family" />
          </div>

          {/* Premium Combo Upsell */}
          <div className="vs-combo-box">
            <label className="vs-combo-toggle">
              <input
                type="checkbox"
                checked={attachHtml}
                onChange={(e) => setAttachHtml(e.target.checked)}
              />
              <div>
                <strong>+ Attach Interactive HTML Invitation &amp; RSVP Site (+₹{template.comboAddonInr})</strong>
                <div className="muted small">
                  Pair this video with a full web invitation (multi-day schedule, Google Maps pin, photo gallery &amp; live RSVP dashboard).
                </div>
              </div>
            </label>

            {attachHtml && (
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="vs-paired">Choose Paired HTML Template</label>
                <select id="vs-paired" value={pairedHtmlId} onChange={(e) => setPairedHtmlId(e.target.value)}>
                  {htmlTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.occasion})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Video Preview & Download */}
        <div className="vs-preview-col">
          <div className="panel" style={{ marginTop: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>2. Live Video Preview</h3>
              <span className={`pill ${unlocked ? 'ok' : 'warn'}`}>
                {unlocked ? '✓ Watermark-Free HD' : 'Free Preview (Watermarked)'}
              </span>
            </div>

            <div className="vs-stage-shell">
              <div className="vs-stage">
                <video
                  ref={videoRef}
                  src={template.videoUrl}
                  playsInline
                  preload="auto"
                />

                {/* Printed Parchment Scroll Text */}
                <div
                  className={`vs-ink ${showInk ? 'show' : ''}`}
                  style={{
                    left: `${box.leftPct}%`,
                    top: `${box.topPct}%`,
                    width: `${box.widthPct}%`,
                    height: `${box.heightPct}%`,
                    transform: `rotate(${box.rotateDeg}deg)`,
                    color: box.inkColor,
                  }}
                >
                  {blessing.trim() && <div className="vs-ink-om" style={{ color: box.accentColor }}>{blessing}</div>}
                  {guestName.trim() && <div className="vs-ink-guest">Dear {guestName}</div>}
                  <div className="vs-ink-names">{coupleNames}</div>
                  <div className="vs-ink-rule" />
                  <div className="vs-ink-date">
                    {[dateText.trim(), timeText.trim()].filter(Boolean).join(' · ')}
                  </div>
                  {venueName.trim() && <div className="vs-ink-venue">{venueName}</div>}
                </div>

                {/* Preview Watermark (removed immediately after unlock) */}
                {!unlocked && (
                  <div className="vs-watermark" aria-hidden="true">
                    VIKIORA PREVIEW
                  </div>
                )}
              </div>
            </div>

            <div className="row" style={{ justifyContent: 'space-between', marginTop: 12, gap: 8 }}>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn primary small" onClick={playFullAnimation}>
                  {playing ? '↻ Restart 9s Video' : '▶ Play Full Animation'}
                </button>
                <button type="button" className="btn small" onClick={jumpToOpenScroll}>
                  Scroll Frame (0:08)
                </button>
              </div>
              <button type="button" className="btn small" onClick={toggleMute}>
                {muted ? '🔇 Muted' : '🔊 Sound On'}
              </button>
            </div>

            {/* Checkout / Download Bar */}
            <div className="vs-checkout">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <div className="small muted">
                    {attachHtml ? 'Video Invite + Interactive HTML Combo' : 'Standalone HD Video Invitation'}
                  </div>
                  <strong style={{ fontSize: 24, color: 'var(--maroon)' }}>₹{totalPrice}</strong>{' '}
                  <span className="small muted">One-Time</span>
                </div>
                {paymentMode === 'mock' && !unlocked && (
                  <span className="pill info">Test Mode Active</span>
                )}
              </div>

              {!unlocked ? (
                <button
                  type="button"
                  className="btn primary"
                  style={{ width: '100%' }}
                  onClick={handleUnlockCheckout}
                >
                  {paymentMode === 'mock'
                    ? `Unlock & Remove Watermark — ₹${totalPrice} (Test Checkout)`
                    : `Pay ₹${totalPrice} & Download HD Video`}
                </button>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  <button
                    type="button"
                    className="btn primary"
                    style={{ width: '100%' }}
                    disabled={exporting}
                    onClick={handleDownloadVideo}
                  >
                    {exporting ? `Rendering HD Video… ${exportPct}%` : '⬇ Download Watermark-Free Video'}
                  </button>
                  {attachHtml && (
                    <Link
                      href={`/create?template=${pairedHtmlId}`}
                      className="btn"
                      style={{ width: '100%', textAlign: 'center' }}
                    >
                      Open Paired Interactive HTML Invitation →
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
