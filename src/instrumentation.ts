import type { Instrumentation } from "next";

// Use the framework route template. Request URLs, headers and exception
// messages can contain private academic data or recovery credentials.
export const onRequestError: Instrumentation.onRequestError = (_error, _request, context) => {
  console.error(JSON.stringify({
    event: "simplify.request_error",
    route: context.routePath,
    type: context.routeType,
  }));
};
