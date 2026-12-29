import { Router } from "express";
import { pool, withTransaction } from "../db.js";
import type {
  Booking,
  NewBooking,
  BookingDetails,
  BookingStatus,
} from "../types.js";
import { validateBody, requireId } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth, authUser } from "../middleware/auth.js";
import { HttpError, pgErrorCode } from "../errors.js";
import { parsePagination, buildMeta } from "../pagination.js";
import { bookingSchema } from "../schemas.js";

const router = Router();

// Is router ka har route login maangta hai
router.use(requireAuth);

// Booking + user + flight ki details ek saath (JOIN)
const DETAILS_SQL = `
  SELECT b.id AS booking_id, b.status, b.created_at AS booked_at,
         u.name AS user_name, u.email AS user_email,
         f.origin, f.destination, f.departure_time, f.price
  FROM bookings b
  JOIN users u ON b.user_id = u.id
  JOIN flights f ON b.flight_id = f.id
`;

// Sirf logged-in user ki apni bookings, newest first, optional ?status=confirmed|cancelled
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = authUser(req);
    const { page, limit, offset } = parsePagination(req.query);

    const raw = req.query.status;
    let status: BookingStatus | undefined;
    if (raw === "confirmed" || raw === "cancelled") {
      status = raw;
    } else if (raw !== undefined) {
      throw new HttpError(400, "status must be confirmed or canceled");
    }

    const conditions = ["b.user_id = $1"];
    const values: (number | string)[] = [user.id];

    if (status) {
      values.push(status);
      conditions.push(`b.status = $${values.length}`);
    }

    const where = `WHERE ${conditions.join(" AND ")}`;

    const [countResult, dataResult] = await Promise.all([
      pool.query<{ total: number }>(
        "SELECT COUNT(*)::int AS total FROM bookings WHERE user_id = $1",
        [user.id],
      ),
      pool.query<BookingDetails>(
        `${DETAILS_SQL} WHERE b.user_id = $1 ORDER BY b.id LIMIT $2 OFFSET $3`,
        [user.id, limit, offset],
      ),
    ]);

    const total = countResult.rows[0]?.total ?? 0;
    res.json({ data: dataResult.rows, meta: buildMeta(page, limit, total) });
  }),
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const user = authUser(req);
    const id = requireId(req.params.id);

    // Ownership SQL mein hi: doosre ki booking par "not found" jaisa hi jawab
    const result = await pool.query<BookingDetails>(
      `${DETAILS_SQL} WHERE b.id = $1 AND b.user_id = $2`,
      [id, user.id],
    );
    if (result.rows.length === 0) {
      throw new HttpError(404, "Booking not found");
    }
    res.json(result.rows[0]);
  }),
);

router.post(
  "/",
  validateBody(bookingSchema),
  asyncHandler(async (req, res) => {
    const user = authUser(req);
    const { flight_id } = req.body as NewBooking;

    const booking = await withTransaction(async (client) => {
      // Step 1: seat ghatao, sirf tab jab seat bachi ho (ek hi atomic statement)
      const seat = await client.query(
        "UPDATE flights SET seats_available = seats_available - 1 WHERE id = $1 AND seats_available > 0 RETURNING id",
        [flight_id],
      );

      if (seat.rows.length === 0) {
        const flight = await client.query(
          "SELECT id FROM flights WHERE id = $1",
          [flight_id],
        );
        if (flight.rows.length === 0) {
          throw new HttpError(404, "Flight not found");
        }
        throw new HttpError(409, "No seats available");
      }

      // Step 2: booking token ke user ke naam par. Fail hui to seat bhi rollback
      try {
        const result = await client.query<Booking>(
          "INSERT INTO bookings (user_id, flight_id) VALUES ($1, $2) RETURNING *",
          [user.id, flight_id],
        );
        return result.rows[0];
      } catch (err) {
        if (pgErrorCode(err) === "23503") {
          throw new HttpError(401, "Account no longer exists");
        }
        throw err;
      }
    });

    res.status(201).json(booking);
  }),
);

router.patch(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const user = authUser(req);
    const id = requireId(req.params.id);

    const cancelled = await withTransaction(async (client) => {
      // Sirf apni aur abhi tak cancel na hui booking (ek atomic statement)
      const result = await client.query<Booking>(
        "UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND user_id = $2 AND status <> 'cancelled' RETURNING *",
        [id, user.id],
      );

      const row = result.rows[0];
      if (!row) {
        const existing = await client.query(
          "SELECT id FROM bookings WHERE id = $1 AND user_id = $2",
          [id, user.id],
        );
        if (existing.rows.length === 0) {
          throw new HttpError(404, "Booking not found");
        }
        throw new HttpError(409, "Booking already cancelled");
      }

      // Seat wapas karo
      await client.query(
        "UPDATE flights SET seats_available = seats_available + 1 WHERE id = $1",
        [row.flight_id],
      );

      return result.rows[0];
    });

    res.json(cancelled);
  }),
);

export default router;
