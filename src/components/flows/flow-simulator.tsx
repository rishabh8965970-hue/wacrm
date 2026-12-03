"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  RotateCcw,
  Send,
  Tag,
  UserCheck,
  Video,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type {
  CollectInputNodeConfig,
  ConditionNodeConfig,
  HandoffNodeConfig,
  SendButtonsNodeConfig,
  SendListNodeConfig,
  SendMediaNodeConfig,
  SendMessageNodeConfig,
  SetTagNodeConfig,
  StartNodeConfig,
} from "@/lib/flows/types";
import { useFlowEditor } from "./flow-editor-state";
import type { BuilderNode } from "./shared";

interface FlowSimulatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ChatBubble =
  | {
      id: string;
      kind: "bot_text";
      header?: string;
      text: string;
      footer?: string;
    }
  | {
      id: string;
      kind: "bot_media";
      mediaType: "image" | "video" | "document";
      url: string;
      caption?: string;
      filename?: string;
    }
  | {
      id: string;
      kind: "user";
      text: string;
    }
  | {
      id: string;
      kind: "event";
      tone: "info" | "handoff" | "end" | "error";
      text: string;
    };

interface ChoiceOption {
  label: string;
  description?: string;
  nextNodeKey: string;
}

interface SimState {
  messages: ChatBubble[];
  vars: Record<string, string>;
  awaiting:
    | { kind: "idle" }
    | { kind: "choice"; choices: ChoiceOption[] }
    | { kind: "text"; varKey: string; nextNodeKey: string }
    | { kind: "done" };
  currentNodeKey: string | null;
}

const MAX_AUTO_STEPS = 25;

const MOCK_CONTACT: Record<string, string> = {
  name: "Aarav Sharma",
  email: "aarav@example.com",
  phone: "+919876543210",
  company: "Acme Co",
};

