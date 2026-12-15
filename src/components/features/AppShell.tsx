import React from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  CloudOff,
  Loader2,
  Moon,
  Sun,
  WifiOff,
} from 'lucide-react';
import { motion } from 'motion/react';
import { BRAND_PRESET_LIST } from '../../config/branding.config';
import { ROUTES, type AppRoutePath } from '../../config/routes';
import { STRINGS } from '../../content/strings.en';
import type { ThemeMode } from '../../hooks/useTheme';
import type { BrandId, CloudSaveStatus } from '../../types';

interface AppShellProps {
  currentPath: string;
  hasAsset: boolean;
  isOnline: boolean;
  cloudStatus: CloudSaveStatus;
  brand: BrandId;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBrandChange: (brand: BrandId) => void;
  onNavigate: (path: AppRoutePath) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentPath,
  hasAsset,
  isOnline,
  cloudStatus,
  brand,
  theme,
  onToggleTheme,
  onBrandChange,
  onNavigate,
  children,
}) => {
  const isKnownRoute =
    currentPath === ROUTES.UPLOAD ||
    currentPath === ROUTES.HIGHLIGHTS ||
    currentPath === ROUTES.EDITOR;

  const stepIndex =
    currentPath === ROUTES.EDITOR
      ? 3
      : currentPath === ROUTES.HIGHLIGHTS
        ? 2
        : 1;

  const renderStep = (
    path: AppRoutePath,
    num: number,
    label: string,
    reachable: boolean
  ) => {
    const isActive = currentPath === path;
    const isCompleted = isKnownRoute && stepIndex > num;

    if (isActive) {
      return (
        <button
          type="button"
          onClick={() => onNavigate(path)}
          aria-current="step"
          className="relative inline-flex items-center gap-[var(--space-xs)] px-[var(--space-md)] py-[var(--space-xs)] rounded-[var(--radius-full)] text-[var(--color-on-primary)] text-[length:var(--text-xs)] font-[var(--weight-semibold)] whitespace-nowrap shrink-0 cursor-pointer cs-focus-ring"
        >
          <motion.span
            layoutId="stepper-active-pill"
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="absolute inset-0 rounded-[var(--radius-full)] bg-[var(--color-primary)]"
            aria-hidden="true"
          />
          <span className="relative z-10 cs-mono">{num}</span>
          <span className="relative z-10">{label}</span>
        </button>
      );
    }

    if (isCompleted || reachable) {
      return (
        <button
          type="button"
          onClick={() => onNavigate(path)}
          className="inline-flex items-center gap-[var(--space-xs)] px-[var(--space-md)] py-[var(--space-xs)] rounded-[var(--radius-full)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)] text-[length:var(--text-xs)] font-[var(--weight-medium)] transition-colors duration-[var(--duration-fast)] whitespace-nowrap shrink-0 cursor-pointer cs-focus-ring"
        >
          {isCompleted ? (
            <CheckCircle2
              className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-success)] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <span className="cs-mono">{num}</span>
          )}
          <span>{label}</span>
        </button>
      );
    }

    return (
      <span
        aria-disabled="true"
        title={STRINGS.stepper.disabledTooltip}
        className="inline-flex items-center gap-[var(--space-xs)] px-[var(--space-md)] py-[var(--space-xs)] rounded-[var(--radius-full)] text-[var(--color-muted-foreground)] opacity-50 text-[length:var(--text-xs)] font-[var(--weight-medium)] cursor-not-allowed select-none whitespace-nowrap shrink-0"
      >
        <span className="cs-mono">{num}</span>
        <span>{label}</span>
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)] text-[var(--color-foreground)]">
      <header className="sticky top-0 z-[var(--z-sticky)] bg-[var(--color-background)] border-b border-[var(--color-border)]">
        <div className="max-w-[var(--content-max)] mx-auto px-[var(--space-md)] lg:px-[var(--space-lg)] h-[var(--header-height)] flex items-center justify-between gap-[var(--space-md)]">
          <button
            type="button"
            onClick={() => onNavigate(ROUTES.UPLOAD)}
            className="flex items-center gap-[var(--space-sm)] cursor-pointer rounded-[var(--radius-md)] cs-focus-ring shrink-0"
          >
            <div className="w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-primary)] text-[var(--color-on-primary)] flex items-center justify-center shrink-0">
              <Clapperboard
                className="w-[var(--icon-md)] h-[var(--icon-md)]"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline gap-[var(--space-sm)]">
              <span className="text-[length:var(--text-lg)] sm:text-[length:var(--text-xl)] font-[var(--weight-bold)] text-[var(--color-foreground)] whitespace-nowrap">
                {STRINGS.app.name}
              </span>
              <span className="hidden sm:inline text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] whitespace-nowrap">
                {STRINGS.app.subtitle}
              </span>
            </div>
          </button>

          {isKnownRoute && (
            <nav
              aria-label={STRINGS.stepper.ariaLabel}
              className="hidden md:flex items-center gap-[var(--space-xs)] bg-[var(--color-card)] border border-[var(--color-border)] rounded-[var(--radius-full)] p-[var(--space-xs)]"
            >
              {renderStep(ROUTES.UPLOAD, 1, STRINGS.stepper.upload, true)}
              <ChevronRight
                className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-muted-foreground)]"
                aria-hidden="true"
              />
              {renderStep(ROUTES.HIGHLIGHTS, 2, STRINGS.stepper.highlights, hasAsset)}
              <ChevronRight
                className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-muted-foreground)]"
                aria-hidden="true"
              />
              {renderStep(ROUTES.EDITOR, 3, STRINGS.stepper.editor, hasAsset)}
            </nav>
          )}

          <div className="flex items-center gap-[var(--space-xs)] sm:gap-[var(--space-sm)] shrink-0">
            {(cloudStatus === 'saving' ||
              cloudStatus === 'saved' ||
              cloudStatus === 'offline') && (
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-[var(--space-xs)] px-[var(--space-sm)] min-h-[var(--touch-target)] rounded-[var(--radius-full)] border text-[length:var(--text-xs)] font-[var(--weight-medium)] whitespace-nowrap ${
                  cloudStatus === 'offline'
                    ? 'bg-[var(--color-muted)] border-[var(--color-border-strong)] text-[var(--color-warning)]'
                    : 'bg-[var(--color-card)] border-[var(--color-border)] text-[var(--color-foreground)]'
                }`}
              >
                {cloudStatus === 'saving' && (
                  <Loader2
                    className="w-[var(--icon-sm)] h-[var(--icon-sm)] cs-spin text-[var(--color-secondary)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                {cloudStatus === 'saved' && (
                  <CheckCircle2
                    className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-success)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                {cloudStatus === 'offline' && (
                  <CloudOff
                    className="w-[var(--icon-sm)] h-[var(--icon-sm)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{STRINGS.app.cloudStatus[cloudStatus]}</span>
              </span>
            )}

            <div className="inline-flex items-center gap-[var(--space-xs)] px-[var(--space-sm)] sm:px-[var(--space-md)] min-h-[var(--touch-target)] rounded-[var(--radius-full)] bg-[var(--color-card)] border border-[var(--color-border)]">
              <label
                htmlFor="header-brand-select"
                className="hidden sm:inline text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] whitespace-nowrap"
              >
                {STRINGS.app.brandLabel}:
              </label>
              <select
                id="header-brand-select"
                aria-label={STRINGS.app.brandSelectAria}
                value={brand}
                onChange={(e) => onBrandChange(e.target.value as BrandId)}
                className="bg-transparent border-0 text-[length:var(--text-sm)] font-[var(--weight-medium)] text-[var(--color-foreground)] cursor-pointer cs-focus-ring rounded-[var(--radius-sm)]"
              >
                {BRAND_PRESET_LIST.map((preset) => (
                  <option
                    key={preset.id}
                    value={preset.id}
                    className="bg-[var(--color-card)] text-[var(--color-foreground)]"
                  >
                    {preset.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              title={
                theme === 'dark'
                  ? STRINGS.app.switchToLight
                  : STRINGS.app.switchToDark
              }
              aria-label={
                theme === 'dark'
                  ? STRINGS.app.switchToLight
                  : STRINGS.app.switchToDark
              }
              className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-full)] bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
            >
              {theme === 'dark' ? (
                <Sun className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              ) : (
                <Moon className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[var(--color-muted)] border-b border-[var(--color-border-strong)] px-[var(--space-md)] py-[var(--space-sm)]"
        >
          <div className="max-w-[var(--content-max)] mx-auto flex items-center justify-center gap-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-secondary)]">
            <WifiOff
              className="w-[var(--icon-sm)] h-[var(--icon-sm)] shrink-0"
              aria-hidden="true"
            />
            <span>{STRINGS.app.offlineBanner}</span>
          </div>
        </div>
      )}

      {isOnline && cloudStatus === 'unavailable' && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[var(--color-card)] border-b border-[var(--color-border)] px-[var(--space-md)] py-[var(--space-xs)]"
        >
          <div className="max-w-[var(--content-max)] mx-auto flex items-center justify-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
            <CloudOff
              className="w-[var(--icon-sm)] h-[var(--icon-sm)] shrink-0"
              aria-hidden="true"
            />
            <span>{STRINGS.app.cloudStatus.unavailable}</span>
          </div>
        </div>
      )}

      {children}
    </div>
  );
};
