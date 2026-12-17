import { parts } from "./parts";

// Shared by dispatch and the in-app AI examples.
export const lines = [
  {
    id: "SMT-03",
    product: "TWS-A2 充电板",
    order: "MO-260318",
    done: 2528,
    plan: 3600,
    bad: 36,
    staff: 5,
    visual: parts.placement,
    issue: "贴片机 2 号吸嘴真空不足",
    time: "17:42",
  },
  {
    id: "SMT-06",
    product: "AC-120 电源板",
    order: "MO-260321",
    done: 2610,
    plan: 3700,
    bad: 21,
    staff: 5,
    visual: parts.board,
    issue: "换线后等待首件确认",
    time: "17:51",
  },
  { id: "SMT-01", product: "IPC-520 工控主板", order: "MO-260316", done: 3780, plan: 4200, bad: 19, staff: 6 },
  { id: "SMT-02", product: "BMS-48V 保护板", order: "MO-260317", done: 3486, plan: 4000, bad: 21, staff: 6 },
  { id: "SMT-04", product: "MCU-32 控制板", order: "MO-260319", done: 3320, plan: 3900, bad: 16, staff: 6 },
  { id: "SMT-05", product: "IOT-G6 通信板", order: "MO-260320", done: 3860, plan: 4400, bad: 13, staff: 6 },
  { id: "SMT-07", product: "HMI-7 显示板", order: "MO-260322", done: 3672, plan: 4200, bad: 14, staff: 6 },
  { id: "SMT-08", product: "ECU-08 驱动板", order: "MO-260323", done: 3456, plan: 4000, bad: 14, staff: 6 },
];

export const hours = [2150, 2880, 2650, 3020, 1750, 2460, 2910, 2780, 3270, 2842];
export const plan = [2600, 3000, 2850, 3000, 1800, 2600, 2900, 2900, 3100, 2770];
