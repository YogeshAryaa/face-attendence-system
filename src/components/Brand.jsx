export default function Brand({ size = 'md', dark = false }) {
  const dimensions = size === 'lg' ? 'h-20 w-20' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const textSize = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-base' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5">
      <img className={`${dimensions} rounded-xl shadow-sm`} src="/presenceai-mark.svg" alt="" />
      <span className={`${textSize} font-bold tracking-tight ${dark ? 'text-slate-900' : 'text-white'}`}>
        Presence<span className="text-brand-500">AI</span>
      </span>
    </span>
  );
}
