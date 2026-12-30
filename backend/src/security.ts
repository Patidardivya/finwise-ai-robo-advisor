import type {
  RequestHandler,
  ErrorRequestHandler
} from "express";

// Security headers for JSON API responses

export const apiSecurityHeaders: RequestHandler = (
  _req,
  res,
  next
) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");

  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
  );

  next();
};

// Reject unsupported request body formats

export const requireJsonBody: RequestHandler = (
  req,
  res,
  next
) => {
  const contentLength = Number(
    req.get("content-length") ?? "0"
  );

  const hasBody =
    contentLength > 0 ||
    req.get("transfer-encoding") !== undefined;

  if (hasBody && !req.is("application/json")) {
    res.status(415).json({
      error: "Content-Type must be application/json"
    });

    return;
  }

  next();
};

// Unknown API routes

export const apiNotFound: RequestHandler = (
  _req,
  res
) => {
  res.status(404).json({
    error: "Endpoint not found"
  });
};

// Centralized error handling

export const apiErrorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  next
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const errorType =
    typeof error === "object" &&
    error !== null &&
    "type" in error
      ? error.type
      : undefined;

  if (
    errorType === "entity.parse.failed" ||
    errorType === "request.size.invalid" ||
    errorType === "request.aborted" ||
    error instanceof URIError
  ) {
    res.status(400).json({
      error: "Invalid request"
    });

    return;
  }

  if (errorType === "entity.too.large") {
    res.status(413).json({
      error: "Request body is too large"
    });

    return;
  }

  if (
    errorType === "encoding.unsupported" ||
    errorType === "charset.unsupported"
  ) {
    res.status(415).json({
      error: "Unsupported request format"
    });

    return;
  }

  console.error("Unhandled API error");

  res.status(500).json({
    error: "Internal server error"
  });
};