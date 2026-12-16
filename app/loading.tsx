export default function Loading() {
  return (
    <div className="min-h-screen bg-glass-mesh flex flex-col">
      <header className="glass-strong mx-3 mt-3 h-14 rounded-2xl px-4 sm:px-6 flex items-center justify-between">
        <div className="h-5 w-40 rounded-lg glass-skeleton" />
        <div className="h-8 w-24 rounded-xl glass-skeleton" />
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-44 rounded-xl glass-skeleton" />
          <div className="h-10 w-32 rounded-xl glass-skeleton" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl glass-skeleton" />
          ))}
        </div>
      </main>
    </div>
  );
}
