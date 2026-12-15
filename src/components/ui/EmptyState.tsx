import React from 'react';
import { motion } from 'motion/react';
import { Card } from './Card';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <Card className="flex flex-col items-center justify-center text-center gap-[var(--space-md)] py-[var(--space-xl)]">
        <div className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-lg)] bg-[var(--color-muted)] text-[var(--color-secondary)] flex items-center justify-center">
          {icon}
        </div>
        <div className="flex flex-col gap-[var(--space-xs)] max-w-sm">
          <h3 className="text-[length:var(--text-base)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
            {title}
          </h3>
          <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
            {description}
          </p>
        </div>
        {action}
      </Card>
    </motion.div>
  );
};
