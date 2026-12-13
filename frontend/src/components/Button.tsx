import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

interface Props { to?: string; variant?: 'primary' | 'ghost'; children: ReactNode; arrow?: boolean; onClick?: () => void; type?: 'button' | 'submit'; className?: string; }

// Hover lifts, press squashes; primary has a light sweep (CSS) on hover.
export default function Button({ to, variant = 'primary', children, arrow, onClick, type = 'button', className = '' }: Props) {
  const cls = `btn ${variant === 'primary' ? 'btn-primary' : 'btn-ghost'} ${className}`;
  const inner = <>{children}{arrow && <ArrowRight size={18} />}</>;
  return (
    <motion.span className="inline-block" whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={{ duration: 0.2 }}>
      {to ? <Link to={to} className={cls}>{inner}</Link> : <button type={type} onClick={onClick} className={cls}>{inner}</button>}
    </motion.span>
  );
}
