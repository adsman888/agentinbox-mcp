/**
 * AgentInbox TypeScript SDK
 * Thin typed client over the AgentInbox REST API (https://agentinbox.dev/docs/rest-api).
 *
 * Usage:
 *   import { AgentInbox } from "@agentinbox/mcp";
 *   const client = new AgentInbox({ apiKey: process.env.AGENTINBOX_API_KEY! });
 *   const inboxes = await client.listInboxes();
 */

export interface AgentInboxOptions {
  apiKey: string;
  /** Override the API base URL. Defaults to https://agentinbox.dev */
  baseUrl?: string;
}

export interface Inbox {
  id: number;
  address: string;
  fromName: string | null;
  status: string;
  createdAt: string;
}

export interface Conversation {
  id: number;
  inboxId: number;
  customerEmail: string;
  subject: string | null;
  status: string;
  lastIntent: string | null;
  customerContext: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: number;
  conversationId: number;
  direction: "inbound" | "outbound";
  fromAddress: string;
  toAddress: string;
  subject: string | null;
  cleanBody: string | null;
  intent: string | null;
  guardrailLog: string[] | null;
  createdAt: string;
}

export interface SendSafeReplyResult {
  ok: boolean;
  blocked?: boolean;
  reason?: string;
  hint?: string;
  queuedReplyId?: number;
  sendAfter?: string;
  guardrailLog?: string[];
}

export class AgentInboxError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "AgentInboxError";
  }
}

export class AgentInbox {
  private apiKey: string;
  private baseUrl: string;

  constructor(opts: AgentInboxOptions) {
    if (!opts.apiKey) throw new Error("AgentInbox: apiKey is required");
    this.apiKey = opts.apiKey;
    this.baseUrl = (opts.baseUrl ?? "https://agentinbox.dev").replace(/\/$/, "");
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      throw new AgentInboxError(res.status, `Non-JSON response: ${text.slice(0, 200)}`);
    }
    if (!res.ok) {
      const msg =
        typeof json === "object" && json !== null && "error" in json
          ? String((json as { error: unknown }).error)
          : `HTTP ${res.status}`;
      throw new AgentInboxError(res.status, msg);
    }
    return json as T;
  }

  /** List all inboxes for your tenant. */
  listInboxes(): Promise<{ inboxes: Inbox[] }> {
    return this.request("GET", "/inboxes");
  }

  /** Provision a new inbox (slug@in.agentinbox.dev). */
  createInbox(input: { slug: string; fromName?: string }): Promise<{ inbox: Inbox }> {
    return this.request("POST", "/inboxes", input);
  }

  /** List conversations, optionally filtered. */
  listConversations(params?: {
    inboxId?: number;
    status?: string;
    limit?: number;
  }): Promise<{ conversations: Conversation[] }> {
    const q = new URLSearchParams();
    if (params?.inboxId) q.set("inboxId", String(params.inboxId));
    if (params?.status) q.set("status", params.status);
    if (params?.limit) q.set("limit", String(params.limit));
    const qs = q.toString();
    return this.request("GET", `/conversations${qs ? `?${qs}` : ""}`);
  }

  /** Get a conversation with full message history. */
  getConversation(id: number): Promise<{ conversation: Conversation; messages: Message[] }> {
    return this.request("GET", `/conversations/${id}`);
  }

  /**
   * Send a reply through the guardrails engine.
   * The reply is checked for false promises and non-whitelisted URLs, then queued
   * with a human-like delay. Returns blocked=true with a hint if guardrails reject it.
   */
  sendSafeReply(input: {
    conversationId: number;
    body: string;
    /** Skip the human-like delay (sends within ~1 minute). Default false. */
    immediate?: boolean;
  }): Promise<SendSafeReplyResult> {
    return this.request("POST", "/replies", input);
  }

  /** Escalate a conversation to a human. Passes two-stage verification first. */
  escalateToHuman(input: {
    conversationId: number;
    reason: string;
  }): Promise<{ ok: boolean; escalationId?: number; verified?: boolean; note?: string }> {
    return this.request("POST", "/escalations", input);
  }

  /** Add or update a knowledge base (FAQ) entry used in reply generation. */
  updateKnowledge(input: {
    question: string;
    answer: string;
  }): Promise<{ ok: boolean; id: number }> {
    return this.request("POST", "/knowledge", input);
  }

  /** List knowledge base entries. */
  listKnowledge(): Promise<{ entries: Array<{ id: number; question: string; answer: string }> }> {
    return this.request("GET", "/knowledge");
  }

  /** Set customer context (e.g. what they own) for upsell awareness. */
  setCustomerContext(input: {
    customerEmail: string;
    context: Record<string, unknown>;
  }): Promise<{ ok: boolean }> {
    return this.request("POST", "/customers/context", input);
  }
}
