"use client";

import { TaskLayout, type TaskLayoutProps } from "./task-layout";

/** Touch sizing also applies to stations with a mouse and barcode scanner. */
export function StationLayout(props: TaskLayoutProps) {
  return <TaskLayout {...props} touch />;
}
