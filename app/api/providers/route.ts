import { providerFlags, readProviderEnv } from "@/lib/provider-resolve";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  const flags = providerFlags(readProviderEnv(process.env));
  return Response.json(
    { providers: flags },
    { headers: { "cache-control": "no-store" } },
  );
}
