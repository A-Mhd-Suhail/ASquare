import type { VisualProps } from './visuals-basic';
import { CHALK } from './chalk';

/** Program code, line by line, written onto the board exactly as it would be typed. */
export function Code({ v }: VisualProps<'code'>) {
  return (
    <figure className="w-full max-w-xl overflow-x-auto rounded-xl border border-white/15 bg-black/30 p-3 text-left sm:p-4">
      {v.language && <figcaption className="mb-2 text-sm font-semibold" style={{ color: CHALK.blue }}>{v.language}</figcaption>}
      <pre className="font-mono text-sm leading-relaxed sm:text-base" style={{ color: CHALK.white }}>
        {v.lines.map((line, i) => (
          <code key={i} data-anim="write" className="flex gap-3 whitespace-pre">
            <span aria-hidden="true" className="w-5 shrink-0 select-none text-right opacity-40">{i + 1}</span>{line || ' '}
          </code>
        ))}
      </pre>
    </figure>
  );
}
