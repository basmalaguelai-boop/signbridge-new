// The word being spelled right now, shown on the stage as it is recognised.
export default function LiveSpelling({ letters }) {
  if (!letters) return null;

  const shown = letters.slice(-18).toUpperCase();
  const head = shown.slice(0, -1);
  const newest = shown.slice(-1);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute bottom-20 right-3 z-10 max-w-[62%] rounded-2xl border border-white/15 bg-black/65 px-4 py-2 text-right backdrop-blur"
    >
      <p className="eyebrow text-[10px] text-white/60">spelling</p>
      <p className="mt-0.5 break-all font-mono text-[24px] font-semibold leading-tight tracking-[0.16em] text-white sm:text-[30px]">
        {head}
        <span className="text-sign">{newest}</span>
      </p>
    </div>
  );
}