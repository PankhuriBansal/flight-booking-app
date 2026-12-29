# Assistant endpoint design

## Goal
A chat assistant that answers questions about flights and the user's own bookings.
Not in v1: booking or cancelling by the assistant (users click the button themselves).

## Endpoint
`POST /assistant/chat` (requires login)

Request: `{ "conversationId"?: number, "message": string (1-500 chars) }`
Response: Server-Sent Events stream
- `delta`: `{ "text": "..." }` (a chunk of the answer)
- `done`: `{ "conversationId": number, "usage": { ... } }`
- `error`: `{ "message": "..." }`

## History
Stored on the server (a client could tamper with history it sends).
- `conversations(id, user_id, created_at)`
- `messages(id, conversation_id, role CHECK in ('user','model'), content, created_at)`
- Send only the last 10 turns to the model. Max 20 messages per conversation.
- A conversation can only be used by its owner (checked from the token's user id).

## Limits
- Message max 500 characters
- Rate limit per user id (not per IP): 10 requests per minute
- Daily token budget per user
- 30 second timeout; stop the model call when the client disconnects
- Retry only on 429 and 503, with backoff

## Tools (later, all read-only)
- `search_flights(origin, destination)`: public data
- `my_bookings()`: no arguments, the user comes from the token, never from the model

## Safety
- System prompt contains no secrets
- User text is data; model output is untrusted and rendered as plain text
- Log metadata only (user id, tokens, latency, finish reason), not message content
- Red-team script and eval run after every prompt change

## Failure behaviour
| Failure | Behaviour |
|---|---|
| Provider 429/503 | Retry, then "Assistant is busy, try again" |
| Empty or blocked reply | Friendly fallback message |
| Invalid conversation id | 404 |
| Over limits | 429 / 400 with clear message |

## Open questions
- Browser to Express streaming: Next.js route handler as a proxy, or call the API directly?
- Which provider and tier for production (free tier data may be used to improve products)?