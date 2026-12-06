import { QUIZ_DATA } from './quizData.js?v=10';
import { GestureEngine } from './gestureEngine.js?v=10';
import { ChestTryOnController } from './chestTryOnController.js?v=10';
import { SnapCaptureService } from './snapCaptureService.js?v=10';
import { AudioNarrator } from './audioNarrator.js?v=10';

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MEDIAPIPE_ESM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/+esm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
const DEFAULT_MOTIF_URL = './assets/default-motif.jpg';

const STATES = {
  INTRO: 'INTRO',
  ONBOARDING: 'ONBOARDING',
  QUIZ: 'QUIZ',
  FEEDBACK: 'FEEDBACK',
  TRYON: 'TRYON',
  REVIEW: 'REVIEW'
};

const ONBOARDING_STORAGE_KEY = 'chikankari_onboarding_seen_v1';

class ChikankariDiscoveryApp {
  constructor() {
    this.gestureEngine = new GestureEngine();
    this.tryOnController = new ChestTryOnController();
    this.snapService = new SnapCaptureService();
    this.audioNarrator = new AudioNarrator({
      onStateChange: (audioState) => this._renderAudioUI(audioState)
    });

    this.state = STATES.INTRO;
    this.questionIndex = 0;
    this.score = 0;
    this.includeStamp = true;

    this.hasLiveVideo = false;
    this.hasFallbackImage = false;
    this.facingMode = 'user';
    this.mirrored = true;
    this.controlsExpanded = false;

    this.faceLandmarker = null;
    this.poseLandmarker = null;
    this.modelsReady = false;
    this.modelsLoadingPromise = null;

    this.rafId = null;
    this.lastVideoTime = -1;
    this.lastTryOnTransform = null;
    this.modalConfirmReadyAtMs = Infinity;
    this.narrationFinished = true;

    this.isDraggingMotif = false;
    this.dragLastPos = { x: 0, y: 0 };
    this.activePointers = new Map();
    this.pinchBaseline = null;

    this._bindDom();
    this._bindEvents();
    this._preloadDefaultMotif();
  }

  _bindDom() {
    this.dom = {
      arStage: document.getElementById('arStage'),
      webcamVideo: document.getElementById('webcamVideo'),
      fallbackPhoto: document.getElementById('fallbackPhoto'),
      textileFallbackCard: document.getElementById('textileFallbackCard'),
      tryonCanvas: document.getElementById('tryonCanvas'),
      shutterFlash: document.getElementById('shutterFlash'),

      topBar: document.getElementById('topBar'),
      phaseLabel: document.getElementById('phaseLabel'),
      switchCameraBtn: document.getElementById('switchCameraBtn'),
      openGuideBtn: document.getElementById('openGuideBtn'),
      recenterHeadBtn: document.getElementById('recenterHeadBtn'),
      skipToTryOnBtn: document.getElementById('skipToTryOnBtn'),

      introView: document.getElementById('introView'),
      startCameraBtn: document.getElementById('startCameraBtn'),
      introPhotoInput: document.getElementById('introPhotoInput'),
      startTextileModeBtn: document.getElementById('startTextileModeBtn'),
      statusNote: document.getElementById('statusNote'),

      onboardingView: document.getElementById('onboardingView'),
      onboardingStartBtn: document.getElementById('onboardingStartBtn'),

      quizView: document.getElementById('quizView'),
      quizProgressFill: document.getElementById('quizProgressFill'),
      questionEyebrow: document.getElementById('questionEyebrow'),
      questionText: document.getElementById('questionText'),
      gestureCueBar: document.getElementById('gestureCueBar'),
      cueLeftArrow: document.getElementById('cueLeftArrow'),
      cueRightArrow: document.getElementById('cueRightArrow'),
      gestureCueText: document.getElementById('gestureCueText'),
      blinkRingSvg: document.getElementById('blinkRingSvg'),
      blinkRingArc: document.getElementById('blinkRingArc'),
      optionLeftBtn: document.getElementById('optionLeftBtn'),
      optionRightBtn: document.getElementById('optionRightBtn'),
      optionLeftState: document.getElementById('optionLeftState'),
      optionRightState: document.getElementById('optionRightState'),
      optionLeftHoldBar: document.getElementById('optionLeftHoldBar'),
      optionRightHoldBar: document.getElementById('optionRightHoldBar'),
      optionLeftTitle: document.getElementById('optionLeftTitle'),
      optionLeftSub: document.getElementById('optionLeftSub'),
      optionRightTitle: document.getElementById('optionRightTitle'),
      optionRightSub: document.getElementById('optionRightSub'),

      feedbackView: document.getElementById('feedbackView'),
      feedbackBadge: document.getElementById('feedbackBadge'),
      audioWave: document.getElementById('audioWave'),
      replayAudioBtn: document.getElementById('replayAudioBtn'),
      muteAudioBtn: document.getElementById('muteAudioBtn'),
      feedbackHeading: document.getElementById('feedbackHeading'),
      feedbackNote: document.getElementById('feedbackNote'),
      feedbackContinueBtn: document.getElementById('feedbackContinueBtn'),
      feedbackGestureHint: document.getElementById('feedbackGestureHint'),

      tryonView: document.getElementById('tryonView'),
      tryonTopChipRow: document.querySelector('.tryon-top-chip-row'),
      tryonBottomDock: document.querySelector('.tryon-bottom-dock'),
      tryonControlsCard: document.getElementById('tryonControlsCard'),
      toggleControlsBtn: document.getElementById('toggleControlsBtn'),
      controlsChevron: document.getElementById('controlsChevron'),
      tryonControlsBody: document.getElementById('tryonControlsBody'),
      poseStatusText: document.getElementById('poseStatusText'),
      scaleSlider: document.getElementById('scaleSlider'),
      scaleValue: document.getElementById('scaleValue'),
      rotateSlider: document.getElementById('rotateSlider'),
      rotateValue: document.getElementById('rotateValue'),
      motifUploadInput: document.getElementById('motifUploadInput'),
      fallbackPhotoLabel: document.getElementById('fallbackPhotoLabel'),
      tryonPhotoInput: document.getElementById('tryonPhotoInput'),
      stampToggleBtn: document.getElementById('stampToggleBtn'),
      resetMotifBtn: document.getElementById('resetMotifBtn'),
      backToQuizBtn: document.getElementById('backToQuizBtn'),
      shutterBtn: document.getElementById('shutterBtn'),
      recalibrateBtn: document.getElementById('recalibrateBtn'),

      reviewView: document.getElementById('reviewView'),
      capturedPreviewImg: document.getElementById('capturedPreviewImg'),
      retakeBtn: document.getElementById('retakeBtn'),
      downloadPngBtn: document.getElementById('downloadPngBtn'),
      sharePngBtn: document.getElementById('sharePngBtn')
    };
  }

