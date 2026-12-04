import type { ReactNode } from "react";

export function PageIntro({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-end md:px-8 md:pb-24 md:pt-16">
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        <div className="mt-6 max-w-xl text-l">{children}</div>
      </div>
      {aside}
    </section>
  );
}

/** A passage of explanation: heading on the left, words on the right. */
export function Passage({ title, children, id, tone = "ivory" }: { title: string; children: ReactNode; id?: string; tone?: "ivory" | "mint" }) {
  return (
    <section id={id} className={tone === "mint" ? "bg-mint" : ""}>
      <div className="mx-auto grid max-w-6xl gap-4 px-5 py-12 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16 md:px-8 md:py-16">
        <h2 className="text-l font-bold">{title}</h2>
        <div className="grid max-w-2xl gap-4">{children}</div>
      </div>
    </section>
  );
}
