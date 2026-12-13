import { Link } from 'react-router-dom';
export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="SkillBridge home">
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5796FF" /><stop offset="1" stopColor="#7C5CFF" /></linearGradient></defs><path d="M32 8 4 22l28 14 28-14z" fill="url(#lg)" /><path d="M16 30v14c0 5 7 9 16 9s16-4 16-9V30l-16 8z" fill="#3478F6" /></svg>
      <span className="font-display text-xl font-bold">SkillBridge</span>
    </Link>
  );
}
