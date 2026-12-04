import React, { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { X } from 'lucide-react';
import Card from './Card';
import Button from './Button';

const Modal = ({ open, onClose, title, description, children }) => {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    dialogRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[140] flex items-start justify-center overflow-y-auto bg-[rgba(29,29,31,0.4)] px-3 py-6 pt-[max(1.5rem,var(--safe-area-top))] pb-[max(1.5rem,var(--safe-area-bottom))] backdrop-blur-sm sm:items-center sm:px-4"
        >
          <Motion.div
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            onClick={(event) => event.stopPropagation()}
            className="my-auto w-full max-w-[min(32rem,calc(100vw-1.5rem))]"
          >
            <Card
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={title ? titleId : undefined}
              aria-describedby={description ? descriptionId : undefined}
              tabIndex={-1}
              className="max-h-[calc(100dvh-3rem-var(--safe-area-top)-var(--safe-area-bottom))] w-full overflow-y-auto p-5 outline-none sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  {title && (
                    <h2 id={titleId} className="font-heading text-xl font-bold text-[var(--text-primary)]">
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p id={descriptionId} className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                      {description}
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close dialog">
                  <X size={18} />
                </Button>
              </div>
              <div className="mt-6">{children}</div>
            </Card>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
};

export default Modal;
