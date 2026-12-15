import React from 'react';
import { Uploader } from '../components/features/Uploader';
import type { SavedProject, SessionExport, VideoAsset } from '../types';

interface UploadPageProps {
  asset: VideoAsset | null;
  sampleAvailable: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  sessionExports: SessionExport[];
  savedProjects: SavedProject[];
  projectsLoading: boolean;
  cloudAvailable: boolean;
  onSelectFile: (file: File) => void;
  onUseSample: () => void;
  onClearError: () => void;
  onContinueToHighlights: () => void;
  onContinueToEditor: () => void;
  onDownloadSessionExport: (item: SessionExport) => void;
  onOpenSavedProject: (project: SavedProject, loadedAsset: VideoAsset) => void;
  onDeleteSavedProject: (projectId: string) => Promise<void>;
}

export const UploadPage: React.FC<UploadPageProps> = (props) => {
  return (
    <main className="flex-1 max-w-[var(--content-max)] w-full mx-auto px-[var(--space-md)] lg:px-[var(--space-lg)] py-[var(--space-xl)]">
      <Uploader {...props} />
    </main>
  );
};
