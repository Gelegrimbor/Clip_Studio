import React from 'react';
import { Uploader } from '../components/features/Uploader';
import type { SessionExport, VideoAsset } from '../types';

interface UploadPageProps {
  asset: VideoAsset | null;
  sampleAvailable: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  sessionExports: SessionExport[];
  onSelectFile: (file: File) => void;
  onUseSample: () => void;
  onClearError: () => void;
  onContinueToHighlights: () => void;
  onContinueToEditor: () => void;
  onDownloadSessionExport: (item: SessionExport) => void;
}

export const UploadPage: React.FC<UploadPageProps> = (props) => {
  return (
    <main className="flex-1 max-w-[var(--content-max)] w-full mx-auto px-[var(--space-md)] lg:px-[var(--space-lg)] py-[var(--space-xl)]">
      <Uploader {...props} />
    </main>
  );
};
