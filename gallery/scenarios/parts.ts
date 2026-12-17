import placement from "@/assets/industrial/placement.webp";
import printer from "@/assets/industrial/printer.webp";
import oven from "@/assets/industrial/oven.webp";
import aoi from "@/assets/industrial/aoi.webp";
import loader from "@/assets/industrial/loader.webp";
import spi from "@/assets/industrial/spi.webp";
import board from "@/assets/industrial/board.webp";
import reel from "@/assets/industrial/reel.webp";
import terminal from "./assets/terminal.svg?url&no-inline";

// Reference artwork must stay distinct from actual inspection records.
function drawing(uid: string, name: string, url: string) {
  const diagram = uid === "terminal";
  return {
    uid,
    name: name + (diagram ? ".svg" : ".webp"),
    url,
    type: diagram ? "image/svg+xml" : "image/webp",
  };
}
export const parts = {
  placement: drawing("placement", "贴片机示意", placement),
  printer: drawing("printer", "锡膏印刷机示意", printer),
  oven: drawing("oven", "回流焊炉示意", oven),
  aoi: drawing("aoi", "光学检测机示意", aoi),
  loader: drawing("loader", "自动上板机示意", loader),
  spi: drawing("spi", "锡膏检测机示意", spi),
  board: drawing("board", "首件电路板示意", board),
  reel: drawing("reel", "贴片电容料盘示意", reel),
  terminal: drawing("terminal", "连接器测量位置示意", terminal),
};
