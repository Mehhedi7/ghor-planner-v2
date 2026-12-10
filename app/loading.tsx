export default function Loading() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="h-16 border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between">
        <div className="h-6 w-40 rounded-md bg-zinc-100 animate-pulse" />
        <div className="h-9 w-24 rounded-xl bg-zinc-100 animate-pulse" />
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-44 rounded-lg bg-zinc-100 animate-pulse" />
          <div className="h-10 w-32 rounded-xl bg-zinc-100 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-56 rounded-2xl border border-zinc-200 bg-zinc-50/50 animate-pulse"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
