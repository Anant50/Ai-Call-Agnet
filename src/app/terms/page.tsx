export default function TermsPage() {
  return (
    <div className="min-h-full bg-white px-6 py-10 md:px-12">
      <div className="mx-auto max-w-3xl space-y-5 text-xs leading-relaxed text-zinc-700">
        <h1 className="text-2xl font-bold text-zinc-950">Terms of Service</h1>
        <p>
          Voxdeskk provides a conversational AI studio for building, practicing, and evaluating voice and text teammates.
        </p>
        <section id="acceptable-use" className="space-y-2 pt-2">
          <h2 className="text-base font-bold text-zinc-950">
            Acceptable Use Policy
          </h2>
          <p>
            Users must obtain appropriate consent before recording or dispatching automated voice agents or meeting bots to external calls, and must comply with applicable telecommunications and privacy regulations.
          </p>
        </section>
      </div>
    </div>
  );
}
