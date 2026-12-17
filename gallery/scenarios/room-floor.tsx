import { AxonometricBlock as Block } from "@/components/visualization/axonometric";
import { useMapView } from "./use-map-view";
import { useState } from "react";
import { Armchair, Boxes, LayoutGrid, Map } from "lucide-react";
import { Segmented } from "@/components/kit/ui/segmented";
import { ProgressBar } from "@/components/kit/ui/feedback";
import { Card, EquipmentBoard, EquipmentMap, PageHeader, ViewToggle } from "@/components/ui";
import { ScheduleSlot } from "@/components/ui/resource-schedule";

type Room = { id: string; label: string; floor: number; seats: number };
type Projection = "轴测" | "平面" | "卡片";

// One transform for the room footprints, furniture and the HTML map controls.
function layout(index: number, count: number, raised: boolean) {
  const column = index % 2,
    row = Math.floor(index / 2);
  const x = column * 240 + 120,
    y = row * 240 + (count === 2 ? 240 : 120);
  const [a, b, c, d, e, f] = raised ? [0.94, 0.5, -0.94, 0.5, 500, 82] : [1.7, 0, 0, 1.12, 92, 56];
  return { matrix: [a, b, c, d, e, f].join(" "), x, y, u: a * x + c * y + e, v: b * x + d * y + f };
}

function FloorDrawing({ rooms, raised, selected }: { rooms: Room[]; raised: boolean; selected: string }) {
  const { matrix } = layout(0, rooms.length, raised);
  const edge = rooms.length === 2 ? 120 : 0;
  const lift = raised ? 1 : 0;
  return (
    <svg viewBox="0 0 1000 650" className="size-full">
      <g transform={`matrix(${matrix})`}>
        <Block x={-14} y={edge - 14} width={508} depth={508 - edge * 2} height={13 * lift} radius={17}>
          <rect x={10} y={10} width={488} height={488 - edge * 2} rx={11} stroke="var(--ax-line)" fill="none" />
        </Block>
        {rooms.map((room, index) => {
          const { x, y } = layout(index, rooms.length, raised);
          const active = selected === room.id;
          const seats = Math.min(5, room.seats / 2);
          const row = (side: -1 | 1) =>
            Array.from({ length: seats }, (_, i) => (
              <Block
                key={side + "-" + i}
                x={101 + (i - (seats - 1) / 2) * 29}
                y={102 + side * 54}
                width={22}
                depth={20}
                height={9 * lift}
                radius={5}
              >
                <path d={side < 0 ? "M4 4h14" : "M4 16h14"} stroke="var(--ax-line)" strokeWidth="2" />
              </Block>
            ));

          return (
            <g key={room.id} transform={`translate(${x - 13 * lift} ${y - 13 * lift})`}>
              <Block x={-112} y={-112} width={224} depth={224} height={6 * lift} radius={10}>
                <path d="M10 160V10H214V214H64" fill="none" stroke="var(--ax-line)" strokeWidth="2" />
                <path d="M10 160v54h54" stroke="var(--ax-line)" strokeDasharray="5 5" fill="none" />
                <Block x={74} y={14} width={76} depth={5} height={19 * lift} tone="ink" />
                {row(-1)}
                <Block
                  x={39}
                  y={85}
                  width={146}
                  depth={54}
                  height={15 * lift}
                  lift={active ? 14 * lift : 0}
                  radius={11}
                  tone={active ? "accent" : "ink"}
                >
                  <rect x={8} y={7} width={130} height={40} rx={8} fill="none" stroke="var(--ax-etch)" />
                  <rect x={59} y={22} width={28} height={10} rx={4} fill="var(--ax-etch)" />
                </Block>
                {row(1)}
              </Block>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function RoomFloor({
  rooms,
  hours,
  booked,
  onSlot,
}: {
  rooms: Room[];
  hours: number[];
  booked: (slot: { room: string; hour: number }) => boolean;
  onSlot: (slot: { room: string; hour: number }) => void;
}) {
  const [view, setView] = useMapView<Projection>("轴测", "卡片");
  const [selected, select] = useState(rooms[0].id);
  const room = rooms.find((r) => r.id === selected)!;
  const current = rooms.filter((r) => r.floor === room.floor);
  const raised = view === "轴测";
  const items = current.map((r, index) => {
    const used = hours.filter((hour) => booked({ room: r.id, hour })).length;
    const { u, v } = layout(index, current.length, raised);
    return {
      id: r.id,
      name: r.label,
      tag: raised ? r.id + " · " + r.label : r.id,
      compactTag: r.id,
      location: r.id + " · " + r.seats + " 席",
      status: used === hours.length ? "约满" : "可约 " + (hours.length - used) + "h",
      tone: used === hours.length ? ("paused" as const) : ("running" as const),
      metric: "已预约",
      reading: used + " 小时",
      used,
      x: u / 10,
      y: v / 6.5,
    };
  });
  const focus = items.find((r) => r.id === selected)!;
  return (
    <>
      <PageHeader
        title="楼层资产"
        context="云栖中心 · 12 月 2 日"
        actions={
          <>
            <ViewToggle<Projection>
              label="空间视图"
              value={view}
              onChange={setView}
              items={[
                { value: "轴测", label: "轴测", icon: <Boxes /> },
                { value: "平面", label: "平面", icon: <Map /> },
                { value: "卡片", label: "空间卡片", icon: <LayoutGrid /> },
              ]}
            />
            <Segmented
              aria-label="楼层"
              options={Array.from(new Set(rooms.map((r) => r.floor))).map((f) => ({
                value: f,
                label: f + " 层",
              }))}
              value={room.floor}
              onChange={(f) => select(rooms.find((r) => r.floor === f)!.id)}
            />
          </>
        }
      />
      <div className="room-floor">
        <EquipmentBoard
          label="楼层空间"
          items={items}
          selectedId={selected}
          onSelect={select}
          overview={
            view !== "卡片" ? (
              <EquipmentMap
                label="楼层空间示意"
                appearance={raised ? "wireframe" : undefined}
                items={items}
                selectedId={selected}
                onSelect={select}
                background={(id) => <FloorDrawing rooms={current} selected={id} raised={raised} />}
              />
            ) : undefined
          }
        >
          <Card
            className="h-full"
            title={
              <>
                <Armchair />
                {room.label}
              </>
            }
            actions={<span className="text-sm text-muted-foreground">{focus.location}</span>}
          >
            <div className="space-y-4">
              <div className="flex justify-between gap-2 text-sm">
                <strong>当日预约</strong>
                <span>
                  {focus.used} / {hours.length} 小时
                </span>
              </div>
              <ProgressBar
                label="预约占比"
                percent={(focus.used / hours.length) * 100}
                segments={hours.length}
                showInfo={false}
              />
              <div className="grid grid-cols-2 gap-2">
                {hours.map((hour) => {
                  const slot = { room: selected, hour };
                  const taken = booked(slot);
                  return (
                    <ScheduleSlot key={hour} booked={taken} onSelect={() => onSlot(slot)}
                      label={room.label + " " + hour + ":00 " + (taken ? "已约，取消预约" : "可约")}>
                      {hour}:00 · {taken ? "已约" : "可约"}
                    </ScheduleSlot>
                  );
                })}
              </div>
            </div>
          </Card>
        </EquipmentBoard>
      </div>
    </>
  );
}
