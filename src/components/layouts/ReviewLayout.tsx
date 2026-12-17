"use client";

import { TaskLayout, type TaskLayoutProps } from "./task-layout";

/** The queue or batch belongs in context. Keep evidence beside its decision. */
export function ReviewLayout(props: TaskLayoutProps) {
  return <TaskLayout {...props} />;
}
