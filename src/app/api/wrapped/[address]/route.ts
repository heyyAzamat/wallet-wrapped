import { getReport } from "@/lib/report-cache";
import { isAddress } from "@/lib/solana";

export const maxDuration = 60;

/**
 * GET /api/wrapped/{address} → NDJSON stream: {"type":"progress","step":…} lines, then {"type":"report","report":…}.
 * ?format=json returns just the report.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/wrapped/[address]">) {
  const { address } = await ctx.params;
  if (!isAddress(address)) return Response.json({ error: "invalid_address" }, { status: 400 });
  const url = new URL(req.url);

  if (url.searchParams.get("format") === "json") {
    try {
      return Response.json(await getReport(address), { headers: { "cache-control": "private, max-age=300" } });
    } catch (e) {
      console.error("wrapped failed", String(e).slice(0, 200));
      return Response.json({ error: "failed" }, { status: 502 });
    }
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));
      try {
        const report = await getReport(address, (step, detail) => send({ type: "progress", step, detail }));
        send({ type: "report", report });
      } catch (e) {
        console.error("wrapped failed", String(e).slice(0, 200));
        send({ type: "error", error: "failed" });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
