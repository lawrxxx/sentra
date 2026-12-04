import type { ReactNode } from "react";

export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-12 pt-8 md:px-8 md:pb-20 md:pt-16">
      <h1 className="display max-w-3xl text-xl">{title}</h1>
      <div className="mt-5 max-w-xl text-l text-muted">{children}</div>
    </section>
  );
}

/** A passage of explanation: heading on the left, words on the right. */
export function Passage({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mx-auto grid max-w-6xl gap-3 px-5 py-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16 md:px-8 md:py-14">
      <h2 className="display text-l">{title}</h2>
      <div className="grid max-w-2xl gap-4">{children}</div>
    </section>
  );
}
