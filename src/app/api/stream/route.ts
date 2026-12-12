import { isCook, unauthorized } from "@/lib/auth";
import { bus, type LiveEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

/** Server-Sent Events: pushes every skip / change to open cook dashboards instantly. */
export async function GET(request: Request) {
  if (!(await isCook())) return unauthorized();

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const onChange = (e: LiveEvent) => send(`event: change\ndata: ${JSON.stringify(e)}\n\n`);
      const ping = setInterval(() => send(`: ping\n\n`), 15000);

      bus().on("change", onChange);
      send(`retry: 2000\nevent: hello\ndata: {}\n\n`);

      cleanup = () => {
        clearInterval(ping);
        bus().off("change", onChange);
      };
      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
