import { redirect } from "next/navigation";

export default async function ScenarioSipCallRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/channels?scenario=${encodeURIComponent(slug)}`);
}
