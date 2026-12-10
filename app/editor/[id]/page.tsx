import { EditorRouteClient } from "@/components/editor/EditorRouteClient";

export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function EditorPage() {
  return <EditorRouteClient />;
}
