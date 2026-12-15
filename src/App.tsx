import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppShell } from './components/features/AppShell';
import { ToastContainer } from './components/ui/Toast';
import { APP_CONFIG } from './config/app.config';
import { ROUTES, type AppRoutePath } from './config/routes';
import { STRINGS } from './content/strings.en';
import { useBeforeUnload } from './hooks/useBeforeUnload';
import { useBrowserSupport } from './hooks/useBrowserSupport';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import { analyzeClipAudio } from './lib/audio';
import { sliceCaptionsForTrim } from './lib/captions';
import {
  loadVideoAssetFromUrl,
  probeSampleVideoExists,
  validateVideoFile,
} from './lib/video';
import { EditorPage } from './pages/Editor';
import { ErrorPage } from './pages/ErrorPage';
import { HighlightsPage } from './pages/Highlights';
import { NotFoundPage } from './pages/NotFound';
import { UnsupportedPage } from './pages/Unsupported';
import { UploadPage } from './pages/Upload';
import type {
  AspectRatioId,
  BrandId,
  CaptionLine,
  CaptionStyleId,
  ExportStatus,
  FramingSettings,
  HighlightSuggestion,
  HookAnimationId,
  PostCopy,
  SessionExport,
  VideoAsset,
} from './types';

interface ErrorBoundaryState {
  hasError: boolean;
}

