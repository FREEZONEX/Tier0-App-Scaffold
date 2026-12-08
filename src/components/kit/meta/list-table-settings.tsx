import {
  FieldConfigPopover,
  type FieldConfigPopoverProps,
} from "./field-config-popover";
import { SortPopover, type SortPopoverProps } from "./sort-popover";
import { RowHeightMenu, type RowHeightMenuProps } from "./row-height-menu";

interface Props {
  columns: Pick<
    FieldConfigPopoverProps,
    "states" | "onChange" | "primaryField"
  >;
  sort: SortPopoverProps;
  height: RowHeightMenuProps;
}

export function ListTableSettings({ columns, sort, height }: Props) {
  return (
    <div
      role="group"
      aria-label="表格设置"
      className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-x-4 gap-y-1"
    >
      <FieldConfigPopover {...columns} />
      <SortPopover {...sort} />
      <RowHeightMenu {...height} />
    </div>
  );
}
