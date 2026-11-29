"use client";

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import styles from "./alert-dialog.module.css";

/**
 * COSS UI Alert Dialog, installed from @coss/alert-dialog, adapted to the
 * Tux Tutor CSS Module design system (no Tailwind runtime in this project).
 * The Base UI structure and API are unchanged.
 */

export const AlertDialogCreateHandle = AlertDialogPrimitive.createHandle;

export const AlertDialog = AlertDialogPrimitive.Root;

export const AlertDialogPortal = AlertDialogPrimitive.Portal;

export function AlertDialogTrigger(props) {
  return (
    <AlertDialogPrimitive.Trigger
      data-slot="alert-dialog-trigger"
      {...props}
    />
  );
}

export function AlertDialogBackdrop({ className = "", ...props }) {
  return (
    <AlertDialogPrimitive.Backdrop
      className={`${styles.backdrop} ${className}`.trim()}
      data-slot="alert-dialog-backdrop"
      {...props}
    />
  );
}

export function AlertDialogViewport({ className = "", ...props }) {
  return (
    <AlertDialogPrimitive.Viewport
      className={`${styles.viewport} ${className}`.trim()}
      data-slot="alert-dialog-viewport"
      {...props}
    />
  );
}

export function AlertDialogPopup({
  className = "",
  bottomStickOnMobile = true,
  portalProps,
  ...props
}) {
  return (
    <AlertDialogPortal {...portalProps}>
      <AlertDialogBackdrop />
      <AlertDialogViewport
        className={bottomStickOnMobile ? styles.viewportBottomStick : ""}
      >
        <AlertDialogPrimitive.Popup
          className={`${styles.popup} ${className}`.trim()}
          data-slot="alert-dialog-popup"
          {...props}
        />
      </AlertDialogViewport>
    </AlertDialogPortal>
  );
}

export function AlertDialogHeader({ className = "", ...props }) {
  return (
    <div
      className={`${styles.header} ${className}`.trim()}
      data-slot="alert-dialog-header"
      {...props}
    />
  );
}

export function AlertDialogFooter({
  className = "",
  variant = "default",
  ...props
}) {
  return (
    <div
      className={`${styles.footer} ${variant === "bare" ? styles.footerBare : ""} ${className}`.trim()}
      data-slot="alert-dialog-footer"
      {...props}
    />
  );
}

export function AlertDialogTitle({ className = "", ...props }) {
  return (
    <AlertDialogPrimitive.Title
      className={`${styles.title} ${className}`.trim()}
      data-slot="alert-dialog-title"
      {...props}
    />
  );
}

export function AlertDialogDescription({ className = "", ...props }) {
  return (
    <AlertDialogPrimitive.Description
      className={`${styles.description} ${className}`.trim()}
      data-slot="alert-dialog-description"
      {...props}
    />
  );
}

export function AlertDialogClose(props) {
  return (
    <AlertDialogPrimitive.Close data-slot="alert-dialog-close" {...props} />
  );
}

export {
  AlertDialogPrimitive,
  AlertDialogBackdrop as AlertDialogOverlay,
  AlertDialogPopup as AlertDialogContent,
};
