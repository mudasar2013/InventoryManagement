export function AppHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight text-brand">{title}</h1>
      {subtitle ? <p className="text-sm leading-6 text-stone-600">{subtitle}</p> : null}
    </header>
  );
}
