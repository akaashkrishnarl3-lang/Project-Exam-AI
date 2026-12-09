import { redirect } from "next/navigation";

export default function SyllabusPage() {
  redirect("/subjects?mode=upload");
}
