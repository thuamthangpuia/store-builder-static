/** While a listing or category page loads: the title and a grid of cards. */
export default function Loading() {
  return (
    <div className="wrap" aria-busy="true">
      <p className="sr-only" role="status">
        Loading products…
      </p>
      <div className="skeleton skeleton-title" />
      <div className="products">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>
            <div className="skeleton skeleton-img" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line short" />
          </div>
        ))}
      </div>
    </div>
  );
}
