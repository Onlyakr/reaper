import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="system"
      position="bottom-center"
      toastOptions={{
        className:
          "!gap-2 !rounded-panel !border-border !bg-popover !px-4 !py-3 !text-body !text-fg",
        classNames: {
          actionButton:
            "!h-7.5 !rounded-control !bg-transparent !px-3 !text-body !font-semibold !chrome-fill",
          cancelButton:
            "!h-7.5 !rounded-control !bg-transparent !px-3 !text-body !text-fg hover:!bg-hover",
        },
      }}
    />
  );
}
