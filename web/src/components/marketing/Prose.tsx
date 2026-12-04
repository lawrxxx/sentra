import type { ReactNode } from "react";

export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 md:px-8 md:pb-20 md:pt-16">
      <h1 className="max-w-4xl text-xl font-bold tracking-tight">{title}</h1>
      <div className="mt-8 max-w-2xl text-l">{children}</div>
    </section>
  );
}

/** A two-column passage: heading on the left, prose on the right. */
export function Passage({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mx-auto grid max-w-6xl gap-4 px-5 py-10 md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] md:gap-16 md:px-8 md:py-12">
      <h2 className="text-l font-bold">{title}</h2>
      <div className="grid max-w-2xl gap-4">{children}</div>
    </section>
  );
}
