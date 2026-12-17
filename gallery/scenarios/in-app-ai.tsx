import { Fragment, useRef, useState } from "react";
import { ClipboardList, PanelRightClose } from "lucide-react";
import {
  Button,
  ChatComposer,
  ChatDock,
  ChatHistoryButton,
  ChatHistoryList,
  ChatHistorySelect,
  ChatLauncher,
  ChatMessage,
  ChatMetricCard,
  ChatMetricRow,
  ChatNewButton,
  ChatPanel,
  ChatPromptChips,
  ChatReasoning,
  ChatThread,
  FrameHeader,
  FrameTitle,
  type ChatLauncherMode,
} from "@/components/ui";
import { MetricHistory, MetricTarget } from "@/components/ui/metric-history";
import { hours, lines, plan } from "./shift-snapshot";

const actual = hours.reduce((sum, count) => sum + count, 0);
const target = lines.reduce((sum, line) => sum + line.plan, 0);
const missed = plan.reduce((sum, count) => sum + count, 0) - actual;
const format = (count: number) => count.toLocaleString("zh-CN");
const exceptions = lines.filter((line) => line.issue);
const summary = "当班完成 " + format(actual) + " PCS，距班次目标还差 " + format(target - actual) + " PCS。";
const prompts = [
  { id: "output", label: "当班产量如何？" },
  { id: "delay", label: "哪些产线需要跟进？" },
  { id: "peak", label: "哪个时段产量最高？" },
];

export function ShiftMetrics({ single = false }: { single?: boolean }) {
  const reading = (
    <ChatMetricCard
      label="当班产量"
      value={format(actual)}
      unit="PCS"
      hint="08:00 – 18:00"
      visual={<MetricHistory values={hours} label="每小时产量" variant="area" compact />}
    />
  );
  if (single) return <div className="w-full max-w-xs">{reading}</div>;
  return (
    <ChatMetricRow className="[grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr))]">
      {reading}
      <ChatMetricCard
        label="计划达成率"
        value={((actual / target) * 100).toFixed(1)}
        unit="%"
        hint={"班次目标 " + format(target) + " PCS"}
        visual={
          <MetricTarget value={actual} target={target} unit="PCS" targetLabel="班次目标" variant="ring" />
        }
      />
    </ChatMetricRow>
  );
}

// Local gallery examples. Unknown questions must not look like a live model answer.
function Reply({ question }: { question: string }) {
  if (/最高|高峰|峰值/.test(question)) {
    const peak = Math.max(...hours);
    const start = hours.indexOf(peak) + 8;
    return (
      <ChatMessage
        role="assistant"
        text={start + ":00 到 " + (start + 1) + ":00 产量最高，共 **" + format(peak) + " PCS**。"}
        extra={<MetricHistory values={hours} variant="bars" label="白班逐小时产量" />}
      />
    );
  }
  if (/跟进|异常|停机|换线|落后|原因/.test(question)) {
    return (
      <ChatMessage
        role="assistant"
        text={exceptions.length + " 条产线需要跟进。"}
        extra={
          <ul className="divide-y divide-border rounded-[4px] border border-border px-3">
            {exceptions.map((line) => (
              <li key={line.id} className="grid gap-1 py-2 text-sm">
                <div className="flex justify-between gap-2">
                  <strong>{line.id}</strong>
                  <time className="text-xs tabular-nums text-muted-foreground">{line.time}</time>
                </div>
                {line.issue}
              </li>
            ))}
          </ul>
        }
      />
    );
  }
  if (/计划|产量|目标|进度|达成/.test(question)) {
    return (
      <ChatMessage
        role="assistant"
        text={"18:00 比时段计划少 **" + format(missed) + " PCS**。"}
        extra={
          <>
            <ShiftMetrics />
            <ChatReasoning title="核对产量与计划">
              一车间 {lines.length} 条线合计 {format(actual)} PCS，时段计划 {format(actual + missed)}{" "}
              PCS。达成率按整班计划 {format(target)} PCS 计算。
            </ChatReasoning>
          </>
        }
      />
    );
  }
  return (
    <ChatMessage
      role="assistant"
      text="这个示例只包含当班产量、异常产线和产量高峰。请选择下方问题查看对应记录。"
    />
  );
}

type Conversation = { id: string; title: string; questions: string[]; updatedAt: string };
const saved: Conversation[] = [
  { id: "shift", title: "白班生产进度", questions: [prompts[0].label], updatedAt: "今天 18:00" },
  { id: "issues", title: "产线异常跟进", questions: [prompts[1].label], updatedAt: "今天 17:55" },
];