function interpolateVars(
  template: string | undefined,
  vars: Record<string, string>,
): string {
  if (!template) return "";
  return template.replace(/\{\{\s*vars\.([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k) => {
    const val = vars[k];
    return val !== undefined && val !== "" ? val : `{{vars.${k}}}`;
  });
}

function evaluateCondition(
  cfg: ConditionNodeConfig,
  vars: Record<string, string>,
): boolean {
  let candidate = "";
  if (cfg.subject === "var") {
    candidate = vars[cfg.subject_key] ?? "";
  } else if (cfg.subject === "contact_field") {
    candidate = MOCK_CONTACT[cfg.subject_key] ?? "";
  } else {
    // Tag checks are mocked as false unless a variable overrides them
    candidate = "";
  }

  const normalized = candidate.trim().toLowerCase();
  const target = (cfg.value ?? "").trim().toLowerCase();

  switch (cfg.operator) {
    case "present":
      return normalized.length > 0;
    case "absent":
      return normalized.length === 0;
    case "equals":
      return normalized === target;
    case "contains":
      return target.length > 0 && normalized.includes(target);
  }
}

export function FlowSimulatorDialog({
  open,
  onOpenChange,
}: FlowSimulatorDialogProps) {
  const { state } = useFlowEditor();
  const [sim, setSim] = useState<SimState>({
    messages: [],
    vars: {},
    awaiting: { kind: "idle" },
    currentNodeKey: null,
  });
  const [replyText, setReplyText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const runFromNode = useCallback(
    (
      startKey: string | null,
      seedMessages: ChatBubble[],
      seedVars: Record<string, string>,
    ): SimState => {
      const nodeMap = new Map<string, BuilderNode>();
      for (const n of state.nodes) {
        nodeMap.set(n.node_key, n);
      }

      const messages = [...seedMessages];
      const vars = { ...seedVars };
      let cursor = startKey;
      let steps = 0;

      const pushMsg = (msg: Omit<ChatBubble, "id">) => {
        messages.push({
          ...msg,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        } as ChatBubble);
      };

      while (cursor && steps < MAX_AUTO_STEPS) {
        steps += 1;
        const node = nodeMap.get(cursor);
        if (!node) {
          pushMsg({
            kind: "event",
            tone: "error",
            text: `Node "${cursor}" was not found. Connect or fix the target node key.`,
          });
          return {
            messages,
            vars,
            awaiting: { kind: "done" },
            currentNodeKey: cursor,
          };
        }

        switch (node.node_type) {
          case "start": {
            const cfg = node.config as unknown as StartNodeConfig;
            cursor = cfg.next_node_key || null;
            break;
          }
          case "send_message": {
            const cfg = node.config as unknown as SendMessageNodeConfig;
            pushMsg({
              kind: "bot_text",
              text: interpolateVars(cfg.text, vars) || "(empty message)",
            });
            cursor = cfg.next_node_key || null;
            break;
          }
          case "send_media": {
            const cfg = node.config as unknown as SendMediaNodeConfig;
            pushMsg({
              kind: "bot_media",
              mediaType: cfg.media_type ?? "image",
              url: cfg.media_url ?? "",
              caption: interpolateVars(cfg.caption, vars) || undefined,
              filename: cfg.filename,
            });
            cursor = cfg.next_node_key || null;
            break;
          }
          case "send_buttons": {
            const cfg = node.config as unknown as SendButtonsNodeConfig;
            pushMsg({
              kind: "bot_text",
              header: interpolateVars(cfg.header_text, vars) || undefined,
              text: interpolateVars(cfg.text, vars) || "(choose an option)",
              footer: interpolateVars(cfg.footer_text, vars) || undefined,
            });
            const choices: ChoiceOption[] = (cfg.buttons ?? []).map((b) => ({
              label: b.title || b.reply_id,
              nextNodeKey: b.next_node_key,
            }));
            return {
              messages,
              vars,
              awaiting: { kind: "choice", choices },
              currentNodeKey: node.node_key,
            };
          }
          case "send_list": {
            const cfg = node.config as unknown as SendListNodeConfig;
            pushMsg({
              kind: "bot_text",
              header: interpolateVars(cfg.header_text, vars) || undefined,
              text: interpolateVars(cfg.text, vars) || "(choose from list)",
              footer: interpolateVars(cfg.footer_text, vars) || undefined,
            });
            const choices: ChoiceOption[] = (cfg.sections ?? []).flatMap((sec) =>
              (sec.rows ?? []).map((row) => ({
                label: row.title || row.reply_id,
                description: row.description,
                nextNodeKey: row.next_node_key,
              })),
            );
            return {
              messages,
              vars,
              awaiting: { kind: "choice", choices },
              currentNodeKey: node.node_key,
            };
          }
          case "collect_input": {
            const cfg = node.config as unknown as CollectInputNodeConfig;
            pushMsg({
              kind: "bot_text",
              text: interpolateVars(cfg.prompt_text, vars) || "Please reply:",
            });
            return {
              messages,
              vars,
              awaiting: {
                kind: "text",
                varKey: cfg.var_key || "input",
                nextNodeKey: cfg.next_node_key,
              },
              currentNodeKey: node.node_key,
            };
          }
          case "condition": {
            const cfg = node.config as unknown as ConditionNodeConfig;
            const passed = evaluateCondition(cfg, vars);
            pushMsg({
              kind: "event",
              tone: "info",
              text: `Condition (${cfg.subject}.${cfg.subject_key} ${cfg.operator}) → ${
                passed ? "True" : "False"
              }`,
            });
            cursor = passed ? cfg.true_next || null : cfg.false_next || null;
            break;
          }
          case "set_tag": {
            const cfg = node.config as unknown as SetTagNodeConfig;
            pushMsg({
              kind: "event",
              tone: "info",
              text: `Tag ${cfg.mode === "remove" ? "removed" : "added"} (${cfg.tag_id || "tag"})`,
            });
            cursor = cfg.next_node_key || null;
            break;
          }
          case "handoff": {
            const cfg = node.config as unknown as HandoffNodeConfig;
            const note = interpolateVars(cfg.note, vars);
            pushMsg({
              kind: "event",
              tone: "handoff",
              text: note
                ? `Handed off to human agent · Note: ${note}`
                : "Handed off to human agent",
            });
            return {
              messages,
              vars,
              awaiting: { kind: "done" },
              currentNodeKey: node.node_key,
            };
          }
          case "end": {
            pushMsg({
              kind: "event",
              tone: "end",
              text: "Flow completed cleanly.",
            });
            return {
              messages,
              vars,
              awaiting: { kind: "done" },
              currentNodeKey: node.node_key,
            };
          }
        }
      }

      if (steps >= MAX_AUTO_STEPS) {
        pushMsg({
          kind: "event",
          tone: "error",
          text: "Stopped after 25 steps to prevent an infinite loop.",
        });
      } else {
        pushMsg({
          kind: "event",
          tone: "end",
          text: "Reached end of connected nodes.",
        });
      }

      return {
        messages,
        vars,
        awaiting: { kind: "done" },
        currentNodeKey: cursor,
      };
    },
    [state.nodes],
  );

  const restartSimulation = useCallback(() => {
    setReplyText("");
    const startKey = state.entry_node_id || state.nodes[0]?.node_key || null;
    if (!startKey) {
      setSim({
        messages: [
          {
            id: "empty",
            kind: "event",
            tone: "error",
            text: "Add at least one node and set an entry node to test this flow.",
          },
        ],
        vars: {},
        awaiting: { kind: "done" },
        currentNodeKey: null,
      });
      return;
    }
    const next = runFromNode(startKey, [], {});
    setSim(next);
  }, [runFromNode, state.entry_node_id, state.nodes]);

  useEffect(() => {
    if (open) {
      restartSimulation();
    }
  }, [open, restartSimulation]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [sim.messages]);

  function handleSelectChoice(choice: ChoiceOption) {
    const userMsg: ChatBubble = {
      id: `${Date.now()}-u`,
      kind: "user",
      text: choice.label,
    };
    const next = runFromNode(
      choice.nextNodeKey || null,
      [...sim.messages, userMsg],
      sim.vars,
    );
    setSim(next);
  }

  function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    if (sim.awaiting.kind !== "text") return;
    const trimmed = replyText.trim();
    if (!trimmed) return;
    const { varKey, nextNodeKey } = sim.awaiting;
    const userMsg: ChatBubble = {
      id: `${Date.now()}-u`,
      kind: "user",
      text: trimmed,
    };
    const updatedVars = { ...sim.vars, [varKey]: trimmed };
    setReplyText("");
    const next = runFromNode(
      nextNodeKey || null,
      [...sim.messages, userMsg],
      updatedVars,
    );
    setSim(next);
  }

  const varEntries = Object.entries(sim.vars);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col border-border bg-popover text-popover-foreground sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="h-4 w-4 text-primary" />
              Flow Test Simulator
            </DialogTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={restartSimulation}
              className="h-7 px-2.5 text-xs"
            >
              <RotateCcw className="mr-1 h-3 w-3" />
              Restart
            </Button>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Interactive WhatsApp dry-run for &ldquo;{state.name || "Untitled flow"}&rdquo; — runs locally without sending real messages.
          </DialogDescription>
        </DialogHeader>

        {/* Chat window */}
        <div
          ref={scrollRef}
          className="min-h-[300px] flex-1 space-y-2.5 overflow-y-auto rounded-xl border border-border bg-[#0b141a] p-3.5 text-slate-100"
        >
          {sim.messages.map((msg) => {
            if (msg.kind === "user") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[82%] rounded-xl rounded-tr-none bg-[#005c4b] px-3 py-2 text-xs leading-relaxed text-white shadow">
                    {msg.text}
                  </div>
                </div>
              );
            }

            if (msg.kind === "event") {
              return (
                <div key={msg.id} className="flex justify-center">
                  <span
                    className={
                      msg.tone === "error"
                        ? "inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-950/60 px-3 py-1 text-[11px] text-red-300"
                        : msg.tone === "handoff"
                          ? "inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-950/60 px-3 py-1 text-[11px] text-amber-300"
                          : msg.tone === "end"
                            ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 text-[11px] text-emerald-300"
                            : "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] text-slate-300"
                    }
                  >
                    {msg.tone === "handoff" ? (
                      <UserCheck className="h-3 w-3 shrink-0" />
                    ) : (
                      <Tag className="h-3 w-3 shrink-0" />
                    )}
                    <span>{msg.text}</span>
                  </span>
                </div>
              );
            }

            if (msg.kind === "bot_media") {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[85%] rounded-xl rounded-tl-none bg-[#1f2c34] p-2.5 text-xs text-slate-100 shadow">
                    <div className="mb-1.5 flex items-center gap-2 rounded-lg border border-white/10 bg-[#131d23] px-2.5 py-2">
                      {msg.mediaType === "image" && (
                        <ImageIcon className="h-4 w-4 text-emerald-400" />
                      )}
                      {msg.mediaType === "video" && (
                        <Video className="h-4 w-4 text-emerald-400" />
                      )}
                      {msg.mediaType === "document" && (
                        <FileText className="h-4 w-4 text-rose-400" />
                      )}
                      <span className="truncate text-[11px] font-medium">
                        {msg.filename || msg.url || `${msg.mediaType.toUpperCase()} attachment`}
                      </span>
                    </div>
                    {msg.caption && (
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {msg.caption}
                      </p>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[85%] rounded-xl rounded-tl-none bg-[#1f2c34] px-3 py-2 text-xs shadow">
                  <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                    <Bot className="h-3 w-3" />
                    <span>Bot</span>
                  </div>
                  {msg.header && (
                    <p className="mb-1 font-bold text-white">{msg.header}</p>
                  )}
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-100">
                    {msg.text}
                  </p>
                  {msg.footer && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      {msg.footer}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Reply Area */}
        {sim.awaiting.kind === "choice" && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Tap a WhatsApp reply button / menu item to continue:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {sim.awaiting.choices.map((c, idx) => (
                <Button
                  key={idx}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectChoice(c)}
                  className="h-auto border-primary/40 bg-primary/10 px-3 py-1.5 text-left text-xs text-primary hover:bg-primary/20"
                >
                  <div>
                    <div className="font-semibold">{c.label}</div>
                    {c.description && (
                      <div className="text-[10px] text-muted-foreground">
                        {c.description}
                      </div>
                    )}
                  </div>
                </Button>
              ))}
            </div>
          </div>
        )}

        {sim.awaiting.kind === "text" && (
          <form onSubmit={handleSendText} className="flex items-center gap-2">
            <Input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Type reply for {{vars.${sim.awaiting.varKey}}}...`}
              autoFocus
              className="bg-muted text-base sm:text-sm"
            />
            <Button type="submit" size="sm" disabled={!replyText.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        )}

        {/* Captured Vars Strip */}
        {varEntries.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-[11px]">
            <span className="font-semibold text-foreground">Captured vars: </span>
            <span className="text-muted-foreground">
              {varEntries.map(([k, v]) => `${k}="${v}"`).join(" · ")}
            </span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
