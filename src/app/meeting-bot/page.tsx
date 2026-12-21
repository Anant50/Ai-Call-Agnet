import { redirect } from "next/navigation";

export default function MeetingBotRedirect() {
  redirect("/channels?tab=meetings");
}