export function ConversationExample({ sample }: { sample: string }) {
  const [conversations, setConversations] = useState(saved);
  const [activeId, select] = useState<string | null>(sample === "ChatLauncher" ? "issues" : "shift");
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(true);
  const [mode, setMode] = useState<ChatLauncherMode>("open");
  const [added, setAdded] = useState(false);
  const serial = useRef(0);
  const current = conversations.find((thread) => thread.id === activeId);
  const switchTo = (id: string | null) => {
    select(id);
    setInput("");
  };
  const history = {
    items: conversations.map((item) => ({ ...item, preview: item.questions.at(-1) })),
    activeId,
    onSelect: switchTo,
    onDelete: (id: string) => {
      setConversations((items) => items.filter((item) => item.id !== id));
      if (id === activeId) switchTo(null);
    },
  };
  function send(question: string) {
    const id = current?.id ?? "local-" + ++serial.current;
    const thread = {
      id,
      title: current?.title ?? question,
      updatedAt: "刚刚",
      questions: [...(current?.questions ?? []), question],
    };
    setConversations((items) => [thread, ...items.filter((item) => item.id !== id)]);
    switchTo(id);
  }
  const title = <ChatHistorySelect {...history} currentTitle={current?.title ?? "新对话"} />;
  const newChat = <ChatNewButton onClick={() => switchTo(null)} />;
  const composer = (
    <ChatComposer value={input} onChange={setInput} onSubmit={send} placeholder="询问白班生产情况" />
  );
  const questions = current?.questions ?? [];
  const shortcuts = (
    <ChatPromptChips
      items={prompts.filter((item) => item.label !== questions.at(-1))}
      onSelect={(id) => setInput(prompts.find((item) => item.id === id)?.label ?? "")}
    />
  );
  const messages = questions.map((question, i) => (
    <Fragment key={i}>
      <ChatMessage role="user" text={question} />
      <Reply question={question} />
    </Fragment>
  ));
  const historyView = sample.startsWith("ChatHistory");
  if (historyView)
    return (
      <div className="w-full max-w-md rounded-[4px] border border-border bg-card p-3 shadow-card">
        {sample === "ChatHistory" || sample === "ChatHistoryList" ? (
          <ChatHistoryList items={history.items} activeId={activeId} onSelect={switchTo} />
        ) : (
          <FrameHeader className="min-h-0 flex-nowrap gap-2 p-0">
            {sample === "ChatHistoryButton" ? (
              <FrameTitle className="block truncate">{current?.title ?? "新对话"}</FrameTitle>
            ) : (
              title
            )}
            <div className="ml-auto flex shrink-0 items-center gap-0.5">
              {sample === "ChatHistoryButton" && <ChatHistoryButton {...history} />}
              {newChat}
            </div>
          </FrameHeader>
        )}
        {current ? (
          <div className="mt-2 border-t border-border pt-3 sm:mt-3">
            <Reply question={current.questions[0]} />
          </div>
        ) : (
          <div className="mt-2 grid gap-2 border-t border-border pt-3">
            {shortcuts}
            {composer}
          </div>
        )}
      </div>
    );
  if (sample === "ChatThread")
    return (
      <div className="flex h-[min(36rem,85dvh)] w-full max-w-2xl flex-col rounded-[4px] border border-border bg-card">
        <ChatThread>
          {messages}
          <ChatMessage role="user" text={prompts[1].label} />
          <Reply question={prompts[1].label} />
        </ChatThread>
      </div>
    );
  if (sample === "ChatLauncher")
    return (
      <div className="relative h-[min(38rem,90dvh)] w-full max-w-3xl overflow-hidden rounded-[4px] border border-border bg-workspace">
        <div className="space-y-4 p-4">
          <h2 className="text-base font-semibold">白班交接记录</h2>
          <p className="text-sm">{summary}</p>
        </div>
        <ChatLauncher
          mode={mode}
          onModeChange={setMode}
          title={title}
          barLabel={current?.title ?? "新对话"}
          showMark={false}
          actions={newChat}
          panel={
            <>
              <ChatThread threadKey={current?.id}>{messages}</ChatThread>
              {shortcuts}
              {composer}
            </>
          }
        />
      </div>
    );
  if (sample === "ChatDock")
    return (
      <div className="flex h-[min(40rem,92dvh)] w-full max-w-5xl overflow-hidden rounded-[4px] border border-border bg-workspace">
        <ChatDock
          open={open}
          onOpenChange={setOpen}
          title="白班生产"
          assistant={
            <ChatPanel
              flush
              title={title}
              showMark={false}
              threadKey={current?.id}
              actions={
                <>
                  {newChat}
                  <Button size="icon-sm" variant="ghost" aria-label="收起对话" onClick={() => setOpen(false)}>
                    <PanelRightClose />
                  </Button>
                </>
              }
              prompts={shortcuts}
              composer={composer}
            >
              {messages}
              {questions.some((question) => /计划|产量|目标|进度/.test(question)) && (
                <Button
                  className="self-start"
                  variant="outline"
                  size="sm"
                  disabled={added}
                  onClick={() => setAdded(true)}
                >
                  {added ? "已写入草稿" : "将产量写入草稿"}
                </Button>
              )}
            </ChatPanel>
          }
        >
          <div className="min-w-0 space-y-3 overflow-auto p-4 text-sm leading-6">
            <h2 className="flex items-center gap-2 font-semibold">
              <ClipboardList size={16} />
              交接草稿
            </h2>
            <div className="space-y-2 rounded-[4px] border border-border bg-card p-3" aria-live="polite">
              <p>一车间 · 白班</p>
              {added && <p>{summary}</p>}
              {exceptions.map((line) => (
                <p key={line.id}>
                  {line.id} · {line.issue}
                </p>
              ))}
            </div>
            {added && (
              <Button variant="outline" size="sm" onClick={() => setAdded(false)}>
                撤回产量
              </Button>
            )}
          </div>
        </ChatDock>
      </div>
    );
  return (
    <div className="h-[clamp(27rem,calc(100dvh-1.5rem),39rem)] w-full max-w-2xl sm:h-[clamp(27rem,calc(100dvh-3rem),34rem)]">
      <ChatPanel
        title={title}
        showMark={false}
        threadKey={current?.id}
        actions={newChat}
        prompts={shortcuts}
        composer={composer}
      >
        {messages}
      </ChatPanel>
    </div>
  );
}
