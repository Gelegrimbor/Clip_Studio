import React from 'react';

interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`bg-[var(--color-muted)] rounded-[var(--radius-md)] cs-pulse ${className}`}
    />
  );
};
