"use client";

/**
 * Global error boundary that catches errors in the root layout.
 * This replaces the entire document structure, so it must include
 * <html> and <body> tags.
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/error/global-error
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
            padding: "2rem",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: "600px",
              textAlign: "center",
            }}
          >
            <h1
              style={{
                fontSize: "2rem",
                fontWeight: "bold",
                marginBottom: "1rem",
                color: "#dc2626",
              }}
            >
              Something went wrong!
            </h1>
            <p
              style={{
                fontSize: "1rem",
                color: "#6b7280",
                marginBottom: "2rem",
              }}
            >
              An unexpected error occurred in the application. This might be a
              temporary issue.
            </p>
            {process.env.NODE_ENV === "development" && (
              <details
                style={{
                  marginBottom: "2rem",
                  padding: "1rem",
                  backgroundColor: "#f3f4f6",
                  borderRadius: "0.5rem",
                  textAlign: "left",
                }}
              >
                <summary
                  style={{
                    cursor: "pointer",
                    fontWeight: "600",
                    marginBottom: "0.5rem",
                  }}
                >
                  Error Details
                </summary>
                <pre
                  style={{
                    fontSize: "0.875rem",
                    overflow: "auto",
                    color: "#374151",
                  }}
                >
                  {error.message}
                </pre>
                {error.digest && (
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "#9ca3af",
                      marginTop: "0.5rem",
                    }}
                  >
                    Error Digest: {error.digest}
                  </p>
                )}
              </details>
            )}
            <button
              onClick={() => reset()}
              style={{
                padding: "0.75rem 1.5rem",
                backgroundColor: "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "0.5rem",
                fontSize: "1rem",
                fontWeight: "600",
                cursor: "pointer",
                transition: "background-color 0.2s",
              }}
              onMouseOver={(e) =>
                (e.currentTarget.style.backgroundColor = "#1d4ed8")
              }
              onMouseOut={(e) =>
                (e.currentTarget.style.backgroundColor = "#2563eb")
              }
            >
              Try Again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
