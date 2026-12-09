export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="px-6 py-16 text-center">
      <p className="font-display text-xl text-paper">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
        {body}
      </p>
    </div>
  );
}
