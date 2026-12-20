import raw from "../../../data/service-usage.json";
import { usageResponse } from "../../../lib/usageResponse";

export function GET(request: Request) {
  try {
    return usageResponse(raw, request);
  } catch {
    // Do not expose source contents or internal errors to clients.
    return Response.json(
      { error: "Usage data is unavailable" },
      { status: 503 },
    );
  }
}
