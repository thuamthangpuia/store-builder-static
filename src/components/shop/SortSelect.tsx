'use client';

/** The listing's sort select: applies on change (the form's Apply button stays for no-JS). */
export function SortSelect({ defaultValue }: { defaultValue: string }) {
  return (
    <select
      className="select"
      style={{ maxWidth: 180 }}
      name="sort"
      aria-label="Sort by"
      defaultValue={defaultValue}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    >
      <option value="newest">Newest</option>
      <option value="title">Name</option>
    </select>
  );
}
