import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MusaLogo } from './MusaLogo.tsx';

export function Preloader() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 550);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-50 dark:bg-zinc-950 pointer-events-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col items-center gap-4"
          >
            <MusaLogo variant="crest" />
            <div className="h-0.5 w-32 overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-800">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 0.55, ease: 'easeInOut' }}
                className="h-full w-1/2 bg-amber-600 dark:bg-amber-400"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
