/**
 * ChestTryOnController
 * Tracks upper-left chest anchor via MediaPipe PoseLandmarker,
 * manages drag/scale/rotate overrides + reset, and performs
 * edge-aware black-background removal on uploaded embroidery motifs.
 *
 * Structured cleanly for 1:1 porting to Snapchat Lens Studio 5.x.
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class ChestTryOnController {
  constructor() {
    this.motifCanvas = null; // Processed transparent-BG HTMLCanvasElement
    this.motifAspect = 1;

    // Smoothed chest anchor in stage CSS pixels
    this.hasPoseLock = false;
    this.anchorX = null;
    this.anchorY = null;
    this.baseWidthPx = 150;
    this.shoulderTiltDeg = 0;

    // User manual adjustments
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.userScale = 1.0;
    this.userRotationDeg = 0;

    this.lastPoseSeenMs = 0;
  }

  resetTransform() {
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.userScale = 1.0;
    this.userRotationDeg = 0;
  }

  setUserScale(scale) {
    this.userScale = clamp(Number(scale) || 1.0, 0.4, 2.2);
  }

  setUserRotation(deg) {
    this.userRotationDeg = clamp(Number(deg) || 0, -45, 45);
  }

  nudgeOffset(dxPx, dyPx) {
    this.dragOffsetX += dxPx;
    this.dragOffsetY += dyPx;
  }

  /**
   * Loads an image URL or File, strips outer/enclosed solid black background if opaque,
   * crops to content bounds, and stores a clean transparent canvas ready for AR compositing.
   */
  async loadMotifFromUrl(url) {
    const img = await this._loadImage(url);
    const processed = this.stripBlackBackground(img);
    this.motifCanvas = processed;
    this.motifAspect = processed.width / Math.max(1, processed.height);
    return processed;
  }

  async loadMotifFromFile(file) {
    const objectUrl = URL.createObjectURL(file);
    try {
      return await this.loadMotifFromUrl(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  _loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (/^https?:\/\//i.test(url) && !url.startsWith(window.location.origin)) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load motif image.'));
      img.src = url;
    });
  }

  /**
   * Cleanly strips solid black background from JPG/PNG embroidery images
   * while protecting dark green stems and interior shaded embroidery threads.
   */
  stripBlackBackground(img) {
    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    let imgData;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch {
      return srcCanvas;
    }
    const data = imgData.data;

    // 1. Check if image already has meaningful alpha transparency
    let transparentCount = 0;
    const totalPixels = w * h;
    const sampleStep = Math.max(1, Math.floor(totalPixels / 4000));
    let sampled = 0;
    for (let i = 0; i < totalPixels; i += sampleStep) {
      sampled++;
      if (data[i * 4 + 3] < 235) transparentCount++;
    }
    const alreadyTransparent = transparentCount / Math.max(1, sampled) > 0.08;

    // Check if corners are dark/black (only strip black BG when border is actually dark)
    const cornerIndices = [
      0,
      (w - 1) * 4,
      ((h - 1) * w) * 4,
      ((h - 1) * w + (w - 1)) * 4
    ];
    let darkCorners = 0;
    for (const idx of cornerIndices) {
      const mx = Math.max(data[idx], data[idx + 1], data[idx + 2]);
      if (mx < 55) darkCorners++;
    }

    if (!alreadyTransparent && darkCorners >= 3) {
      const bgMask = new Uint8Array(totalPixels); // 1 = confirmed outer black BG
      const queue = new Int32Array(totalPixels);
      let head = 0;
      let tail = 0;

      const isOuterBlackCandidate = (pIdx) => {
        const i = pIdx * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const chroma = mx - mn;
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        // Neutral very dark background; protects dark green stems (higher chroma / green dominance)
        return luma < 44 && chroma < 18;
      };

      // Seed BFS from all 4 image edges
      for (let x = 0; x < w; x++) {
        const top = x;
        const bot = (h - 1) * w + x;
        if (!bgMask[top] && isOuterBlackCandidate(top)) {
          bgMask[top] = 1;
          queue[tail++] = top;
        }
        if (!bgMask[bot] && isOuterBlackCandidate(bot)) {
          bgMask[bot] = 1;
          queue[tail++] = bot;
        }
      }
      for (let y = 1; y < h - 1; y++) {
        const left = y * w;
        const right = y * w + (w - 1);
        if (!bgMask[left] && isOuterBlackCandidate(left)) {
          bgMask[left] = 1;
          queue[tail++] = left;
        }
        if (!bgMask[right] && isOuterBlackCandidate(right)) {
          bgMask[right] = 1;
          queue[tail++] = right;
        }
      }

      // 4-connected flood fill across outer black background
      while (head < tail) {
        const curr = queue[head++];
        const cx = curr % w;
        const cy = (curr - cx) / w;

        if (cx > 0) {
          const n = curr - 1;
          if (!bgMask[n] && isOuterBlackCandidate(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < w - 1) {
          const n = curr + 1;
          if (!bgMask[n] && isOuterBlackCandidate(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = curr - w;
          if (!bgMask[n] && isOuterBlackCandidate(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < h - 1) {
          const n = curr + w;
          if (!bgMask[n] && isOuterBlackCandidate(n)) {
            bgMask[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      // Apply outer mask + remove enclosed pure-black apertures (e.g. Jaali cutouts)
      // while strictly preserving any colored/green stem pixels.
      for (let p = 0; p < totalPixels; p++) {
        const i = p * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const chroma = mx - mn;

        if (bgMask[p] === 1) {
          data[i + 3] = 0;
        } else if (mx < 26 && chroma < 10) {
          // Pure neutral black enclosed cutout (such as open Jaali mesh)
          data[i + 3] = 0;
        } else if (mx < 56 && chroma < 18) {
          // Check if adjacent to transparent pixel for soft anti-aliased de-fringing
          const px = p % w;
          const py = (p - px) / w;
          const touchesBg =
            (px > 0 && bgMask[p - 1] === 1) ||
            (px < w - 1 && bgMask[p + 1] === 1) ||
            (py > 0 && bgMask[p - w] === 1) ||
            (py < h - 1 && bgMask[p + w] === 1);

          if (touchesBg) {
            const softAlpha = clamp((mx - 22) / 34, 0, 1);
            data[i + 3] = Math.round(data[i + 3] * softAlpha);
            // Gently lift edge brightness to neutralize dark JPG halo
            if (softAlpha > 0.05) {
              data[i] = Math.min(255, Math.round(r / Math.max(0.45, softAlpha)));
              data[i + 1] = Math.min(255, Math.round(g / Math.max(0.45, softAlpha)));
              data[i + 2] = Math.min(255, Math.round(b / Math.max(0.45, softAlpha)));
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }

    return this._cropToContentBounds(srcCanvas);
  }

  _cropToContentBounds(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h).data;

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = data[(y * w + x) * 4 + 3];
        if (alpha > 14) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return canvas;
    }

    const pad = 6;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    out.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return out;
  }

  /**
   * Maps a normalized MediaPipe landmark (0..1) into stage CSS pixel coordinates,
   * matching CSS `object-fit: cover` and optional horizontal mirroring (`scaleX(-1)`).
   */
  _landmarkToStagePx(lm, { videoW, videoH, stageW, stageH, mirrored }) {
    const videoAR = videoW / Math.max(1, videoH);
    const stageAR = stageW / Math.max(1, stageH);

    let nx = lm.x;
    let ny = lm.y;

    if (videoAR > stageAR) {
      const visibleFrac = stageAR / videoAR;
      const crop = (1 - visibleFrac) * 0.5;
      nx = (nx - crop) / visibleFrac;
    } else {
      const visibleFrac = videoAR / stageAR;
      const crop = (1 - visibleFrac) * 0.5;
      ny = (ny - crop) / visibleFrac;
    }

    if (mirrored) {
      nx = 1 - nx;
    }

    return {
      x: nx * stageW,
      y: ny * stageH
    };
  }

  /**
   * Updates chest anchor from MediaPipe PoseLandmarker result and returns render transform.
   * Keeps motif strictly clear of top/bottom HUD overlays and heavily damped against head-motion jitter.
   */
  update({
    poseResult,
    videoW,
    videoH,
    stageW,
    stageH,
    mirrored = true,
    safeBounds = null,
    nowMs = performance.now()
  }) {
    const topSafe = safeBounds?.topPx ?? Math.max(96, stageH * 0.16);
    const bottomSafe = safeBounds?.bottomPx ?? Math.min(stageH - 220, stageH * 0.66);
    const safeMidY = topSafe + (bottomSafe - topSafe) * 0.48;

    const landmarks = poseResult?.landmarks?.[0];
    let trackedThisFrame = false;

    if (landmarks && landmarks.length > 12 && videoW > 0 && videoH > 0) {
      const leftShoulder = landmarks[11];  // Wearer's anatomical left shoulder
      const rightShoulder = landmarks[12]; // Wearer's anatomical right shoulder

      const lsVis = leftShoulder.visibility ?? 1;
      const rsVis = rightShoulder.visibility ?? 1;

      if (lsVis > 0.42 && rsVis > 0.42) {
        const ls = this._landmarkToStagePx(leftShoulder, {
          videoW,
          videoH,
          stageW,
          stageH,
          mirrored
        });
        const rs = this._landmarkToStagePx(rightShoulder, {
          videoW,
          videoH,
          stageW,
          stageH,
          mirrored
        });

        const sdx = rs.x - ls.x;
        const sdy = rs.y - ls.y;
        const shoulderWidthPx = Math.hypot(sdx, sdy);

        if (shoulderWidthPx > stageW * 0.14) {
          trackedThisFrame = true;
          this.lastPoseSeenMs = nowMs;

          // Unit vector perpendicular to shoulder line pointing downward along torso
          let downX = -sdy / shoulderWidthPx;
          let downY = sdx / shoulderWidthPx;
          if (downY < 0) {
            downX = -downX;
            downY = -downY;
          }

          // Refine downward torso vector using hips (23, 24) when clearly visible
          const leftHip = landmarks[23];
          const rightHip = landmarks[24];
          if (leftHip && rightHip && (leftHip.visibility ?? 0) > 0.5 && (rightHip.visibility ?? 0) > 0.5) {
            const lh = this._landmarkToStagePx(leftHip, { videoW, videoH, stageW, stageH, mirrored });
            const rh = this._landmarkToStagePx(rightHip, { videoW, videoH, stageW, stageH, mirrored });
            const shoulderMidX = (ls.x + rs.x) * 0.5;
            const shoulderMidY = (ls.y + rs.y) * 0.5;
            const hipMidX = (lh.x + rh.x) * 0.5;
            const hipMidY = (lh.y + rh.y) * 0.5;
            const torsoDx = hipMidX - shoulderMidX;
            const torsoDy = hipMidY - shoulderMidY;
            const torsoLen = Math.hypot(torsoDx, torsoDy);
            if (torsoLen > shoulderWidthPx * 0.4 && torsoDy > 0) {
              const tx = torsoDx / torsoLen;
              const ty = torsoDy / torsoLen;
              const bx = downX * 0.55 + tx * 0.45;
              const by = downY * 0.55 + ty * 0.45;
              const bLen = Math.hypot(bx, by) || 1;
              downX = bx / bLen;
              downY = by / bLen;
            }
          }

          // Upper-left chest placement (wearer's left chest, ~27% inward from left shoulder, ~36% down)
          const targetWidthPx = clamp(shoulderWidthPx * 0.34, 80, Math.min(156, stageW * 0.40));
          const halfH = (targetWidthPx / Math.max(0.25, this.motifAspect)) * 0.5;
          const halfW = targetWidthPx * 0.5;

          const rawTargetX = ls.x + 0.27 * sdx + 0.36 * shoulderWidthPx * downX;
          const rawTargetY = ls.y + 0.27 * sdy + 0.36 * shoulderWidthPx * downY;

          // Keep auto-tracked anchor inside unobstructed chest viewport (never behind top pill or bottom HUD)
          const targetX = clamp(rawTargetX, halfW + 14, stageW - halfW - 14);
          const targetY = clamp(
            rawTargetY,
            topSafe + halfH + 8,
            Math.max(topSafe + halfH + 8, bottomSafe - halfH - 8)
          );

          // Subtle natural shoulder tilt (keep within gentle bounds)
          const tiltRad = Math.atan2(downX, downY);
          const targetTiltDeg = clamp((-tiltRad * 180) / Math.PI * 0.45, -14, 14);

          if (this.anchorX === null || this.anchorY === null) {
            this.anchorX = targetX;
            this.anchorY = targetY;
            this.baseWidthPx = targetWidthPx;
            this.shoulderTiltDeg = targetTiltDeg;
          } else {
            // Deadband + slow damped step to eliminate pose jitter during head tilts/nods
            const dx = targetX - this.anchorX;
            const dy = targetY - this.anchorY;
            if (Math.hypot(dx, dy) > 2.5) {
              this.anchorX += clamp(0.09 * dx, -10, 10);
              this.anchorY += clamp(0.09 * dy, -10, 10);
            }
            const dw = targetWidthPx - this.baseWidthPx;
            if (Math.abs(dw) > 3.0) {
              this.baseWidthPx += clamp(0.06 * dw, -4, 4);
            }
            const dt = targetTiltDeg - this.shoulderTiltDeg;
            if (Math.abs(dt) > 1.8) {
              this.shoulderTiltDeg += clamp(0.06 * dt, -1.5, 1.5);
            }
          }
        }
      }
    }

    this.hasPoseLock = trackedThisFrame || nowMs - this.lastPoseSeenMs < 1500;

    // Default calm fallback chest position centered cleanly in the open garment zone
    if (this.anchorX === null || this.anchorY === null) {
      this.anchorX = stageW * 0.50;
      this.anchorY = safeMidY;
      this.baseWidthPx = clamp(stageW * 0.30, 88, 152);
      this.shoulderTiltDeg = 0;
    }

    const renderWidth = this.baseWidthPx * this.userScale;
    const renderHeight = renderWidth / Math.max(0.25, this.motifAspect);

    return {
      hasPoseLock: this.hasPoseLock,
      centerX: clamp(this.anchorX + this.dragOffsetX, 24, stageW - 24),
      // Allow manual drag freely across the stage (even below the collapsed controls capsule)
      centerY: clamp(this.anchorY + this.dragOffsetY, 54, Math.max(80, stageH - 78)),
      width: renderWidth,
      height: renderHeight,
      rotationDeg: this.shoulderTiltDeg + this.userRotationDeg
    };
  }
}
