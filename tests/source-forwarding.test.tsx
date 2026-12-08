import assert from "node:assert/strict";
import test from "node:test";
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Shell } from "../src/components/Shell";
import { Button, Card, EmptyState, Frame, PageHeader, RiskBanner, StatCard, StatusBadge } from "../src/components/ui";
import {
  Avatar,
  Badge,
  Checkbox,
  Empty,
  IconButton,
  Input,
  Pagination,
  RadioGroup,
  Segmented,
  Select,
  Spin,
  Switch,
  Tabs,
  Tag,
  TextArea,
  TextButton,
  Tooltip,
} from "../src/components/kit";
import { PageCard, PageContainer } from "../src/components/kit/shell/page-layout";
import { FieldGroup, FormGrid } from "../src/components/forms";
import { DataTable } from "../src/components/data";
import { SOURCE_ATTRIBUTE, sourceProps } from "../src/lib/source-location";

// In the Preview, `vite dev` writes data-tier0-src on every component element
// of App code (scripts/source-locations.mjs); shipped components are not
// tagged themselves. When the user picks an element, the front door reads the
// nearest data-tier0-src, so each shipped component must carry its caller's
// location into the DOM. Here the location is written by hand, as the plugin
// would. A new shipped component belongs in this table.
const opts = [{ label: "A", value: "a" }, { label: "B", value: "b" }];
const at = (line: number) => `src/routes/orders.$id.tsx:${line}:7`;

/** Components whose own props already reach the DOM (on the root or on the inner control). */
const forwardingAlready: [string, (src: string) => ReactElement][] = [
  ["Button", (src) => <Button data-tier0-src={src}>Save</Button>],
  ["Card", (src) => <Card data-tier0-src={src} title="Card">body</Card>],
  ["StatusBadge", (src) => <StatusBadge data-tier0-src={src} status="active" tone="running" />],
  ["Frame", (src) => <Frame data-tier0-src={src}>frame</Frame>],
  ["Input", (src) => <Input data-tier0-src={src} placeholder="input" />],
  ["TextArea", (src) => <TextArea data-tier0-src={src} placeholder="textarea" />],
  ["Checkbox", (src) => <Checkbox data-tier0-src={src}>check</Checkbox>],
  ["Tag", (src) => <Tag data-tier0-src={src}>tag</Tag>],
  ["IconButton", (src) => <IconButton data-tier0-src={src} icon={<Plus />} label="Add" />],
  ["TextButton", (src) => <TextButton data-tier0-src={src}>text</TextButton>],
  ["PageCard", (src) => <PageCard data-tier0-src={src}>page card</PageCard>],
  ["FieldGroup", (src) => <FieldGroup data-tier0-src={src} label="Field"><input /></FieldGroup>],
  ["FormGrid", (src) => <FormGrid data-tier0-src={src}><input /></FormGrid>],
  ["DataTable", (src) => <DataTable data-tier0-src={src}><tbody><tr><td>cell</td></tr></tbody></DataTable>],
  ["lucide icon", (src) => <Plus data-tier0-src={src} />],
];

/** Components that forward only the location, with sourceProps, to their root element. */
const forwardingToRoot: [string, (src: string) => ReactElement][] = [
  ["PageContainer", (src) => <PageContainer data-tier0-src={src} title="Page">content</PageContainer>],
  ["PageHeader", (src) => <PageHeader data-tier0-src={src} title="Header" />],
  ["StatCard", (src) => <StatCard data-tier0-src={src} label="Count" value="3" />],
  ["StatCard (clickable)", (src) => <StatCard data-tier0-src={src} label="Count" value="3" onClick={() => undefined} />],
  ["EmptyState", (src) => <EmptyState data-tier0-src={src} title="Nothing" />],
  ["RiskBanner", (src) => <RiskBanner data-tier0-src={src} severity="warning">Risk</RiskBanner>],
  ["Select", (src) => <Select data-tier0-src={src} options={opts} placeholder="select" />],
  ["Switch", (src) => <Switch data-tier0-src={src} />],
  ["Segmented", (src) => <Segmented data-tier0-src={src} options={opts} />],
  ["RadioGroup", (src) => <RadioGroup data-tier0-src={src} options={opts} />],
  ["RadioGroup (buttons)", (src) => <RadioGroup data-tier0-src={src} options={opts} optionType="button" />],
  ["Avatar", (src) => <Avatar data-tier0-src={src} name="Li" />],
  ["Empty", (src) => <Empty data-tier0-src={src} />],
  ["Spin", (src) => <Spin data-tier0-src={src} />],
  ["Spin (wrapping content)", (src) => <Spin data-tier0-src={src}><p>content</p></Spin>],
  ["Tabs", (src) => <Tabs data-tier0-src={src} items={[{ key: "a", label: "A" }, { key: "b", label: "B" }]} />],
  ["Badge", (src) => <Badge data-tier0-src={src} count={3}><span>b</span></Badge>],
  ["Badge (alone)", (src) => <Badge data-tier0-src={src} count={3} />],
  ["Tooltip", (src) => <Tooltip data-tier0-src={src} title="tip"><span>hover</span></Tooltip>],
  ["Pagination", (src) => <Pagination data-tier0-src={src} total={50} current={1} pageSize={10} onChange={() => undefined} />],
];

const attribute = (src: string) => `${SOURCE_ATTRIBUTE}="${src}"`;
const firstTag = (html: string) => html.match(/^<[^>]*>/)?.[0] ?? "";

test("every listed shipped component carries its caller's location into the DOM", () => {
  [...forwardingAlready, ...forwardingToRoot].forEach(([name, render], index) => {
    const html = renderToString(render(at(index + 1)));
    assert.ok(html.includes(attribute(at(index + 1))), `${name}: ${html.slice(0, 200)}`);
  });
});

test("components that forward with sourceProps put the location on their root element", () => {
  forwardingToRoot.forEach(([name, render], index) => {
    const html = renderToString(render(at(100 + index)));
    assert.ok(firstTag(html).includes(attribute(at(100 + index))), `${name}: ${firstTag(html)}`);
  });
});

test("without a location (production) the components render no attribute", () => {
  for (const [name, render] of forwardingToRoot) {
    const element = render("");
    const props = { ...(element.props as Record<string, unknown>) };
    delete props[SOURCE_ATTRIBUTE];
    const html = renderToString(createElement(element.type, props));
    assert.ok(!html.includes(SOURCE_ATTRIBUTE), name);
  }
});

test("sourceProps passes only the location", () => {
  assert.deepEqual(sourceProps({ [SOURCE_ATTRIBUTE]: "src/a.tsx:1:1", id: "x", onClick: () => undefined }), { [SOURCE_ATTRIBUTE]: "src/a.tsx:1:1" });
  assert.deepEqual(sourceProps({ id: "x" }), {});
  assert.deepEqual(sourceProps({ [SOURCE_ATTRIBUTE]: 42 }), {});
});

test("the Shell puts the layout's location on its root, in both layouts", async () => {
  for (const sidebarOnly of [false, true]) {
    const rootRoute = createRootRoute({
      component: () => <Shell data-tier0-src="src/routes/_app.tsx:67:7" sidebarOnly={sidebarOnly} />,
    });
    const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: ["/"] }) });
    await router.load();
    const html = renderToString(createElement(RouterProvider, { router }));
    const tag = html.match(/<[^>]*data-tier0-src="src\/routes\/_app\.tsx:67:7"[^>]*>/)?.[0] ?? "";
    assert.match(tag, sidebarOnly ? /min-h-\[560px\]/ : /h-dvh/, `sidebarOnly=${sidebarOnly}`);
  }
});
