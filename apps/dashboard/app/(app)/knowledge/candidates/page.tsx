import { redirect } from "next/navigation";

/** Learned answers moved to their own page (decision 0012); old links and bookmarks go there. */
export default function OldCandidatesPage() {
  redirect("/learned-answers");
}
