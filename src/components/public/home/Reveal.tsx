import React from 'react';
import {motion} from 'motion/react';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/** Fades and lifts its children into view the first time they enter the viewport. */
export const Reveal: React.FC<RevealProps> = ({
  children,
  className,
  delay = 0,
  y = 24,
}) => (
  <motion.div
    initial={{opacity: 0, y}}
    whileInView={{opacity: 1, y: 0}}
    viewport={{once: true, amount: 0.18}}
    transition={{duration: 0.55, delay, ease: [0.16, 1, 0.3, 1]}}
    className={className}
  >
    {children}
  </motion.div>
);
