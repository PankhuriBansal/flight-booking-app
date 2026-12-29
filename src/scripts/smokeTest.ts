const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";

type Result = { status: number; json: any; headers: Headers };

async function call(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
): Promise<Result> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, headers: res.headers };
}

let failed = 0;

function check(name: string, ok: boolean, detail = ""): void {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`);
}

async function main(): Promise<void> {
  const email = `smoke-${Date.now()}@example.com`;
  const password = "Smoke-Test-Pass-123";

  // 1. Health
  const health = await call("GET", "/health");
  check("GET /health is 200", health.status === 200, String(health.status));

  const ready = await call("GET", "/health/ready");
  check("GET /health/ready is 200", ready.status === 200, String(ready.status));

  check(
    "X-Powered-By header is hidden",
    health.headers.get("x-powered-by") === null,
  );

  // 2. Public flights (seed data)
  const flights = await call("GET", "/flights");
  const list = flights.json?.data ?? flights.json;
  check(
    "GET /flights returns seeded flights",
    flights.status === 200 && Array.isArray(list) && list.length > 0,
    `status ${flights.status}`,
  );
  const flightId: number | undefined = list?.[0]?.id;

  // 3. Auth
  const bad = await call("POST", "/auth/signup", {
    name: "x",
    email: "not-an-email",
    password: "1",
  });
  check(
    "signup with invalid body is 400",
    bad.status === 400,
    String(bad.status),
  );

  const signup = await call("POST", "/auth/signup", {
    name: "Smoke Test",
    email,
    password,
  });
  check(
    "signup works",
    signup.status === 201 || signup.status === 200,
    `${signup.status} ${JSON.stringify(signup.json)}`,
  );

  const login = await call("POST", "/auth/login", { email, password });
  // Apni login response ka field name dekho: token ya accessToken
  const token: string | undefined =
    login.json?.token ?? login.json?.accessToken;
  check(
    "login returns a token",
    login.status === 200 && !!token,
    String(login.status),
  );

  const wrong = await call("POST", "/auth/login", {
    email,
    password: "wrong-password-123",
  });
  check(
    "login with wrong password is 401",
    wrong.status === 401,
    String(wrong.status),
  );

  const me = await call("GET", "/auth/me", undefined, token);
  check("GET /auth/me works with token", me.status === 200, String(me.status));

  const noAuth = await call("GET", "/bookings");
  check(
    "GET /bookings without token is 401",
    noAuth.status === 401,
    String(noAuth.status),
  );

  // 4. Booking flow
  if (token && flightId !== undefined) {
    const book = await call(
      "POST",
      "/bookings",
      { flight_id: flightId },
      token,
    );
    const booking = book.json?.data ?? book.json;
    check(
      "POST /bookings creates a booking",
      (book.status === 201 || book.status === 200) && !!booking?.id,
      `${book.status} ${JSON.stringify(book.json)}`,
    );

    if (booking?.id) {
      const mine = await call("GET", "/bookings", undefined, token);
      check(
        "GET /bookings works with token",
        mine.status === 200,
        String(mine.status),
      );

      const cancel = await call(
        "PATCH",
        `/bookings/${booking.id}/cancel`,
        undefined,
        token,
      );
      check("cancel booking works", cancel.status === 200, `${cancel.status}`);
    }
  } else {
    check(
      "booking flow could run (token and flight needed)",
      false,
      "missing token or flight",
    );
  }

  console.log(
    failed === 0
      ? "\nAll smoke checks passed."
      : `\n${failed} check(s) failed.`,
  );
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
