#!/usr/bin/env node
/**
 * AgentInbox MCP server (stdio transport).
 *
 * For MCP clients that prefer stdio over streamable HTTP. This is a thin proxy:
 * every tool call hits the hosted AgentInbox API with your API key.
 *
 * Usage:
 *   npx @agentinbox/mcp --api-key aik_live_xxx
 *   AGENTINBOX_API_KEY=aik_live_xxx npx @agentinbox/mcp
 *
 * Remote (streamable HTTP) alternative — no install needed:
 *   { "type": "streamable-http", "url": "https://agentinbox.dev/mcp",
 *     "headers": { "Authorization": "Bearer aik_live_xxx" } }
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { AgentInbox, AgentInboxError } from "./sdk.js";

function getArg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return undefined;
}

const apiKey = getArg("api-key") ?? process.env.AGENTINBOX_API_KEY;
const baseUrl = getArg("base-url") ?? process.env.AGENTINBOX_BASE_URL ?? "https://agentinbox.dev";

if (!apiKey) {
  console.error(
    "AgentInbox MCP: missing API key.\n" +
      "Pass --api-key aik_live_xxx or set AGENTINBOX_API_KEY.\n" +
      "Get a free key at https://agentinbox.dev",
  );
  process.exit(1);
}

const client = new AgentInbox({ apiKey, baseUrl });

const server = new McpServer({
  name: "agentinbox",
  version: "0.1.0",
});

function textResult(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function errorResult(err: unknown) {
  const msg =
    err instanceof AgentInboxError
      ? `AgentInbox API error (${err.status}): ${err.message}`
      : err instanceof Error
        ? err.message
        : String(err);
  return { content: [{ type: "text" as const, text: JSON.stringify({ error: msg }) }], isError: true };
}

server.tool(
  "list_inboxes",
  "List all provisioned email inboxes for this account. Each inbox is a real address (e.g. acme@in.agentinbox.dev) that receives customer email.",
  {},
  async () => {
    try {
      return textResult(await client.listInboxes());
    } catch (e) {
      return errorResult(e);
    }
  },
);

server.tool(
  "get_conversation",
  "Get a conversation with its full message history, intent classification, guardrail logs, and customer context. Use list_conversations first if you don't know the ID.",
  {
    conversation_id: z.number().describe("The conversation ID"),
  },
  async ({ conversation_id }) => {
    try {
      return textResult(await client.getConversation(conversation_id));
    } catch (e) {
      return errorResult(e);
    }
  },
);

server.tool(
  "list_conversations",
  "List recent conversations, optionally filtered by status (open, escalated, closed) or inbox.",
  {
    status: z.string().optional().describe("Filter: open | escalated | closed"),
    inbox_id: z.number().optional().describe("Filter by inbox ID"),
    limit: z.number().optional().describe("Max results (default 20)"),
  },
  async ({ status, inbox_id, limit }) => {
    try {
      return textResult(
        await client.listConversations({ status, inboxId: inbox_id, limit: limit ?? 20 }),
      );
    } catch (e) {
      return errorResult(e);
    }
  },
);

server.tool(
  "send_safe_reply",
  "Send a reply to a customer conversation THROUGH THE GUARDRAILS ENGINE. The reply is checked for false promises (things the business can't do) and non-whitelisted URLs, then queued with a human-like delay before sending. If blocked, you get a reason and a hint — rewrite and try again, or escalate_to_human.",
  {
    conversation_id: z.number().describe("The conversation to reply to"),
    body: z.string().describe("Plain-text reply body. Write like a warm, competent human support agent."),
    immediate: z
      .boolean()
      .optional()
      .describe("Skip the human-like delay and send within ~1 minute (default false)"),
  },
  async ({ conversation_id, body, immediate }) => {
    try {
      return textResult(
        await client.sendSafeReply({ conversationId: conversation_id, body, immediate }),
      );
    } catch (e) {
      return errorResult(e);
    }
  },
);

server.tool(
  "escalate_to_human",
  "Route a conversation to the human owner. Use when the customer is angry, threatens chargebacks/legal action, reports a serious problem, or asks for something outside the AI's capability boundaries. The escalation passes a verification step, so only escalate with a concrete reason.",
  {
    conversation_id: z.number().describe("The conversation to escalate"),
    reason: z.string().describe("Concrete reason, e.g. 'Customer threatens chargeback over wrong order'"),
  },
  async ({ conversation_id, reason }) => {
    try {
      return textResult(await client.escalateToHuman({ conversationId: conversation_id, reason }));
    } catch (e) {
      return errorResult(e);
    }
  },
);

server.tool(
  "update_knowledge",
  "Add or update a knowledge base (FAQ) entry. Entries are injected into future reply generation, so teach AgentInbox anything you learn about the business (policies, product facts, common answers).",
  {
    question: z.string().describe("The question, e.g. 'What is your return policy?'"),
    answer: z.string().describe("The authoritative answer the AI should use"),
  },
  async ({ question, answer }) => {
    try {
      return textResult(await client.updateKnowledge({ question, answer }));
    } catch (e) {
      return errorResult(e);
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`AgentInbox MCP server running (stdio) → ${baseUrl}`);
