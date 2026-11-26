/**
 * What an empty section shows in preview mode, so the merchant can see where
 * it sits. Shoppers never see it: on the live store empty sections render
 * nothing.
 */
export function EmptySection({ label }: { label: string }) {
  return (
    <section className="section wrap">
      <div className="section-empty">{label}</div>
    </section>
  );
}
