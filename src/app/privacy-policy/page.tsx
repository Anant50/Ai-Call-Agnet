export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-full bg-white px-6 py-10 md:px-12">
      <div className="mx-auto max-w-3xl space-y-5 text-xs leading-relaxed text-zinc-700">
        <h1 className="text-2xl font-bold text-zinc-950">Privacy Policy</h1>
        <p>
          Voxdeskk stores workspace scenarios, transcripts, and evaluation scorecards locally in your project data store (`data/voxdeskk-store.json`) unless external model providers are configured via environment variables.
        </p>
      </div>
    </div>
  );
}
