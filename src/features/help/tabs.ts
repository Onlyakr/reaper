import { AppsIcon, PortsIcon, ProcessesIcon } from "@/components/icons";

/** The three tabs, in header order, for Help and Welcome. */
export const TAB_GUIDE = [
  { key: "apps", label: "Apps", icon: AppsIcon },
  { key: "ports", label: "Ports", icon: PortsIcon },
  { key: "processes", label: "Processes", icon: ProcessesIcon },
] as const;
