import { useState, useCallback, useMemo, useSyncExternalStore, type SetStateAction } from 'react';
import { toast } from 'sonner';
/** Local preview fixtures only; applications supply their own persistence adapter. */
function readValue(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Import old list snapshots without writing during render or deleting the old keys. */
export function readLegacyList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = readValue(key);
    const rows: unknown = raw === null ? null : JSON.parse(raw);
    return Array.isArray(rows) ? rows : fallback;
  } catch {
    return fallback;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("gallery-data", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("gallery-data", onChange);
  };
}

// A retained work view must see edits from its sibling when it becomes visible again.
export function useLocalData<T>(key: string, initial: T) {
  const [fallback] = useState(() => initial);
  const raw = useSyncExternalStore(subscribe, () => readValue(key));
  const parse = useCallback((stored: string | null): T => {
    try {
      return stored === null ? fallback : JSON.parse(stored);
    } catch {
      return fallback;
    }
  }, [fallback]);
  const value = useMemo(() => parse(raw), [parse, raw]);
  const update = useCallback((action: SetStateAction<T>) => {
    try {
      const next = typeof action === "function" ? (action as (current: T) => T)(parse(readValue(key))) : action;
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event("gallery-data"));
      return true;
    } catch (error) {
      console.error(error);
      toast.error("保存失败，请检查本地存储");
      return false;
    }
  }, [key, parse]);
  return [value, update] as const;
}
export function downloadCsv(name:string,rows:Record<string,unknown>[]){
 if(!rows.length){toast('没有可导出的数据');return;}
 const keys=Object.keys(rows[0]);const cell=(value:unknown)=>'"'+String(value??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const csv='\ufeff'+[keys.map(cell).join(','),...rows.map(row=>keys.map(key=>cell(row[key])).join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast.success('已生成 CSV 文件');
}
