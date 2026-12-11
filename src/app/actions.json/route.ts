import { ACTIONS_CORS_HEADERS, type ActionsJson } from "@solana/actions";

/** Maps human pages to their Action API so blink clients can unfurl /w/<address> links. */
export function GET() {
  const body: ActionsJson = {
    rules: [
      { pathPattern: "/w/*", apiPath: "/api/actions/wrapped/*" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  };
  return Response.json(body, { headers: ACTIONS_CORS_HEADERS });
}

export const OPTIONS = GET;