class GlobalErrorBoundary extends React.Component<
  { children: React.ReactNode; onStartOver: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Unhandled application error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorPage
          onTryAgain={() => this.setState({ hasError: false })}
          onStartOver={() => {
            this.setState({ hasError: false });
            this.props.onStartOver();
          }}
        />
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const browserSupport = useBrowserSupport();
  const isOnline = useOnlineStatus();
  const { theme, toggleTheme } = useTheme();
  const { toasts, showToast, dismissToast } = useToast();

  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname || ROUTES.UPLOAD
  );
  const [brand, setBrand] = useState<BrandId>('none');
  const [sampleAvailable, setSampleAvailable] = useState<boolean>(false);

  const [asset, setAsset] = useState<VideoAsset | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [highlights, setHighlights] = useState<HighlightSuggestion[]>([]);
  const [selectedHighlightId, setSelectedHighlightId] = useState<string | null>(null);
  const [sourceAiCaptions, setSourceAiCaptions] = useState<CaptionLine[]>([]);
  const [postCopy, setPostCopy] = useState<PostCopy | null>(null);
  const [analyzedAssetId, setAnalyzedAssetId] = useState<string | null>(null);
  const [analyzeLoading, setAnalyzeLoading] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [framing, setFraming] = useState<FramingSettings>({
    trimStartSec: 0,
    trimEndSec: APP_CONFIG.DEFAULT_TRIM_DURATION_SEC,
    cropOffset: APP_CONFIG.CROP_OFFSET_DEFAULT,
    zoom: APP_CONFIG.ZOOM_DEFAULT,
    backgroundBlur: APP_CONFIG.BACKGROUND_BLUR_PX,
    backgroundDim: APP_CONFIG.BACKGROUND_DIM_DEFAULT,
    audioBoostDb: APP_CONFIG.GAIN_DB_DEFAULT,
    motionPreset: APP_CONFIG.DEFAULT_MOTION_PRESET,
  });
  const [hookText, setHookText] = useState('');
  const [hookAnimation, setHookAnimation] = useState<HookAnimationId>(
    APP_CONFIG.DEFAULT_HOOK_ANIMATION
  );
  const [captions, setCaptions] = useState<CaptionLine[]>([]);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>(
    APP_CONFIG.DEFAULT_CAPTION_STYLE
  );
  const [showProgressBar, setShowProgressBar] = useState<boolean>(
    APP_CONFIG.DEFAULT_SHOW_PROGRESS_BAR
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>(
    APP_CONFIG.DEFAULT_ASPECT_RATIO
  );
  const [exportStatus, setExportStatus] = useState<ExportStatus>('idle');
  const [sessionExports, setSessionExports] = useState<SessionExport[]>([]);

  const assetUrlRef = useRef<string | null>(null);
  const analyzeAbortRef = useRef<AbortController | null>(null);

  const hasUnsavedChanges =
    Boolean(asset) &&
    (hookText.trim().length > 0 ||
      captions.length > 0 ||
      framing.cropOffset !== APP_CONFIG.CROP_OFFSET_DEFAULT ||
      framing.zoom !== APP_CONFIG.ZOOM_DEFAULT ||
      framing.backgroundBlur !== APP_CONFIG.BACKGROUND_BLUR_PX ||
      framing.backgroundDim !== APP_CONFIG.BACKGROUND_DIM_DEFAULT ||
      framing.audioBoostDb !== APP_CONFIG.GAIN_DB_DEFAULT ||
      exportStatus === 'exporting');

  useBeforeUnload(hasUnsavedChanges, STRINGS.app.leaveWarning);

  useEffect(() => {
    probeSampleVideoExists().then(setSampleAvailable);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || ROUTES.UPLOAD);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    return () => {
      analyzeAbortRef.current?.abort();
      if (assetUrlRef.current && !assetUrlRef.current.startsWith('/')) {
        URL.revokeObjectURL(assetUrlRef.current);
      }
    };
  }, []);

  const navigate = useCallback((path: AppRoutePath) => {
    setCurrentPath(path);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  const runAnalysis = useCallback(
    async (targetAsset: VideoAsset) => {
      if (!navigator.onLine) {
        setAnalyzeError(STRINGS.highlights.errors.offline);
        return;
      }

      analyzeAbortRef.current?.abort();
      const controller = new AbortController();
      analyzeAbortRef.current = controller;

      setAnalyzeLoading(true);
      setAnalyzeError(null);

      try {
        const result = await analyzeClipAudio(
          targetAsset.objectUrl,
          targetAsset.durationSec,
          controller.signal
        );
        if (controller.signal.aborted) return;

        setHighlights(result.highlights);
        setSelectedHighlightId(result.highlights[0]?.id ?? null);
        setSourceAiCaptions(result.captions);
        setPostCopy(result.postCopy);
        setAnalyzedAssetId(targetAsset.id);
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
        setAnalyzeError(
          err instanceof Error ? err.message : STRINGS.highlights.errors.generic
        );
      } finally {
        if (!controller.signal.aborted) {
          setAnalyzeLoading(false);
        }
      }
    },
    []
  );

  const normalizedPath = currentPath.replace(/\/+$/, '') || '/';

  // Automatically trigger AI analysis when landing on Highlights for an unanalyzed clip
  useEffect(() => {
    if (
      normalizedPath === ROUTES.HIGHLIGHTS &&
      asset &&
      analyzedAssetId !== asset.id &&
      !analyzeLoading &&
      !analyzeError &&
      isOnline
    ) {
      runAnalysis(asset);
    }
  }, [
    normalizedPath,
    asset,
    analyzedAssetId,
    analyzeLoading,
    analyzeError,
    isOnline,
    runAnalysis,
  ]);

  const initializeAssetState = (loaded: VideoAsset) => {
    analyzeAbortRef.current?.abort();
    setAsset(loaded);
    setHighlights([]);
    setSelectedHighlightId(null);
    setSourceAiCaptions([]);
    setPostCopy(null);
    setAnalyzedAssetId(null);
    setAnalyzeLoading(false);
    setAnalyzeError(null);
    setFraming({
      trimStartSec: 0,
      trimEndSec: Math.min(loaded.durationSec, APP_CONFIG.DEFAULT_TRIM_DURATION_SEC),
      cropOffset: APP_CONFIG.CROP_OFFSET_DEFAULT,
      zoom: APP_CONFIG.ZOOM_DEFAULT,
      backgroundBlur: APP_CONFIG.BACKGROUND_BLUR_PX,
      backgroundDim: APP_CONFIG.BACKGROUND_DIM_DEFAULT,
      audioBoostDb: APP_CONFIG.GAIN_DB_DEFAULT,
      motionPreset: APP_CONFIG.DEFAULT_MOTION_PRESET,
    });
    setHookText('');
    setHookAnimation(APP_CONFIG.DEFAULT_HOOK_ANIMATION);
    setCaptions([]);
    setCaptionStyle(APP_CONFIG.DEFAULT_CAPTION_STYLE);
    setShowProgressBar(APP_CONFIG.DEFAULT_SHOW_PROGRESS_BAR);
    setAspectRatio(APP_CONFIG.DEFAULT_ASPECT_RATIO);
    setExportStatus('idle');
  };

  const handleSelectFile = async (file: File) => {
    setUploadError(null);
    const validationErr = validateVideoFile(file);
    if (validationErr) {
      setUploadError(validationErr);
      return;
    }

    setUploadLoading(true);
    const url = URL.createObjectURL(file);
    try {
      const loaded = await loadVideoAssetFromUrl(url, file.name, false);
      if (assetUrlRef.current && !assetUrlRef.current.startsWith('/')) {
        URL.revokeObjectURL(assetUrlRef.current);
      }
      assetUrlRef.current = url;
      initializeAssetState(loaded);
    } catch (err) {
      URL.revokeObjectURL(url);
      setUploadError(
        err instanceof Error ? err.message : STRINGS.upload.errors.corrupt
      );
    } finally {
      setUploadLoading(false);
    }
  };

  const handleUseSample = async () => {
    setUploadError(null);
    setUploadLoading(true);
    try {
      const loaded = await loadVideoAssetFromUrl(
        APP_CONFIG.SAMPLE_VIDEO_PATH,
        'sample.mp4',
        true
      );
      if (assetUrlRef.current && !assetUrlRef.current.startsWith('/')) {
        URL.revokeObjectURL(assetUrlRef.current);
      }
      assetUrlRef.current = APP_CONFIG.SAMPLE_VIDEO_PATH;
      initializeAssetState(loaded);
    } catch {
      setUploadError(STRINGS.upload.errors.sampleFailed);
    } finally {
      setUploadLoading(false);
    }
  };

  const handleUseHighlight = (item: HighlightSuggestion) => {
    if (!asset) return;
    const trimStartSec = Math.max(0, Math.floor(item.start));
    const trimEndSec = Math.min(
      asset.durationSec,
      Math.max(
        trimStartSec + APP_CONFIG.MIN_TRIM_DURATION_SEC,
        Math.min(
          Math.ceil(item.end),
          trimStartSec + APP_CONFIG.MAX_OUTPUT_DURATION_SEC
        )
      )
    );

    setFraming((prev) => ({
      ...prev,
      trimStartSec,
      trimEndSec,
    }));
    setHookText(item.hook);
    setCaptions(sliceCaptionsForTrim(sourceAiCaptions, trimStartSec, trimEndSec));
    setExportStatus('idle');
    navigate(ROUTES.EDITOR);
  };

  const handleSkipToEditor = () => {
    if (captions.length === 0 && sourceAiCaptions.length > 0) {
      setCaptions(
        sliceCaptionsForTrim(sourceAiCaptions, framing.trimStartSec, framing.trimEndSec)
      );
    }
    navigate(ROUTES.EDITOR);
  };

  const handleSyncAiCaptions = () => {
    setCaptions(
      sliceCaptionsForTrim(sourceAiCaptions, framing.trimStartSec, framing.trimEndSec)
    );
  };

  const handleBrandChange = (nextBrand: BrandId) => {
    setBrand(nextBrand);
    if (exportStatus === 'done') {
      setExportStatus('idle');
    }
  };

  const handleDownloadSessionExport = (item: SessionExport) => {
    const link = document.createElement('a');
    link.href = item.blobUrl;
    link.download = item.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!browserSupport.supported) {
    return <UnsupportedPage missingApis={browserSupport.missingApis} />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <GlobalErrorBoundary
        onStartOver={() => {
          setAsset(null);
          navigate(ROUTES.UPLOAD);
        }}
      >
        <AppShell
          currentPath={normalizedPath}
          hasAsset={Boolean(asset)}
          isOnline={isOnline}
          brand={brand}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBrandChange={handleBrandChange}
          onNavigate={navigate}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={normalizedPath}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 flex flex-col"
            >
              {normalizedPath === ROUTES.UPLOAD && (
                <UploadPage
                  asset={asset}
                  sampleAvailable={sampleAvailable}
                  isLoading={uploadLoading}
                  errorMessage={uploadError}
                  sessionExports={sessionExports}
                  onSelectFile={handleSelectFile}
                  onUseSample={handleUseSample}
                  onClearError={() => setUploadError(null)}
                  onContinueToHighlights={() => navigate(ROUTES.HIGHLIGHTS)}
                  onContinueToEditor={handleSkipToEditor}
                  onDownloadSessionExport={handleDownloadSessionExport}
                />
              )}

              {normalizedPath === ROUTES.HIGHLIGHTS && (
                <HighlightsPage
                  asset={asset}
                  highlights={highlights}
                  selectedHighlightId={selectedHighlightId}
                  isLoading={analyzeLoading}
                  error={analyzeError}
                  isOnline={isOnline}
                  onSelectHighlight={(item) => setSelectedHighlightId(item.id)}
                  onUseHighlight={handleUseHighlight}
                  onAnalyze={() => {
                    if (asset) runAnalysis(asset);
                  }}
                  onBackToUpload={() => navigate(ROUTES.UPLOAD)}
                  onSkipToEditor={handleSkipToEditor}
                />
              )}

              {normalizedPath === ROUTES.EDITOR && (
                <EditorPage
                  asset={asset}
                  framing={framing}
                  hookText={hookText}
                  hookAnimation={hookAnimation}
                  captions={captions}
                  captionStyle={captionStyle}
                  showProgressBar={showProgressBar}
                  aspectRatio={aspectRatio}
                  postCopy={postCopy}
                  hasSourceAiCaptions={sourceAiCaptions.length > 0}
                  brand={brand}
                  exportStatus={exportStatus}
                  onChangeFraming={setFraming}
                  onChangeHookText={setHookText}
                  onChangeHookAnimation={setHookAnimation}
                  onChangeCaptions={setCaptions}
                  onChangeCaptionStyle={setCaptionStyle}
                  onChangeShowProgressBar={setShowProgressBar}
                  onChangeAspectRatio={setAspectRatio}
                  onChangePostCopy={setPostCopy}
                  onSyncAiCaptions={handleSyncAiCaptions}
                  onChangeBrand={handleBrandChange}
                  onChangeExportStatus={setExportStatus}
                  onBackToUpload={() => navigate(ROUTES.UPLOAD)}
                  onExportComplete={(item) =>
                    setSessionExports((prev) => [item, ...prev])
                  }
                  onToast={showToast}
                />
              )}

              {normalizedPath !== ROUTES.UPLOAD &&
                normalizedPath !== ROUTES.HIGHLIGHTS &&
                normalizedPath !== ROUTES.EDITOR && (
                  <NotFoundPage onBackToStart={() => navigate(ROUTES.UPLOAD)} />
                )}
            </motion.div>
          </AnimatePresence>
        </AppShell>

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </GlobalErrorBoundary>
    </MotionConfig>
  );
}
