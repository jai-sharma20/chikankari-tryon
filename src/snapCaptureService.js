/**
 * SnapCaptureService
 * Composites the 9:16 live camera (or portrait fallback), positioned floral motif,
 * and optional subtle editorial heritage stamp into a crisp 1080x1920 PNG,
 * with Download and Web Share (graceful fallback).
 */

export class SnapCaptureService {
  constructor() {
    this.lastBlob = null;
    this.lastDataUrl = null;
  }

  /**
   * Captures the current try-on scene at 1080x1920 resolution.
   */
  async capture({
    videoEl,
    hasLiveVideo,
    mirrored = true,
    stageW,
    stageH,
    motifCanvas,
    transform,
    includeStamp = true
  }) {
    const outW = 1080;
    const outH = 1920;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');

    // 1. Background / Source Layer (matching CSS object-fit: cover)
    if (hasLiveVideo && videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      this._drawCoverSource(ctx, videoEl, videoEl.videoWidth, videoEl.videoHeight, outW, outH, mirrored);
    } else {
      ctx.fillStyle = '#FAF8F8';
      ctx.fillRect(0, 0, outW, outH);
    }

    // 2. Embroidery Motif Layer (scaled cleanly from stage CSS pixels -> 1080x1920)
    if (motifCanvas && transform) {
      const scaleX = outW / Math.max(1, stageW);
      const scaleY = outH / Math.max(1, stageH);

      const cx = transform.centerX * scaleX;
      const cy = transform.centerY * scaleY;
      const drawW = transform.width * scaleX;
      const drawH = transform.height * scaleY;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((transform.rotationDeg * Math.PI) / 180);
      ctx.shadowColor = 'rgba(30, 10, 15, 0.22)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 5;
      ctx.drawImage(motifCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // 3. Optional Subtle Heritage Stamp
    if (includeStamp) {
      this._drawHeritageStamp(ctx, outW, outH);
    }

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    this.lastBlob = blob;
    this.lastDataUrl = canvas.toDataURL('image/png');

    return {
      blob: this.lastBlob,
      dataUrl: this.lastDataUrl
    };
  }

  _drawCoverSource(ctx, source, srcW, srcH, dstW, dstH, mirrored) {
    const srcAR = srcW / Math.max(1, srcH);
    const dstAR = dstW / Math.max(1, dstH);

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (srcAR > dstAR) {
      sw = srcH * dstAR;
      sx = (srcW - sw) * 0.5;
    } else {
      sh = srcW / dstAR;
      sy = (srcH - sh) * 0.5;
    }

    ctx.save();
    if (mirrored) {
      ctx.translate(dstW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
    ctx.restore();
  }

  _drawHeritageStamp(ctx, outW, outH) {
    const padBottom = 88;
    const pillW = 472;
    const pillH = 82;
    const x = (outW - pillW) / 2;
    const y = outH - padBottom - pillH;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = 'rgba(107, 29, 46, 0.22)';
    ctx.lineWidth = 2;

    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, pillW, pillH, 999);
    } else {
      const r = pillH / 2;
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + pillW, y, x + pillW, y + pillH, r);
      ctx.arcTo(x + pillW, y + pillH, x, y + pillH, r);
      ctx.arcTo(x, y + pillH, x, y, r);
      ctx.arcTo(x, y, x + pillW, y, r);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6B1D2E';
    ctx.textAlign = 'center';
    ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Chikankari Discovery', outW / 2, y + 38);

    ctx.fillStyle = '#7A686C';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.fillText('LUCKNOW TEXTILE HERITAGE · AR TRY-ON', outW / 2, y + 63);
    ctx.restore();
  }

  downloadPng(filename = 'chikankari-discovery.png') {
    if (!this.lastDataUrl) return false;
    const link = document.createElement('a');
    link.href = this.lastDataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }

  async sharePng() {
    if (!this.lastBlob) return { shared: false, reason: 'no-capture' };

    const file = new File([this.lastBlob], 'chikankari-discovery.png', {
      type: 'image/png'
    });

    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({
          title: 'Chikankari Discovery',
          text: 'Trying on Lucknow Chikankari embroidery in AR.',
          files: [file]
        });
        return { shared: true };
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return { shared: false, reason: 'cancelled' };
        }
      }
    }

    // Graceful download fallback
    this.downloadPng();
    return { shared: false, reason: 'fallback-downloaded' };
  }
}
