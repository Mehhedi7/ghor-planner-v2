import { ShareRouteClient } from "@/components/editor/ShareRouteClient";

export function generateStaticParams() {
  return [{ slug: "_" }];
}

export default function SharePage() {
  return <ShareRouteClient />;
}