  _bindEvents() {
    this.dom.startCameraBtn.addEventListener('click', () => {
      this.audioNarrator.unlock();
      this.launchWithCamera();
    });
    this.dom.startTextileModeBtn.addEventListener('click', () => {
      this.audioNarrator.unlock();
      this.launchFallbackTextile();
    });

    this.dom.introPhotoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        this.audioNarrator.unlock();
        this.launchWithPhoto(file);
      }
    });

    this.dom.onboardingStartBtn.addEventListener('click', () => {
      this.audioNarrator.unlock();
      this._markOnboardingSeen();
      this.gestureEngine.recalibrateNeutral();
      this.gestureEngine.resetSelection();
      this._setState(STATES.QUIZ);
    });

    this.dom.switchCameraBtn.addEventListener('click', () => this.switchCamera());

    this.dom.toggleControlsBtn.addEventListener('click', () => {
      this._setControlsExpanded(!this.controlsExpanded);
    });

    this.dom.openGuideBtn.addEventListener('click', () => {
      this.audioNarrator.stop();
      this._setState(STATES.ONBOARDING);
    });

    this.dom.tryonPhotoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this._applyFallbackPhoto(file);
    });

    this.dom.recenterHeadBtn.addEventListener('click', () => {
      this.gestureEngine.recalibrateNeutral();
      this.dom.recenterHeadBtn.textContent = 'Centered';
      setTimeout(() => {
        this.dom.recenterHeadBtn.textContent = 'Re-center';
      }, 900);
    });

    this.dom.skipToTryOnBtn.addEventListener('click', () => {
      this.audioNarrator.stop();
      if (this.state === STATES.TRYON) {
        this._setState(STATES.QUIZ);
        this._renderCurrentQuestion();
      } else {
        this._setState(STATES.TRYON);
      }
    });

    // Direct Tap/Click fallback on option cards (tap once to select, tap again to confirm)
    this.dom.optionLeftBtn.addEventListener('click', () => this._handleOptionTap('LEFT'));
    this.dom.optionRightBtn.addEventListener('click', () => this._handleOptionTap('RIGHT'));

    this.dom.replayAudioBtn.addEventListener('click', () => {
      this.audioNarrator.unlock();
      this.audioNarrator.replay();
    });
    this.dom.muteAudioBtn.addEventListener('click', () => {
      this.audioNarrator.toggleMute();
    });

    this.dom.feedbackContinueBtn.addEventListener('click', () => this._advanceAfterFeedback());

    // Try-On controls
    this.dom.scaleSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.tryOnController.setUserScale(val);
      this.dom.scaleValue.textContent = `${val.toFixed(1)}×`;
    });

    this.dom.rotateSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.tryOnController.setUserRotation(val);
      this.dom.rotateValue.textContent = `${Math.round(val)}°`;
    });

    this.dom.motifUploadInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      this.dom.poseStatusText.textContent = 'Processing motif & removing background…';
      try {
        await this.tryOnController.loadMotifFromFile(file);
        this.dom.poseStatusText.textContent = 'Custom motif ready · Drag to reposition';
      } catch {
        this.dom.poseStatusText.textContent = 'Could not load that image format';
      }
      e.target.value = '';
    });

    this.dom.stampToggleBtn.addEventListener('click', () => {
      this.includeStamp = !this.includeStamp;
      this.dom.stampToggleBtn.classList.toggle('is-active', this.includeStamp);
      this.dom.stampToggleBtn.textContent = this.includeStamp ? 'Stamp: On' : 'Stamp: Off';
    });

    this.dom.resetMotifBtn.addEventListener('click', () => {
      this.tryOnController.resetTransform();
      this._syncTryOnSliders();
    });

    this.dom.backToQuizBtn.addEventListener('click', () => {
      this.questionIndex = 0;
      this.score = 0;
      this._renderCurrentQuestion();
      this._setState(STATES.QUIZ);
    });

    this.dom.recalibrateBtn.addEventListener('click', () => {
      this.tryOnController.anchorX = null;
      this.tryOnController.anchorY = null;
      this.tryOnController.resetTransform();
      this._syncTryOnSliders();
    });

    this.dom.shutterBtn.addEventListener('click', () => this._captureSnap());

    this.dom.retakeBtn.addEventListener('click', () => {
      this._setState(STATES.TRYON);
    });

    this.dom.downloadPngBtn.addEventListener('click', () => {
      this.snapService.downloadPng();
    });

    this.dom.sharePngBtn.addEventListener('click', async () => {
      const res = await this.snapService.sharePng();
      if (res.reason === 'fallback-downloaded') {
        this.dom.sharePngBtn.textContent = 'Saved PNG';
        setTimeout(() => {
          this.dom.sharePngBtn.textContent = 'Share';
        }, 1800);
      }
    });

    // Pointer Dragging, Pinch-to-Scale/Rotate & Wheel Zoom for Motif on Try-On Canvas
    const canvas = this.dom.tryonCanvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== STATES.TRYON) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);

      if (this.activePointers.size === 1) {
        this.isDraggingMotif = true;
        this.dragLastPos = { x: e.clientX, y: e.clientY };
        this.pinchBaseline = null;
      } else if (this.activePointers.size === 2) {
        this.isDraggingMotif = true;
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        this.pinchBaseline = {
          dist: Math.max(10, dist),
          angle,
          scale: this.tryOnController.userScale,
          rotation: this.tryOnController.userRotationDeg
        };
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.state !== STATES.TRYON || !this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2 && this.pinchBaseline) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        const nextScale = this.pinchBaseline.scale * (dist / this.pinchBaseline.dist);
        const deltaDeg = ((angle - this.pinchBaseline.angle) * 180) / Math.PI;
        this.tryOnController.setUserScale(nextScale);
        this.tryOnController.setUserRotation(this.pinchBaseline.rotation + deltaDeg);
        this._syncTryOnSliders();
      } else if (this.activePointers.size === 1 && this.isDraggingMotif) {
        const dx = e.clientX - this.dragLastPos.x;
        const dy = e.clientY - this.dragLastPos.y;
        this.dragLastPos = { x: e.clientX, y: e.clientY };
        this.tryOnController.nudgeOffset(dx, dy);
      }
    });

    const endDrag = (e) => {
      this.activePointers.delete(e.pointerId);
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (this.activePointers.size === 1) {
        const remaining = Array.from(this.activePointers.values())[0];
        this.dragLastPos = { x: remaining.x, y: remaining.y };
        this.pinchBaseline = null;
      } else if (this.activePointers.size === 0) {
        this.isDraggingMotif = false;
        this.pinchBaseline = null;
      }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.state !== STATES.TRYON) return;
        e.preventDefault();
        const delta = -Math.sign(e.deltaY) * 0.08;
        this.tryOnController.setUserScale(this.tryOnController.userScale + delta);
        this._syncTryOnSliders();
      },
      { passive: false }
    );

    // Keyboard shortcuts for desktop demo convenience
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (this.state === STATES.ONBOARDING && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.dom.onboardingStartBtn.click();
      } else if (this.state === STATES.QUIZ) {
        if (e.key === 'ArrowLeft') {
          this.gestureEngine.selectedSide = 'LEFT';
          this._renderQuizSelectionUI('LEFT', 0, 'LEFT');
        } else if (e.key === 'ArrowRight') {
          this.gestureEngine.selectedSide = 'RIGHT';
          this._renderQuizSelectionUI('RIGHT', 0, 'RIGHT');
        } else if ((e.key === 'Enter' || e.key === ' ') && this.gestureEngine.selectedSide) {
          e.preventDefault();
          this._confirmQuizChoice(this.gestureEngine.selectedSide);
        }
      } else if (this.state === STATES.FEEDBACK && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this._advanceAfterFeedback();
      } else if (this.state === STATES.TRYON && e.key === ' ') {
        e.preventDefault();
        this._captureSnap();
      }
    });

    window.addEventListener('resize', () => this._resizeTryOnCanvas());
  }

  async _preloadDefaultMotif() {
    try {
      await this.tryOnController.loadMotifFromUrl(DEFAULT_MOTIF_URL);
    } catch (err) {
      console.warn('Default motif preload notice:', err);
    }
  }

  _setIntroStatus(msg) {
    if (!msg) {
      this.dom.statusNote.classList.add('hidden');
      this.dom.statusNote.textContent = '';
    } else {
      this.dom.statusNote.classList.remove('hidden');
      this.dom.statusNote.textContent = msg;
    }
  }

  async launchWithCamera() {
    this.dom.startCameraBtn.disabled = true;
    this.dom.startCameraBtn.textContent = 'Initializing Camera…';
    this._setIntroStatus('Loading face & pose tracking models…');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Webcam API unavailable in this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      this.dom.webcamVideo.srcObject = stream;
      await this.dom.webcamVideo.play();

      this.hasLiveVideo = true;
      this.hasFallbackImage = false;
      this.facingMode = 'user';
      this.mirrored = true;

      this.dom.webcamVideo.classList.add('is-mirrored');
      this.dom.webcamVideo.classList.remove('hidden');
      this.dom.fallbackPhoto.classList.add('hidden');
      this.dom.textileFallbackCard.classList.add('hidden');
      this.dom.fallbackPhotoLabel.classList.add('hidden');

      await this._ensureMediaPipeModels();

      this.questionIndex = 0;
      this.score = 0;
      this.gestureEngine.resetSession();
      this._renderCurrentQuestion();
      this._enterQuizOrOnboarding();
      this._startLoop();
    } catch (err) {
      this._setIntroStatus(
        'Camera access unavailable. You can upload a portrait photo or preview on textile.'
      );
      this.dom.startCameraBtn.disabled = false;
      this.dom.startCameraBtn.textContent = 'Begin with Camera';
      console.warn('Camera startup fallback:', err?.message || err);
    }
  }

  launchWithPhoto(file) {
    this._applyFallbackPhoto(file);
    this.questionIndex = 0;
    this.score = 0;
    this._renderCurrentQuestion();
    this._enterQuizOrOnboarding();
    this._startLoop();
  }

  launchFallbackTextile() {
    this.hasLiveVideo = false;
    this.hasFallbackImage = false;
    this.mirrored = false;

    this.dom.webcamVideo.classList.add('hidden');
    this.dom.fallbackPhoto.classList.add('hidden');
    this.dom.textileFallbackCard.classList.remove('hidden');
    this.dom.fallbackPhotoLabel.classList.remove('hidden');

    this.questionIndex = 0;
    this.score = 0;
    this._renderCurrentQuestion();
    this._enterQuizOrOnboarding();
    this._startLoop();
  }

  _hasSeenOnboarding() {
    try {
      return window.localStorage?.getItem(ONBOARDING_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  _markOnboardingSeen() {
    try {
      window.localStorage?.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // Ignore private-browsing storage restrictions
    }
  }

  _enterQuizOrOnboarding() {
    if (!this._hasSeenOnboarding()) {
      this._setState(STATES.ONBOARDING);
    } else {
      this._setState(STATES.QUIZ);
    }
  }

  _applyFallbackPhoto(file) {
    const url = URL.createObjectURL(file);
    this.dom.fallbackPhoto.onload = () => URL.revokeObjectURL(url);
    this.dom.fallbackPhoto.src = url;

    this.hasLiveVideo = false;
    this.hasFallbackImage = true;
    this.mirrored = false;

    this.dom.webcamVideo.classList.add('hidden');
    this.dom.textileFallbackCard.classList.add('hidden');
    this.dom.fallbackPhoto.classList.remove('hidden');
    this.dom.fallbackPhotoLabel.classList.remove('hidden');
  }

  /**
   * Initializes MediaPipe FaceLandmarker + PoseLandmarker with GPU->CPU delegate fallback
   * and scoped suppression of harmless TFLite INFO stderr/console logs.
   */
  async _ensureMediaPipeModels() {
    if (this.modelsReady) return;
    if (this.modelsLoadingPromise) return this.modelsLoadingPromise;

    this.modelsLoadingPromise = (async () => {
      const vision = await import(MEDIAPIPE_ESM_URL);
      const { FilesetResolver, FaceLandmarker, PoseLandmarker } = vision;

      const origErr = console.error;
      const origWarn = console.warn;
      const origInfo = console.info;

      const isHarmlessTfLiteLog = (args) => {
        const text = args.map((a) => String(a)).join(' ');
        return (
          text.includes('INFO: Created TensorFlow Lite') ||
          text.includes('TensorFlow Lite XNNPACK') ||
          text.includes('W0000 ') ||
          text.includes('I0000 ')
        );
      };

      console.error = (...args) => {
        if (!isHarmlessTfLiteLog(args)) origErr.apply(console, args);
      };
      console.warn = (...args) => {
        if (!isHarmlessTfLiteLog(args)) origWarn.apply(console, args);
      };
      console.info = (...args) => {
        if (!isHarmlessTfLiteLog(args)) origInfo.apply(console, args);
      };

      try {
        const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

        const createWithFallback = async (creator, optionsBuilder) => {
          try {
            return await creator(fileset, optionsBuilder('GPU'));
          } catch {
            return await creator(fileset, optionsBuilder('CPU'));
          }
        };

        this.faceLandmarker = await createWithFallback(
          FaceLandmarker.createFromOptions.bind(FaceLandmarker),
          (delegate) => ({
            baseOptions: {
              modelAssetPath: FACE_MODEL_URL,
              delegate
            },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true
          })
        );

        this.poseLandmarker = await createWithFallback(
          PoseLandmarker.createFromOptions.bind(PoseLandmarker),
          (delegate) => ({
            baseOptions: {
              modelAssetPath: POSE_MODEL_URL,
              delegate
            },
            runningMode: 'VIDEO',
            numPoses: 1
          })
        );

        this.modelsReady = true;
      } finally {
        console.error = origErr;
        console.warn = origWarn;
        console.info = origInfo;
      }
    })();

    return this.modelsLoadingPromise;
  }

  _setState(nextState) {
    this.state = nextState;

    const showTopBar = nextState !== STATES.INTRO && nextState !== STATES.REVIEW;
    this.dom.topBar.classList.toggle('hidden', !showTopBar);

    this.dom.introView.classList.toggle('hidden', nextState !== STATES.INTRO);
    this.dom.onboardingView.classList.toggle('hidden', nextState !== STATES.ONBOARDING);
    this.dom.quizView.classList.toggle(
      'hidden',
      nextState !== STATES.QUIZ && nextState !== STATES.ONBOARDING
    );
    this.dom.feedbackView.classList.toggle('hidden', nextState !== STATES.FEEDBACK);
    this.dom.tryonView.classList.toggle('hidden', nextState !== STATES.TRYON);
    this.dom.reviewView.classList.toggle('hidden', nextState !== STATES.REVIEW);

    const showTryOnCanvas = nextState === STATES.TRYON;
    this.dom.tryonCanvas.classList.toggle('hidden', !showTryOnCanvas);
    if (!showTryOnCanvas && this.dom.tryonCanvas.width > 0) {
      const ctx = this.dom.tryonCanvas.getContext('2d');
      ctx.clearRect(0, 0, this.dom.tryonCanvas.width, this.dom.tryonCanvas.height);
    }

    if (nextState === STATES.QUIZ) {
      this.dom.phaseLabel.textContent = `0${this.questionIndex + 1} / 0${QUIZ_DATA.length}`;
      this.dom.skipToTryOnBtn.textContent = 'Try-On';
      this.dom.switchCameraBtn.classList.toggle('hidden', !this.hasLiveVideo);
      this.dom.openGuideBtn.classList.remove('hidden');
      this.dom.recenterHeadBtn.classList.toggle('hidden', !this.hasLiveVideo);
    } else if (nextState === STATES.ONBOARDING) {
      this.dom.phaseLabel.textContent = 'Guide';
      this.dom.skipToTryOnBtn.textContent = 'Try-On';
      this.dom.switchCameraBtn.classList.add('hidden');
      this.dom.openGuideBtn.classList.add('hidden');
      this.dom.recenterHeadBtn.classList.add('hidden');
    } else if (nextState === STATES.TRYON) {
      this.dom.phaseLabel.textContent = 'Virtual Try-On';
      this.dom.skipToTryOnBtn.textContent = 'Quiz';
      this.dom.switchCameraBtn.classList.toggle('hidden', !this.hasLiveVideo);
      this.dom.openGuideBtn.classList.add('hidden');
      this.dom.recenterHeadBtn.classList.add('hidden');
      this._resizeTryOnCanvas();
      this._syncTryOnSliders();
    } else if (nextState === STATES.FEEDBACK) {
      this.dom.switchCameraBtn.classList.add('hidden');
      this.dom.openGuideBtn.classList.add('hidden');
      this.dom.recenterHeadBtn.classList.add('hidden');
      this.modalConfirmReadyAtMs = Infinity;
    }
  }

  _setControlsExpanded(expanded) {
    this.controlsExpanded = Boolean(expanded);
    this.dom.tryonControlsCard.classList.toggle('is-collapsed', !this.controlsExpanded);
    this.dom.tryonControlsBody.classList.toggle('hidden', !this.controlsExpanded);
    this.dom.toggleControlsBtn.setAttribute('aria-expanded', String(this.controlsExpanded));
    this.dom.controlsChevron.textContent = this.controlsExpanded ? '▾' : '▴';
  }

  async switchCamera() {
    if (!this.hasLiveVideo || !navigator.mediaDevices?.getUserMedia) return;

    const prevMode = this.facingMode;
    const nextMode = prevMode === 'user' ? 'environment' : 'user';
    const prevStream = this.dom.webcamVideo.srcObject;

    this.dom.switchCameraBtn.disabled = true;
    this.dom.switchCameraBtn.textContent = 'Switching…';

    try {
      if (prevStream && typeof prevStream.getTracks === 'function') {
        prevStream.getTracks().forEach((track) => track.stop());
      }

      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      this.dom.webcamVideo.srcObject = newStream;
      await this.dom.webcamVideo.play();

      const activeTrack = newStream.getVideoTracks()[0];
      const detectedFacing = activeTrack?.getSettings?.().facingMode;
      this.facingMode = detectedFacing || nextMode;
      this.mirrored = this.facingMode !== 'environment';
      this.dom.webcamVideo.classList.toggle('is-mirrored', this.mirrored);
      this.lastVideoTime = -1;

      this.gestureEngine.recalibrateNeutral();
      this.tryOnController.anchorX = null;
      this.tryOnController.anchorY = null;
    } catch (err) {
      console.warn('Camera switch fallback:', err?.message || err);
      // Attempt to restore previous camera if target camera unavailable
      try {
        const restoreStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: prevMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        this.dom.webcamVideo.srcObject = restoreStream;
        await this.dom.webcamVideo.play();
      } catch {
        // Ignore restore error
      }
    } finally {
      this.dom.switchCameraBtn.disabled = false;
      this.dom.switchCameraBtn.textContent = 'Flip Cam';
    }
  }

  _renderCurrentQuestion() {
    const q = QUIZ_DATA[this.questionIndex];
    this.gestureEngine.resetSelection();

    const pct = ((this.questionIndex + 1) / QUIZ_DATA.length) * 100;
    this.dom.quizProgressFill.style.width = `${pct}%`;

    this.dom.questionEyebrow.textContent = q.eyebrow;
    this.dom.questionText.textContent = q.question;

    this.dom.optionLeftTitle.textContent = q.optionA.label;
    this.dom.optionLeftSub.textContent = q.optionA.sub;
    this.dom.optionRightTitle.textContent = q.optionB.label;
    this.dom.optionRightSub.textContent = q.optionB.sub;

    this._renderQuizSelectionUI(null, 0, 'NONE');
  }

  _renderQuizSelectionUI(
    selectedSide,
    blinkProgress,
    tiltCue,
    { latchCandidate = null, latchProgress = 0, faceDetected = true } = {}
  ) {
    const leftSelected = selectedSide === 'LEFT';
    const rightSelected = selectedSide === 'RIGHT';
    const leftHolding = !leftSelected && latchCandidate === 'LEFT' && latchProgress > 0;
    const rightHolding = !rightSelected && latchCandidate === 'RIGHT' && latchProgress > 0;

    this.dom.optionLeftBtn.classList.toggle('is-selected', leftSelected);
    this.dom.optionRightBtn.classList.toggle('is-selected', rightSelected);
    this.dom.optionLeftBtn.classList.toggle('is-holding', leftHolding);
    this.dom.optionRightBtn.classList.toggle('is-holding', rightHolding);

    this.dom.optionLeftState.textContent = leftSelected
      ? 'Selected'
      : leftHolding
      ? 'Hold…'
      : '';
    this.dom.optionRightState.textContent = rightSelected
      ? 'Selected'
      : rightHolding
      ? 'Hold…'
      : '';

    this.dom.optionLeftHoldBar.style.width = leftSelected
      ? '100%'
      : leftHolding
      ? `${Math.round(latchProgress * 100)}%`
      : '0%';
    this.dom.optionRightHoldBar.style.width = rightSelected
      ? '100%'
      : rightHolding
      ? `${Math.round(latchProgress * 100)}%`
      : '0%';

    this.dom.cueLeftArrow.classList.toggle('is-lit', leftSelected || tiltCue === 'LEFT');
    this.dom.cueRightArrow.classList.toggle('is-lit', rightSelected || tiltCue === 'RIGHT');

    if (!this.hasLiveVideo) {
      this.dom.gestureCueText.textContent = selectedSide
        ? 'Tap selected card again to confirm'
        : 'Tap an option card to select';
    } else if (!faceDetected) {
      this.dom.gestureCueText.textContent = 'Center face in good light';
    } else if (leftHolding || rightHolding) {
      const targetLabel = latchCandidate === 'LEFT' ? 'A' : 'B';
      this.dom.gestureCueText.textContent = `Hold tilt to select ${targetLabel}…`;
    } else if (selectedSide === null) {
      this.dom.gestureCueText.textContent = 'Tilt head left or right to explore';
    } else {
      const sideLabel = selectedSide === 'LEFT' ? 'A' : 'B';
      this.dom.gestureCueText.textContent = `Option ${sideLabel} selected · Nod or slow blink to confirm`;
    }

    if (blinkProgress > 0.02) {
      this.dom.blinkRingSvg.classList.remove('hidden');
      const circumference = 2 * Math.PI * 9;
      this.dom.blinkRingArc.style.strokeDashoffset = String(
        circumference * (1 - Math.min(1, blinkProgress))
      );
    } else {
      this.dom.blinkRingSvg.classList.add('hidden');
    }
  }

  _handleOptionTap(side) {
    if (this.state !== STATES.QUIZ) return;
    if (this.gestureEngine.selectedSide === side) {
      this._confirmQuizChoice(side);
    } else {
      this.gestureEngine.selectedSide = side;
      this._renderQuizSelectionUI(side, 0, side);
    }
  }

  _confirmQuizChoice(side) {
    if (this.state !== STATES.QUIZ) return;
    const q = QUIZ_DATA[this.questionIndex];
    const isCorrect = side === q.correctSide;
    if (isCorrect) this.score += 1;

    const correctLabel = q.correctSide === 'LEFT' ? q.optionA.label : q.optionB.label;

    this.dom.feedbackBadge.textContent = isCorrect
      ? `Question 0${this.questionIndex + 1} · Correct`
      : `Question 0${this.questionIndex + 1} · Heritage Note`;
    this.dom.feedbackHeading.textContent = isCorrect
      ? correctLabel
      : `Actually: ${correctLabel}`;
    this.dom.feedbackNote.textContent = q.culturalNote;

    this.narrationFinished = false;
    this._setState(STATES.FEEDBACK);
    this.audioNarrator.play(q.audioSrc, `${correctLabel}. ${q.culturalNote}`);
  }

  _renderAudioUI({ isPlaying, isMuted, hasFinished }) {
    this.narrationFinished = Boolean(hasFinished);
    this.dom.audioWave.classList.toggle('is-playing', Boolean(isPlaying && !isMuted));
    this.dom.muteAudioBtn.classList.toggle('is-muted', Boolean(isMuted));
    this.dom.muteAudioBtn.textContent = isMuted ? 'Unmute' : 'Mute';

    if (this.state === STATES.FEEDBACK) {
      if (isPlaying && !isMuted) {
        this.modalConfirmReadyAtMs = Infinity;
        this.dom.feedbackGestureHint.textContent =
          'Playing explanation · Tap Continue anytime to skip';
      } else if (hasFinished) {
        this.modalConfirmReadyAtMs = performance.now() + 450;
        this.dom.feedbackGestureHint.textContent = isMuted
          ? 'Audio muted · Nod, slow blink, or tap Continue'
          : 'Explanation finished · Nod, slow blink, or tap Continue';
      }
    }
  }

  _advanceAfterFeedback() {
    this.audioNarrator.stop();
    this._goNextQuestionOrTryOn();
  }

  _goNextQuestionOrTryOn() {
    if (this.questionIndex + 1 < QUIZ_DATA.length) {
      this.questionIndex += 1;
      this._renderCurrentQuestion();
      this._setState(STATES.QUIZ);
    } else {
      this._setState(STATES.TRYON);
    }
  }

  _syncTryOnSliders() {
    this.dom.scaleSlider.value = String(this.tryOnController.userScale);
    this.dom.scaleValue.textContent = `${this.tryOnController.userScale.toFixed(1)}×`;
    this.dom.rotateSlider.value = String(this.tryOnController.userRotationDeg);
    this.dom.rotateValue.textContent = `${Math.round(this.tryOnController.userRotationDeg)}°`;
  }

  _resizeTryOnCanvas() {
    const stage = this.dom.arStage;
    const canvas = this.dom.tryonCanvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w > 0 && h > 0) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
  }

  _startLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);

    const tick = () => {
      this._processFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _processFrame() {
    const nowMs = performance.now();
    const video = this.dom.webcamVideo;
    const hasNewVideoFrame =
      this.hasLiveVideo &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.currentTime !== this.lastVideoTime;

    if (hasNewVideoFrame) {
      this.lastVideoTime = video.currentTime;
    }

    // 1. Face gesture detection for Quiz & Modal Advance
    if (
      this.hasLiveVideo &&
      this.modelsReady &&
      this.faceLandmarker &&
      hasNewVideoFrame &&
      (this.state === STATES.QUIZ || this.state === STATES.FEEDBACK)
    ) {
      const faceResult = this.faceLandmarker.detectForVideo(video, nowMs);
      const matrixData = faceResult?.facialTransformationMatrixes?.[0]?.data || null;
      const blendshapes = faceResult?.faceBlendshapes?.[0]?.categories || null;

      if (this.state === STATES.QUIZ) {
        const g = this.gestureEngine.update({
          matrixData,
          blendshapes,
          timestampMs: nowMs,
          allowSelection: true,
          allowConfirm: true
        });
        this._renderQuizSelectionUI(g.selectedSide, g.blinkProgress, g.tiltCue, {
          latchCandidate: g.latchCandidate,
          latchProgress: g.latchProgress,
          faceDetected: g.faceDetected
        });

        if (g.confirmed && g.selectedSide) {
          this._confirmQuizChoice(g.selectedSide);
        }
      } else {
        // Do not advance until narration finishes (unless user explicitly taps Continue)
        const canModalConfirm = this.narrationFinished && nowMs >= this.modalConfirmReadyAtMs;
        if (this.gestureEngine.selectedSide === null) {
          this.gestureEngine.selectedSide = 'LEFT'; // Virtual latch solely for modal confirm
        }
        const g = this.gestureEngine.update({
          matrixData,
          blendshapes,
          timestampMs: nowMs,
          allowSelection: false,
          allowConfirm: canModalConfirm
        });

        if (g.confirmed && canModalConfirm) {
          if (this.state === STATES.FEEDBACK) {
            this._advanceAfterFeedback();
          }
        }
      }
    }

    // 2. Chest Try-On Pose Tracking + Canvas Render
    if (this.state === STATES.TRYON) {
      let poseResult = null;
      if (this.hasLiveVideo && this.modelsReady && this.poseLandmarker && hasNewVideoFrame) {
        poseResult = this.poseLandmarker.detectForVideo(video, nowMs);
      }

      const stageW = this.dom.arStage.clientWidth || 360;
      const stageH = this.dom.arStage.clientHeight || 640;
      const safeBounds = this._measureTryOnSafeBounds(stageH);

      const transform = this.tryOnController.update({
        poseResult,
        videoW: video.videoWidth || 0,
        videoH: video.videoHeight || 0,
        stageW,
        stageH,
        mirrored: this.mirrored,
        safeBounds,
        nowMs
      });

      this.lastTryOnTransform = transform;
      this._renderTryOnCanvas(transform, stageW, stageH);

      if (this.hasLiveVideo) {
        this.dom.poseStatusText.textContent = transform.hasPoseLock
          ? 'Chest anchor locked · Drag motif to fine-tune'
          : 'Step back slightly to frame shoulders · Drag anytime';
      } else {
        this.dom.poseStatusText.textContent = 'Drag motif onto garment · Adjust scale & angle';
      }
    }
  }

  _measureTryOnSafeBounds(stageH) {
    const stageRect = this.dom.arStage.getBoundingClientRect();
    let topPx = Math.max(96, stageH * 0.16);
    let bottomPx = Math.min(stageH - 220, stageH * 0.66);

    if (stageRect.height > 0) {
      if (this.dom.tryonTopChipRow) {
        const chipRect = this.dom.tryonTopChipRow.getBoundingClientRect();
        if (chipRect.height > 0) {
          topPx = Math.max(topPx, chipRect.bottom - stageRect.top + 8);
        }
      }
      if (this.dom.tryonBottomDock) {
        const dockRect = this.dom.tryonBottomDock.getBoundingClientRect();
        if (dockRect.height > 0) {
          bottomPx = Math.min(bottomPx, dockRect.top - stageRect.top - 8);
        }
      }
    }

    return {
      topPx,
      bottomPx: Math.max(topPx + 120, bottomPx)
    };
  }

  _renderTryOnCanvas(transform, stageW, stageH) {
    const canvas = this.dom.tryonCanvas;
    if (canvas.width === 0 || canvas.height === 0) {
      this._resizeTryOnCanvas();
    }

    const ctx = canvas.getContext('2d');
    const dprX = canvas.width / Math.max(1, stageW);
    const dprY = canvas.height / Math.max(1, stageH);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const motif = this.tryOnController.motifCanvas;
    if (!motif) return;

    ctx.save();
    ctx.scale(dprX, dprY);
    ctx.translate(transform.centerX, transform.centerY);
    ctx.rotate((transform.rotationDeg * Math.PI) / 180);
    ctx.shadowColor = 'rgba(30, 10, 15, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(
      motif,
      -transform.width / 2,
      -transform.height / 2,
      transform.width,
      transform.height
    );

    if (this.isDraggingMotif) {
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(107, 29, 46, 0.36)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        -transform.width / 2 - 4,
        -transform.height / 2 - 4,
        transform.width + 8,
        transform.height + 8
      );
    }
    ctx.restore();
  }

  async _captureSnap() {
    this.dom.shutterFlash.classList.remove('hidden');
    setTimeout(() => this.dom.shutterFlash.classList.add('hidden'), 240);

    const stageW = this.dom.arStage.clientWidth || 360;
    const stageH = this.dom.arStage.clientHeight || 640;

    if (!this.lastTryOnTransform) {
      this.lastTryOnTransform = this.tryOnController.update({
        poseResult: null,
        videoW: this.dom.webcamVideo.videoWidth || 0,
        videoH: this.dom.webcamVideo.videoHeight || 0,
        stageW,
        stageH,
        mirrored: this.mirrored,
        safeBounds: this._measureTryOnSafeBounds(stageH),
        nowMs: performance.now()
      });
    }

    const result = await this.snapService.capture({
      videoEl: this.dom.webcamVideo,
      fallbackImageEl: this.dom.fallbackPhoto,
      hasLiveVideo: this.hasLiveVideo,
      hasFallbackImage: this.hasFallbackImage,
      mirrored: this.mirrored,
      stageW,
      stageH,
      motifCanvas: this.tryOnController.motifCanvas,
      transform: this.lastTryOnTransform,
      includeStamp: this.includeStamp
    });

    this.dom.capturedPreviewImg.src = result.dataUrl;
    this._setState(STATES.REVIEW);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new ChikankariDiscoveryApp();
});
