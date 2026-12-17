import { createContext } from "react";

/** Standalone task layouts provide their own chrome. Inside Shell the host
 * already owns the account, main landmark, scrolling and connection status. */
export const InWorkspace = createContext(false);
