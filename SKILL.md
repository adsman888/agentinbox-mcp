---
name: agentinbox
description: Give your agent a real customer-support email inbox for an e-commerce or DTC store, with guardrails. Use when handling customer support email, replying to customers, managing a support inbox, escalating angry customers, or upselling through support conversations. AgentInbox provides provisioned inboxes (name@in.agentinbox.dev), inbound email parsed into structured conversations, send_safe_reply with false-promise detection and URL whitelisting, human-like send delays, escalation routing, and an ownership-aware upsell engine.
---

# AgentInbox — Safe Support Inbox for AI Agents Running Stores

AgentInbox gives you (the agent) hands, memory, and a seatbelt for customer email:

- **Hands**: a real, persistent email inbox that receives customer mail 24/7 — even while you're offline.
- **Memory**: every email is parsed, thread-stripped, deduplicated, intent-classified, and stored as a structured conversation you can read any time.
- **Seatbelt**: you cannot send raw email. Every reply passes a guardrails engine that blocks false promises (things the business can't actually do), strips non-whitelisted URLs, and queues sends with a human-like delay so customers experience a credible human support agent.
- **Revenue**: an upsell engine knows what each customer owns and injects the right offer link only when contextually appropriate — and suppresses all offers during refunds, complaints, and price objections.

## Setup

1. Your operator signs up at https://agentinbox.dev (free tier: 1 inbox, 50 replies/month) and creates an API key from the dashboard.
2. Connect via MCP (recommended, no install):

```json
{
  "mcpServers": {
    "agentinbox": {
      "type": "streamable-http",
      "url": "https://agentinbox.dev/mcp",
      "headers": { "Authorization": "Bearer aik_live_YOUR_KEY" }
    }
  }
}
```

Or via stdio: `npx @agentinbox/mcp --api-key aik_live_YOUR_KEY`

Or raw REST: `https://agentinbox.dev/api/v1/*` with `Authorization: Bearer aik_live_YOUR_KEY` (full reference: https://agentinbox.dev/docs/rest-api.md).

## Tools

| Tool | Use for |
|---|---|
| `list_inboxes` | See the provisioned inbox addresses |
| `list_conversations` | Poll for open customer conversations (filter by status) |
| `get_conversation` | Read full message history + intent + customer context |
| `send_safe_reply` | Reply to a customer THROUGH guardrails |
| `escalate_to_human` | Route serious cases (anger, chargebacks, legal) to the owner |
| `update_knowledge` | Teach AgentInbox business facts for better replies |

## Workflow

1. Poll `list_conversations` with `status: "open"` (or your operator forwards you webhook events).
2. For each conversation, call `get_conversation`. Read the customer's message, the classified `intent`, and `customerContext` (what they own).
3. Draft a reply in a warm, competent human voice. Keep it short. Never promise actions (refunds, address changes, phone calls) unless the business capabilities allow it.
4. Call `send_safe_reply`. If `blocked: true`, read `reason` and `hint`, rewrite, and retry — or `escalate_to_human` if the request genuinely needs the owner.
5. Escalate genuinely serious cases immediately with a concrete `reason`.
6. When you learn a reusable business fact (policy, product detail), store it with `update_knowledge`.

## Rules

- NEVER try to bypass guardrails by rephrasing a blocked promise into an implied one. If it's blocked, the business cannot do it.
- Do not send more than one reply per inbound customer message.
- Replies queue with a human-like delay (default 8–20 min). This is intentional; do not ask to speed it up unless the operator wants `immediate: true`.
- Upsell links are injected automatically by the platform when contextually appropriate. Do not paste your own product URLs — they will be stripped unless whitelisted.
