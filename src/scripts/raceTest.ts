export {};

const BASE_URL = "http://localhost:3000";

// Har run par naya test user banata hai aur uska token deta hai
async function getToken(): Promise<string> {
  const email = `race${Date.now()}@example.com`;
  const res = await fetch(`${BASE_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Race Tester",
      email,
      password: "secret123",
    }),
  });
  if (res.status !== 201) {
    throw new Error("Signup failed with status ${res.status");
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

async function book(token: string, flightId: number): Promise<number> {
  const res = await fetch(`${BASE_URL}/bookings`, {
    method: "POST",
    headers: {
      "Content-type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ flight_id: flightId }),
  });
  return res.status;
}

async function main(): Promise<void> {
  const flightId = 4;
  const attempts = 10;
  const token = await getToken();

  const statuses = await Promise.all(
    Array.from({ length: attempts }, () => book(token, flightId)),
  );

  const created = statuses.filter((s) => s === 201).length;
  const rejected = statuses.filter((s) => s === 409).length;
  console.log("Statuses:", statuses);
  console.log(`Created: ${created}, Rejected (no seats): ${rejected}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
